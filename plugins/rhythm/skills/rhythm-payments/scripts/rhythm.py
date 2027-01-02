"""Offline payment reports and copy-on-write edits for Rhythm v1 JSON."""
import argparse
import calendar
import datetime as dt
import json
import re
import sys
import uuid
from pathlib import Path

VALUES = json.loads(Path(__file__).with_name("values.json").read_text(encoding="utf-8"))
LIMIT = 5_000_000


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    require(path.is_file() and path.stat().st_size <= LIMIT, "Expected a file of at most 5 MB.")
    return json.loads(path.read_text(encoding="utf-8-sig"))


def date(value):
    require(isinstance(value, str) and re.fullmatch(r"(19|20|21)\d\d-\d\d-\d\d", value), "Expected YYYY-MM-DD.")
    return dt.date.fromisoformat(value)


def cents(value):
    require(isinstance(value, str) and re.fullmatch(r"[0-9]{1,8}([.,][0-9]{1,2})?", value),
            "Use a decimal amount string with up to two fractional digits.")
    major, _, minor = value.replace(",", ".").partition(".")
    result = int(major) * 100 + int(minor.ljust(2, "0"))
    require(result > 0, "Amount must be positive.")
    return result


def money(n):
    return f"{n // 100}.{n % 100:02d}"


def dates(s, first, last):
    start = date(s["start"])
    first = max(first, start)
    if s["end"]:
        last = min(last, date(s["end"]))
    if last < first:
        return
    if s["unit"] == "once":
        if first == start:
            yield start
        return
    step = s["step"]
    if s["unit"] == "day":
        offset = (first - start).days
        for n in range(offset + (-offset % step), (last - start).days + 1, step):
            yield start + dt.timedelta(days=n)
        return
    anchor = start.year * 12 + start.month - 1
    offset = first.year * 12 + first.month - 1 - anchor
    for pos in range(anchor + offset + (-offset % step), last.year * 12 + last.month, step):
        year, month0 = divmod(pos, 12)
        month = month0 + 1
        day = min(start.day, calendar.monthrange(year, month)[1])
        due = dt.date(year, month, day)
        if first <= due <= last:
            yield due


def valid_amount(n):
    return type(n) is int and 0 < n < 10**10


def validate(data):
    require(isinstance(data, dict) and type(data.get("version")) is int and data["version"] == 1
            and isinstance(data.get("list"), list) and len(data["list"]) <= 1000, "Invalid Rhythm v1 backup.")
    index = {}
    for s in data["list"]:
        require(isinstance(s, dict), "Invalid entry.")
        key = s["id"]
        require(isinstance(key, str) and re.fullmatch("[a-zA-Z0-9_-]{1,64}", key) and key not in index,
                "Invalid or duplicate ID.")
        index[key] = s
        for field, size in (("name", 80), ("account", 50), ("note", 400)):
            require(isinstance(s[field], str) and len(s[field].encode("utf-16-le")) <= 2 * size,
                    "Invalid text field.")
        require(s["name"].strip() and valid_amount(s["amount"]) and s["currency"] in VALUES["currencies"]
                and s["cat"] in VALUES["cats"] and ("logo" not in s or s["logo"] in VALUES["logos"]),
                "Invalid name, price, currency, category or logo.")
        start = date(s["start"])
        require((s["end"] == "" or date(s["end"]) >= start) and s["unit"] in ("day", "month", "once")
                and type(s["step"]) is int and 1 <= s["step"] <= 365 and type(s["trial"]) is bool
                and type(s["remind"]) is int and s["remind"] in (0, 1, 2, 3, 7, 14, 30)
                and isinstance(s["log"], dict), "Invalid schedule or reminder.")
        for raw, entry in s["log"].items():
            due = date(raw)
            require(isinstance(entry, dict) and entry["status"] in ("paid", "skip")
                    and valid_amount(entry["amount"]) and next(dates(s, due, due), None),
                    "Invalid payment history or date outside schedule.")
    return index


def edit(data, actions):
    require(isinstance(actions, list) and actions, "Provide a nonempty action array.")
    for action in actions:
        index = validate(data)
        op = action["action"]
        if op == "add":
            allowed = {"action","name","amount","currency","start","unit","step","end","cat",
                       "trial","remind","account","note","allowDuplicate"}
            require(set(action) <= allowed, "Unrecognized add field.")
            name = action["name"].strip()
            duplicate = any(s["name"].strip().casefold() == name.casefold()
                            and s["currency"] == action["currency"] for s in index.values())
            require(not duplicate or action.get("allowDuplicate") is True, "Possible duplicate. Check existing IDs.")
            item = dict(id=str(uuid.uuid4()), name=name, amount=cents(action["amount"]),
                        currency=action["currency"], start=action["start"], unit=action["unit"],
                        step=action.get("step", 1), end=action.get("end", ""), cat=action.get("cat", "Другое"),
                        trial=action.get("trial", False), remind=action.get("remind", 1),
                        account=action.get("account", ""), note=action.get("note", ""), log={})
            data["list"].append(item)
            continue
        require(op in ("paid", "skip", "undo", "end"), "Unknown action.")
        require(action["id"] in index, "Unknown payment ID.")
        item = index[action["id"]]
        if op == "end":
            require(set(action) == {"action","id","end"}, "Expected an end date.")
            date(action["end"])
            item["end"] = action["end"]
            continue
        allowed = {"action", "id", "date"}
        if op == "paid":
            allowed.add("amount")
        require(set(action) <= allowed, "Unexpected payment field.")
        day = action["date"]
        due = date(day)
        require(next(dates(item, due, due), None), "Date is outside the schedule.")
        if op == "undo":
            require(day in item["log"], "No mark to undo.")
            del item["log"][day]
        else:
            require(day not in item["log"], "Already marked. Undo first.")
            amount = cents(action["amount"]) if "amount" in action else item["amount"]
            item["log"][day] = {"status": op, "amount": amount}
    validate(data)


def report(data, first, last, as_of):
    require(0 <= (last - first).days < 366, "Use a range of 1–366 days.")
    rows, totals = [], {}
    for s in data["list"]:
        for due in dates(s, first, last):
            day = due.isoformat()
            entry = s["log"].get(day, {})
            amount = entry.get("amount", s["amount"])
            status = entry.get("status", "due")
            c = s["currency"]
            subtotal = totals.setdefault(c, dict(paid=0, remaining=0, overdue=0, total=0))
            if status != "skip":
                subtotal["total"] += amount
                subtotal["paid" if status == "paid" else "remaining"] += amount
                if status == "due" and due < as_of:
                    subtotal["overdue"] += amount
                    status = "overdue"
            rows.append(dict(id=s["id"], name=s["name"], date=day, amount=money(amount),
                             currency=c, status=status, trialEnds=s["trial"] and day == s["start"]))
    return dict(charges=sorted(rows, key=lambda x:x["date"]),
                totals={c:{k:money(v) for k,v in values.items()} for c,values in totals.items()})


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--new", action="store_true")
    source.add_argument("--input", type=Path)
    parser.add_argument("--actions", type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--list", action="store_true")
    parser.add_argument("--from", dest="first")
    parser.add_argument("--to")
    parser.add_argument("--as-of")
    a = parser.parse_args()
    data = {"version":1,"list":[]} if a.new else read(a.input)
    validate(data)
    if a.actions or a.output or a.new:
        require(a.actions and a.output and not (a.list or a.first or a.to or a.as_of),
                "Edits require --actions and --output without report options.")
        edit(data, read(a.actions))
        raw = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",",":")).encode()
        require(len(raw) <= LIMIT, "Output exceeds 5 MB.")
        with a.output.open("xb") as f:
            f.write(raw)
        result = {"saved": True, "entries":len(data["list"])}
    elif a.list:
        require(not (a.first or a.to or a.as_of), "List mode takes no dates.")
        result = [{k:s[k] for k in ("id","name","currency","unit","step","start","end","trial")}
                  | {"amount":money(s["amount"])} for s in data["list"]]
    else:
        result = report(data, date(a.first), date(a.to), date(a.as_of))
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, AttributeError, OSError, OverflowError) as err:
        sys.exit(str(err) if isinstance(err, ValueError) and type(err) is ValueError
                 else "Cannot read or validate data or create a new output file. Check fields and paths.")

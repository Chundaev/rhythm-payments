"""Offline payment reports and copy-on-write edits for Rhythm v1 JSON."""
import argparse
import calendar
import datetime as dt
import json
import os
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



def summary(s):
    return {k: s[k] for k in ("id", "name", "currency", "unit", "step", "start", "end", "trial")} | {
        "amount": money(s["amount"])}


def preview(data, actions, today):
    require(isinstance(actions, list) and actions and all(a["action"] == "add" for a in actions),
            "Preview accepts additions only.")
    rows, seen = [], list(data["list"])
    require(len(seen) + len(actions) <= 1000, "Too many entries.")
    for a in actions:
        scratch = {"version": 1, "list": []}
        edit(scratch, [a])
        s = scratch["list"][0]
        normalize = lambda name: "".join(c for c in name.casefold() if c.isalnum())
        matches = [other["name"] for other in seen
                   if normalize(other["name"]) == normalize(s["name"])]
        row = summary(s)
        del row["id"]
        upcoming = next(dates(s, today, dt.date(2199, 12, 31)), None)
        rows.append(row | dict(checkMatches=matches, nextDue=upcoming.isoformat() if upcoming else None))
        seen.append(s)
    return dict(saved=False, drafts=rows)


def audit(data, today, payday, scenario):
    # A Feb 29 start includes the following Feb 28.
    require(today.year < 2199, "Forecast must end within 2199.")
    last = dt.date(today.year + 1, 3, 1) if (today.month, today.day) == (2, 29) else today.replace(year=today.year + 1)
    last -= dt.timedelta(days=1)
    require(payday is None or today <= payday <= last + dt.timedelta(days=1),
            "Payday must fall within the forecast or the following day.")
    index = validate(data)
    require(isinstance(scenario, dict) and set(scenario) <= {"keep", "changes", "add"},
            "Invalid scenario fields.")
    keep, changes, additions = (scenario.get(k, []) for k in ("keep", "changes", "add"))
    require(all(isinstance(x, list) for x in (keep, changes, additions)) and set(keep) <= set(index),
            "Invalid scenario or unknown protected item.")
    targets = {}
    for change in changes:
        require(set(change) == {"id", "effective", "amount", "currency"}, "Invalid price change fields.")
        key = change["id"]
        require(key in index and key not in targets and key not in keep, "Unknown, repeated or protected ID.")
        item = index[key]
        start = date(change["effective"])
        price = 0 if change["amount"] == "0" else cents(change["amount"])
        require(change["currency"] == item["currency"] and today <= start <= last and price < item["amount"],
                "Use the same currency, a lower price and an effective date in the forecast.")
        targets[key] = (start, price)

    added = []
    if additions:
        require(all(a["action"] == "add" and today <= date(a["start"]) <= last for a in additions),
                "Only future additions within the forecast are allowed.")
        temporary = {"version": 1, "list": list(data["list"])}
        edit(temporary, additions)
        added = temporary["list"][len(index):]

    rows, totals, groups = [], {}, {}
    for s in data["list"] + added:
        key, c = s["id"], s["currency"]
        new = key not in index
        effective, price = targets.get(key, (today, s["amount"]))
        due = [d for d in dates(s, today, last) if d.isoformat() not in s["log"]]
        count = sum(d >= effective for d in due)
        cost = len(due) * s["amount"]
        saved = count * (s["amount"] - price)
        before = sum(d < payday for d in due) * s["amount"] if payday else 0
        total = totals.setdefault(c, dict(baseline=0, reductions=0, additions=0, projected=0))
        total["baseline"] += 0 if new else cost
        total["reductions"] += saved
        total["additions"] += cost if new else 0
        total["projected"] += cost - saved
        row = dict(name=s["name"], currency=c, added=new, protected=key in keep,
                   nextDue=due[0].isoformat() if due else None, charges=len(due),
                   trialEnds=s["trial"] and bool(due) and due[0].isoformat() == s["start"],
                   price=money(s["amount"]), cost=money(cost), reduction=money(saved))
        if not new:
            row["id"] = key
        if key in targets:
            row.update(affected=count, effective=effective.isoformat(), newPrice=money(price))
        if payday:
            after = before - sum(effective <= d < payday for d in due) * (s["amount"] - price)
            total["beforePayday"] = total.get("beforePayday", 0) + (0 if new else before)
            total["projectedBeforePayday"] = total.get("projectedBeforePayday", 0) + after
            row.update(beforePayday=money(0 if new else before), projectedBeforePayday=money(after))
        if due and not new and s["unit"] != "once" and s["cat"] != "Другое":
            groups.setdefault(s["cat"], []).append(key)
        rows.append(row)
    return dict(first=today.isoformat(), last=last.isoformat(),
                paydayExcluded=payday.isoformat() if payday else None,
                items=sorted(rows, key=lambda x: x["nextDue"] or "9999"),
                reviewCategories={k: v for k, v in groups.items() if len(v) > 1},
                totals={c: {k: money(v) for k, v in vals.items()} for c, vals in totals.items()})


def latest(folder):
    folder = folder.resolve()
    require(folder.is_dir() and not any((p / ".git" / "HEAD").exists() or (p / ".git").is_file() or p.name == ".git"
                                        for p in (folder, *folder.parents)),
            "Use an existing private directory outside Git.")
    versions = sorted(folder.glob("rhythm-[0-9][0-9][0-9][0-9][0-9][0-9].json"))
    if not versions:
        return 0, None
    require(not versions[-1].is_symlink(), "Invalid snapshot.")
    return int(versions[-1].stem[-6:]), read(versions[-1])


def save_copy(path, data):
    raw = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()
    require(len(raw) <= LIMIT, "Output exceeds 5 MB.")
    with open(path, "xb", opener=lambda name, flags: os.open(name, flags, 0o600)) as f:
        f.write(raw)


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--new", action="store_true")
    source.add_argument("--input", type=Path)
    source.add_argument("--vault", type=Path)
    parser.add_argument("--revision", type=int)
    parser.add_argument("--actions", type=Path)
    parser.add_argument("--output", type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--list", action="store_true")
    mode.add_argument("--preview", action="store_true")
    mode.add_argument("--audit", action="store_true")
    parser.add_argument("--scenario", type=Path)
    parser.add_argument("--payday")
    parser.add_argument("--from", dest="first")
    parser.add_argument("--to")
    parser.add_argument("--as-of")
    a = parser.parse_args()
    empty = {"version": 1, "list": []}
    if a.vault:
        revision, data = latest(a.vault)
        require(data is not None or a.actions and (a.preview or a.revision == 0),
                "No snapshot. Start explicitly with --revision 0.")
        if data is None:
            data = empty
    else:
        data = empty if a.new else read(a.input)
    validate(data)
    require(a.audit or not (a.scenario or a.payday), "Use --audit for scenarios or payday.")
    require(a.revision is None or (a.vault and a.actions and not a.preview), "Unexpected revision.")
    require(not (a.first or a.to) or not (a.preview or a.list or a.audit or a.actions),
            "Date range is only for reports.")
    if a.preview:
        require(a.actions and not a.output, "Preview requires --actions without output.")
        result = preview(data, read(a.actions), date(a.as_of))
    elif a.actions or a.output or a.new:
        require(a.actions and not (a.list or a.audit or a.as_of), "Invalid edit options.")
        if a.vault:
            require(not a.output and revision == a.revision and revision < 999999,
                    "Check the latest revision and retry after review.")
            revision += 1
            path = a.vault / f"rhythm-{revision:06}.json"
        else:
            require(a.output, "Specify a new output file.")
            path = a.output
        edit(data, read(a.actions))
        save_copy(path, data)
        result = {"saved": True, "entries": len(data["list"])}
    elif a.list:
        require(not a.as_of, "List mode takes no dates.")
        result = [summary(s) for s in data["list"]]
    elif a.audit:
        result = audit(data, date(a.as_of), date(a.payday) if a.payday else None,
                       read(a.scenario) if a.scenario else {})
    else:
        result = report(data, date(a.first), date(a.to), date(a.as_of))
    if a.vault:
        result = dict(revision=revision, result=result)
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, AttributeError, OSError, OverflowError) as err:
        sys.exit(str(err) if isinstance(err, ValueError) and type(err) is ValueError
                 else "Cannot read or validate data or create a new output file. Check fields and paths.")

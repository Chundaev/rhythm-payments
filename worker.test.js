import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { generateKeyPair, SignJWT, base64url } from "jose";
import { api } from "./worker/api.js";
import { snapshot, accountPanel } from "./sync.js";

const origin = "https://rhythm.invalid";
const pair = await generateKeyPair("RS256");
const item = {
  id: "s",
  name: "Кино",
  start: "2027-01-31",
  step: 1,
  unit: "month",
  amount: 50000,
  cat: "Сервисы",
  currency: "RUB",
  remind: 3,
  note: "test note",
  account: "",
  trial: true,
  end: "",
  log: { "2027-01-31": { status: "paid", amount: 40000 } },
};
const data = snapshot([item]);

function setup() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("drizzle/0000_sync.sql", "utf8"));
  db.exec(readFileSync("drizzle/0001_used_logins.sql", "utf8"));
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        bind(...args) {
          return {
            first: () => stmt.get(...args) ?? null,
            run: () => ({ meta: stmt.run(...args) }),
          };
        },
      };
    },
    batch: (statements) => statements.map((s) => s.run()),
  };
  const env = {
    APP_ORIGIN: origin,
    TG_CLIENT_ID: "123456",
    SYNC_KEY: base64url.encode(crypto.getRandomValues(new Uint8Array(32))),
    DB,
  };
  const post = (path, headers = {}, body) =>
    new Request(origin + path, {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        ...headers,
      },
      body,
    });
  async function login(sub = "user", claims = {}, badState = false) {
    const flow = await api(post("/auth/start"), env);
    assert.equal(flow.status, 200);
    const url = new URL((await flow.json()).url);
    assert.equal(url.origin, "https://oauth.telegram.org");
    assert.equal(url.searchParams.get("scope"), "openid");
    assert.equal(url.searchParams.get("response_type"), "post_message");
    assert.equal(
      url.searchParams.get("redirect_uri"),
      origin + "/auth/callback",
    );
    const jwt = await new SignJWT({
      nonce: badState ? "wrong" : url.searchParams.get("nonce"),
      iss: "https://oauth.telegram.org",
      aud: env.TG_CLIENT_ID,
      sub,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 300,
      ...claims,
    })
      .setProtectedHeader({ alg: "RS256" })
      .sign(pair.privateKey);
    const check = () =>
      api(
        post(
          "/auth/callback",
          { cookie: flow.headers.get("Set-Cookie").split(";")[0] },
          JSON.stringify({ id_token: jwt }),
        ),
        env,
        { keys: pair.publicKey },
      );
    const callback = await check();
    if (callback.status === 401) return null;
    assert.equal(callback.status, 200);
    assert.equal((await check()).status, 401);
    const cookie = callback.headers
      .getSetCookie()
      .find((c) => c.startsWith("__Host-rhythm="));
    assert.match(cookie, /Secure; HttpOnly; SameSite=Lax/);
    const headers = { cookie: cookie.split(";")[0] };
    const status = await (await api(post("/api/status", headers), env)).json();
    assert.equal(status.enabled, false);
    const call = (action, revision, body, more = {}) =>
      api(
        post(
          "/api/" + action,
          {
            ...headers,
            "X-Rhythm-Session": status.tab,
            ...(revision ? { "If-Match": revision } : {}),
            ...more,
          },
          JSON.stringify(body),
        ),
        env,
      );
    return { call, status };
  }
  return { db, env, post, login };
}

test("disabled by default, same origin POST only, no guest access", async () => {
  const { env, post } = setup();
  assert.equal((await api(post("/auth/start"), {})).status, 404);
  assert.equal(
    (await api(post("/auth/start", { Origin: "https://other.invalid" }), env))
      .status,
    403,
  );
  assert.equal((await api(post("/api/download"), env)).status, 401);
  assert.equal(
    (await api(new Request(origin + "/api/upload"), env)).status,
    403,
  );
});
test("single-use nonce, issuer, audience and expiration must match", async () => {
  const { login } = setup();
  assert.equal(await login("user", {}, true), null);
  for (const claims of [
    { iss: "https://other.invalid" },
    { aud: "999" },
    { exp: 1 },
    { sub: "" },
  ])
    assert.equal(await login("user", claims), null);
});
test("each session must opt in and logout invalidates access", async () => {
  const { login, db } = setup();
  const a = await login(),
    b = await login();
  for (const action of ["inspect", "download", "upload", "erase"])
    assert.equal((await a.call(action, "new", data)).status, 403);
  assert.equal(
    (await a.call("enable", null, null, { "X-Rhythm-Session": b.status.tab }))
      .status,
    409,
  );
  assert.equal((await a.call("enable")).status, 200);
  assert.equal((await b.call("inspect")).status, 403);
  assert.equal((await a.call("disable")).status, 200);
  assert.equal((await a.call("upload", "new", data)).status, 403);
  assert.equal((await a.call("logout")).status, 200);
  assert.equal((await a.call("enable")).status, 401);
  db.exec("UPDATE sessions SET expires=0");
  assert.equal((await b.call("enable")).status, 401);
});
test("two devices, account isolation, stale changes, encrypted storage and deletion", async () => {
  const { login, db } = setup();
  const a = await login(),
    b = await login(),
    stranger = await login("other");
  for (const device of [a, b, stranger]) await device.call("enable");
  const { revision } = await (await a.call("upload", "new", data)).json();
  assert.ok(revision);
  const row = db.prepare("SELECT * FROM snapshots").get();
  assert.ok(!row.payload.includes("test note"));
  assert.equal((await (await stranger.call("inspect")).json()).snapshot, null);
  for (const operation of ["download", "upload", "erase"])
    assert.equal((await stranger.call(operation, revision, data)).status, 409);
  assert.deepEqual(await (await b.call("download", revision)).json(), data);
  assert.equal((await b.call("upload", "new", data)).status, 409);
  const { revision: second } = await (
    await b.call("upload", revision, data)
  ).json();
  assert.ok(second && revision !== second);
  for (const op of ["upload", "download", "erase"])
    assert.equal((await a.call(op, revision, data)).status, 409);
  assert.equal((await a.call("erase", second)).status, 200);
  assert.equal((await b.call("inspect")).status, 403);
  assert.equal(db.prepare("SELECT count(*) n FROM snapshots").get().n, 0);
});
test("reject invalid, empty, unversioned or oversized data and drop extra fields", async () => {
  const { login } = setup(),
    a = await login();
  await a.call("enable");
  assert.equal((await a.call("upload", null, data)).status, 428);
  for (const body of [
    {},
    { version: 1, list: [] },
    { version: 1, list: [{ ...item, amount: -1 }] },
    "x".repeat(1000001),
  ])
    assert.equal((await a.call("upload", "new", body)).status, 400);
  const saved = await a.call("upload", "new", {
    ...data,
    list: [{ ...item, extra: "private" }],
  });
  assert.match(saved.headers.get("cache-control"), /no-store/);
  const { revision } = await saved.json();
  assert.deepEqual(await (await a.call("download", revision)).json(), data);
});

test("manual transfer waits for confirmation and shows the result of the current operation", async (t) => {
  const { login } = setup();
  const device = await login();
  const items = [item];
  let body = "",
    received,
    closed;
  const dialog = {
    open: true,
    querySelector: () => body.includes("data-sync-pending"),
    addEventListener: (event, handler) => {
      closed = handler;
    },
  };
  const previous = globalThis.document;
  globalThis.document = { querySelector: () => dialog };
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const actions = [];
  t.mock.method(globalThis, "fetch", async (path, options) => {
    const name = path.split("/").pop();
    actions.push(name);
    return device.call(
      name,
      options.headers["If-Match"],
      options.body && JSON.parse(options.body),
      options.headers,
    );
  });
  const run = accountPanel({
    t: (ru, en) => en,
    modal: (title, text) => {
      body = text;
    },
    btn: (name) => name,
    local: () => items,
    replace: (updated) => {
      received = updated;
    },
  });
  await run("open");
  assert.match(body, /sync:enable/);
  assert.deepEqual(actions, ["status"]);
  await run("enable");
  await run("push");
  assert.deepEqual(actions, ["status", "enable", "status", "inspect"]);
  await run("confirmPush");
  assert.match(body, /Uploaded/);
  await run("open");
  await run("pull");
  assert.equal(received, undefined);
  await run("confirmPull");
  assert.deepEqual(received, items);
  await run("open");
  await run("erase");
  await run("confirmErase");
  assert.match(body, /Server copy deleted/);
  closed();
});

test("the header refreshes login state without loading payment records", async (t) => {
  const { login } = setup();
  const device = await login();
  const old = globalThis.document;
  globalThis.document = { querySelector: () => ({ addEventListener() {} }) };
  t.after(() => {
    if (old === undefined) delete globalThis.document;
    else globalThis.document = old;
  });
  const states = [],
    calls = [];
  t.mock.method(globalThis, "fetch", async (path, options) => {
    const name = path.split("/").pop();
    calls.push(name);
    assert.equal(options.body, undefined);
    return device.call(name);
  });
  const panel = accountPanel({ reflectAccount: (value) => states.push(value) });
  await panel.refresh();
  await device.call("logout");
  await panel.refresh();
  assert.deepEqual(states, [true, false]);
  assert.deepEqual(calls, ["status", "status"]);
});

import {
  base64url,
  CompactEncrypt,
  compactDecrypt,
  createRemoteJWKSet,
  jwtVerify,
} from "jose";
import { validate } from "../engine.js";
import { snapshot } from "../sync.js";

const issuer = "https://oauth.telegram.org";
const telegramKeys = createRemoteJWKSet(
  new URL(issuer + "/.well-known/jwks.json"),
);
const encoder = new TextEncoder();
const random = () =>
  base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
const hash = async (text) =>
  base64url.encode(
    new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text))),
  );
const lifetime = 86400;
const maxBytes = 1_000_000;
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const reply = (data, status = 200) => Response.json(data, { status, headers });
const fail = (status) => reply({ error: status }, status);
function setCookie(res, name, value, ttl) {
  res.headers.append(
    "Set-Cookie",
    "__Host-" +
      name +
      "=" +
      value +
      "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
      ttl,
  );
  return res;
}
function cookie(req, name) {
  return (
    (req.headers.get("Cookie") || "")
      .split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith("__Host-" + name + "="))
      ?.split("=")[1] || ""
  );
}
export function ready(env) {
  return Boolean(
    env.DB &&
    /^\d+$/.test(env.TG_CLIENT_ID) &&
    /^[\w-]{43}$/.test(env.SYNC_KEY) &&
    /^https:\/\/[a-z\d.-]+$/.test(env.APP_ORIGIN),
  );
}

// Telegram Login's popup protocol. No Telegram code runs in the payments page.
async function start(env) {
  const flow = random();
  const url = new URL(issuer + "/auth");
  url.search = new URLSearchParams({
    response_type: "post_message",
    client_id: env.TG_CLIENT_ID,
    redirect_uri: env.APP_ORIGIN + "/auth/callback",
    scope: "openid",
    nonce: await hash(flow),
  });
  return setCookie(reply({ url: url.href }), "flow", flow, 300);
}

async function callback(req, env, provider) {
  const flow = cookie(req, "flow");
  if (!/^[A-Za-z0-9_-]{43}$/.test(flow)) return fail(401);
  const nonce = await hash(flow);
  let owner;
  try {
    const { id_token } = await readJson(req, 16384);
    if (typeof id_token !== "string") return fail(400);
    const { payload } = await jwtVerify(id_token, provider.keys, {
      issuer,
      audience: env.TG_CLIENT_ID,
      algorithms: ["RS256"],
      requiredClaims: ["sub", "iat", "exp", "nonce"],
      maxTokenAge: 300,
      clockTolerance: 5,
    });
    if (
      typeof payload.sub !== "string" ||
      !payload.sub ||
      payload.aud !== env.TG_CLIENT_ID ||
      payload.nonce !== nonce
    )
      return fail(401);
    owner = await hash(issuer + "/" + env.TG_CLIENT_ID + "/" + payload.sub);
  } catch {
    return fail(401);
  }
  const sid = random(),
    now = Date.now();
  const previous = await hash(cookie(req, "rhythm"));
  // An atomic batch prevents two copies of the same proof from signing in.
  try {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM used_logins WHERE expires<=?").bind(now),
      env.DB.prepare(
        "INSERT INTO used_logins(nonce,expires) VALUES (?,?)",
      ).bind(nonce, now + 660000),
      env.DB.prepare("DELETE FROM sessions WHERE expires<=? OR id=?").bind(
        now,
        previous,
      ),
      env.DB.prepare(
        "INSERT INTO sessions(id,owner,expires) VALUES (?,?,?)",
      ).bind(await hash(sid), owner, now + lifetime * 1000),
    ]);
  } catch (error) {
    if (String(error).includes("UNIQUE constraint failed: used_logins.nonce"))
      return fail(401);
    throw error;
  }
  return setCookie(
    setCookie(reply({ signedIn: true }), "flow", "", 0),
    "rhythm",
    sid,
    lifetime,
  );
}

// Bound reads even when a client omits Content-Length.
async function readJson(req, limit = maxBytes) {
  if (Number(req.headers.get("content-length")) > limit) throw Error();
  const reader = req.body.getReader(),
    decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "",
    bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > limit) {
      await reader.cancel();
      throw Error();
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

async function sync(req, env, action) {
  const db = env.DB;
  const sql = (q, ...values) => db.prepare(q).bind(...values);
  const id = await hash(cookie(req, "rhythm"));
  const session = await sql(
    "SELECT owner,consent,expires FROM sessions WHERE id=? AND expires>?",
    id,
    Date.now(),
  ).first();
  if (!session)
    return action === "status" ? reply({ signedIn: false }) : fail(401);
  const { owner, consent } = session;
  // Bind confirmations in other tabs to the session that rendered them.
  const tab = await hash("tab/" + id);
  if (action === "status")
    return reply({
      signedIn: true,
      remainingMs: session.expires - Date.now(),
      account: owner.slice(0, 8),
      enabled: !!consent,
      tab,
    });
  if (req.headers.get("X-Rhythm-Session") !== tab) return fail(409);
  if (action === "logout") {
    await sql("DELETE FROM sessions WHERE id=?", id).run();
    return setCookie(reply({ signedIn: false }), "rhythm", "", 0);
  }
  if (action === "enable" || action === "disable") {
    await sql(
      "UPDATE sessions SET consent=? WHERE id=?",
      action === "enable" ? 1 : 0,
      id,
    ).run();
    return reply({ enabled: action === "enable" });
  }
  if (!consent) return fail(403);
  if (action === "inspect") {
    const snapshot = await sql(
      "SELECT revision,updated,entries FROM snapshots WHERE owner=?",
      owner,
    ).first();
    return reply({ snapshot });
  }
  const revision = req.headers.get("If-Match");
  if (!revision) return fail(428);
  const key = base64url.decode(env.SYNC_KEY);
  if (action === "download") {
    const row = await sql(
      "SELECT payload FROM snapshots WHERE owner=? AND revision=?",
      owner,
      revision,
    ).first();
    if (!row) return fail(409);
    const { plaintext, protectedHeader } = await compactDecrypt(
      row.payload,
      key,
      {
        keyManagementAlgorithms: ["dir"],
        contentEncryptionAlgorithms: ["A256GCM"],
      },
    );
    if (protectedHeader.kid !== owner + "/" + revision) return fail(500);
    return reply(JSON.parse(new TextDecoder().decode(plaintext)));
  }
  if (action === "erase") {
    const [, del] = await db.batch([
      sql(
        "UPDATE sessions SET consent=0 WHERE owner=? AND EXISTS (SELECT 1 FROM snapshots WHERE owner=? AND revision=?)",
        owner,
        owner,
        revision,
      ),
      sql(
        "DELETE FROM snapshots WHERE owner=? AND revision=?",
        owner,
        revision,
      ),
    ]);
    return del.meta.changes ? reply({ enabled: false }) : fail(409);
  }
  if (action !== "upload") return fail(404);
  let data;
  try {
    data = snapshot(validate(await readJson(req)));
    if (!data.list.length) throw Error();
  } catch {
    return fail(400);
  }
  const next = random();
  const encrypted = await new CompactEncrypt(
    encoder.encode(JSON.stringify(data)),
  )
    .setProtectedHeader({ alg: "dir", enc: "A256GCM", kid: owner + "/" + next })
    .encrypt(key);
  // Consent and the exact reviewed version must still hold at write time.
  const result =
    revision === "new"
      ? await sql(
          "INSERT OR IGNORE INTO snapshots(owner,revision,updated,entries,payload) SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM sessions WHERE id=? AND consent=1 AND expires>?)",
          owner,
          next,
          Date.now(),
          data.list.length,
          encrypted,
          id,
          Date.now(),
        ).run()
      : await sql(
          "UPDATE snapshots SET revision=?,updated=?,entries=?,payload=? WHERE owner=? AND revision=? AND EXISTS (SELECT 1 FROM sessions WHERE id=? AND consent=1 AND expires>?)",
          next,
          Date.now(),
          data.list.length,
          encrypted,
          owner,
          revision,
          id,
          Date.now(),
        ).run();
  return result.meta.changes ? reply({ revision: next }) : fail(409);
}

export async function api(req, env, provider = { keys: telegramKeys }) {
  const url = new URL(req.url);
  if (!ready(env) || url.origin !== env.APP_ORIGIN) return fail(404);
  try {
    if (req.method !== "POST" || req.headers.get("Origin") !== env.APP_ORIGIN)
      return fail(403);
    if (req.headers.get("Content-Type") !== "application/json")
      return fail(400);
    if (url.pathname === "/auth/callback")
      return await callback(req, env, provider);
    if (url.pathname === "/auth/start") return await start(env);
    if (!/^\/api\/[a-z]+$/.test(url.pathname)) return fail(400);
    return await sync(req, env, url.pathname.slice(5));
  } catch {
    return fail(503);
  }
}

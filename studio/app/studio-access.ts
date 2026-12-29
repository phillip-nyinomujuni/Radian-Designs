import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const cookie = "__Host-radian";
const lifetime = 12 * 3600;
const minute = 60_000;
const random = () => randomBytes(24).toString("base64url");
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const ownerEmail = () => env.STUDIO_OWNER?.trim().toLowerCase() || "";
type Role = "owner" | "editor";
type Account = {
  role: Role;
  login: string;
  salt: string;
  verifier: string;
  setup: string;
  deadline: number;
};

function passwordHash(password: string, salt: string) {
  return scryptSync(password, salt, 32, { N: 16384, r: 8, p: 5 });
}

async function currentSession() {
  const token = (await headers()).get("cookie")
    ?.match(/(?:^|;\s*)__Host-radian=([A-Za-z0-9_-]{32})(?:;|$)/)?.[1];
  return token ? digest(token) : null;
}

export async function access() {
  const hash = await currentSession();
  if (!hash) return null;
  // Replacing an account changes its salt, invalidating every earlier session.
  const row = await env.DB.prepare(
    `SELECT a.role, a.login, (SELECT login FROM studio_accounts WHERE role='editor') AS editor
       FROM studio_sessions s JOIN studio_accounts a ON a.role=s.role AND a.salt=s.salt
       WHERE s.digest=? AND s.expires>? AND a.verifier<>''`,
  ).bind(hash, Date.now()).first<{role: Role; login: string; editor: string | null}>();
  if (!row) return null;
  if (row.role === "editor") return { owner: false, email: row.login };
  return { owner: true, email: ownerEmail() || row.login, editor: row.editor || "" };
}

function sessionResponse(token: string) {
  return Response.json({ ok: true }, {
    headers: {
      "Cache-Control": "private, no-store",
      "Set-Cookie": `${cookie}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${token ? lifetime : 0}`,
    },
  });
}

export async function signOut() {
  const hash = await currentSession();
  if (hash) await env.DB.prepare("DELETE FROM studio_sessions WHERE digest=?").bind(hash).run();
  return sessionResponse("");
}

export async function replaceEditor(email: string) {
  const code = email ? random() : "";
  const statements = [
    env.DB.prepare("DELETE FROM studio_sessions WHERE role='editor'"),
    env.DB.prepare("DELETE FROM studio_accounts WHERE role='editor'"),
  ];
  if (email) statements.push(env.DB.prepare(
    "INSERT INTO studio_accounts(role,login,salt,verifier,setup,deadline) VALUES ('editor',?,'','',?,?)",
  ).bind(email, digest(code), Date.now() + 48 * 60 * minute));
  await env.DB.batch(statements);
  return code;
}

function denied(error: string, status = 403) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function allowAttempt(request: Request, now: number) {
  const source = digest(request.headers.get("CF-Connecting-IP") || "unknown");
  const [, , attempts] = await env.DB.batch([
    env.DB.prepare("DELETE FROM studio_attempts WHERE expires<=?").bind(now),
    env.DB.prepare("DELETE FROM studio_sessions WHERE expires<=?").bind(now),
    env.DB.prepare(
      `INSERT INTO studio_attempts(source,count,expires) VALUES (?,1,?)
       ON CONFLICT(source) DO UPDATE SET count=count+1 RETURNING count`,
    ).bind(source, now + 10 * minute),
  ]);
  return Number((attempts.results[0] as {count: number})?.count) <= 10 ? source : null;
}

async function activate(role: Role, login: string, password: string, code: string, account: Account | null) {
  const hash = digest(code);
  const [expected, until] = (env.STUDIO_SETUP || "").split(":");
  const deadline = Number(until);
  if (role === "owner") {
    if (!expected || hash !== expected || !Number.isSafeInteger(deadline) ||
        deadline <= Date.now() || (account && deadline <= account.deadline)) return null;
  } else if (!account || login !== account.login || hash !== account.setup || account.deadline <= Date.now()) {
    return null;
  }
  const salt = random();
  const verifier = passwordHash(password, salt).toString("hex");
  // Consume the invitation in a conditional write. Only one concurrent request can win.
  const result = role === "owner"
    ? await env.DB.prepare(
      `INSERT INTO studio_accounts(role,login,salt,verifier,setup,deadline)
       VALUES ('owner','owner',?,?,?,?)
       ON CONFLICT(role) DO UPDATE SET salt=excluded.salt, verifier=excluded.verifier,
       setup=excluded.setup, deadline=excluded.deadline
       WHERE studio_accounts.deadline < excluded.deadline AND studio_accounts.setup <> excluded.setup`,
    ).bind(salt, verifier, hash, deadline).run()
    : await env.DB.prepare(
      `UPDATE studio_accounts SET salt=?,verifier=?,setup='',deadline=0
       WHERE role='editor' AND login=? AND setup=? AND deadline>?`,
    ).bind(salt, verifier, login, hash, Date.now()).run();
  return result.meta.changes === 1 ? salt : null;
}

export async function signIn(request: Request, data: Record<string, unknown>) {
  const { action, password, code } = data;
  const login = typeof data.login === "string" ? data.login.trim().toLowerCase() : "";
  if (!login || login.length > 240 || typeof password !== "string" || password.length > 256)
    return denied("Check your username and password.", 400);
  const source = await allowAttempt(request, Date.now());
  if (!source) return denied("Too many attempts. Try again in ten minutes.", 429);
  const role = login === "owner" || login === ownerEmail() ? "owner" : "editor";
  const account = await env.DB.prepare("SELECT * FROM studio_accounts WHERE role=?")
    .bind(role).first<Account>();
  let salt: string | null;
  if (action === "setup") {
    if (password.trim().length < 12) return denied("Use at least 12 characters for your password.", 400);
    if (typeof code !== "string" || code.trim().length !== 32)
      return denied("Check your one-time setup code.", 400);
    salt = await activate(role, login, password, code.trim(), account);
    if (!salt) return denied("Check your username and code. The code may have expired or already been used.");
  } else {
    const check = passwordHash(password, account?.salt || random());
    if (!account?.verifier || (role === "editor" && account.login !== login) ||
        !timingSafeEqual(check, Buffer.from(account.verifier, "hex")))
      return denied("The username or password is incorrect.");
    salt = account.salt;
  }
  const token = random();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM studio_attempts WHERE source=?").bind(source),
    env.DB.prepare("DELETE FROM studio_sessions WHERE role=? AND salt<>?").bind(role, salt),
    env.DB.prepare("INSERT INTO studio_sessions(digest,role,salt,expires) VALUES(?,?,?,?)")
      .bind(digest(token), role, salt, now + lifetime * 1000),
  ]);
  return sessionResponse(token);
}

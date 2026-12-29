// Exercise the same request handlers against temporary D1 and R2 storage with disposable accounts.
// Run after a build: node --import ./scripts/sites-env.mjs tests/studio.mjs
import { createHash, randomBytes } from "node:crypto";
import { getPlatformProxy } from "wrangler";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
const proxy = await getPlatformProxy({
  configPath: "dist/server/wrangler.json",
  persist: false,
});
try {
  const env = {
    DB: proxy.env.DB,
    BUCKET: proxy.env.BUCKET,
    STUDIO_OWNER: "owner@example.test",
  };
  for (const file of ["0000_studio.sql", "0001_studio_access.sql"]) {
    const sql = readFileSync("drizzle/" + file, "utf8");
    for (const q of sql.split("--> statement-breakpoint"))
      await env.DB.prepare(q.trim()).run();
  }
  let cookie = "";
  const modules = new Map();
  const nodeRequire = createRequire(import.meta.url);
  function load(path) {
    if (modules.has(path)) return modules.get(path);
    const out = {};
    modules.set(path, out);
    const src = readFileSync(path + ".ts", "utf8");
    const code = ts.transpileModule(src, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText;
    const imports = (s) => {
      if (s === "cloudflare:workers") return { env };
      if (s === "next/headers")
        return {
          headers: async () => new Headers({
            cookie,
            // Platform identity alone must not grant access.
            "oai-authenticated-user-id": "test",
            "oai-authenticated-user-email": env.STUDIO_OWNER,
          }),
        };
      if (s === "next/navigation") return {};
      return s.startsWith(".")
        ? load(resolve(dirname(path), s))
        : nodeRequire(s);
    };
    new Function("exports", "require", code)(out, imports);
    return out;
  }
  const handler = (key) => load(resolve("app/api/" + key + "/route"));
  const studio = handler("studio"),
    enquiries = handler("enquiries"),
    upload = handler("upload"),
    photos = handler("photos/[key]");
  const { initial, publicContent } = load(resolve("app/content"));
  const { content } = load(resolve("app/store"));
  const legacy = structuredClone(initial);
  legacy.projects.forEach((p) => {
    p.published = true;
  });
  legacy.settings.slides.unshift("/images/crossing.webp");
  const visible = publicContent(legacy);
  assert.equal(visible.projects.length, 4);
  assert.ok(!visible.projects.some((p) => p.field === "Civil Works"));
  assert.ok(!visible.settings.slides.includes("/images/crossing.webp"));
  assert.equal(visible.settings.services[1], "");
  assert.equal(legacy.projects.length, 6);
  assert.equal(legacy.settings.slides.length, 3);
  const bind = (obj, kind = "same-origin") =>
    new Request("https://test.invalid/", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-radian-form": "1",
        "sec-fetch-site": kind,
      },
      body: JSON.stringify(obj),
    });
  const save = (portfolio) => studio.POST(bind({ action: "save", portfolio }));
  const access = (email) => studio.POST(bind({ action: "editor", email }));
  const jpeg = () =>
    new Request("https://test.invalid/api/upload", {
      method: "POST",
      headers: { "content-type": "image/jpeg", "x-radian-form": "1" },
      body: Buffer.from([255, 216, 255, ...Array(80).fill(0)]),
    });
  assert.equal((await studio.GET()).status, 403);
  assert.equal((await save(initial)).status, 403);
  assert.equal((await upload.POST(jpeg())).status, 403);
  const note = {
    name: "Test",
    email: "test@example.com",
    phone: "",
    interest: "Fashion",
    message: "Fitting request",
    project: "Sienna",
  };
  assert.equal(
    (await enquiries.POST(bind({ ...note, email: "" }))).status,
    400,
  );
  assert.equal(
    (await enquiries.POST(bind({ ...note, interest: "Civil Works" }))).status,
    400,
  );
  assert.equal((await enquiries.POST(bind(note))).status, 200);
  const rand = () => randomBytes(24).toString("base64url");
  const password = rand();
  const code = rand();
  const setup = { action: "setup", login: "owner", password, code };
  const submit = (data) => studio.POST(bind(data));
  const token = (res) => {
    assert.equal(res.status, 200);
    const header = res.headers.get("set-cookie");
    assert.match(header, /^__Host-radian=.+; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=43200$/);
    return header.split(";")[0];
  };
  assert.equal((await submit(setup)).status, 403);
  const setupHash = createHash("sha256").update(code).digest("hex");
  env.STUDIO_SETUP = setupHash + ":" + (Date.now() - 1);
  assert.equal((await submit(setup)).status, 403);
  env.STUDIO_SETUP = setupHash + ":" + (Date.now() + 60000);
  assert.equal((await studio.POST(bind(setup, "cross-site"))).status, 403);
  assert.equal((await submit({ ...setup, password: "short" })).status, 400);
  assert.equal((await submit({ ...setup, code: rand() })).status, 403);
  cookie = token(await submit(setup));
  assert.equal((await submit(setup)).status, 403);
  assert.equal((await studio.GET()).status, 200);
  assert.match((await submit({ action: "logout" })).headers.get("set-cookie"), /Max-Age=0/);
  assert.equal((await studio.GET()).status, 403);
  const login = { action: "login", login: "owner", password };
  assert.equal((await submit({ ...login, password: rand() })).status, 403);
  const ownerCookie = token(await submit(login));
  cookie = ownerCookie;
  assert.equal(
    (
      await studio.POST(
        bind({ action: "save", portfolio: initial }, "cross-site"),
      )
    ).status,
    403,
  );
  const data = await (await studio.GET()).json();
  assert.equal(data.messages[0].project, "Sienna");
  assert.equal(data.messages[0].interest, "Fashion");
  assert.equal(data.owner, true);
  const photo = await (await upload.POST(jpeg())).json();
  assert(photo.url?.startsWith("/api/photos/"));
  const readPhoto = () =>
    photos.GET(null, {
      params: Promise.resolve({ key: photo.url.split("/").pop() }),
    });
  assert.equal((await readPhoto()).status, 200);
  const form = {
    ...initial.projects[0],
    id: "new-project",
    sample: false,
    title: "Original",
    photos: [photo.url],
    published: false,
  };
  const draft = {
    ...data.portfolio,
    projects: [form, ...data.portfolio.projects],
  };
  assert.equal((await save(draft)).status, 200);
  assert.equal((await save(draft)).status, 409);
  const editorName = "editor@example.test";
  const invitation = (await (await access(editorName)).json()).invitation;
  assert.equal(invitation.length, 32);
  assert.equal((await (await studio.GET()).json()).invitation, undefined);
  cookie = "";
  assert.equal(publicContent(await content()).projects.length, 4);
  assert.equal((await readPhoto()).status, 404);
  const editorPassword = rand();
  const claim = { ...setup, login: editorName, password: editorPassword, code: invitation };
  assert.equal((await submit({ ...claim, login: "another@example.test" })).status, 403);
  cookie = token(await submit(claim));
  assert.equal((await submit(claim)).status, 403);
  const editorLogin = { action: "login", login: editorName, password: editorPassword };
  const editorCookie = token(await submit(editorLogin));
  cookie = editorCookie;
  const editor = await (await studio.GET()).json();
  assert.equal(editor.owner, false);
  assert.equal(editor.portfolio.projects[0].title, "Original");
  assert.equal((await access("anyone@example.test")).status, 400);
  editor.portfolio.projects[0].published = true;
  assert.equal(
    editor.portfolio.settings.tagline,
    "Your Vision, Our Creativity.",
  );
  for (const i of [0, 2]) {
    assert.equal(editor.portfolio.settings.services[i].split("\n").length, 4);
  }
  editor.portfolio.settings.tagline = "A new line";
  editor.portfolio.settings.services[2] = "Tailoring\nBridal wear";
  editor.portfolio.settings.name = "Test Studio";
  assert.equal((await save(editor.portfolio)).status, 200);
  cookie = "";
  assert.equal((await readPhoto()).status, 200);
  assert.equal(publicContent(await content()).projects.length, 5);
  const published = publicContent(await content()).settings;
  assert.equal(published.name, "Test Studio");
  assert.equal(published.tagline, "A new line");
  assert.equal(published.services[2], "Tailoring\nBridal wear");
  cookie = ownerCookie;
  const latest = await content();
  latest.projects.shift();
  assert.equal((await save(latest)).status, 200);
  assert.equal(publicContent(await content()).projects.length, 4);
  for (const status of ["read", "archived", "delete"]) {
    const updated = await (
      await studio.POST(
        bind({ action: "message", id: data.messages[0].id, status }),
      )
    ).json();
    if (status === "delete") assert.equal(updated.messages.length, 0);
    else assert.equal(updated.messages[0].status, status);
  }
  assert.equal((await access("")).status, 200);
  cookie = editorCookie;
  assert.equal((await studio.GET()).status, 403);
  assert.equal((await readPhoto()).status, 404);
  assert.equal((await submit(editorLogin)).status, 403);
  cookie = ownerCookie;
  await env.DB.prepare("UPDATE studio_sessions SET expires=0").run();
  assert.equal((await studio.GET()).status, 403);
  for (let i = 0; i < 10; i++) await submit({ ...setup, code: rand() });
  assert.equal((await submit(login)).status, 429);
  console.log(
    "Passed: one-time setup, password login, sign-out, session expiry, rate limiting, owner, editor, revocation, unauthorised access, enquiries, inbox, project changes, drafts, revisions, settings, uploads, visibility.",
  );
} finally {
  await proxy.dispose();
}

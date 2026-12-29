import { env } from "cloudflare:workers";
import {
  access,
  body,
  respond,
  dashboard,
  fail,
  safeWrite,
  schema,
} from "../../store";
import { signIn, signOut, replaceEditor } from "../../studio-access";
import { z } from "zod";
export const dynamic = "force-dynamic";
export async function GET() {
  const user = await access();
  return user
    ? respond(await dashboard(user))
    : fail("Studio access required.", 403);
}
export async function POST(request: Request) {
  if (!safeWrite(request)) return fail("Request not accepted.", 403);
  const data = await body(request);
  if (!data) return fail("Check your submission and try again.");
  if (data.action === "logout") return signOut();
  if (data.action === "login" || data.action === "setup") return signIn(request, data);
  const user = await access();
  if (!user)
    return fail("You need studio access. Sign in again and retry.", 403);
  if (data.action === "editor" && user.owner) {
    const email = z
      .union([z.literal(""), z.string().email().max(240)])
      .safeParse(data.email);
    if (!email.success) return fail("Enter a valid editor email.");
    const login = email.data.toLowerCase();
    if (login && login === user.email) return fail("Use a different email for the editor.");
    const invitation = await replaceEditor(login);
    return respond({ ...await dashboard({ ...user, editor: login }), invitation });
  } else if (data.action === "message") {
    if (!z.string().uuid().safeParse(data.id).success)
      return fail("Unknown message.");
    if (data.status === "delete")
      await env.DB.prepare("DELETE FROM enquiries WHERE id=?")
        .bind(data.id)
        .run();
    else if (["new", "read", "archived"].includes(data.status)) {
      await env.DB.prepare("UPDATE enquiries SET status=? WHERE id=?")
        .bind(data.status, data.id)
        .run();
    } else return fail("Unknown status.");
  } else if (data.action === "save") {
    const result = schema.safeParse(data.portfolio);
    if (!result.success) {
      const issue = result.error.issues[0];
      return fail(
        "Please check " + issue.path.join(" › ") + ". " + issue.message,
      );
    }
    const { rev, ...portfolio } = result.data;
    const json = JSON.stringify(portfolio);
    if (new TextEncoder().encode(json).length > 1600000)
      return fail(
        "This portfolio is full. Remove unused projects or shorten the descriptions.",
      );
    const saved =
      rev === 0
        ? await env.DB.prepare(
            "INSERT OR IGNORE INTO studio(id,rev,content) VALUES (1,1,?)",
          )
            .bind(json)
            .run()
        : await env.DB.prepare(
            "UPDATE studio SET rev=rev+1,content=? WHERE id=1 AND rev=?",
          )
            .bind(json, rev)
            .run();
    if (!saved.meta.changes)
      return fail(
        "The portfolio changed in another window. Copy any unsaved text, reload this page and try again.",
        409,
      );
  } else return fail("Unknown request.", 400);
  return respond(await dashboard((await access())!));
}

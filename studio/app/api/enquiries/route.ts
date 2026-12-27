import { env } from "cloudflare:workers";
import { body, respond, fail, safeWrite, noteSchema } from "../../store";
export async function POST(request: Request) {
  if (!safeWrite(request)) return fail("Request not accepted.", 403);
  const data = await body(request, 18000);
  if (data?.website) return respond({ ok: true });
  const parsed = noteSchema.safeParse(data);
  if (!parsed.success)
    return fail("Please check your name, contact details and message.");
  const { name, email, phone, interest, project, message } = parsed.data;
  const stamp = Date.now();
  const ip = request.headers.get("CF-Connecting-IP") || email || phone;
  const bytes = new TextEncoder().encode(
    Math.floor(stamp / 86400000) + "-" + ip,
  );
  const marker = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  ).join(".");
  const result = await env.DB.prepare(
    `INSERT INTO enquiries (id,created,name,email,phone,interest,project,message,fingerprint)
 SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM enquiries WHERE fingerprint=? AND created>?) < 6`,
  )
    .bind(
      crypto.randomUUID(),
      stamp,
      name,
      email,
      phone,
      interest,
      project,
      message,
      marker,
      marker,
      stamp - 600000,
    )
    .run();
  if (!result.meta.changes)
    return fail("Too many enquiries. Please try again in ten minutes.", 429);
  return respond({ ok: true });
}

import { env } from "cloudflare:workers";
import { access, respond, fail, safeWrite } from "../../store";
export async function POST(request: Request) {
  if (!safeWrite(request) || !(await access()))
    return fail("Studio access required.", 403);
  if (
    request.headers.get("content-type") !== "image/jpeg" ||
    Number(request.headers.get("content-length")) > 6000000
  )
    return fail("Use an image under 6 MB after compression.");
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (
    bytes.length > 6000000 ||
    bytes.length < 50 ||
    bytes[0] !== 255 ||
    bytes[1] !== 216 ||
    bytes[2] !== 255
  )
    return fail("Please choose a valid photo.");
  const key = crypto.randomUUID();
  await env.BUCKET.put(key, bytes, {
    httpMetadata: { contentType: "image/jpeg" },
  });
  return respond({ url: "/api/photos/" + key });
}

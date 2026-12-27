import { env } from "cloudflare:workers";
import { access, content, fail } from "../../../store";
import { publicContent } from "../../../content";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!/^[0-9a-f-]{36}$/.test(key)) return fail("Image unavailable.", 404);
  const url = "/api/photos/" + key;
  const { settings, projects } = publicContent(await content());
  const visible =
    settings.slides.includes(url) ||
    settings.studio === url ||
    projects.some((p) => p.photos.includes(url));
  if (!visible && !(await access())) return fail("Image unavailable.", 404);
  const file = await env.BUCKET.get(key);
  if (!file) return fail("Image unavailable.", 404);
  return new Response(file.body as ReadableStream, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": visible ? "private, max-age=120" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

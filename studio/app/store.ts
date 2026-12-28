import { env } from "cloudflare:workers";
import { getChatGPTUser } from "./chatgpt-auth";
import {
  initial,
  type Dashboard,
  type Portfolio,
  type Enquiry,
  samples,
  fields,
  publicFields,
} from "./content";
import { z } from "zod";

const image = z
  .string()
  .refine((s) => samples.has(s) || /^\/api\/photos\/[0-9a-f-]{36}$/.test(s));
const optionalEmail = z.union([z.literal(""), z.string().email().max(240)]);
const phone = z
  .string()
  .max(26)
  .refine(
    (s) =>
      !s ||
      (/^\+?[0-9 ()-]+$/.test(s) && /^\d{7,15}$/.test(s.replace(/\D/g, ""))),
  );
const work = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,64}$/),
    title: z.string().trim().min(1).max(80),
    field: z.enum(fields),
    kind: z.string().max(80),
    stage: z.string().max(80),
    year: z.string().max(20),
    location: z.string().max(100),
    story: z.string().max(3500),
    detail: z.string().max(3500),
    photos: z.array(image).max(12),
    alt: z.string().max(250),
    published: z.boolean(),
    sample: z.boolean(),
  })
  .refine(
    (w) => !w.published || w.photos.length > 0,
    "Add a cover before publishing.",
  );
export const schema = z.object({
  rev: z.number().int().nonnegative(),
  settings: z.object({
    name: z.string().trim().min(1).max(50),
    tagline: z.string().trim().max(65).optional(),
    place: z.string().max(100),
    email: optionalEmail,
    whatsapp: phone,
    instagram: z.string().regex(/^[\w.]{0,30}$/),
    about: z.string().trim().min(1).max(1200),
    slides: z.array(image).min(1).max(5),
    studio: image,
    brands: z.array(z.string().trim().max(60)).length(3),
    services: z.array(z.string().trim().min(1).max(650)).length(3),
  }),
  projects: z
    .array(work)
    .max(300)
    .refine((arr) => new Set(arr.map((w) => w.id)).size === arr.length),
});
export const noteSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    email: optionalEmail,
    phone: phone,
    interest: z.enum([...publicFields, "General"]),
    message: z.string().trim().min(2).max(3000),
    project: z.string().max(80),
  })
  .refine((x) => !!(x.phone || x.email));
export async function content(): Promise<Portfolio> {
  const row = await env.DB.prepare(
    "SELECT rev,content FROM studio WHERE id=1",
  ).first<{ rev: number; content: string }>();
  return row ? { ...JSON.parse(row.content), rev: row.rev } : initial;
}
export async function access() {
  const user = await getChatGPTUser();
  if (!user) return null;
  const email = user.email.trim().toLowerCase();
  const owner =
    !!env.STUDIO_OWNER && email === env.STUDIO_OWNER.toLowerCase().trim();
  const editor =
    (await env.DB.prepare("SELECT email FROM editor WHERE id=1").first<string>(
      "email",
    )) || "";
  if (owner) return { email, owner, editor };
  if (editor && email === editor) return { email, owner: false };
  return null;
}
export function respond(obj: unknown, status = 200) {
  return Response.json(obj, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export const fail = (message: string, status = 400) =>
  respond({ error: message }, status);
export function safeWrite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return (
    request.headers.get("x-radian-form") === "1" &&
    (!site || site === "same-origin")
  );
}
export async function body(request: Request, limit = 2000000) {
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    Number(request.headers.get("content-length")) > limit
  )
    return null;
  const str = await request.text();
  if (str.length > limit) return null;
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}
export async function dashboard(
  allowed: NonNullable<Awaited<ReturnType<typeof access>>>,
): Promise<Dashboard> {
  const [portfolio, rows] = await Promise.all([
    content(),
    env.DB.prepare(
      "SELECT id,name,created,email,phone,interest,project,message,status FROM enquiries ORDER BY created DESC LIMIT 1000",
    ).all<Enquiry>(),
  ]);
  return { ...allowed, portfolio, messages: rows.results };
}

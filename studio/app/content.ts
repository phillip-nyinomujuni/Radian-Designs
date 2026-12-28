// Keep the editor's original array positions for previously saved portfolios.
export const fields = ["Architecture", "Civil Works", "Fashion"] as const;
export type Field = (typeof fields)[number];
export const publicFields = [
  "Fashion",
  "Architecture",
] as const satisfies readonly Field[];
export const isPublicField = (field: Field) =>
  publicFields.some((f) => f === field);
export const slug = (s: string) => s.toLowerCase().replace(/ /g, "-");
export const experiences = [
  "Project consultation",
  "Site enquiry",
  "Fitting request",
];
export type Project = {
  id: string;
  title: string;
  field: Field;
  kind: string;
  year: string;
  location: string;
  stage: string;
  story: string;
  detail: string;
  photos: string[];
  alt: string;
  published: boolean;
  sample: boolean;
};
export type Settings = {
  name: string;
  tagline?: string;
  about: string;
  place: string;
  email: string;
  whatsapp: string;
  instagram: string;
  slides: string[];
  studio: string;
  brands: string[];
  services: string[];
};
export type Portfolio = {
  settings: Settings;
  projects: Project[];
  rev: number;
};
export type Enquiry = {
  id: string;
  name: string;
  created: number;
  email: string;
  phone: string;
  interest: string;
  project: string;
  message: string;
  status: "new" | "read" | "archived";
};
export type Dashboard = {
  portfolio: Portfolio;
  messages: Enquiry[];
  editor?: string;
  owner: boolean;
  email: string;
};
export const asset = (s: string) => "/images/" + s + ".webp";
function sample(
  id: string,
  title: string,
  field: Field,
  kind: string,
  stage: string,
  story: string,
  detail: string,
  alt: string,
  ...photos: string[]
): Project {
  return {
    id,
    title,
    field,
    kind,
    stage,
    story,
    detail,
    alt,
    year: "",
    location: "",
    photos: photos.map(asset),
    published: isPublicField(field),
    sample: true,
  };
}
export const initial: Portfolio = {
  rev: 0,
  settings: {
    name: "Radian Designs",
    place: "",
    email: "",
    whatsapp: "",
    instagram: "",
    tagline: "Your Vision, Our Creativity.",
    about:
      "At Radian Designs, we turn your ideas into reality through creativity, quality and professionalism.",
    slides: [asset("campaign"), asset("residence")],
    studio: asset("designer"),
    brands: ["Architecture & Design", "", "Fashion & Design"],
    services: [
      [
        "Architectural drawings",
        "Building plans and designs",
        "3D building visualization",
        "Interior and exterior design concepts",
      ].join("\n"),
      "Walkways, access routes, drainage and outdoor spaces. Share the location, the site conditions and the problem you want to solve.",
      [
        "Clothing design and tailoring",
        "Custom-made outfits",
        "Cultural and traditional wear",
        "Fashion consultations",
      ].join("\n"),
    ],
  },
  projects: [
    sample(
      "courtyard-house",
      "Courtyard House",
      "Architecture",
      "Residential",
      "Concept design",
      "How do you keep a house open to the garden on a hot afternoon? Here, the upper floor reaches beyond the glass to shade a terrace that runs the length of the house.",
      "Inside, a timber screen filters the low sun. A broad stair faces the courtyard, so the garden stays in view on the way upstairs.",
      "A stone and timber house overlooking a planted courtyard.",
      "court",
      "interior",
    ),
    sample(
      "sienna",
      "Sienna",
      "Fashion",
      "Evening wear",
      "Made to measure",
      "A single fold lifts from the waist to frame one shoulder. The rest of the cloth falls into a full skirt, giving the wearer room for a long stride.",
      "Rust-coloured fabric catches the light along the ridges of the pleats. A fitted inner layer holds the shape at the waist.",
      "An asymmetric, pleated gown in burnt sienna.",
      "gown",
      "campaign",
    ),
    sample(
      "valley-crossing",
      "Valley Crossing",
      "Civil Works",
      "Pedestrian bridge",
      "Design study",
      "A walking route across a wooded valley follows a shallow arc. The design keeps the crossing open to views of the trees below.",
      "The warm tone of the metal balustrade picks up the colour of the soil at each end of the path.",
      "A gently curving pedestrian bridge over a wooded valley.",
      "bridge",
    ),
    sample(
      "screen-house",
      "Screen Pavilion",
      "Architecture",
      "Gallery",
      "Concept design",
      "A gallery wrapped in a perforated brick wall. From the street the building feels solid, but inside the screen casts a changing pattern across the floor.",
      "Varying the spacing between bricks allows glimpses of the garden from the entrance and softer light near the works on display.",
      "Warm sunlight on a perforated brick pavilion.",
      "pavilion",
    ),
    sample(
      "waters-edge",
      "Water’s Edge",
      "Civil Works",
      "Public space",
      "Design study",
      "The edge of a lakeside path becomes a place to sit. Wide steps follow the curve of the shoreline, leaving the upper route open for people passing through.",
      "Planted areas separate the paved path from the seating and soften the transition down to the lake.",
      "Steps and planted terraces alongside a lake.",
      "lake",
    ),
    sample(
      "ivory",
      "Ivory Tailoring",
      "Fashion",
      "Tailoring",
      "Made to measure",
      "The starting point for this suit was a wide lapel. Its sharp line carries through the jacket shoulders, balanced by a loose trouser leg.",
      "A warm ivory cloth keeps the focus on the cut. The length of the jacket and the break of the trouser can be adjusted at the fitting.",
      "An ivory double-breasted suit with a strong shoulder.",
      "suit",
    ),
  ],
};
export const samples = new Set([
  asset("materials"),
  asset("crossing"),
  ...initial.settings.slides,
  initial.settings.studio,
  ...initial.projects.flatMap((p) => p.photos),
]);
export function publicContent({
  rev,
  settings,
  projects,
}: Portfolio): Portfolio {
  // Older studio snapshots may still contain the bridge slide or published
  // Civil Works projects. Keep those out of the visitor-facing response.
  const slides = settings.slides.filter((url) => url !== asset("crossing"));
  const visible = (items: string[]) =>
    items.map((item, i) => (isPublicField(fields[i]) ? item : ""));
  return {
    rev,
    settings: {
      ...settings,
      slides: slides.length ? slides : initial.settings.slides,
      brands: visible(settings.brands),
      services: visible(settings.services),
    },
    projects: projects.filter((p) => p.published && isPublicField(p.field)),
  };
}
export const waLink = (number: string, text = "") =>
  "https://wa.me/" +
  number.replace(/\D/g, "") +
  (text ? "?text=" + encodeURIComponent(text) : "");

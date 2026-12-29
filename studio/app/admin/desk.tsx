"use client";
import { useState, useRef } from "react";
import {
  Plus,
  Upload,
  Trash2,
  Mail,
  Check,
  Pencil,
  ChevronUp,
  ChevronDown,
  Archive,
  RefreshCw,
  Phone,
  Image as ImageIcon,
} from "lucide-react";
import {
  type Dashboard,
  type Portfolio,
  type Project,
  type Field,
  type Enquiry,
  fields,
  isPublicField,
  samples,
  waLink,
} from "../content";
import { Mark, post } from "../ui";

type Save = (data: object, notice: string) => Promise<boolean>;
type FieldSetter = (s: string) => void;
const scrollTop = () => window.scrollTo({ top: 0, behavior: "instant" });
async function upload(file: File): Promise<string> {
  if (
    !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(
      file.type,
    ) ||
    file.size > 35000000
  )
    throw Error("Choose a JPG, PNG, AVIF or WebP photo under 35 MB.");
  const pic = await createImageBitmap(file).catch(() => {
    throw Error("This device could not open that photo. Try a JPG or PNG.");
  });
  const ratio = Math.min(1, 2300 / Math.max(pic.width, pic.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(pic.width * ratio));
  c.height = Math.max(1, Math.round(pic.height * ratio));
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(pic, 0, 0, c.width, c.height);
  pic.close();
  const blob = await new Promise<Blob>((ok, err) =>
    c.toBlob(
      (b) => (b ? ok(b) : err(Error("Try a smaller photo."))),
      "image/jpeg",
      0.88,
    ),
  );
  const response = await fetch("/api/upload", {
    method: "POST",
    body: blob,
    headers: { "X-Radian-Form": "1", "Content-Type": "image/jpeg" },
  });
  const result = (await response.json()) as { url: string; error?: string };
  if (!response.ok || !result.url)
    throw Error(result.error || "Could not upload this photo. Try again.");
  return result.url;
}
function Photos({
  name,
  images,
  set,
  limit,
  working,
  lock,
}: {
  name: string;
  images: string[];
  set: (arr: string[]) => void;
  limit: number;
  working: boolean;
  lock: (v: boolean) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [note, say] = useState("");
  const [error, show] = useState("");
  async function choose(list: File[]) {
    if (!list.length) return;
    if (list.length + (limit === 1 ? 0 : images.length) > limit) {
      show("Choose up to " + limit + " images in total.");
      return;
    }
    lock(true);
    show("");
    const results = limit === 1 ? [] : [...images];
    try {
      for (const [i, file] of list.entries()) {
        say("Uploading " + (i + 1) + " of " + list.length + "…");
        results.push(await upload(file));
      }
    } catch (e) {
      show((e as Error).message);
    } finally {
      if (results.length) set(results);
      lock(false);
      say("");
    }
  }
  return (
    <div className="photos">
      <div className="formLabel">{name}</div>
      {limit > 1 && (
        <p className="helper">
          Choose up to {limit} photos. The first is the cover.
        </p>
      )}
      <div className="photoList">
        {images.map((src, i) => (
          <div className="photoTile" key={src + i}>
            <img src={src} alt={"Photo " + (i + 1)} />
            {limit > 1 && (
              <div>
                {i === 0 ? (
                  <small>Cover</small>
                ) : (
                  <button
                    type="button"
                    disabled={working}
                    onClick={() =>
                      set([src, ...images.filter((_, j) => j !== i)])
                    }
                  >
                    Set cover
                  </button>
                )}
                <button
                  type="button"
                  disabled={working}
                  aria-label={"Remove photo " + (i + 1)}
                  onClick={() => set(images.filter((_, j) => j !== i))}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            )}
          </div>
        ))}
        {(limit === 1 || images.length < limit) && (
          <button
            type="button"
            className="addPhoto"
            disabled={working}
            onClick={() => picker.current?.click()}
          >
            <Upload size={20} />
            {note || (limit === 1 ? "Replace photo" : "Add photos")}
          </button>
        )}
      </div>
      <input
        ref={picker}
        type="file"
        hidden
        multiple={limit > 1}
        accept="image/jpeg,image/webp,image/png,image/avif"
        onChange={(e) => {
          choose(Array.from(e.currentTarget.files || []));
          e.currentTarget.value = "";
        }}
      />
      {error && (
        <p role="alert" className="warning">
          {error}
        </p>
      )}
    </div>
  );
}
function Input({
  label,
  value,
  set,
  max = 80,
  rows,
  required = false,
  example = "",
  type = "text",
}: {
  label: string;
  value: string;
  set: FieldSetter;
  max?: number;
  rows?: number;
  required?: boolean;
  example?: string;
  type?: string;
}) {
  const props = {
    value,
    required,
    maxLength: max,
    placeholder: example,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(e.target.value),
  };
  return (
    <label>
      {label}
      {rows ? (
        <textarea rows={rows} {...props} />
      ) : (
        <input type={type} {...props} />
      )}
    </label>
  );
}
function WorkForm({
  item,
  portfolio,
  save,
  cancel,
  busy,
}: {
  item: Project;
  portfolio: Portfolio;
  save: Save;
  cancel: () => void;
  busy: boolean;
}) {
  const [p, set] = useState(item);
  const [working, lock] = useState(false);
  const [err, error] = useState("");
  const isNew = !portfolio.projects.some((w) => w.id === p.id);
  const put = (k: keyof Project) => (v: string) =>
    set((prev) => ({ ...prev, [k]: v }));
  const fashion = p.field === "Fashion";
  const privateOnly = !isPublicField(p.field);
  async function persist(published: boolean) {
    if (!p.title.trim()) {
      error("Add a title first.");
      return;
    }
    if (published && !p.photos.length) {
      error("Add a cover photo to publish.");
      return;
    }
    const project = {
      ...p,
      published,
      sample: p.photos.some((s) => samples.has(s)),
    };
    const projects = isNew
      ? [project, ...portfolio.projects]
      : portfolio.projects.map((x) => (x.id === p.id ? project : x));
    if (
      await save(
        { action: "save", portfolio: { ...portfolio, projects } },
        published
          ? "Project published."
          : "Draft saved. Only studio editors can view it.",
      )
    )
      cancel();
  }
  return (
    <div className="panel">
      <h2>{isNew ? "New project" : "Edit project"}</h2>
      {p.sample && (
        <p className="helper">
          This example stays labelled “Sample” until you replace all the example
          images. Update the description to match your work.
        </p>
      )}
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          persist(!privateOnly);
        }}
      >
        <Input
          label="Project or collection name"
          value={p.title}
          required
          set={put("title")}
        />
        <div className="pair">
          <label>
            Business
            <select
              value={p.field}
              onChange={(e) => put("field")(e.target.value)}
            >
              {fields.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <Input
            label={fashion ? "Garment type" : "Project type"}
            value={p.kind}
            set={put("kind")}
            example={fashion ? "Bridal, suits…" : "Residential, bridge…"}
          />
        </div>
        {privateOnly && (
          <p className="helper">
            Civil Works is hidden from the website. This project stays in the
            dashboard.
          </p>
        )}
        <Photos
          name="Gallery"
          images={p.photos}
          set={(photos) => set((prev) => ({ ...prev, photos }))}
          limit={12}
          working={working}
          lock={lock}
        />
        <Input
          label="Cover description for screen readers"
          value={p.alt}
          set={put("alt")}
          max={250}
        />
        <div className="pair">
          <Input label="Year" value={p.year} set={put("year")} max={20} />
          <Input
            label={fashion ? "Availability" : "Project stage"}
            value={p.stage}
            set={put("stage")}
            example={fashion ? "Made to order" : "Completed"}
          />
        </div>
        <Input
          label="Location"
          value={p.location}
          set={put("location")}
          max={100}
        />
        <Input
          label="About the work"
          value={p.story}
          set={put("story")}
          rows={4}
          max={3500}
          example={
            fashion
              ? "Describe the inspiration, cut and fit."
              : "What was the brief? How did you respond?"
          }
        />
        <Input
          label={
            fashion
              ? "Fabric and finishing details"
              : "Materials, scope or results"
          }
          value={p.detail}
          set={put("detail")}
          rows={3}
          max={3500}
        />
        {err && (
          <p className="warning" role="alert">
            {err}
          </p>
        )}
        <div className="formActions">
          <button disabled={busy || working} className="pill black">
            {busy
              ? "Saving…"
              : privateOnly
                ? "Save privately"
                : item.published
                  ? "Save changes"
                  : "Publish project"}
          </button>
          {!privateOnly && (
            <button
              type="button"
              className="pill outline"
              disabled={busy || working}
              onClick={() => persist(false)}
            >
              {item.published ? "Move to drafts" : "Save draft"}
            </button>
          )}
          <button type="button" disabled={busy || working} onClick={cancel}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
function Profile({
  portfolio,
  save,
  busy,
}: {
  portfolio: Portfolio;
  save: Save;
  busy: boolean;
}) {
  const [s, set] = useState(portfolio.settings);
  const put = (k: keyof typeof s) => (v: string) =>
    set((prev) => ({ ...prev, [k]: v }));
  const [working, lock] = useState(false);
  const [err, error] = useState("");
  return (
    <div className="panel">
      <h2>Studio details</h2>
      <p className="helper">
        Edit the homepage, services and public contact links. Empty contact
        fields stay hidden.
      </p>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!s.slides.length) {
            error("Add at least one homepage image.");
            return;
          }
          if (
            s.whatsapp &&
            !/^\+?[1-9]\d{6,14}$/.test(s.whatsapp.replace(/[() -]/g, ""))
          ) {
            error(
              "Enter your WhatsApp number with country code, for example +256 followed by your number.",
            );
            return;
          }
          if (s.instagram && !/^@?[\w.]{1,30}$/.test(s.instagram)) {
            error("Enter an Instagram username instead of a URL.");
            return;
          }
          error("");
          await save(
            {
              action: "save",
              portfolio: {
                ...portfolio,
                settings: { ...s, instagram: s.instagram.replace(/^@/, "") },
              },
            },
            "Website updated.",
          );
        }}
      >
        <div className="pair">
          <Input
            label="Studio name"
            max={50}
            value={s.name}
            set={put("name")}
            required
          />
          <Input
            label="Location"
            max={100}
            value={s.place}
            set={put("place")}
          />
        </div>
        <Input
          label="Homepage tagline"
          max={65}
          value={s.tagline ?? ""}
          set={put("tagline")}
        />
        <Photos
          name="Homepage slideshow"
          limit={5}
          images={s.slides}
          set={(slides) => set((prev) => ({ ...prev, slides }))}
          working={working}
          lock={lock}
        />
        <Input
          label="Studio introduction"
          max={1200}
          rows={5}
          value={s.about}
          set={put("about")}
          required
        />
        <Photos
          name="Studio portrait or image"
          limit={1}
          images={[s.studio]}
          set={(photos) => put("studio")(photos[0])}
          working={working}
          lock={lock}
        />
        {fields.map(
          (f, i) =>
            isPublicField(f) && (
              <div key={f} className="brandForm">
                <Input
                  label={f + " heading (optional)"}
                  value={s.brands[i]}
                  max={60}
                  set={(v) =>
                    set((prev) => ({
                      ...prev,
                      brands: prev.brands.map((x, j) => (i === j ? v : x)),
                    }))
                  }
                />
                <Input
                  label={f + " services (one per line)"}
                  required
                  key={i}
                  rows={5}
                  value={s.services[i]}
                  max={650}
                  set={(v) =>
                    set((prev) => ({
                      ...prev,
                      services: prev.services.map((x, j) => (i === j ? v : x)),
                    }))
                  }
                />
              </div>
            ),
        )}
        <Input
          label="Business email"
          type="email"
          value={s.email}
          set={put("email")}
          max={240}
        />
        <div className="pair">
          <Input
            label="WhatsApp with country code"
            type="tel"
            value={s.whatsapp}
            set={put("whatsapp")}
            max={26}
            example="+256…"
          />
          <Input
            label="Instagram username"
            value={s.instagram}
            set={put("instagram")}
            max={31}
            example="@yourstudio"
          />
        </div>
        {err && (
          <p role="alert" className="warning">
            {err}
          </p>
        )}
        <div className="formActions">
          <button className="pill black" disabled={busy || working}>
            {busy ? "Saving…" : "Save studio details"}
          </button>
        </div>
      </form>
    </div>
  );
}
function Access({
  invitation,
  editor,
  save,
  busy,
}: {
  invitation: string;
  editor: string;
  save: Save;
  busy: boolean;
}) {
  const [email, set] = useState(editor);
  return (
    <div className="panel">
      <h2>Editor access</h2>
      <p>
        Give one trusted person permission to manage the portfolio, change the
        studio details and read or delete client enquiries.
      </p>
      <p>
        Enter the editor’s email to create a private setup code. A new code
        signs out the previous editor and replaces their access immediately.
        No email is sent.
      </p>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (
            confirm(
              "Allow " +
                email.trim() +
                " to manage the portfolio and inbox? This replaces the current editor.",
            )
          )
            save(
              { action: "editor", email: email.trim().toLowerCase() },
              "Editor saved.",
            );
        }}
      >
        <Input
          label="Editor email"
          type="email"
          required
          max={240}
          value={email}
          set={set}
        />
        <div className="formActions">
          <button className="pill black" disabled={busy}>
            {editor ? "Replace access and get code" : "Create editor code"}
          </button>
          {editor && (
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={() => {
                if (confirm("Remove studio editing access for " + editor + "?"))
                  save({ action: "editor", email: "" }, "Editor removed.");
              }}
            >
              Remove editor
            </button>
          )}
        </div>
      </form>
      {invitation && (
        <div className="studioCode" role="status">
          <strong>One-time code for {editor}</strong>
          <input
            aria-label="Editor setup code"
            readOnly
            value={invitation}
            onFocus={(e) => e.currentTarget.select()}
            onClick={(e) => e.currentTarget.select()}
          />
          <p>Copy this code now. It disappears when you leave this tab and expires in 48 hours. Share it privately with the editor. At {window.location.origin}/admin, they can choose “Set up with a code” and enter their email and this code to choose a password.</p>
        </div>
      )}
    </div>
  );
}
function Inbox({
  messages,
  save,
  busy,
  refresh,
}: {
  messages: Enquiry[];
  save: Save;
  busy: boolean;
  refresh: () => void;
}) {
  const [archive, show] = useState(false);
  const filtered = messages.filter(
    (m) => (m.status === "archived") === archive,
  );
  const status = (m: Enquiry, state: string) =>
    save({ action: "message", id: m.id, status: state }, "Enquiry updated.");
  return (
    <>
      <div className="deskTitle">
        <h2>{archive ? "Archive" : "Inbox"}</h2>
        <div className="tools">
          <button disabled={busy} onClick={refresh}>
            <RefreshCw />
            Refresh
          </button>
          <button onClick={() => show(!archive)}>
            {archive ? "Inbox" : "Archive"}
          </button>
        </div>
      </div>
      {!filtered.length && (
        <div className="quiet">
          {archive
            ? "No archived enquiries."
            : "New website enquiries will appear here."}
        </div>
      )}
      {filtered.map((m) => (
        <article className="message" key={m.id}>
          <div className="messageMeta">
            <strong>{m.name}</strong>{" "}
            {m.status === "new" && <span className="tag">New</span>}{" "}
            <span>
              {new Date(m.created).toLocaleString("en-GB", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Africa/Kampala",
              })}{" "}
              EAT
            </span>
          </div>
          <strong>{[m.interest, m.project].filter(Boolean).join(" · ")}</strong>
          <p>{m.message}</p>
          <div className="tools">
            {m.email && (
              <a href={"mailto:" + m.email}>
                <Mail />
                {m.email}
              </a>
            )}
            {m.phone && (
              <a href={"tel:" + m.phone}>
                <Phone />
                {m.phone}
              </a>
            )}
            {m.phone.startsWith("+") && (
              <a href={waLink(m.phone)} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
            )}
          </div>
          <div className="tools manage">
            {!archive && (
              <button
                disabled={busy}
                onClick={() => status(m, m.status === "read" ? "new" : "read")}
              >
                <Check />
                {m.status === "read" ? "Mark unread" : "Mark read"}
              </button>
            )}
            <button
              disabled={busy}
              onClick={() => status(m, archive ? "read" : "archived")}
            >
              <Archive />
              {archive ? "Restore" : "Archive"}
            </button>
            <button
              className="danger"
              disabled={busy}
              onClick={() => {
                if (confirm("Permanently delete this enquiry?"))
                  status(m, "delete");
              }}
            >
              <Trash2 />
              Delete
            </button>
          </div>
        </article>
      ))}
    </>
  );
}
function blank(): Project {
  return {
    id: crypto.randomUUID(),
    title: "",
    field: fields[0],
    kind: "",
    stage: "",
    alt: "",
    year: "",
    location: "",
    photos: [],
    story: "",
    detail: "",
    published: false,
    sample: false,
  };
}
export default function Desk({ data }: { data: Dashboard }) {
  const [invitation, setInvitation] = useState("");
  const [d, update] = useState(data),
    [tab, choose] = useState("Projects"),
    [editing, edit] = useState<Project | null>(null);
  const [busy, setBusy] = useState(false),
    [note, notify] = useState(""),
    [err, error] = useState("");
  const { portfolio, messages } = d;
  const { projects } = portfolio;
  const unread = messages.filter((m) => m.status === "new").length;
  const save: Save = async (payload, notice) => {
    setBusy(true);
    error("");
    notify("");
    try {
      const { invitation, ...result } = await post("studio", payload);
      setInvitation(invitation || "");
      update(result as Dashboard);
      notify(notice);
      return true;
    } catch (e) {
      error((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const store = (projects: Project[], msg = "Portfolio updated.") =>
    save({ action: "save", portfolio: { ...portfolio, projects } }, msg);
  async function refresh() {
    setBusy(true);
    notify("");
    error("");
    try {
      const res = await fetch("/api/studio", { cache: "no-store" });
      if (!res.ok) throw Error();
      update((await res.json()) as Dashboard);
    } catch {
      error("Could not refresh. Check your connection or sign in again.");
    } finally {
      setBusy(false);
    }
  }
  function change(t: string) {
    if (editing && !confirm("Leave this project without saving your changes?"))
      return;
    notify("");
    error("");
    edit(null);
    if (t !== tab) setInvitation("");
    choose(t);
    scrollTop();
    if (t === "Inbox") refresh();
  }
  function start(p: Project) {
    notify("");
    error("");
    edit(p);
    scrollTop();
  }
  function move(i: number, n: number) {
    const sorted = [...projects];
    sorted.splice(i + n, 0, sorted.splice(i, 1)[0]);
    store(sorted, "Project order saved.");
  }
  return (
    <div className="desk">
      <header className="deskHead">
        <div className="wrap">
          <a className="deskBrand" href="/">
            <Mark />
            {portfolio.settings.name}
          </a>
          <div className="tools">
            <a href="/" target="_blank" rel="noreferrer">
              View site
            </a>
            <button
              disabled={busy}
              onClick={async () => {
                if (editing && !confirm("Sign out without saving this project?")) return;
                setBusy(true);
                try {
                  await post("studio", { action: "logout" });
                  window.location.replace("/admin");
                } catch {
                  error("Could not sign out. Check your connection and try again.");
                  setBusy(false);
                }
              }}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <h1>Studio dashboard</h1>
        <p className="helper">
          {d.owner ? "Owner" : "Editor"} · {d.email}
        </p>
        <nav aria-label="Dashboard">
          {[
            "Projects",
            "Inbox",
            "Studio details",
            ...(d.owner ? ["Editor access"] : []),
          ].map((t) => (
            <button
              disabled={busy}
              key={t}
              aria-pressed={tab === t}
              onClick={() => change(t)}
            >
              {t}
              {t === "Inbox" && unread > 0 ? " (" + unread + ")" : ""}
            </button>
          ))}
        </nav>
        <div className="notices" aria-live="polite">
          {err ? <p className="warning">{err}</p> : note && <p>{note}</p>}
        </div>
        {tab === "Inbox" ? (
          <Inbox
            messages={messages}
            save={save}
            busy={busy}
            refresh={refresh}
          />
        ) : tab === "Studio details" ? (
          <Profile
            key={portfolio.rev}
            portfolio={portfolio}
            save={save}
            busy={busy}
          />
        ) : tab === "Editor access" ? (
          <Access
            key={d.editor}
            invitation={invitation}
            editor={d.editor || ""}
            save={save}
            busy={busy}
          />
        ) : editing ? (
          <WorkForm
            item={editing}
            portfolio={portfolio}
            save={save}
            busy={busy}
            cancel={() => {
              edit(null);
              error("");
              scrollTop();
            }}
          />
        ) : (
          <>
            <div className="deskTitle">
              <h2>Projects</h2>
              <button
                className="pill black"
                disabled={busy}
                onClick={() => start(blank())}
              >
                <Plus size={18} />
                Add project
              </button>
            </div>
            {!projects.length && (
              <div className="quiet">
                Add your first project to start the portfolio.
              </div>
            )}
            {projects.map((p, i) => (
              <article className="workRow" key={p.id}>
                {p.photos[0] ? <img alt="" src={p.photos[0]} /> : <ImageIcon />}
                <div className="workInfo">
                  <button disabled={busy} onClick={() => start(p)}>
                    {p.title}
                  </button>
                  <p>
                    {p.field} ·{" "}
                    {!isPublicField(p.field)
                      ? "Private"
                      : p.published
                        ? "Published"
                        : "Draft"}
                    {p.sample ? " · Sample" : ""}
                  </p>
                </div>
                <div className="tools">
                  <button
                    aria-label={"Move " + p.title + " earlier"}
                    disabled={busy || i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ChevronUp />
                  </button>
                  <button
                    aria-label={"Move " + p.title + " later"}
                    disabled={busy || i === projects.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ChevronDown />
                  </button>
                  <button disabled={busy} onClick={() => start(p)}>
                    <Pencil />
                    Edit
                  </button>
                  <button
                    className="danger"
                    aria-label={"Delete " + p.title}
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm("Delete “" + p.title + "” from the portfolio?")
                      )
                        store(
                          projects.filter((x) => x.id !== p.id),
                          "Project deleted.",
                        );
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              </article>
            ))}
            {projects.some((p) => p.sample) && (
              <div className="quiet">
                <p>
                  Replace the sample projects with your work. Edit the separate
                  homepage photos in Studio details.
                </p>
                <button
                  disabled={busy}
                  className="textLink danger"
                  onClick={() => {
                    if (
                      confirm(
                        "Remove all projects labelled Sample? This cannot be undone.",
                      )
                    )
                      store(
                        projects.filter((p) => !p.sample),
                        "Samples removed.",
                      );
                  }}
                >
                  Remove sample projects
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

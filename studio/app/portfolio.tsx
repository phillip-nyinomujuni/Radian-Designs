"use client";
import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  LayoutGrid,
  Check,
  Plus,
  House,
  Expand,
  Link as LinkIcon,
  Camera,
  MessageCircle,
  Mail,
} from "lucide-react";
import {
  type Project,
  type Settings,
  type Portfolio,
  type Field,
  asset,
  fields,
  publicFields,
  slug,
  waLink,
} from "./content";
import { Mark, Dialog, post } from "./ui";

type Contact = { interest: Field | "General"; project?: string };
type Open = (data: Contact) => void;
const nav = [
  ["home", "Home"],
  ["services", "Services"],
  ["work", "Our Work"],
  ["studio", "The Studio"],
];
const pad = (n: number) => String(n).padStart(2, "0");
function Header({
  detail,
  open,
  settings,
}: {
  detail: boolean;
  open: Open;
  settings: Settings;
}) {
  const [menu, setMenu] = useState(false);
  const [sticky, setSticky] = useState(false);
  const [active, setActive] = useState(detail ? "work" : "home");
  useEffect(() => {
    const update = () => {
      setSticky(window.scrollY > 40);
      if (detail) return;
      const current = nav
        .filter(
          ([id]) =>
            (document.getElementById(id)?.getBoundingClientRect().top ??
              Infinity) <
            window.innerHeight * 0.4,
        )
        .pop();
      setActive(current?.[0] || "home");
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("keydown", key);
    };
  }, [detail]);
  return (
    <header
      className={
        "mast" +
        (detail || sticky || menu ? " ink" : "") +
        (menu ? " opened" : "")
      }
    >
      <div className="wrap headInner">
        <a
          href="/#home"
          aria-label={settings.name + " home"}
          onClick={() => setMenu(false)}
        >
          <Mark />
        </a>
        <nav aria-label="Main navigation" id="navigation">
          {nav.map(([id, text]) => (
            <a
              key={id}
              className={active === id ? "current" : ""}
              onClick={() => setMenu(false)}
              href={"/#" + id}
            >
              {text}
            </a>
          ))}
        </nav>
        <button
          className="pill outline"
          onClick={() => {
            setMenu(false);
            open({ interest: "General" });
          }}
        >
          Get in touch
        </button>
        <button
          className="toggle"
          aria-label={menu ? "Close menu" : "Open menu"}
          aria-expanded={menu}
          aria-controls="navigation"
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </div>
      {menu && (
        <button
          className="scrim"
          aria-label="Dismiss menu"
          onClick={() => setMenu(false)}
        />
      )}
    </header>
  );
}
function Hero({ settings }: { settings: Settings }) {
  const { slides, name } = settings;
  const [at, change] = useState(0);
  const start = useRef(0);
  const step = (n: number) =>
    change((i) => (i + n + slides.length) % slides.length);
  return (
    <section
      className="hero"
      id="home"
      aria-label="Studio highlights"
      aria-roledescription="carousel"
      onTouchStart={(e) => {
        start.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - start.current;
        if (Math.abs(dx) > 70) step(dx < 0 ? 1 : -1);
      }}
    >
      <div className="heroVisual">
        {slides.map((s, i) => (
          <img
            alt=""
            fetchPriority={i === 0 ? "high" : "low"}
            className={"scene " + (at === i ? "visible" : "")}
            key={i}
            src={s}
            data-campaign={s === "/images/campaign.webp" || undefined}
          />
        ))}
      </div>
      <div className={"shade " + (at !== 0 ? "deeper" : "")} />
      <div className="wrap heroInner">
        <div className="heroText">
          <h1 className={name.length > 18 ? "longTitle" : ""}>{name}</h1>
          {settings.tagline && <p className="tagline">{settings.tagline}</p>}
          <div className="disciplines">
            {publicFields.map((f) => (
              <a href={"#" + slug(f)} key={f}>
                {f}
              </a>
            ))}
          </div>
          <a className="pill white explore" href="#work">
            <LayoutGrid size={17} strokeWidth={1.65} />
            Explore our work
          </a>
        </div>
        {slides.length > 1 && (
          <div className="heroBase">
            <div className="slideControls">
              <button
                className="circle"
                aria-label="Previous slide"
                onClick={() => step(-1)}
              >
                <ChevronLeft />
              </button>
              <button
                className="circle"
                aria-label="Next slide"
                onClick={() => step(1)}
              >
                <ChevronRight />
              </button>
              <div className="counter" aria-live="polite">
                <span>{pad(at + 1)}</span>
                <div className="track">
                  <div
                    style={{
                      width: 100 / slides.length + "%",
                      left: (100 * at) / slides.length + "%",
                    }}
                  />
                </div>
                {pad(slides.length)}
              </div>
            </div>
            <div className="thumbs">
              {slides.map((s, i) => (
                <button
                  key={i}
                  onClick={() => change(i)}
                  aria-label={"Show slide " + (i + 1)}
                  aria-current={at === i}
                >
                  <img src={s} alt="" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
function ServiceList({ text }: { text: string }) {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 1) return <p>{lines[0]}</p>;
  return (
    <ul className="serviceList">
      {lines.map((line, index) => (
        <li key={index}>
          <Check aria-hidden="true" size={16} strokeWidth={3} />
          {line}
        </li>
      ))}
    </ul>
  );
}

function Gallery({
  projects,
  settings,
  open,
}: {
  projects: Project[];
  settings: Settings;
  open: Open;
}) {
  const [filter, setFilter] = useState<Field | "All">("All");
  const [limit, setLimit] = useState(6);
  useEffect(() => {
    function hash() {
      const id = location.hash.slice(1),
        field = publicFields.find((f) => slug(f) === id);
      if (field || id === "work") {
        setFilter(field || "All");
        setLimit(6);
      }
      if (field) document.getElementById("work")?.scrollIntoView();
    }
    hash();
    window.addEventListener("hashchange", hash);
    return () => window.removeEventListener("hashchange", hash);
  }, []);
  const shown = projects.filter((p) => filter === "All" || p.field === filter);
  return (
    <section id="work" className="wrap block">
      {publicFields.map((f) => (
        <span id={slug(f)} key={f} className="anchor" />
      ))}
      <div className="sectionTitle">
        <h2>Selected work</h2>
        <div className="filters" aria-label="Filter projects">
          {(["All", ...publicFields] as const).map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => {
                setFilter(f);
                setLimit(6);
                history.replaceState(
                  null,
                  "#",
                  f === "All" ? "#work" : "#" + slug(f),
                );
              }}
            >
              {f === "All" ? (
                <>
                  All<span className="allExtra"> work</span>
                </>
              ) : (
                f
              )}
            </button>
          ))}
        </div>
      </div>
      {filter !== "All" && (
        <div className="business">
          <div>
            {settings.brands[fields.indexOf(filter)] && (
              <h3>{settings.brands[fields.indexOf(filter)]}</h3>
            )}
            <ServiceList text={settings.services[fields.indexOf(filter)]} />
          </div>
          {shown.length > 0 && (
            <button
              className="pill outline"
              onClick={() => open({ interest: filter })}
            >
              {filter === "Fashion" ? "Request a fitting" : "Discuss a project"}
            </button>
          )}
        </div>
      )}
      {shown.some((p) => p.sample) && (
        <p className="sampleNote">
          Projects marked “Sample” are illustrative concepts.
        </p>
      )}
      {shown.length === 0 ? (
        <div className="empty">
          <p>New work is on the way. Tell us what you have in mind.</p>
          <button
            className="pill black"
            onClick={() =>
              open({ interest: filter === "All" ? "General" : filter })
            }
          >
            Get in touch
          </button>
        </div>
      ) : (
        <div className="gallery">
          {shown.slice(0, limit).map((p) => (
            <a className="project" key={p.id} href={"/work/" + p.id}>
              <div className="cover">
                <img loading="lazy" src={p.photos[0]} alt={p.alt || p.title} />
                {p.sample && <span>Sample</span>}
              </div>
              <div className="caption">
                <div>
                  <h3>{p.title}</h3>
                  <p>{[p.field, p.kind].filter(Boolean).join(" · ")}</p>
                </div>
                <Plus strokeWidth={1.3} />
              </div>
            </a>
          ))}
        </div>
      )}
      {limit < shown.length && (
        <button
          className="pill outline more"
          onClick={() => setLimit((n) => n + 6)}
        >
          Show more work
        </button>
      )}
    </section>
  );
}
function ServiceIcon({ field }: { field: Field }) {
  if (field === "Architecture")
    return <House aria-hidden="true" strokeWidth={1.5} />;
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M18 3v3m-4-1-4 2 4 9-8 14q12 4 24 0l-8-14 4-9-4-2q-4 5-8 0Z" />
      <path d="M14 16h8m-6 3-3 12m7-12 3 12" />
    </svg>
  );
}

function Services({ settings, open }: { settings: Settings; open: Open }) {
  return (
    <section id="services" aria-label="Services">
      <div className="wrap offerings">
        {publicFields.map((field) => {
          const index = fields.indexOf(field);
          return (
            <article key={field}>
              <h2>
                <span className="serviceIcon">
                  <ServiceIcon field={field} />
                </span>
                {settings.brands[index] || field}
              </h2>
              <ServiceList text={settings.services[index]} />
              <div className="offerActions">
                <button
                  className="pill black"
                  onClick={() => open({ interest: field })}
                >
                  {field === "Fashion"
                    ? "Request a fitting"
                    : "Discuss a project"}
                </button>
                <a
                  className="textLink"
                  href={"#" + slug(field)}
                  aria-label={"View " + field + " work"}
                >
                  View work
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
function ContactLinks({ s, interest }: { s: Settings; interest?: string }) {
  return (
    <div className="channels">
      {s.whatsapp && (
        <a
          href={waLink(
            s.whatsapp,
            interest
              ? "Hello " + s.name + ", I’d like to ask about " + interest + "."
              : "",
          )}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle size={18} />
          WhatsApp
        </a>
      )}
      {s.email && (
        <a href={"mailto:" + s.email}>
          <Mail size={18} />
          {s.email}
        </a>
      )}
      {s.instagram && (
        <a
          href={"https://www.instagram.com/" + s.instagram + "/"}
          target="_blank"
          rel="noreferrer"
        >
          <Camera size={18} />
          Instagram
        </a>
      )}
    </div>
  );
}
function Enquire({
  info,
  settings,
  close,
}: {
  info: Contact;
  settings: Settings;
  close: () => void;
}) {
  const [selected, setSelected] = useState<string>(info.interest);
  const [busy, setBusy] = useState(false),
    [done, setDone] = useState(false),
    [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const payload = Object.fromEntries(
      [...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v).trim()]),
    );
    if (!payload.email && !payload.phone) {
      setError(
        "Enter your email address or phone number so the studio can reply.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      await post("enquiries", { ...payload, project: info.project || "" });
      setDone(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title="Get in touch" close={close}>
      {done ? (
        <div className="success" role="status">
          <Check size={40} />
          <h2>Enquiry sent</h2>
          <p>
            Thank you for choosing {settings.name}. Your message is in the
            studio inbox. We’ll reply using the contact details you shared.
          </p>
          <button className="pill black" onClick={close}>
            Done
          </button>
        </div>
      ) : (
        <>
          <h2>Get in touch</h2>
          <p className="intro">
            {info.project
              ? "About " + info.project
              : "Tell us what you’re planning."}
          </p>
          <form className="form" onSubmit={submit}>
            <label>
              Your name
              <input required name="name" autoComplete="name" maxLength={100} />
            </label>
            <label>
              I'm interested in
              <select
                name="interest"
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                {[...publicFields, "General"].map((f) => (
                  <option value={f} key={f}>
                    {f === "General" ? "General enquiry" : f}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <p className="helper">
                Provide an email address or a phone number for a reply.
              </p>
              <div className="pair">
                <label>
                  Email
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    maxLength={240}
                  />
                </label>
                <label>
                  Phone
                  <input
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={26}
                  />
                </label>
              </div>
            </div>
            <label>
              {selected === "Fashion"
                ? "Fitting or outfit details"
                : "Your message"}
              <textarea
                required
                minLength={2}
                maxLength={3000}
                name="message"
                rows={4}
                placeholder={
                  selected === "Fashion"
                    ? "Tell us about the occasion and your preferred fitting date…"
                    : selected === "General"
                      ? "How can we help?"
                      : "Tell us about your site, location and timeline…"
                }
              />
            </label>
            <input hidden tabIndex={-1} name="website" autoComplete="off" />
            {error && (
              <p className="warning" role="alert">
                {error}
              </p>
            )}
            <button className="pill black" disabled={busy}>
              {busy
                ? "Sending…"
                : selected === "Fashion"
                  ? "Send fashion enquiry"
                  : "Send enquiry"}
            </button>
          </form>
          <ContactLinks s={settings} interest={info.project || selected} />
        </>
      )}
    </Dialog>
  );
}
function Detail({ p, open, next }: { p: Project; open: Open; next?: Project }) {
  const [at, setAt] = useState(0),
    [zoom, setZoom] = useState(false),
    [copied, setCopied] = useState("");
  const total = p.photos.length;
  const step = (n: number) => setAt((prev) => (prev + n + total) % total);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (zoom && e.key === "ArrowRight") step(1);
      if (zoom && e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [zoom, total]);
  const controls = total > 1 && (
    <div className="slideControls">
      <button
        aria-label="Previous photo"
        className="circle"
        onClick={() => step(-1)}
      >
        <ChevronLeft />
      </button>
      <span>
        {at + 1} / {total}
      </span>
      <button
        aria-label="Next photo"
        className="circle"
        onClick={() => step(1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
  return (
    <section className="wrap projectDetail">
      <div className="crumbs">
        <a href="/#work">Our Work</a>
        <span>/</span>
        <a href={"/#" + slug(p.field)}>{p.field}</a>
      </div>
      <div className="detailgrid">
        <div className="photoGroup">
          <button
            className="bigPhoto"
            aria-label="Enlarge photo"
            onClick={() => setZoom(true)}
          >
            <img
              alt={at === 0 ? p.alt || p.title : p.title + " " + (at + 1)}
              src={p.photos[at]}
            />
            <Expand size={24} />
          </button>
          {total > 1 && (
            <div className="previews">
              {p.photos.map((src, i) => (
                <button
                  key={i}
                  aria-label={"Photo " + (i + 1)}
                  aria-pressed={i === at}
                  onClick={() => setAt(i)}
                >
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="story">
          {p.sample && (
            <p className="sampleNote">Sample concept · AI-generated imagery</p>
          )}
          <h1>{p.title}</h1>
          <dl>
            {[
              [p.field === "Fashion" ? "Category" : "Project type", p.kind],
              ["Location", p.location],
              ["Year", p.year],
              [p.field === "Fashion" ? "Availability" : "Stage", p.stage],
            ].map(
              ([k, v]) =>
                v && (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ),
            )}
          </dl>
          {p.story && <p>{p.story}</p>}
          {p.detail && <p>{p.detail}</p>}
          <div className="actions">
            <button
              className="pill black"
              onClick={() => open({ interest: p.field, project: p.title })}
            >
              {p.field === "Fashion"
                ? "Request a fitting"
                : "Discuss a similar project"}
            </button>
            <button
              className="circle"
              title="Copy link"
              aria-label="Copy project link"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(location.href);
                  setCopied("Link copied");
                } catch {
                  setCopied(location.href);
                }
              }}
            >
              <LinkIcon size={18} />
            </button>
          </div>
          {copied && <small role="status">{copied}</small>}
        </div>
      </div>
      {next && (
        <a href={"/work/" + next.id} className="nextProject">
          <img src={next.photos[0]} alt="" />
          <div>
            Next in {p.field}
            <h3>{next.title}</h3>
          </div>
        </a>
      )}
      {zoom && (
        <Dialog title={p.title} close={() => setZoom(false)} wide>
          <img src={p.photos[at]} alt={p.title} />
          {controls}
        </Dialog>
      )}
    </section>
  );
}
export default function PortfolioSite({
  portfolio,
  projectId,
}: {
  portfolio: Portfolio;
  projectId?: string;
}) {
  const { settings: s, projects } = portfolio;
  const [contact, open] = useState<Contact | null>(null);
  const p = projects.find((p) => p.id === projectId);
  const others = projects.filter((x) => x.field === p?.field);
  const next =
    p && others.length > 1
      ? others[(others.indexOf(p) + 1) % others.length]
      : undefined;
  return (
    <>
      <Header detail={!!p} open={open} settings={s} />
      <main>
        {p ? (
          <Detail p={p} next={next} open={open} />
        ) : (
          <>
            <Hero settings={s} />
            <Services settings={s} open={open} />
            <Gallery projects={projects} settings={s} open={open} />
            <section id="studio">
              <div className="wrap studioInner">
                <div className="studioCopy">
                  <Mark />
                  <h2>
                    {s.studio === asset("designer")
                      ? "Meet the designer"
                      : "The studio"}
                  </h2>
                  {s.place && <p className="location">{s.place}</p>}
                  <p className="statement">{s.about}</p>
                  <button
                    className="pill black"
                    onClick={() => open({ interest: "General" })}
                  >
                    Get in touch
                  </button>
                </div>
                <figure className="studioPhoto">
                  <img
                    src={s.studio}
                    loading="lazy"
                    alt={
                      s.studio === asset("designer")
                        ? "The designer at " +
                          s.name +
                          " wearing a safety helmet and holding rolled building plans"
                        : "The studio at " + s.name
                    }
                  />
                </figure>
              </div>
            </section>
          </>
        )}
      </main>
      <footer>
        <div className="wrap">
          <div className="footTop">
            <a href="/#home">
              <Mark />
              {s.name}
            </a>
            <ContactLinks s={s} />
          </div>
          <div className="footBase">
            <span>
              © {new Date().getFullYear()} {s.name}
            </span>
            <a href="/#home">Back to top ↑</a>
          </div>
        </div>
      </footer>
      {contact && (
        <Enquire info={contact} settings={s} close={() => open(null)} />
      )}
    </>
  );
}

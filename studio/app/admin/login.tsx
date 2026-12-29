"use client";
import { useState } from "react";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Mark, post } from "../ui";

export default function Login() {
  const [setup, setSetup] = useState(false);
  const [visible, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");

  return (
    <main className="studioLogin">
      <div className="loginPanel">
        <a href="/" className="loginBrand"><Mark /> Radian Designs</a>
        <h1>{setup ? "Set your password" : "Studio sign in"}</h1>
        <p className="helper">
          {setup
            ? "Use the one-time code from your invitation. Choose a password with at least 12 characters."
            : "Manage your portfolio and client enquiries."}
        </p>
        <form
          className="form"
          method="post"
          action="/api/studio"
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            const fields = new FormData(event.currentTarget);
            if (setup && fields.get("password") !== fields.get("repeat")) {
              report("The passwords don’t match. Please check both fields.");
              return;
            }
            setBusy(true);
            report("");
            try {
              await post("studio", {
                action: setup ? "setup" : "login",
                login: fields.get("login"),
                password: fields.get("password"),
                code: fields.get("code"),
              });
              window.location.replace("/admin");
            } catch (e) {
              report((e as Error).message);
              setBusy(false);
            }
          }}
        >
          <label>
            Username or email
            <input name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={240} />
          </label>
          {setup && (
            <label>
              One-time code
              <input name="code" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} required maxLength={64} />
            </label>
          )}
          <div className="loginPassword">
            <label htmlFor="studio-password">{setup ? "New password" : "Password"}</label>
            <input
              key={String(setup)}
              id="studio-password"
              name="password"
              type={visible ? "text" : "password"}
              autoComplete={setup ? "new-password" : "current-password"}
              required
              minLength={setup ? 12 : undefined}
              maxLength={256}
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => show(!visible)}
            >
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          {setup && (
            <label>
              Confirm new password
              <input name="repeat" type={visible ? "text" : "password"} autoComplete="new-password" required minLength={12} maxLength={256} />
            </label>
          )}
          {error && <p role="alert" className="warning">{error}</p>}
          <button className="pill black" disabled={busy}>
            {busy ? "Please wait…" : setup ? "Set password and sign in" : "Sign in"}
          </button>
          <button
            type="button"
            className="loginSwitch"
            disabled={busy}
            onClick={() => {
              setSetup(!setup);
              show(false);
              report("");
            }}
          >
            {setup ? "Back to sign in" : "Set up with a code"}
          </button>
        </form>
        <a className="loginBack" href="/"><ArrowLeft size={16} /> Back to portfolio</a>
      </div>
    </main>
  );
}

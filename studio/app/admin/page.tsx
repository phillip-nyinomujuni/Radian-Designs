import { access, dashboard } from "../store";
import {
  chatGPTSignInPath,
  chatGPTSignOutPath,
  getChatGPTUser,
} from "../chatgpt-auth";
import { Mark } from "../ui";
import Desk from "./desk";
import "./studio.css";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Studio dashboard",
  robots: { index: false, follow: false },
};
export default async function Admin() {
  const user = await getChatGPTUser();
  const allowed = await access();
  const logout = chatGPTSignOutPath("/admin");
  if (!allowed)
    return (
      <main className="statusPage">
        <a href="/">
          <Mark />
        </a>
        <h1 style={{ marginTop: 40 }}>Studio login</h1>
        <p>
          {user
            ? "This account does not have studio access. Ask the site owner to add your sign-in email under Editor access."
            : "Sign in with the account linked to the studio to manage work and client enquiries."}
        </p>
        <a
          target="_top"
          href={user ? logout : chatGPTSignInPath("/admin")}
          className="pill black"
        >
          {user ? "Sign out" : "Sign in with ChatGPT"}
        </a>
        <p>
          <a className="textLink" href="/">
            View website
          </a>
        </p>
      </main>
    );
  return <Desk data={await dashboard(allowed)} logout={logout} />;
}

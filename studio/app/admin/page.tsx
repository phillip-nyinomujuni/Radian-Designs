import { access, dashboard } from "../store";
import Desk from "./desk";
import Login from "./login";
import "./studio.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Studio dashboard · Radian Designs",
  robots: { index: false, follow: false },
};

export default async function Admin() {
  const allowed = await access();
  return allowed ? <Desk data={await dashboard(allowed)} /> : <Login />;
}

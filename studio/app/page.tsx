import { content } from "./store";
import { publicContent } from "./content";
import PortfolioSite from "./portfolio";
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const { settings } = publicContent(await content());
  return {
    title: settings.name + " — Fashion & Architecture",
    description: settings.about.slice(0, 160),
    openGraph: {
      title: settings.name,
      description: settings.about.slice(0, 160),
      images: [settings.slides[0]],
    },
  };
}
export default async function Home() {
  const portfolio = publicContent(await content());
  return <PortfolioSite portfolio={portfolio} />;
}

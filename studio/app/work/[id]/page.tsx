import { notFound } from "next/navigation";
import { content } from "../../store";
import { publicContent } from "../../content";
import PortfolioSite from "../../portfolio";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const { projects, settings } = publicContent(await content());
  const p = projects.find((p) => p.id === id);
  if (!p) return { title: "Project unavailable", robots: { index: false } };
  return {
    title: p.title + " — " + settings.name,
    description: p.story.slice(0, 160),
    robots: { index: !p.sample },
    openGraph: {
      title: p.title,
      description: p.story.slice(0, 160),
      images: [p.photos[0]],
    },
  };
}
export default async function Page({ params }: Props) {
  const { id } = await params;
  const portfolio = publicContent(await content());
  if (!portfolio.projects.some((p) => p.id === id)) notFound();
  return <PortfolioSite portfolio={portfolio} projectId={id} />;
}

import { notFound } from "next/navigation";
import { resolvePageKey } from "@/lib/routes";
import { PageRenderer } from "@/views/PageRenderer";

interface SlugPageProps {
  params: Promise<{ slug: string[] }>;
}

export default async function SlugPage({ params }: SlugPageProps) {
  const { slug } = await params;
  const path = `/${slug.join("/")}`;
  const pageKey = resolvePageKey(path);
  if (!pageKey) notFound();
  return <PageRenderer pageKey={pageKey} />;
}

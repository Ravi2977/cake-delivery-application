import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getSettings, getStaticPage } from "@/server/queries";
import { fixHtmlMedia } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, seoMetadata } from "@/lib/seo";

type Props = PageProps<"/p/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [page, settings] = await Promise.all([getStaticPage(slug), getSettings()]);
  if (!page) return { title: "Page not found" };
  return seoMetadata(page.seo, { title: page.title, path: `/p/${page.slug}`, siteName: settings.general.siteName });
}

async function Content({ params }: Pick<Props, "params">) {
  const { slug } = await params;
  const page = await getStaticPage(slug);
  if (!page) notFound();
  return (
    <>
      <JsonLd data={breadcrumbSchema([{ name: "Home", path: "/" }, { name: page.title, path: `/p/${page.slug}` }])} custom={page.seo?.schema} />
      <PageHeader title={page.title} crumbs={[{ label: page.title }]} />
      {/* Written by the shop owner in Admin > Content > Pages (trusted content). */}
      <div className="container-page prose-bakery max-w-3xl py-8 text-lg md:py-12" dangerouslySetInnerHTML={{ __html: fixHtmlMedia(page.content) }} />
    </>
  );
}

/** Content pages managed in the admin panel: About, Terms, Privacy, Refund policy ... */
export default function StaticPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="container-page max-w-3xl space-y-4 py-10"><div className="skeleton h-14" /><div className="skeleton h-72" /></div>}>
      <Content params={params} />
    </Suspense>
  );
}

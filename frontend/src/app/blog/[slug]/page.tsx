import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, CalendarDays, UserRound } from "lucide-react";
import { getBlog, getSettings } from "@/server/queries";
import { fixHtmlMedia, formatDate, mediaUrl } from "@/lib/utils";
import { SmartImage } from "@/components/ui/SmartImage";
import { BlogCard } from "@/components/home/sections";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, seoMetadata, siteUrl } from "@/lib/seo";

type Props = PageProps<"/blog/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [data, settings] = await Promise.all([getBlog(slug), getSettings()]);
  if (!data) return { title: "Post not found" };
  const { blog } = data;
  return seoMetadata(blog.seo, {
    title: blog.title,
    description: blog.excerpt,
    image: blog.coverImage,
    path: `/blog/${blog.slug}`,
    siteName: settings.general.siteName,
    type: "article",
    publishedTime: blog.publishedAt,
    modifiedTime: blog.updatedAt,
    authors: blog.author ? [blog.author] : undefined,
  });
}

async function Post({ params }: Pick<Props, "params">) {
  const { slug } = await params;
  const [data, settings] = await Promise.all([getBlog(slug), getSettings()]);
  if (!data) notFound();
  const { blog, recent } = data;

  // Article schema lets Google show the post with its image, date and author.
  const url = siteUrl(`/blog/${blog.slug}`);
  const image = mediaUrl(blog.seo?.ogImage || blog.coverImage);
  const logo = mediaUrl(settings.general.logo);
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: blog.seo?.title || blog.title,
      description: blog.seo?.description || blog.excerpt,
      ...(image ? { image: [image] } : {}),
      datePublished: blog.publishedAt,
      dateModified: blog.updatedAt || blog.publishedAt,
      author: { "@type": "Person", name: blog.author || settings.general.siteName },
      publisher: { "@type": "Organization", name: settings.general.siteName, ...(logo ? { logo: { "@type": "ImageObject", url: logo } } : {}) },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      url,
      ...(blog.seo?.keywords?.length || blog.tags?.length ? { keywords: (blog.seo?.keywords?.length ? blog.seo.keywords : blog.tags!).join(", ") } : {}),
    },
    breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Blog", path: "/blog" },
      { name: blog.title, path: `/blog/${blog.slug}` },
    ]),
  ];

  return (
    <article className="container-page py-6 md:py-10">
      <JsonLd data={jsonLd} custom={blog.seo?.schema} />
      <div className="mx-auto max-w-3xl">
        <Link href="/blog" className="mb-5 inline-flex items-center gap-1.5 font-semibold text-muted hover:text-primary"><ArrowLeft className="size-4" /> All posts</Link>
        <div className="mb-3 flex flex-wrap gap-2">
          {(blog.tags ?? []).map((tag) => <span key={tag} className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold tracking-wide text-primary uppercase">{tag}</span>)}
        </div>
        <h1 className="text-3xl font-semibold text-balance md:text-5xl">{blog.title}</h1>
        <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-muted">
          <span className="flex items-center gap-1.5"><UserRound className="size-4" /> {blog.author}</span>
          <span className="flex items-center gap-1.5"><CalendarDays className="size-4" /> {formatDate(blog.publishedAt)}</span>
        </p>
      </div>

      {blog.coverImage && (
        <div className="mx-auto mt-7 max-w-4xl overflow-hidden rounded-[2rem] shadow-soft">
          <SmartImage src={blog.coverImage} alt={blog.title} className="aspect-[16/9] w-full object-cover" priority />
        </div>
      )}

      {/* Written by the shop owner in the admin panel (trusted content). */}
      <div className="prose-bakery mx-auto mt-8 max-w-3xl text-lg" dangerouslySetInnerHTML={{ __html: fixHtmlMedia(blog.content) }} />

      {recent.length > 0 && (
        <section className="mx-auto mt-14 max-w-5xl border-t border-line pt-10">
          <h2 className="mb-6 text-2xl font-semibold md:text-3xl">Keep reading</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((post) => <BlogCard key={post._id} post={{ ...post, author: post.author || blog.author }} />)}
          </div>
        </section>
      )}
    </article>
  );
}

export default function BlogPostPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="container-page mx-auto max-w-3xl space-y-4 py-10"><div className="skeleton h-12" /><div className="skeleton aspect-[16/9]" /><div className="skeleton h-64" /></div>}>
      <Post params={params} />
    </Suspense>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getBlogs } from "@/server/queries";
import { PageHeader } from "@/components/ui/PageHeader";
import { Reveal } from "@/components/ui/Reveal";
import { BlogCard } from "@/components/home/sections";

export const metadata: Metadata = { title: "Blog", description: "Baking tips, stories from our kitchen and ideas for your next celebration." };

async function BlogList({ searchParams }: Pick<PageProps<"/blog">, "searchParams">) {
  const params = await searchParams;
  const page = Math.max(1, Number(Array.isArray(params.page) ? params.page[0] : params.page) || 1);
  const { data: posts, meta } = await getBlogs(page);

  if (!posts.length) return <p className="card mx-auto max-w-md p-10 text-center text-muted">No posts yet. Check back soon!</p>;

  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post, i) => (
          <Reveal key={post._id} delay={(i % 3) * 0.08}>
            <BlogCard post={post} />
          </Reveal>
        ))}
      </div>
      {meta && meta.pages > 1 && (
        <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Pages">
          {page > 1 && <Link href={`/blog?page=${page - 1}`} className="btn btn-outline btn-sm">Newer posts</Link>}
          <span className="text-sm font-semibold text-muted">Page {page} of {meta.pages}</span>
          {page < meta.pages && <Link href={`/blog?page=${page + 1}`} className="btn btn-outline btn-sm">Older posts</Link>}
        </nav>
      )}
    </>
  );
}

export default function BlogPage({ searchParams }: PageProps<"/blog">) {
  return (
    <>
      <PageHeader title="From our kitchen" subtitle="Tips, stories and ideas for your next celebration." crumbs={[{ label: "Blog" }]} />
      <div className="container-page py-8 md:py-12">
        <Suspense fallback={<div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_v, i) => <div key={i} className="skeleton aspect-[4/5]" />)}</div>}>
          <BlogList searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

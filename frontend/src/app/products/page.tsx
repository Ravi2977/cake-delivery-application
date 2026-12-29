import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, SearchX, X } from "lucide-react";
import { getCategories, getProducts, getSettings } from "@/server/queries";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProductCard } from "@/components/product/ProductCard";
import { SortSelect } from "@/components/product/SortSelect";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, seoMetadata } from "@/lib/seo";
import type { ProductFilters } from "@/types";

type SearchParams = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) || "";

const SHOP_DESCRIPTION = "Handmade cakes, cupcakes, cookies, biscuits, namkeen, mixtures and fresh breads - order online.";

/** A category page uses that category's SEO details; search results are kept out of Google. */
export async function generateMetadata({ searchParams }: PageProps<"/products">): Promise<Metadata> {
  const params = await searchParams;
  const [categories, settings] = await Promise.all([getCategories(), getSettings()]);
  const category = categories.find((c) => c.slug === one(params.category));
  const siteName = settings.general.siteName;

  if (one(params.search)) return { title: `Results for "${one(params.search).slice(0, 60)}"`, robots: { index: false, follow: true } };
  if (category) {
    return seoMetadata(category.seo, { title: category.name, description: category.description || SHOP_DESCRIPTION, image: category.image, path: `/products?category=${category.slug}`, siteName });
  }
  return seoMetadata(undefined, { title: "Shop", description: SHOP_DESCRIPTION, path: "/products", siteName });
}

function GridSkeleton() {
  return (
    <div className="container-page py-8">
      <div className="mb-6 flex gap-2 overflow-hidden">
        {Array.from({ length: 5 }, (_v, i) => (
          <div key={i} className="skeleton h-9 w-28 shrink-0 !rounded-full" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_v, i) => (
          <div key={i} className="skeleton aspect-[3/4]" />
        ))}
      </div>
    </div>
  );
}

async function ProductListing({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const query = {
    category: one(params.category),
    search: one(params.search).slice(0, 60),
    dietary: one(params.dietary) === "eggless" ? "eggless" : "",
    sort: one(params.sort),
  };
  const page = Math.max(1, Number(one(params.page)) || 1);

  const filters: ProductFilters = {
    category: query.category || undefined,
    search: query.search || undefined,
    dietary: query.dietary ? "eggless" : undefined,
    sort: (query.sort as ProductFilters["sort"]) || undefined,
    page,
    limit: 12,
  };
  const [categories, { data: products, meta }] = await Promise.all([getCategories(), getProducts(filters)]);
  const shopCategories = categories.filter((c) => c.showOnHome !== false);
  const active = shopCategories.find((c) => c.slug === query.category);
  const seoCategory = categories.find((c) => c.slug === query.category);

  /** Link to this page with some filters changed; empty values are dropped. */
  const href = (changes: Record<string, string | number>) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...query, ...changes })) if (value) next.set(key, String(value));
    return `/products${next.size ? `?${next}` : ""}`;
  };
  const cleanQuery = Object.fromEntries(Object.entries(query).filter(([, v]) => v));

  return (
    <>
      {seoCategory && !query.search && (
        <JsonLd
          data={breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Shop", path: "/products" },
            { name: seoCategory.name, path: `/products?category=${seoCategory.slug}` },
          ])}
          custom={seoCategory.seo?.schema}
        />
      )}
      <PageHeader
        title={query.search ? `Results for "${query.search}"` : active?.name || "All products"}
        subtitle={active?.description || (query.search ? undefined : "Everything is handmade in small batches and baked fresh.")}
        crumbs={active ? [{ label: "Shop", href: "/products" }, { label: active.name }] : [{ label: "Shop" }]}
      />

      <div className="container-page py-6 md:py-8">
        {/* Category chips */}
        <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:px-0">
          <Link href={href({ category: "", page: "" })} className={`chip ${!query.category ? "chip-active" : ""}`}>
            All
          </Link>
          {shopCategories.map((c) => (
            <Link key={c._id} href={href({ category: c.slug, page: "" })} className={`chip ${query.category === c.slug ? "chip-active" : ""}`}>
              {c.name}
            </Link>
          ))}
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={href({ dietary: query.dietary ? "" : "eggless", page: "" })} className={`chip ${query.dietary ? "!border-veg !bg-veg/10 !text-veg" : ""}`} aria-pressed={Boolean(query.dietary)}>
              <span className="grid size-4 place-items-center rounded-[4px] border-2 border-veg bg-white">
                <span className="size-1.5 rounded-full bg-veg" />
              </span>
              Eggless only
            </Link>
            {query.search && (
              <Link href={href({ search: "", page: "" })} className="chip">
                &ldquo;{query.search}&rdquo; <X className="size-3.5" />
              </Link>
            )}
            <span className="text-sm text-muted">
              {meta?.total ?? products.length} {meta?.total === 1 ? "item" : "items"}
            </span>
          </div>
          <SortSelect value={query.sort || "popular"} query={cleanQuery} />
        </div>

        {products.length === 0 ? (
          <div className="card mx-auto flex max-w-md flex-col items-center gap-3 p-10 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary">
              <SearchX className="size-8" />
            </span>
            <h2 className="text-2xl font-semibold">Nothing found</h2>
            <p className="text-muted">Try a different search or remove a filter.</p>
            <Link href="/products" className="btn btn-primary mt-2">
              See all products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}

        {meta && meta.pages > 1 && (
          <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Pages">
            {page > 1 ? (
              <Link href={href({ page: page - 1 })} className="btn btn-outline btn-sm">
                <ChevronLeft className="size-4" /> Previous
              </Link>
            ) : (
              <span className="btn btn-outline btn-sm opacity-40">
                <ChevronLeft className="size-4" /> Previous
              </span>
            )}
            <span className="text-sm font-semibold text-muted">
              Page {page} of {meta.pages}
            </span>
            {page < meta.pages ? (
              <Link href={href({ page: page + 1 })} className="btn btn-outline btn-sm">
                Next <ChevronRight className="size-4" />
              </Link>
            ) : (
              <span className="btn btn-outline btn-sm opacity-40">
                Next <ChevronRight className="size-4" />
              </span>
            )}
          </nav>
        )}
      </div>
    </>
  );
}

/** Shop: browse, filter by category / eggless, search and sort. */
export default function ProductsPage({ searchParams }: PageProps<"/products">) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <ProductListing searchParams={searchParams} />
    </Suspense>
  );
}

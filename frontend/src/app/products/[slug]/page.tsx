import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight, Clock, Leaf, ShieldAlert, Star, Truck } from "lucide-react";
import { getProduct, getSettings } from "@/server/queries";
import { fixHtmlMedia, mediaUrl } from "@/lib/utils";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductPurchase } from "@/components/product/ProductPurchase";
import { PincodeChecker } from "@/components/product/PincodeChecker";
import { Reviews } from "@/components/product/Reviews";
import { DietMark, ProductCard } from "@/components/product/ProductCard";
import { Reveal } from "@/components/ui/Reveal";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, seoMetadata, siteUrl } from "@/lib/seo";

type Props = PageProps<"/products/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [data, settings] = await Promise.all([getProduct(slug), getSettings()]);
  if (!data) return { title: "Product not found" };
  const { product } = data;
  return seoMetadata(product.seo, {
    title: product.name,
    description: product.shortDescription,
    image: product.images[0],
    path: `/products/${product.slug}`,
    siteName: settings.general.siteName,
  });
}

function DetailSkeleton() {
  return (
    <div className="container-page grid gap-8 py-8 md:grid-cols-2">
      <div className="skeleton aspect-square !rounded-[2rem]" />
      <div className="space-y-4">
        <div className="skeleton h-6 w-32" />
        <div className="skeleton h-12 w-4/5" />
        <div className="skeleton h-20" />
        <div className="skeleton h-14 w-40" />
        <div className="skeleton h-14" />
      </div>
    </div>
  );
}

async function ProductDetail({ params }: Pick<Props, "params">) {
  const { slug } = await params;
  const [data, settings] = await Promise.all([getProduct(slug), getSettings()]);
  if (!data) notFound();
  const { product, related, reviews } = data;

  // Structured data helps Google show price, stock and rating in search results.
  const url = siteUrl(`/products/${product.slug}`);
  const prices = product.variants.map((v) => v.price);
  const sku = product.variants.find((v) => v.sku)?.sku;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description: product.seo?.description || product.shortDescription,
      image: product.images.map((i) => mediaUrl(i)),
      url,
      ...(sku ? { sku } : {}),
      brand: { "@type": "Brand", name: settings.general.siteName },
      category: product.category?.name,
      ...(product.seo?.keywords?.length ? { keywords: product.seo.keywords.join(", ") } : {}),
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "INR",
        lowPrice: Math.min(...prices),
        highPrice: Math.max(...prices),
        offerCount: product.variants.length,
        availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        url,
        seller: { "@type": "Organization", name: settings.general.siteName },
      },
      ...(product.ratingCount > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: product.ratingAvg, reviewCount: product.ratingCount } } : {}),
    },
    breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Shop", path: "/products" },
      ...(product.category ? [{ name: product.category.name, path: `/products?category=${product.category.slug}` }] : []),
      { name: product.name, path: `/products/${product.slug}` },
    ]),
  ];

  const facts = [
    { icon: Leaf, label: "Ingredients", value: product.ingredients },
    { icon: ShieldAlert, label: "Allergens", value: product.allergens },
    { icon: Clock, label: "Shelf life", value: product.shelfLife },
  ].filter((f) => f.value);

  return (
    <>
      <JsonLd data={jsonLd} custom={product.seo?.schema} />
      <div className="container-page py-5 md:py-8">
        <nav className="mb-5 flex flex-wrap items-center gap-1 text-sm text-muted" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-primary">Home</Link> <ChevronRight className="size-3.5" />
          <Link href={`/products?category=${product.category.slug}`} className="hover:text-primary">{product.category.name}</Link> <ChevronRight className="size-3.5" />
          <span className="text-secondary">{product.name}</span>
        </nav>

        <div className="grid gap-8 md:grid-cols-2 lg:gap-14">
          <Reveal from="left" className="md:sticky md:top-28 md:self-start">
            <ProductGallery images={product.images} name={product.name} />
          </Reveal>

          <Reveal from="right">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-sm font-semibold text-secondary">
                <DietMark dietary={product.dietary} className="!size-4" /> {product.dietary === "eggless" ? "Eggless" : "Contains egg"}
              </span>
              {product.isBestseller && <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold tracking-wide text-secondary uppercase">Bestseller</span>}
              {product.ratingCount > 0 && (
                <a href="#reviews" className="flex items-center gap-1 text-sm font-semibold text-muted hover:text-primary">
                  <Star className="size-4 fill-accent text-accent" /> {product.ratingAvg.toFixed(1)} ({product.ratingCount} reviews)
                </a>
              )}
            </div>
            <h1 className="text-3xl font-semibold text-balance md:text-4xl lg:text-5xl">{product.name}</h1>
            {product.shortDescription && <p className="mt-3 text-lg text-muted">{product.shortDescription}</p>}

            <div className="mt-6">
              <ProductPurchase product={product} />
            </div>

            <div className="mt-6 space-y-3">
              <PincodeChecker />
              <p className="flex items-center gap-2 text-sm text-muted">
                <Truck className="size-4 text-primary" /> Order at least {settings.order.leadTimeHours} hours ahead{settings.urgent.enabled ? " - or choose urgent delivery at checkout" : ""}.
              </p>
            </div>

            {facts.length > 0 && (
              <dl className="mt-6 divide-y divide-line rounded-2xl border border-line bg-surface">
                {facts.map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex gap-3 p-4">
                    <Icon className="mt-0.5 size-5 shrink-0 text-primary" />
                    <div>
                      <dt className="text-sm font-semibold text-secondary">{label}</dt>
                      <dd className="text-sm text-muted">{value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            )}
          </Reveal>
        </div>

        {product.description && (
          <Reveal className="mt-12 max-w-3xl">
            <h2 className="mb-4 text-2xl font-semibold md:text-3xl">About this product</h2>
            <div className="prose-bakery" dangerouslySetInnerHTML={{ __html: fixHtmlMedia(product.description) }} />
          </Reveal>
        )}

        <div id="reviews" className="mt-14 scroll-mt-28">
          <Reviews slug={product.slug} reviews={reviews} average={product.ratingAvg} count={product.ratingCount} />
        </div>

        {related.length > 0 && (
          <section className="mt-14">
            <h2 className="mb-6 text-2xl font-semibold md:text-3xl">You may also like</h2>
            <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
              {related.map((item) => (
                <ProductCard key={item._id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

export default function ProductPage({ params }: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ProductDetail params={params} />
    </Suspense>
  );
}

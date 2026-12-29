import Link from "next/link";
import { ArrowRight, Award, Cake, Check, ChefHat, Clock, Cookie, Croissant, Gift, HandHeart, Heart, Leaf, Quote, ShieldCheck, Sparkles, Star, Truck, WandSparkles, Wheat, type LucideIcon } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { SmartImage } from "@/components/ui/SmartImage";
import { ProductCard } from "@/components/product/ProductCard";
import { CakePreview } from "@/components/cake/CakePreview";
import { SAMPLE_LOOK } from "@/lib/cake";
import { fixHtmlMedia, formatDate } from "@/lib/utils";
import type { BlogPost, Category, HomeSection, Product, Testimonial } from "@/types";

/** Icons selectable in Admin > Landing Page > Why choose us. */
const ICONS: Record<string, LucideIcon> = {
  cake: Cake, cookie: Cookie, croissant: Croissant, wheat: Wheat, heart: Heart, leaf: Leaf, truck: Truck, clock: Clock, award: Award,
  sparkles: Sparkles, gift: Gift, "shield-check": ShieldCheck, "chef-hat": ChefHat, star: Star, "hand-heart": HandHeart,
};

export function Features({ section }: { section: HomeSection }) {
  const items = section.data.items ?? [];
  if (!items.length) return null;
  return (
    <section className="container-page py-6 md:py-10">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
        {items.map((item, i) => {
          const Icon = ICONS[item.icon || ""] ?? Sparkles;
          return (
            <Reveal key={i} delay={i * 0.08}>
              <div className="group card flex h-full flex-col items-center gap-2 p-4 text-center transition-all duration-500 ease-spring hover:-translate-y-1 hover:shadow-lift sm:flex-row sm:gap-4 sm:p-5 sm:text-left">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary transition-all duration-500 group-hover:rotate-6 group-hover:bg-primary group-hover:text-white">
                  <Icon className="size-6" />
                </span>
                <div>
                  <h3 className="text-base font-semibold">{item.title}</h3>
                  <p className="text-sm text-muted">{item.text}</p>
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

export function CategoryGrid({ section }: { section: HomeSection }) {
  const categories = (section.items ?? []) as Category[];
  if (!categories.length) return null;
  return (
    <section className="section">
      <div className="container-page">
        <SectionHeading title={section.title} subtitle={section.subtitle} />
        <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-5">
          {categories.map((category, i) => (
            <Reveal key={category._id} delay={i * 0.07} className="w-36 shrink-0 snap-start sm:w-auto">
              <Link href={`/products?category=${category.slug}`} className="group block text-center">
                <div className="relative mx-auto aspect-square overflow-hidden rounded-full border-4 border-white shadow-soft transition-all duration-500 ease-spring group-hover:-translate-y-2 group-hover:shadow-lift">
                  <SmartImage src={category.image} alt={category.name} className="size-full object-cover transition-transform duration-700 ease-spring group-hover:scale-110" />
                </div>
                <h3 className="mt-3 text-base font-semibold transition-colors group-hover:text-primary sm:text-lg">{category.name}</h3>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ProductRow({ section }: { section: HomeSection }) {
  const products = (section.items ?? []) as Product[];
  if (!products.length) return null;
  const viewAll = section.data.viewAllLink || "/products";
  return (
    <section className="section">
      <div className="container-page">
        <SectionHeading title={section.title} subtitle={section.subtitle} viewAllLink={viewAll} />
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product, i) => (
            <Reveal key={product._id} delay={(i % 4) * 0.07}>
              <ProductCard product={product} />
            </Reveal>
          ))}
        </div>
        <div className="mt-6 text-center sm:hidden">
          <Link href={viewAll} className="btn btn-outline">
            View all <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function BuilderCta({ section }: { section: HomeSection }) {
  const points = section.data.points ?? [];
  return (
    <section className="section">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-[2rem] border border-line bg-linear-to-br from-primary/12 via-surface to-accent/15 p-6 sm:p-10 lg:p-14">
          <div className="pointer-events-none absolute -top-16 -left-16 size-56 rounded-full bg-primary/15 blur-3xl" />
          <div className="relative grid items-center gap-8 md:grid-cols-2">
            <Reveal from="left">
              <span className="eyebrow mb-3">
                <WandSparkles className="size-4" /> Our speciality
              </span>
              <h2 className="text-3xl font-semibold text-balance md:text-5xl">{section.title}</h2>
              <p className="mt-3 max-w-lg text-lg text-muted">{section.subtitle}</p>
              {points.length > 0 && (
                <ul className="mt-6 space-y-3">
                  {points.map((point) => (
                    <li key={point} className="flex items-center gap-3 font-medium text-secondary">
                      <span className="grid size-6 place-items-center rounded-full bg-primary text-white">
                        <Check className="size-3.5" strokeWidth={3} />
                      </span>
                      {point}
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/build-your-cake" className="btn btn-primary group mt-8">
                {section.data.buttonText || "Start Designing"} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </Reveal>
            <Reveal from="right" className="mx-auto w-full max-w-sm">
              {section.data.image ? (
                <SmartImage src={section.data.image} alt={section.title || "Custom cake"} className="aspect-square w-full animate-float-slow rounded-3xl object-cover shadow-lift" />
              ) : (
                <CakePreview look={{ ...SAMPLE_LOOK, message: "Made for you" }} compact className="w-full animate-float-slow drop-shadow-2xl" />
              )}
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Story({ section }: { section: HomeSection }) {
  const stats = section.data.stats ?? [];
  return (
    <section className="section">
      <div className="container-page grid items-center gap-10 md:grid-cols-2 lg:gap-16">
        <Reveal from="left" className="relative mx-auto w-full max-w-md">
          <div className="absolute -inset-3 -rotate-3 rounded-[2rem] bg-accent/25" />
          <SmartImage src={section.data.image} alt={section.title || "Our story"} className="relative aspect-[4/5] w-full rounded-[2rem] object-cover shadow-lift" />
        </Reveal>
        <Reveal from="right">
          {section.subtitle && <span className="eyebrow mb-3">{section.subtitle}</span>}
          <h2 className="text-3xl font-semibold text-balance md:text-4xl">{section.title}</h2>
          <p className="mt-4 text-lg leading-relaxed whitespace-pre-line text-muted">{section.data.content}</p>
          {stats.length > 0 && (
            <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-line pt-6">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <dt className="font-display text-3xl font-semibold text-primary md:text-4xl">{stat.value}</dt>
                  <dd className="mt-1 text-sm text-muted">{stat.label}</dd>
                </div>
              ))}
            </dl>
          )}
        </Reveal>
      </div>
    </section>
  );
}

export function Testimonials({ section }: { section: HomeSection }) {
  const items = (section.items ?? []) as Testimonial[];
  if (!items.length) return null;
  return (
    <section className="section bg-secondary/[0.035]">
      <div className="container-page">
        <SectionHeading title={section.title} subtitle={section.subtitle} />
        <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 no-scrollbar sm:mx-0 sm:px-0 lg:grid lg:grid-cols-3 lg:overflow-visible">
          {items.map((t, i) => (
            <Reveal key={t._id} delay={(i % 3) * 0.1} className="w-[85%] shrink-0 snap-center sm:w-[46%] lg:w-auto">
              <figure className="card relative flex h-full flex-col p-6">
                <Quote className="absolute top-5 right-5 size-9 text-primary/12" />
                <div className="mb-3 flex gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }, (_v, s) => (
                    <Star key={s} className={`size-4 ${s < t.rating ? "fill-accent text-accent" : "text-line"}`} />
                  ))}
                </div>
                <blockquote className="flex-1 leading-relaxed text-secondary/85">&ldquo;{t.message}&rdquo;</blockquote>
                <figcaption className="mt-5 flex items-center gap-3 border-t border-line pt-4">
                  {t.avatar ? (
                    <SmartImage src={t.avatar} alt={t.name} className="size-11 rounded-full object-cover" />
                  ) : (
                    <span className="grid size-11 place-items-center rounded-full bg-linear-to-br from-primary to-accent font-bold text-white">{t.name.charAt(0)}</span>
                  )}
                  <span>
                    <span className="block font-semibold text-secondary">{t.name}</span>
                    {t.location && <span className="block text-sm text-muted">{t.location}</span>}
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function BlogCard({ post }: { post: BlogPost }) {
  return (
    <article className="group card flex h-full flex-col overflow-hidden transition-all duration-500 ease-spring hover:-translate-y-1.5 hover:shadow-lift">
      <Link href={`/blog/${post.slug}`} className="block aspect-[16/10] overflow-hidden bg-cream" aria-label={post.title}>
        <SmartImage src={post.coverImage} alt={post.title} className="size-full object-cover transition-transform duration-700 ease-spring group-hover:scale-105" />
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">{formatDate(post.publishedAt)} &middot; {post.author}</p>
        <h3 className="mt-2 text-xl leading-snug font-semibold">
          <Link href={`/blog/${post.slug}`} className="transition-colors hover:text-primary">
            {post.title}
          </Link>
        </h3>
        {post.excerpt && <p className="mt-2 line-clamp-2 text-muted">{post.excerpt}</p>}
        <Link href={`/blog/${post.slug}`} className="mt-auto inline-flex items-center gap-1 pt-4 font-semibold text-primary">
          Read more <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
    </article>
  );
}

export function BlogRow({ section }: { section: HomeSection }) {
  const posts = (section.items ?? []) as BlogPost[];
  if (!posts.length) return null;
  return (
    <section className="section">
      <div className="container-page">
        <SectionHeading title={section.title} subtitle={section.subtitle} viewAllLink="/blog" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post, i) => (
            <Reveal key={post._id} delay={i * 0.1}>
              <BlogCard post={post} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Gallery({ section }: { section: HomeSection }) {
  const images = section.data.images ?? [];
  if (!images.length) return null;
  return (
    <section className="section">
      <div className="container-page">
        <SectionHeading title={section.title} subtitle={section.subtitle} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((image, i) => (
            <Reveal key={image + i} delay={(i % 4) * 0.06} from="scale">
              <div className="group aspect-square overflow-hidden rounded-2xl">
                <SmartImage src={image} alt={`${section.title || "Gallery"} photo ${i + 1}`} className="size-full object-cover transition-transform duration-700 ease-spring group-hover:scale-110" />
              </div>
            </Reveal>
          ))}
        </div>
        {section.data.instagramUrl && (
          <div className="mt-8 text-center">
            <a href={section.data.instagramUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
              Follow us on Instagram <ArrowRight className="size-4" />
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

/** Free-form block written by the shop owner in the admin panel (trusted content). */
export function CustomHtml({ section }: { section: HomeSection }) {
  if (!section.data.html) return null;
  return (
    <section className="section">
      <div className="container-page">
        <SectionHeading title={section.title} subtitle={section.subtitle} />
        <div className="prose-bakery" dangerouslySetInnerHTML={{ __html: fixHtmlMedia(section.data.html) }} />
      </div>
    </section>
  );
}

import { getHomeSections, getSettings } from "@/server/queries";
import { Hero } from "@/components/home/Hero";
import { OfferBanner } from "@/components/home/OfferBanner";
import { BlogRow, BuilderCta, CategoryGrid, CustomHtml, Features, Gallery, ProductRow, Story, Testimonials } from "@/components/home/sections";
import { JsonLd } from "@/components/seo/JsonLd";
import { mediaUrl } from "@/lib/utils";
import { siteUrl } from "@/lib/seo";
import type { Metadata } from "next";
import type { HomeSection, SiteSettings } from "@/types";

/** Title, description, keywords and share image come from the root layout (Admin > Settings > SEO). */
export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Tells Google about the shop (Bakery / LocalBusiness) and the site search box. */
function homeSchema({ general, seo }: SiteSettings) {
  const logo = mediaUrl(general.logo);
  const image = mediaUrl(seo.ogImage) || logo;
  const sameAs = Object.values(general.social || {}).filter(Boolean);
  return [
    {
      "@context": "https://schema.org",
      "@type": seo.businessType || "Bakery",
      name: general.siteName,
      description: seo.metaDescription || general.tagline,
      url: siteUrl("/"),
      ...(logo ? { logo } : {}),
      ...(image ? { image } : {}),
      ...(general.phone ? { telephone: general.phone } : {}),
      ...(general.email ? { email: general.email } : {}),
      ...(general.address ? { address: { "@type": "PostalAddress", streetAddress: general.address, addressCountry: "IN" } } : {}),
      ...(seo.priceRange ? { priceRange: seo.priceRange } : {}),
      ...(sameAs.length ? { sameAs } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: general.siteName,
      url: siteUrl("/"),
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${siteUrl("/products")}?search={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
  ];
}

/** Maps a section saved in Admin > Landing Page to the component that renders it. */
function renderSection(section: HomeSection, builderEnabled: boolean) {
  switch (section.type) {
    case "hero":
      return <Hero slides={section.data.slides ?? []} />;
    case "features":
      return <Features section={section} />;
    case "categories":
      return <CategoryGrid section={section} />;
    case "products":
      return <ProductRow section={section} />;
    case "builder_cta":
      return builderEnabled ? <BuilderCta section={section} /> : null;
    case "offer_banner":
      return <OfferBanner section={section} />;
    case "story":
      return <Story section={section} />;
    case "testimonials":
      return <Testimonials section={section} />;
    case "blogs":
      return <BlogRow section={section} />;
    case "gallery":
      return <Gallery section={section} />;
    case "custom_html":
      return <CustomHtml section={section} />;
    default:
      return null;
  }
}

/** Landing page: every block, its order and its content come from the admin panel. */
export default async function HomePage() {
  const [sections, settings] = await Promise.all([getHomeSections(), getSettings()]);
  return (
    <>
      <JsonLd data={homeSchema(settings)} custom={settings.seo.homeSchema} />
      {sections.map((section) => (
        <div key={section._id}>{renderSection(section, settings.builder.enabled)}</div>
      ))}
    </>
  );
}

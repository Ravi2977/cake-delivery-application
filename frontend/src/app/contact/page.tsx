import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getSettings } from "@/server/queries";
import { PageHeader } from "@/components/ui/PageHeader";
import { Reveal } from "@/components/ui/Reveal";
import { ContactForm } from "@/components/contact/ContactForm";

export const metadata: Metadata = { title: "Contact Us", description: "Call, WhatsApp or visit us - we would love to hear from you." };

export default async function ContactPage() {
  const { general } = await getSettings();
  const whatsapp = (general.whatsapp || "").replace(/\D/g, "");
  // Only Google Maps embeds are allowed in the iframe.
  const mapUrl = /^https:\/\/www\.google\.com\/maps\/embed/.test(general.mapEmbedUrl || "") ? general.mapEmbedUrl : "";

  const details = [
    { icon: MapPin, label: "Visit us", value: general.address },
    { icon: Clock, label: "Opening hours", value: general.openingHours },
    { icon: Phone, label: "Call us", value: general.phone, href: `tel:${general.phone.replace(/\s/g, "")}` },
    { icon: Mail, label: "Email", value: general.email, href: general.email ? `mailto:${general.email}` : undefined },
  ].filter((d) => d.value);

  return (
    <>
      <PageHeader title="Get in touch" subtitle="Questions, bulk orders or party orders - we are happy to help." crumbs={[{ label: "Contact" }]} />
      <div className="container-page grid gap-6 py-8 md:py-12 lg:grid-cols-[1fr_1.3fr] lg:gap-10">
        <Reveal from="left" className="space-y-4">
          {details.map(({ icon: Icon, label, value, href }) => (
            <div key={label} className="card flex gap-4 p-5">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
              <div className="min-w-0">
                <h2 className="font-sans text-sm font-bold tracking-wide text-muted uppercase">{label}</h2>
                {href ? <a href={href} className="font-semibold break-words text-secondary hover:text-primary">{value}</a> : <p className="font-semibold whitespace-pre-line text-secondary">{value}</p>}
              </div>
            </div>
          ))}
          {whatsapp && (
            <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="btn btn-block bg-[#25d366] text-white hover:-translate-y-0.5">
              <MessageCircle className="size-5" /> Chat on WhatsApp
            </a>
          )}
          {mapUrl && <iframe src={mapUrl} title="Our location on Google Maps" className="h-64 w-full rounded-3xl border border-line" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}
        </Reveal>
        <Reveal from="right">
          <ContactForm />
        </Reveal>
      </div>
    </>
  );
}

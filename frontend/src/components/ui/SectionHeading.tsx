import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "./Reveal";

interface Props {
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  viewAllLink?: string;
  align?: "left" | "center";
}

/** Title block used at the top of every landing-page section. */
export function SectionHeading({ title, subtitle, eyebrow, viewAllLink, align = "center" }: Props) {
  if (!title && !subtitle) return null;
  const centered = align === "center" && !viewAllLink;
  return (
    <Reveal className={`mb-8 flex gap-4 md:mb-10 ${centered ? "flex-col items-center text-center" : "items-end justify-between"}`}>
      <div className={centered ? "max-w-2xl" : "max-w-xl"}>
        {eyebrow && <span className="eyebrow mb-2">{eyebrow}</span>}
        {title && <h2 className="text-3xl font-semibold md:text-4xl">{title}</h2>}
        {subtitle && <p className="mt-2 text-muted md:text-lg">{subtitle}</p>}
      </div>
      {viewAllLink && (
        <Link href={viewAllLink} className="group hidden shrink-0 items-center gap-1 font-semibold text-primary sm:inline-flex">
          View all <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </Link>
      )}
    </Reveal>
  );
}

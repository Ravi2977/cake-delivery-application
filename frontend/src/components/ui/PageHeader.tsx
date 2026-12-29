import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface Crumb {
  label: string;
  href?: string;
}

/** Title band with breadcrumbs, used at the top of inner pages. */
export function PageHeader({ title, subtitle, crumbs = [] }: { title: string; subtitle?: string; crumbs?: Crumb[] }) {
  return (
    <div className="relative overflow-hidden border-b border-line bg-linear-to-br from-primary/8 via-cream to-accent/12">
      <div className="pointer-events-none absolute -top-24 right-0 size-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="container-page relative py-8 md:py-12">
        <nav className="mb-2 flex flex-wrap items-center gap-1 text-sm text-muted" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-primary">
            Home
          </Link>
          {crumbs.map((crumb) => (
            <span key={crumb.label} className="flex items-center gap-1">
              <ChevronRight className="size-3.5" />
              {crumb.href ? (
                <Link href={crumb.href} className="hover:text-primary">
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-secondary">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
        <h1 className="text-3xl font-semibold text-balance md:text-5xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-muted md:text-lg">{subtitle}</p>}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { CakeSlice } from "lucide-react";
import { mediaUrl } from "@/lib/utils";

interface Props {
  src?: string | null;
  alt: string;
  className?: string;
  /** Load immediately instead of lazily - use for the first image on a page. */
  priority?: boolean;
}

/**
 * Image from the backend media library (local uploads or Cloudinary).
 * Shows a soft placeholder when there is no image or it fails to load, so layouts never break.
 */
export function SmartImage({ src, alt, className = "", priority = false }: Props) {
  const [failed, setFailed] = useState(false);
  const url = mediaUrl(src);

  if (!url || failed) {
    return (
      <div className={`grid place-items-center bg-linear-to-br from-primary/10 to-accent/20 text-primary/40 ${className}`} role="img" aria-label={alt}>
        <CakeSlice className="size-1/4 max-h-16 max-w-16" />
      </div>
    );
  }
  return (
    // Media URLs are dynamic (admin uploads / Cloudinary) and already optimised to WebP by the backend.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} className={className} loading={priority ? "eager" : "lazy"} decoding="async" onError={() => setFailed(true)} />
  );
}

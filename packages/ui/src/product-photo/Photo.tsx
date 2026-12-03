"use client";

import { useState, type ImgHTMLAttributes } from "react";

type PhotoProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt" | "onError"> & {
  /** An https (or inline data) photo, already passed through `safePhoto`. */
  src: string;
  /** Decorative everywhere it is used: the screen's text names the product. */
  alt?: "";
};

/**
 * A product photo that steps aside when it can't load (a host the page's CSP doesn't allow, a dead link, a slow
 * network that gives up): the tinted box it sits in shows, as for a photo that isn't https, never the browser's broken
 * image icon (the staging walk-through, 3 Dec 2026). A new `src` tries again.
 */
export function Photo({ src, alt = "", ...rest }: PhotoProps) {
  const [failed, setFailed] = useState<string | null>(null);
  if (failed === src) return null;
  return <img {...rest} src={src} alt={alt} onError={() => setFailed(src)} />;
}

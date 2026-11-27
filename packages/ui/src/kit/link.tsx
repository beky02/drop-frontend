import type { ComponentType, ReactNode } from "react";

/**
 * What a kit component passes to the app's link: `next/link` fits, so packages/ui never imports Next. One shape for
 * every kit link (F24a), V1's link props plus the aria the kit sets.
 */
export type KitLinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
  "aria-current"?: "page";
  "aria-label"?: string;
  "aria-describedby"?: string;
};

/** The app's link component (`next/link` in the mini-app). */
export type KitLink = ComponentType<KitLinkProps>;

/** The default link: a plain `<a>`. */
export function PlainLink({ children, ...props }: KitLinkProps) {
  return <a {...props}>{children}</a>;
}

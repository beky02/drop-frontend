"use client";

import type { KitLinkProps } from "@drop/ui/kit";
import Link from "next/link";

/**
 * The shell's link for the kit's chrome (`KitLink`): `next/link`, so a tab switch is a client navigation. No prefetch:
 * on 3G the RSC payloads of four tabs would compete with the page's own (as Home's cards, F04a).
 */
export function ShellLink({ href, ...props }: KitLinkProps) {
  return <Link href={href} prefetch={false} {...props} />;
}

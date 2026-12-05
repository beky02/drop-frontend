"use client";

// The guest Home's last parts (F77): the final card, then the footer. One chunk (guest-lower-lazy.tsx).
import { FinalCard, type FinalCardProps } from "./final-card";
import { HomeFooter } from "./home-footer";

export function GuestLower(props: FinalCardProps) {
  return (
    <>
      <FinalCard {...props} />
      <HomeFooter />
    </>
  );
}

"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import { useId, type ReactNode } from "react";
import { Button } from "../button/Button";
import { CheckIcon, ClockIcon } from "../icons";

type DropCardProps = {
  /** The product's name (`DropSummary.product.name`). */
  name: string;
  /** The product photo (`DropSummary.product.image`). Decorative: the name is right under it. */
  imageUrl: string;
  /**
   * The time badge on the photo — "Starts 8:00 PM" or a live clock: the caller's. A running clock must be its own
   * small component reading `useNow`, so a tick re-renders the badge only, never the card or the list.
   */
  badge: ReactNode;
  /** A live drop: the badge carries the red live dot instead of the clock icon. */
  live?: boolean;
  /** People who joined (`registeredCount`). */
  joinedCount: number;
  /** The entry fee from the API, in santim: on the join button (rule 7); 0 reads "Join · Free" (§8.5). */
  entryFeeSantim: number;
  /** `join` "Join · ETB 10" · `enter` "Enter live" · `joined` "Joined" (the caller sends it to the waiting room). */
  action: "join" | "enter" | "joined";
  onAction: () => void;
  /** Waiting for the server: the button locks (spinner, `aria-busy`, "Please wait…" for screen readers). */
  busy?: boolean;
  /** The first card above the fold on Home: load its photo at once (the page's largest paint), not lazily. */
  priority?: boolean;
};

/**
 * Only an https photo (or an inline `data:` one) loads: an `http:` URL would go out in clear text on the mobile
 * network (or be blocked as mixed content), and any other scheme is not a photo. Otherwise the well stays empty.
 */
function safePhoto(url: string): string | null {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "data:" ? url : null;
  } catch {
    return null;
  }
}

/**
 * A drop on Home (design-spec §3): the photo with its time badge, the name, "2,140 joined", and one button with
 * the price on it. Props in: the fee arrives in santim and is formatted here.
 */
export function DropCard({
  name,
  imageUrl,
  badge,
  live = false,
  joinedCount,
  entryFeeSantim,
  action,
  onAction,
  busy = false,
  priority = false,
}: DropCardProps) {
  const t = useT("home");
  const tc = useT("common");
  const photo = safePhoto(imageUrl);
  const etb = useFormatEtb();
  const nameId = useId();
  const label =
    action === "enter"
      ? t("enter")
      : action === "joined"
        ? t("joinedBtn")
        : entryFeeSantim === 0
          ? t("joinFree")
          : t("join", { fee: etb(entryFeeSantim) });

  return (
    <article aria-labelledby={nameId} className="rounded-card bg-white p-3">
      <div className="relative h-40 overflow-hidden rounded-btn bg-surface">
        {photo ? (
          <img
            src={photo}
            alt=""
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            referrerPolicy="no-referrer"
            className="size-full object-cover"
          />
        ) : null}
        <span className="absolute top-2 left-2 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white px-2.5 text-small font-bold text-indigo tabular-nums">
          {live ? (
            <span data-live-dot aria-hidden="true" className="size-2 rounded-full bg-phase-4" />
          ) : (
            <ClockIcon className="size-4 text-text-2" />
          )}
          {badge}
        </span>
      </div>
      <h3 id={nameId} className="mt-3 text-title">
        {name}
      </h3>
      <p className="text-small text-text-2">{t("joined", { count: joinedCount })}</p>
      <Button
        className="mt-3"
        size="md"
        variant={action === "joined" ? "secondary" : "primary"}
        icon={action === "joined" ? <CheckIcon /> : undefined}
        busy={busy}
        busyLabel={tc("busy")}
        describedBy={nameId}
        onClick={onAction}
      >
        {label}
      </Button>
    </article>
  );
}

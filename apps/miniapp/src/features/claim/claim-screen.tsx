"use client";

import { awardQuery, dropQuery, toProblem, type ApiClient, type Schemas } from "@drop/api";
import { maskMsisdn, normalizeMsisdn } from "@drop/core-ts";
import { useFormatDate, useT } from "@drop/i18n";
import { Button, ChevronLeftIcon, LockIcon, States, Stepper, buttonClass, noBreak } from "@drop/ui";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { E3_STEPS, canChangePhone, claimPollMs, claimView } from "./claim-view";
import { useClaimWrites, type ClaimWrites } from "./use-claim-writes";

export interface ClaimDeps {
  api?: ApiClient;
  session?: Session;
}
type Deps = Required<ClaimDeps>;
type Claim = Schemas["Claim"];

/** The contract's `DropId` is a UUID: anything else is neither fetched nor shown. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HOME = "/";
const UPCOMING = "/?tab=upcoming";

/**
 * `/claim?id=` (static export: the id is a query param, read with `useSearchParams` inside `<Suspense>`). The exported
 * HTML shows the loading state under the page's heading until the script runs.
 */
export function ClaimRoute(deps: ClaimDeps) {
  return (
    <Suspense
      fallback={
        <Shell back={HOME}>
          <States state="loading" count={1} />
        </Shell>
      }
    >
      <ClaimFromUrl {...deps} />
    </Suspense>
  );
}

function ClaimFromUrl(deps: ClaimDeps) {
  const id = useSearchParams().get("id");
  // Another drop is another claim: nothing of this one's state carries over.
  return <ClaimScreen key={id ?? ""} dropId={id} {...deps} />;
}

function ClaimScreen({
  dropId,
  api = appApi,
  session = appSession,
}: { dropId: string | null } & ClaimDeps) {
  if (dropId === null || !UUID.test(dropId)) {
    return (
      <Shell back={HOME}>
        <NotYours />
      </Shell>
    );
  }
  return (
    <Shell back={`/drop/result/?id=${encodeURIComponent(dropId)}`}>
      <ClaimGate dropId={dropId} api={api} session={session} />
    </Shell>
  );
}

/** The claim and the drop's name, then the claim's screen or the state that stands in for it (plan D9). */
function ClaimGate({ dropId, api, session }: { dropId: string } & Deps) {
  const { settled, signedIn } = useSettledSession(session);
  const enabled = settled && signedIn;
  const award = useQuery({
    ...awardQuery(api, dropId),
    enabled,
    // While the page is open the screen follows the call desk (AC 2); TanStack pauses it while the page is hidden.
    refetchInterval: (query) => (query.state.data ? claimPollMs(query.state.data.status) : false),
  });
  // The product's name (E1, E2, forfeited): the claim has none. The result page has it cached.
  const drop = useQuery({ ...dropQuery(api, dropId, true), enabled });

  // Only the winner gets an answer: a 403 (also from a later read) and no session both mean "not yours".
  if (settled && !signedIn) return <NotYours />;
  if (award.isError && toProblem(award.error).code === "FORBIDDEN") return <NotYours />;
  if (award.data && drop.data) {
    return (
      <ClaimBody
        claim={award.data}
        product={drop.data.product.name}
        {...{ api, session, dropId }}
      />
    );
  }
  const failed = award.isError ? award.error : drop.isError ? drop.error : null;
  if (failed !== null) {
    const code = toProblem(failed).code;
    const busy = award.isFetching || drop.isFetching;
    const retry = () => {
      if (award.isError) void award.refetch();
      if (drop.isError) void drop.refetch();
    };
    if (code === "VALIDATION") return <NotYours />;
    return code === "NETWORK" ? (
      <States state="offline" onRetry={retry} retryBusy={busy} />
    ) : (
      <GenericError onRetry={retry} busy={busy} />
    );
  }
  return <States state="loading" count={1} />;
}

/** The page around every state: Back to the drop's result, and the visible `h1` (the exported HTML's too). */
function Shell({ back, children }: { back: string; children: ReactNode }) {
  const t = useT();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper px-4 pb-6">
      <header className="grid min-h-14 grid-cols-[3rem_minmax(0,1fr)_3rem] items-center gap-2">
        <Link
          href={back}
          prefetch={false}
          aria-label={t("common.back")}
          className="-ml-3 flex size-12 items-center justify-center rounded-full text-indigo focus-visible:outline-2 focus-visible:outline-indigo"
        >
          <ChevronLeftIcon className="size-6" />
        </Link>
        <h1 className="text-center text-title text-indigo">{t("claim.pageTitle")}</h1>
        <span aria-hidden="true" />
      </header>
      <div className="flex flex-col gap-4">{children}</div>
    </main>
  );
}

type Screen = ReturnType<typeof claimView>["screen"] | "edit";

/** One claim's screen (plan D1, D4): E1, the change-phone form, E2, E3, G7 or forfeited. */
function ClaimBody({
  claim,
  product,
  api,
  session,
  dropId,
}: { claim: Claim; product: string; dropId: string } & Deps) {
  const t = useT("claim");
  const writes = useClaimWrites({ api, session, dropId });
  const view = claimView(claim.status);
  const [editing, setEditing] = useState(false);
  // A form opened from E2 or G7 closes by itself once the claim has moved past a change (a poll, a 409).
  const screen: Screen =
    view.screen !== "confirm" && editing && canChangePhone(claim.status) ? "edit" : view.screen;

  // Focus goes to the new screen's title when the screen changes under it (a write, a poll), so it never falls to the
  // page and the change is read. Not on the first screen: the page's own load.
  const [shown, setShown] = useState(screen);
  const [moved, setMoved] = useState(false);
  if (shown !== screen) {
    setShown(screen);
    setMoved(true);
  }

  const invalidState =
    toProblem(writes.claimError).code === "INVALID_STATE" ||
    toProblem(writes.callbackError).code === "INVALID_STATE";
  const notice = invalidState ? (
    <p role="status" className="rounded-card bg-outbid-bg p-4 text-body text-outbid">
      {t("invalidState")}
    </p>
  ) : null;

  const openForm = () => {
    writes.clear();
    setEditing(true);
  };

  switch (screen) {
    case "confirm":
    case "edit":
      return (
        <PhoneForm
          key={screen}
          mode={screen}
          claim={claim}
          product={product}
          writes={writes}
          focus={moved}
          notice={notice}
          onDone={() => setEditing(false)}
        />
      );
    case "weCall":
      return (
        <>
          {notice}
          <WeCall claim={claim} product={product} focus={moved} onChangePhone={openForm} />
        </>
      );
    case "status":
      return (
        <>
          {notice}
          <StatusTimeline
            claim={claim}
            step={view.screen === "status" ? view.step : 0}
            focus={moved}
          />
        </>
      );
    case "unreachable":
      return (
        <>
          {notice}
          <States
            state="unreachable"
            phoneMasked={claim.contactPhone === null ? null : maskMsisdn(claim.contactPhone)}
            onCallAgain={() => void writes.callAgain()}
            callBusy={writes.callbackPending}
            onChangePhone={openForm}
            focusTitle={moved}
          />
          <WriteFailure error={writes.callbackError} />
        </>
      );
    case "forfeited":
      return <Forfeited claim={claim} product={product} focus={moved} />;
  }
}

/** A screen's `h2`: it takes focus when it replaced another screen (`focus`). */
function Title({ focus, children }: { focus: boolean; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (focus) heading.current?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <h2
      ref={heading}
      tabIndex={focus ? -1 : undefined}
      className="pt-2 text-display break-words text-indigo outline-none"
    >
      {children}
    </h2>
  );
}

/** The user's own number as E1/E2 show it (rule 9: only there), in groups: `+251 91 234 5678`, never split. */
function spaced(e164: string) {
  const parts = /^\+251(\d{2})(\d{3})(\d{4})$/.exec(e164);
  return noBreak(parts ? `+251 ${parts[1]} ${parts[2]} ${parts[3]}` : e164);
}

/**
 * E1 (`confirm`) and the change form (`edit`, from E2 or G7; plan D4, D5): the KYC name as text — never a field
 * (design-spec §8.2, AC 1) — and the contact phone, prefilled with the claim's. The body is exactly `{contactPhone}`.
 */
function PhoneForm({
  mode,
  claim,
  product,
  writes,
  focus,
  notice,
  onDone,
}: {
  mode: "confirm" | "edit";
  claim: Claim;
  product: string;
  writes: ClaimWrites;
  focus: boolean;
  notice: ReactNode;
  onDone: () => void;
}) {
  const t = useT("claim");
  const formatDate = useFormatDate();
  const phoneId = useId();
  const noteId = useId();
  const errorId = useId();
  const [typed, setTyped] = useState(claim.contactPhone ?? "");
  const [invalid, setInvalid] = useState(false);
  const serverRefused = toProblem(writes.claimError).code === "VALIDATION";
  const showInvalid = invalid || serverRefused;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (writes.claimPending) return;
    const contactPhone = normalizeMsisdn(typed);
    if (contactPhone === null) {
      setInvalid(true);
      return;
    }
    void writes.confirm(contactPhone).then((outcome) => {
      if (outcome !== "failed") onDone();
    });
  };

  return (
    <>
      <Title focus={focus}>{mode === "confirm" ? t("confirmTitle") : t("editPhone")}</Title>
      {mode === "confirm" ? (
        <p className="text-body text-text-3">{t("confirmBody", { product })}</p>
      ) : null}
      {notice}
      <dl className="rounded-card bg-white p-4">
        <dt className="text-small text-text-2">{t("nameLabel")}</dt>
        <dd className="mt-1 flex items-center gap-2 text-body font-bold break-words text-indigo">
          <LockIcon className="size-4 shrink-0 text-text-2" aria-hidden="true" />
          <span className="min-w-0">{claim.recipientName}</span>
        </dd>
        <dd className="mt-2 text-small text-text-2">{t("nameNote")}</dd>
      </dl>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor={phoneId} className="text-small font-bold text-indigo">
            {t("phoneLabel")}
          </label>
          <input
            id={phoneId}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value);
              setInvalid(false);
            }}
            aria-invalid={showInvalid || undefined}
            aria-describedby={showInvalid ? `${errorId} ${noteId}` : noteId}
            className="rounded-button min-h-12 border-2 border-line bg-white px-4 text-title text-indigo focus-visible:border-indigo focus-visible:outline-none aria-invalid:border-outbid"
          />
          {showInvalid ? (
            <p id={errorId} role="alert" className="text-small text-outbid">
              {t("phoneInvalid")}
            </p>
          ) : null}
          <p id={noteId} className="text-small text-text-2">
            {t("phoneNote")}
          </p>
        </div>
        {mode === "confirm" ? (
          <p className="text-small text-text-2">
            {t("deadline", { date: formatDate(claim.claimDeadline, "day") })}
          </p>
        ) : null}
        <WriteFailure error={writes.claimError} />
        <Button type="submit" busy={writes.claimPending} busyLabel={<BusyLabel />}>
          {mode === "confirm" ? t("confirm") : t("save")}
        </Button>
        {mode === "edit" ? (
          <Button
            variant="text"
            size="md"
            onClick={() => {
              writes.clear();
              onDone();
            }}
            disabled={writes.claimPending}
          >
            {t("cancel")}
          </Button>
        ) : null}
      </form>
    </>
  );
}

function BusyLabel() {
  return useT("common")("busy");
}

/**
 * A write that may or may not have landed, or failed on the server's side (plan D9): say so above the button. The
 * button stays; its next tap of the same action sends the same key. The codes the screen handles otherwise show
 * nothing here.
 */
function WriteFailure({ error }: { error: unknown }) {
  const t = useT("claim");
  if (error === null || error === undefined) return null;
  const { code } = toProblem(error);
  if (
    code === "INVALID_STATE" ||
    code === "VALIDATION" ||
    code === "FORBIDDEN" ||
    code === "CONSENT_REQUIRED"
  ) {
    return null;
  }
  return (
    <p role="alert" className="rounded-card bg-outbid-bg p-4 text-body text-outbid">
      {code === "NETWORK" ? t("offline") : t("saveFailed")}
    </p>
  );
}

/** E2 "We'll call you": the number (the user's own, in full: rule 9 allows E2), the three steps, the support line. */
function WeCall({
  claim,
  product,
  focus,
  onChangePhone,
}: {
  claim: Claim;
  product: string;
  focus: boolean;
  onChangePhone: () => void;
}) {
  const t = useT("claim");
  return (
    <>
      <Title focus={focus}>{t("title")}</Title>
      <p className="text-body text-text-3">{t("body", { name: claim.recipientName, product })}</p>
      {claim.contactPhone !== null ? (
        <p className="rounded-card bg-white p-4 text-title text-indigo">
          {spaced(claim.contactPhone)}
        </p>
      ) : null}
      <div className="rounded-card bg-white p-4">
        <Stepper steps={[{ label: t("s1") }, { label: t("s2") }, { label: t("s3") }]} current={0} />
      </div>
      <SupportLine number={claim.supportNumber} label={t("from")} />
      <p className="text-small text-text-2">{t("never")}</p>
      <Button variant="secondary" onClick={onChangePhone}>
        {t("editPhone")}
      </Button>
      <Link
        href={HOME}
        prefetch={false}
        className={buttonClass({ variant: "text", size: "md", className: "w-full" })}
      >
        {t("home")}
      </Link>
    </>
  );
}

/** "Calls come from …": the DROP support line, as the API sends it; nothing when it is empty (outside production). */
function SupportLine({ number, label }: { number: string; label: string }) {
  if (number.trim() === "") return null;
  return (
    <p className="text-small text-text-2">
      {label} <span className="font-bold text-indigo">{noBreak(number)}</span>
    </p>
  );
}

/** "Questions? Call …": the support line once nothing more is coming; nothing when it is empty. */
function HelpLine({ number }: { number: string }) {
  const t = useT("claim");
  if (number.trim() === "") return null;
  return <p className="text-small text-text-2">{t("help", { phone: noBreak(number) })}</p>;
}

/** E3: where the claim stands on the timeline (plan D2), with the agreed slot and the delivery date. */
function StatusTimeline({ claim, step, focus }: { claim: Claim; step: number; focus: boolean }) {
  const t = useT("claim");
  const formatDate = useFormatDate();
  const slot = claim.agreedSlot;
  const when = slot ? formatDate(slot.at, "startsAt") : null;
  const details: Partial<Record<(typeof E3_STEPS)[number], ReactNode>> = {
    stepAgreed:
      slot && when ? (slot.place ? t("slot", { when, place: slot.place }) : when) : undefined,
    stepDelivered: claim.deliveredAt ? formatDate(claim.deliveredAt, "startsAt") : undefined,
  };
  const delivered = step >= E3_STEPS.length;
  return (
    <>
      <Title focus={focus}>{t("statusTitle")}</Title>
      <div className="rounded-card bg-white p-4">
        <Stepper
          steps={E3_STEPS.map((key) => ({ label: t(key), detail: details[key] }))}
          current={step}
        />
      </div>
      {delivered ? null : <p className="text-body text-text-3">{t("idNote")}</p>}
      {/* Calls come from the support line until the prize is handed over; then it is where to ask. */}
      {delivered ? (
        <HelpLine number={claim.supportNumber} />
      ) : (
        <SupportLine number={claim.supportNumber} label={t("from")} />
      )}
      <Link
        href={HOME}
        prefetch={false}
        className={buttonClass({ variant: "text", size: "md", className: "w-full" })}
      >
        {t("home")}
      </Link>
    </>
  );
}

/** The claim ended without a delivery: the period ran out, or the call desk ended it (the contract doesn't say which). */
function Forfeited({ claim, product, focus }: { claim: Claim; product: string; focus: boolean }) {
  const t = useT("claim");
  return (
    <>
      <Title focus={focus}>{t("forfeitedTitle")}</Title>
      <p className="text-body text-text-3">{t("forfeitedBody", { product })}</p>
      <HelpLine number={claim.supportNumber} />
      <UpcomingLink />
    </>
  );
}

/** Not the winner, no award, an unknown id, no session (plan D9): the answer never says which. */
function NotYours() {
  const t = useT();
  return (
    <section className="flex flex-col items-center gap-6 py-8 text-center">
      <h2 className="text-title text-indigo">{t("claim.notYoursTitle")}</h2>
      <UpcomingLink />
    </section>
  );
}

function UpcomingLink() {
  const t = useT();
  return (
    <Link
      href={UPCOMING}
      prefetch={false}
      className={buttonClass({ variant: "secondary", className: "w-full" })}
    >
      {t("states.nextDrops")}
    </Link>
  );
}

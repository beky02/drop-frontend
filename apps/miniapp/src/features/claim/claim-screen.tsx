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
  useEffect,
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
    // While the page is open the screen follows the call desk (AC 2); TanStack pauses it while the page is hidden. A
    // 403 is final, and so are DELIVERED and FORFEITED: nothing more to ask (review P2, Q4).
    refetchInterval: (query) =>
      toProblem(query.state.error).code === "FORBIDDEN" || !query.state.data
        ? false
        : claimPollMs(query.state.data.status),
    staleTime: (query) =>
      query.state.data && claimPollMs(query.state.data.status) === false ? Infinity : 0,
  });
  // The product's name (E1, E2, forfeited): the claim has none, and it never changes (review P1). The result page has it
  // cached.
  const drop = useQuery({ ...dropQuery(api, dropId, true), enabled, staleTime: Infinity });

  // Only the winner gets an answer: a 403 (also from a later read) and no session both mean "not yours".
  const forbidden =
    (settled && !signedIn) ||
    (award.isError && toProblem(award.error).code === "FORBIDDEN") ||
    (!award.data && award.isError && toProblem(award.error).code === "VALIDATION");
  const failed = award.data ? null : award.isError ? award.error : drop.isError ? drop.error : null;
  const kind = forbidden
    ? "notYours"
    : award.data && drop.data
      ? "claim"
      : failed !== null
        ? "failed"
        : "loading";

  // What replaces a state the user was on (G3's "Try again" landing, a later 403) takes focus, so it never falls to the
  // page (review A5). Not what replaces the first skeleton: the page's own load.
  const [shownKind, setShownKind] = useState(kind);
  const [replaced, setReplaced] = useState(false);
  if (shownKind !== kind) {
    setShownKind(kind);
    setReplaced(shownKind !== "loading");
  }

  if (kind === "notYours") return <NotYours focus={replaced} />;
  if (kind === "claim" && award.data && drop.data) {
    return (
      <ClaimBody
        claim={award.data}
        product={drop.data.product.name}
        updatedAt={award.dataUpdatedAt}
        focusFirst={replaced}
        {...{ api, session, dropId }}
      />
    );
  }
  if (failed !== null) {
    const busy = award.isFetching || drop.isFetching;
    const retry = () => {
      if (award.isError) void award.refetch();
      if (drop.isError) void drop.refetch();
    };
    return toProblem(failed).code === "NETWORK" ? (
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
  updatedAt,
  focusFirst,
  api,
  session,
  dropId,
}: {
  claim: Claim;
  product: string;
  /** When this claim was read (`dataUpdatedAt`). */
  updatedAt: number;
  focusFirst: boolean;
  dropId: string;
} & Deps) {
  const writes = useClaimWrites({ api, session, dropId });
  const view = claimView(claim.status);
  const [editing, setEditing] = useState(false);
  // A saved form closes once a read newer than the one it was saved on is on screen: the re-read reaches React a tick
  // after the write's answer, and closing on the answer would show the old screen for a frame (focus would land twice).
  const [closeAfter, setCloseAfter] = useState<number | null>(null);
  const formOpen = editing && !(closeAfter !== null && updatedAt > closeAfter);
  // A form opened from E2 or G7 also closes by itself once the claim has moved past a change (a poll, a 409).
  const screen: Screen =
    view.screen !== "confirm" && formOpen && canChangePhone(claim.status) ? "edit" : view.screen;

  // Focus goes to the new screen's title when the screen changes under it (a write, a poll), so it never falls to the
  // page and the change is read. Not on the first screen (the page's own load) unless it replaced G3 or an error.
  const [shown, setShown] = useState(screen);
  const [moved, setMoved] = useState(focusFirst);
  if (shown !== screen) {
    setShown(screen);
    setMoved(true);
    // A form a poll closed stays closed, even if the claim comes back to a status that allows a change (review Q7).
    if (screen !== "edit" && editing) {
      setEditing(false);
      setCloseAfter(null);
    }
  }

  // A new status settles an action whose answer never came (review Q1).
  const { forgetOpen } = writes;
  useEffect(() => forgetOpen(), [claim.status, forgetOpen]);

  // The 409 notice (review A1): after each screen's title, which points at it.
  const noticeId = useId();
  const notice = <Notice id={noticeId} show={writes.invalidState} />;

  const openForm = () => {
    writes.clear();
    setCloseAfter(null);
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
          noticeId={noticeId}
          onSaved={() => setCloseAfter(updatedAt)}
          onCancel={() => setEditing(false)}
        />
      );
    case "weCall":
      return (
        <WeCall
          claim={claim}
          product={product}
          focus={moved}
          notice={notice}
          noticeId={noticeId}
          onChangePhone={openForm}
        />
      );
    case "status":
      return (
        <StatusTimeline
          claim={claim}
          step={view.screen === "status" ? view.step : 0}
          focus={moved}
          notice={notice}
          noticeId={noticeId}
        />
      );
    case "unreachable":
      return (
        <>
          <States
            state="unreachable"
            phoneMasked={claim.contactPhone === null ? null : maskMsisdn(claim.contactPhone)}
            onCallAgain={() => void writes.callAgain(claim.status)}
            callBusy={writes.callbackPending}
            onChangePhone={openForm}
            focusTitle={moved}
          />
          {notice}
          <WriteFailure error={writes.callbackError} />
        </>
      );
    case "forfeited":
      return (
        <Forfeited
          claim={claim}
          product={product}
          focus={moved}
          notice={notice}
          noticeId={noticeId}
        />
      );
  }
}

/**
 * "This can't be changed in the app any more" after a 409 (review A1). A status region that each screen keeps mounted
 * after its title: filled while it is on the page, it is announced; and the title points at it (`aria-describedby`), so
 * a title that takes focus is read with it. Empty, it takes no room (its margin cancels the column's gap).
 */
function Notice({ id, show }: { id: string; show: boolean }) {
  const t = useT("claim");
  return (
    <div id={id} role="status" className={show ? undefined : "-mt-4"}>
      {show ? (
        <p className="rounded-card bg-outbid-bg p-4 text-body text-outbid">{t("invalidState")}</p>
      ) : null}
    </div>
  );
}

/** Takes focus on mount when `focus`: the element replaced what had it. */
function useFocusOnMount<T extends HTMLElement>(focus: boolean) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true });
  }, [focus]);
  return ref;
}

/** A screen's `h2`: it takes focus when it replaced another screen (`focus`), and is described by the 409 notice. */
function Title({
  focus,
  describedBy,
  children,
}: {
  focus: boolean;
  describedBy: string;
  children: ReactNode;
}) {
  const heading = useFocusOnMount<HTMLHeadingElement>(focus);
  return (
    <h2
      ref={heading}
      tabIndex={focus ? -1 : undefined}
      aria-describedby={describedBy}
      className="pt-2 text-display break-words text-indigo outline-none"
    >
      {children}
    </h2>
  );
}

/** The user's own number as E2 shows it (rule 9: E1/E2 only), grouped as the mask is: `+251 912 345 142`, never split. */
function spaced(e164: string) {
  const parts = /^\+251(\d{3})(\d{3})(\d{3})$/.exec(e164);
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
  noticeId,
  onSaved,
  onCancel,
}: {
  mode: "confirm" | "edit";
  claim: Claim;
  product: string;
  writes: ClaimWrites;
  focus: boolean;
  notice: ReactNode;
  noticeId: string;
  /** The number was saved (the form closes with the re-read). */
  onSaved: () => void;
  onCancel: () => void;
}) {
  const t = useT("claim");
  const formatDate = useFormatDate();
  const phoneId = useId();
  const noteId = useId();
  const errorId = useId();
  const [typed, setTyped] = useState(claim.contactPhone ?? "");
  const [invalid, setInvalid] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const serverRefused = toProblem(writes.claimError).code === "VALIDATION";
  const showInvalid = invalid || serverRefused;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (writes.claimPending) return;
    const contactPhone = normalizeMsisdn(typed);
    if (contactPhone === null) {
      setInvalid(true);
      // The field reads its error: a second refusal would announce nothing from the button (review A3).
      field.current?.focus();
      return;
    }
    // A 409 keeps the form, with the notice and Save blocked: it closes by itself once the status allows no change.
    void writes.confirm(contactPhone, claim.status).then((outcome) => {
      if (outcome === "done") onSaved();
    });
  };

  return (
    <>
      <Title focus={focus} describedBy={noticeId}>
        {mode === "confirm" ? t("confirmTitle") : t("editPhone")}
      </Title>
      {notice}
      {mode === "confirm" ? (
        <p className="text-body text-v1-body">{t("confirmBody", { product })}</p>
      ) : null}
      <dl className="rounded-card bg-white p-4">
        <dt className="text-small text-v1-secondary">{t("nameLabel")}</dt>
        <dd className="mt-1 flex items-center gap-2 text-body font-bold break-words text-indigo">
          <LockIcon className="size-4 shrink-0 text-v1-secondary" aria-hidden="true" />
          <span className="min-w-0">{claim.recipientName}</span>
        </dd>
        <dd className="mt-2 text-small text-v1-secondary">{t("nameNote")}</dd>
      </dl>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor={phoneId} className="text-small font-bold text-indigo">
            {t("phoneLabel")}
          </label>
          <input
            ref={field}
            id={phoneId}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value);
              setInvalid(false);
              // The server's 422 was about the number as it was (review A4).
              if (serverRefused) writes.clear();
            }}
            aria-invalid={showInvalid || undefined}
            aria-describedby={showInvalid ? `${errorId} ${noteId}` : noteId}
            className="min-h-12 rounded-btn border-2 border-v1-secondary bg-white px-4 text-title text-indigo focus-visible:border-indigo focus-visible:outline-none aria-invalid:border-outbid"
          />
          {showInvalid ? (
            <p id={errorId} role="alert" className="text-small text-outbid">
              {t("phoneInvalid")}
            </p>
          ) : null}
          <p id={noteId} className="text-small text-v1-secondary">
            {t("phoneNote")}
          </p>
        </div>
        {mode === "confirm" ? (
          <p className="text-small text-v1-secondary">
            {t("deadline", { date: formatDate(claim.claimDeadline, "day") })}
          </p>
        ) : null}
        <WriteFailure error={writes.claimError} fieldShowsValidation />
        {/* After a 409 another tap can only be refused again (review Q3). */}
        <Button
          type="submit"
          busy={writes.claimPending}
          busyLabel={<BusyLabel />}
          disabled={writes.invalidState}
        >
          {mode === "confirm" ? t("confirm") : t("save")}
        </Button>
        {mode === "edit" ? (
          <Button
            variant="text"
            size="md"
            onClick={() => {
              writes.clear();
              onCancel();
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
function WriteFailure({
  error,
  fieldShowsValidation = false,
}: {
  error: unknown;
  /** The phone field shows a 422 itself (the claim); elsewhere (the callback) it is a failure like any other. */
  fieldShowsValidation?: boolean;
}) {
  const t = useT("claim");
  if (error === null || error === undefined) return null;
  const { code } = toProblem(error);
  if (
    code === "INVALID_STATE" ||
    code === "FORBIDDEN" ||
    code === "CONSENT_REQUIRED" ||
    (code === "VALIDATION" && fieldShowsValidation)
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
  notice,
  noticeId,
  onChangePhone,
}: {
  claim: Claim;
  product: string;
  focus: boolean;
  notice: ReactNode;
  noticeId: string;
  onChangePhone: () => void;
}) {
  const t = useT("claim");
  return (
    <>
      <Title focus={focus} describedBy={noticeId}>
        {t("title")}
      </Title>
      {notice}
      <p className="text-body text-v1-body">
        {t("body", { name: claim.recipientName ?? "", product })}
      </p>
      {claim.contactPhone !== null ? (
        <p className="rounded-card bg-white p-4 text-title text-indigo">
          {spaced(claim.contactPhone)}
        </p>
      ) : null}
      <div className="rounded-card bg-white p-4">
        <Stepper steps={[{ label: t("s1") }, { label: t("s2") }, { label: t("s3") }]} current={0} />
      </div>
      <SupportLine number={claim.supportNumber} message="from" />
      <p className="text-small text-v1-secondary">{t("never")}</p>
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

/**
 * The DROP support line in one message (review A2: Amharic puts words on both sides of it): "Calls come from …" while a
 * call is coming, "Questions? Call …" once nothing more is (`help`). The number as the API sends it, never split; nothing
 * when it is empty (outside production).
 */
function SupportLine({ number, message }: { number: string; message: "from" | "help" }) {
  const t = useT("claim");
  if (number.trim() === "") return null;
  return (
    <p className="text-small text-v1-secondary">
      {t.rich(message, {
        phone: noBreak(number),
        b: (chunks) => <span className="font-bold text-indigo">{chunks}</span>,
      })}
    </p>
  );
}

/** E3: where the claim stands on the timeline (plan D2), with the agreed slot and the delivery date. */
function StatusTimeline({
  claim,
  step,
  focus,
  notice,
  noticeId,
}: {
  claim: Claim;
  step: number;
  focus: boolean;
  notice: ReactNode;
  noticeId: string;
}) {
  const t = useT("claim");
  const formatDate = useFormatDate();
  const slot = claim.agreedSlot;
  const when = slot ? formatDate(slot.at, "startsAt") : null;
  const details: Partial<Record<(typeof E3_STEPS)[number], ReactNode>> = {
    // The place on a line of its own: it may be long, and wraps as it needs to (review D3).
    stepAgreed:
      slot && when ? (
        <>
          <span className="block">{when}</span>
          {slot.place ? <span className="block break-words">{slot.place}</span> : null}
        </>
      ) : undefined,
    stepDelivered: claim.deliveredAt ? formatDate(claim.deliveredAt, "startsAt") : undefined,
  };
  const delivered = step >= E3_STEPS.length;
  return (
    <>
      <Title focus={focus} describedBy={noticeId}>
        {t("statusTitle")}
      </Title>
      {notice}
      <div className="rounded-card bg-white p-4">
        <Stepper
          steps={E3_STEPS.map((key) => ({ label: t(key), detail: details[key] }))}
          current={step}
        />
      </div>
      {delivered ? null : <p className="text-body text-v1-body">{t("idNote")}</p>}
      {/* Calls come from the support line until the prize is handed over; then it is where to ask. */}
      <SupportLine number={claim.supportNumber} message={delivered ? "help" : "from"} />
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
function Forfeited({
  claim,
  product,
  focus,
  notice,
  noticeId,
}: {
  claim: Claim;
  product: string;
  focus: boolean;
  notice: ReactNode;
  noticeId: string;
}) {
  const t = useT("claim");
  return (
    <>
      <Title focus={focus} describedBy={noticeId}>
        {t("forfeitedTitle")}
      </Title>
      {notice}
      <p className="text-body text-v1-body">{t("forfeitedBody", { product })}</p>
      <SupportLine number={claim.supportNumber} message="help" />
      <UpcomingLink />
    </>
  );
}

/** Not the winner, no award, an unknown id, no session (plan D9): the answer never says which. */
function NotYours({ focus = false }: { focus?: boolean }) {
  const t = useT();
  const heading = useFocusOnMount<HTMLHeadingElement>(focus);
  return (
    <section className="flex flex-col items-center gap-6 py-8 text-center">
      <h2
        ref={heading}
        tabIndex={focus ? -1 : undefined}
        className="text-title text-indigo outline-none"
      >
        {t("claim.notYoursTitle")}
      </h2>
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

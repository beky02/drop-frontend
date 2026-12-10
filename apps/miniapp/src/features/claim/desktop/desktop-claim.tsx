"use client";

// The claim pages on desktop (F109; the owner's boards "Desktop · Claim ×3", 1440 px; from 1024 px), in the shell's
// desktop chrome (the top bar above, the footer under it):
// - `/claim`: "Your account › Claim your prize", the title, the form card (Check your name and phone, the two fields side
//   by side from 1280 px, Confirm & request a call and Not now) beside the prize card (the photo, YOU WON, the won line)
//   and What happens next;
// - `/claim/called`: one centred card (We'll call you, the body, the user's own number in full: rule 9 allows it here,
//   the three steps as tiles, the note, See prize status and Change name or phone);
// - `/claim/status`: "Your account › Prize status", the title, the card with the prize, the masked number (rule 9: the
//   board draws it in full, plan D2), Change name or phone and the timeline, beside the photo switch and the Telegram
//   card (only an https Telegram link from `/config`: plan D12);
// - the gate's other states (G7, forfeited, only the winner, offline, error: plan D9): the heading, then the phone's state
//   in one card.
// The reads, the routing and the writes are the phone pages' (claim-route.tsx, use-confirm-form.ts, status-screen.tsx),
// handed in or shared: this chunk lays them out.
import type { Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { Button, PhoneField, Photo, TextField, TrophyIcon, safePhoto } from "@drop/ui/kit";
import { useId, useRef, type ReactNode } from "react";
import { useConfig } from "../../../config/use-config";
import { WRAP } from "../../../shell/desktop/skeleton-shapes";
import { ShellLink } from "../../../shell/shell-link";
import { telegramHref } from "../../help/support-links";
import { InfoIcon, PhoneIcon, spaced, useCalledNote } from "../called-screen";
import { ACCOUNT, BACK, type ClaimScreenProps } from "../claim-route";
import type { ClaimPath } from "../claim-view";
import { useClaimSteps } from "../components/next-steps";
import { PencilMark } from "../confirm-screen";
import {
  Forfeited,
  PhotoSwitch,
  TimelineSteps,
  Unreachable,
  useRefusedNotice,
  useTimeline,
  useWhoLine,
  type TimelineLook,
} from "../status-screen";
import { useConfirmForm } from "../use-confirm-form";
import { useWonLine } from "../use-won-line";
import { CLAIM_BOX } from "./claim-skeleton";
import type { DesktopClaimProps } from "./desktop-claim-lazy";
import styles from "./desktop.module.css";

export function DesktopClaim({ path, content }: DesktopClaimProps) {
  if ("state" in content) return <StatePage path={path}>{content.state}</StatePage>;
  const props = content.screen;
  if (path === "/claim") return <ConfirmPage {...props} />;
  if (path === "/claim/called") return <CalledPage {...props} />;
  if (props.claim.status === "UNREACHABLE") {
    return (
      <StatePage path={path}>
        <Unreachable {...props} />
      </StatePage>
    );
  }
  if (props.claim.status === "FORFEITED") {
    return (
      <StatePage path={path}>
        <Forfeited {...props} />
      </StatePage>
    );
  }
  return <StatusPage {...props} />;
}

/**
 * The page under the top bar: the breadcrumb "Your account › <title>" and the title, then the page's own blocks; or,
 * `centred` ("We'll call you"), the page's card alone (it draws its own h1).
 */
function Page({
  title,
  centred = false,
  children,
}: {
  title: string;
  centred?: boolean;
  children: ReactNode;
}) {
  const confirm = useT("claimConfirm");
  return (
    <main data-desktop-claim="" className={centred ? CLAIM_BOX.pageCentred : CLAIM_BOX.page}>
      <div className={WRAP}>
        {centred ? null : (
          <p className={CLAIM_BOX.crumb}>
            <ShellLink href={ACCOUNT} className={`${styles.crumbLink} focus-ring`}>
              {confirm("crumb")}
            </ShellLink>{" "}
            <span aria-hidden="true" className={styles.crumbSep}>
              ›
            </span>{" "}
            {title}
          </p>
        )}
        {centred ? null : <h1 className={CLAIM_BOX.title}>{title}</h1>}
        {children}
      </div>
    </main>
  );
}

/** The page's title by path (the phone's back bar title; "We'll call you" for H5's states). */
function useTitle(path: ClaimPath): string {
  const confirm = useT("claimConfirm");
  const called = useT("claimCallBack");
  const status = useT("claimStatus");
  return path === "/claim"
    ? confirm("title")
    : path === "/claim/called"
      ? called("title")
      : status("title");
}

/** One of the gate's states, or G7 / forfeited: the heading, then the phone's state in one card (plan D9). */
function StatePage({ path, children }: { path: ClaimPath; children: ReactNode }) {
  const title = useTitle(path);
  return (
    <Page title={title}>
      <div className={`${styles.card} ${styles.stateCard}`}>{children}</div>
    </Page>
  );
}

// ——— Check your name and phone ———

function ConfirmPage(props: ClaimScreenProps) {
  const { claim, drop, api } = props;
  const t = useT("claimConfirm");
  const nameRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const form = useConfirmForm(props, { name: nameRef, phone: phoneRef });
  const wonLine = useWonLine({ api, dropId: claim.dropId });
  return (
    <Page title={t("title")}>
      <div className={CLAIM_BOX.columns}>
        <form
          noValidate
          onSubmit={form.submit}
          className={`${CLAIM_BOX.main} ${styles.card} ${styles.formCard}`}
        >
          <h2 className={styles.h2}>{t("heading")}</h2>
          <p className={styles.sub}>{t("sub")}</p>
          <div className={styles.fields}>
            <div ref={nameRef}>
              <TextField
                label={t("nameLabel")}
                value={form.nameValue}
                onChange={form.onName}
                readOnly={!form.editable}
                autoComplete="name"
                maxLength={form.nameMaxLength}
                help={form.editable ? t("nameHelp") : t("nameHelpKyc")}
                {...(form.editable ? { trailing: <PencilMark className={styles.pencil} /> } : {})}
                {...(form.nameError ? { error: form.nameError } : {})}
              />
            </div>
            <div ref={phoneRef} className={styles.phoneField}>
              <p aria-hidden="true" className={styles.phoneLabel}>
                {t("phoneLabel")}
              </p>
              <PhoneField
                label={t("phoneLabel")}
                value={form.phone}
                onChange={form.onPhone}
                help={t("phoneHelp")}
                {...(form.phoneError ? { error: form.phoneError } : {})}
              />
            </div>
          </div>
          <div className={styles.formFoot}>
            {form.formError ? (
              <p role="alert" className={styles.formError}>
                {form.formError}
              </p>
            ) : null}
            <div className={styles.formActions}>
              <span className={styles.cta}>
                <Button type="submit" loading={form.pending}>
                  {t("cta")}
                </Button>
              </span>
              <ShellLink href={BACK} className={`${styles.later} focus-ring`}>
                {t("later")}
              </ShellLink>
            </div>
          </div>
        </form>
        <div data-aside="" className={CLAIM_BOX.aside}>
          <PrizeCard drop={drop} line={wonLine} />
          <StepsList />
        </div>
      </div>
    </Page>
  );
}

/** The aside's prize card: the photo on its stage, YOU WON, the name, the won line (none until the result is read). */
function PrizeCard({ drop, line }: { drop: Schemas["DropDetail"]; line: string | null }) {
  const t = useT("claimConfirm");
  const photo = safePhoto(drop.product.image ?? drop.product.imageSmall);
  return (
    <div className={`${styles.card} ${styles.prizeCard}`}>
      <span aria-hidden="true" className={styles.stage}>
        {photo ? <Photo src={photo} alt="" className={styles.stagePhoto} /> : null}
      </span>
      <div className={styles.prizeText}>
        <span className={styles.won}>
          <TrophyIcon className={styles.wonIcon} />
          {t("won")}
        </span>
        <b className={styles.prizeName}>{drop.product.name}</b>
        {line ? <span className={styles.prizeLine}>{line}</span> : null}
      </div>
    </div>
  );
}

/** What happens next, the aside's list. */
function StepsList() {
  const t = useT("claimConfirm");
  const steps = useClaimSteps();
  const heading = useId();
  return (
    <section aria-labelledby={heading} className={`${styles.card} ${styles.steps}`}>
      <h2 id={heading} className={styles.stepsTitle}>
        {t("nextH")}
      </h2>
      <ol className={styles.stepList}>
        {steps.map((step, index) => (
          <li key={index} className={styles.step}>
            <span
              aria-hidden="true"
              className={`${styles.num} ${index === 0 ? styles.numFirst : ""}`}
            >
              {index + 1}
            </span>
            <span className={styles.stepText}>
              <b className={styles.stepTitle}>{step.title}</b>
              <span className={styles.stepLine}>{step.line}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ——— We'll call you ———

function CalledPage({ claim, drop, linkTo, api }: ClaimScreenProps) {
  const t = useT("claimCallBack");
  const confirm = useT("claimConfirm");
  const steps = useClaimSteps();
  const note = useCalledNote(api, styles.noteStrong);
  return (
    <Page title={t("title")} centred>
      <div className={CLAIM_BOX.centred}>
        <div className={`${CLAIM_BOX.centredCard} ${styles.card} ${styles.calledCard}`}>
          <span aria-hidden="true" className={styles.callIcon}>
            <PhoneIcon size={38} />
          </span>
          <h1 className={styles.calledTitle}>{t("title")}</h1>
          <p className={styles.calledBody}>
            {t("body", { name: claim.recipientName ?? "", product: drop.product.name })}
          </p>
          {claim.contactPhone ? (
            <p className={styles.number}>{spaced(claim.contactPhone)}</p>
          ) : null}
          <ol aria-label={confirm("nextH")} className={styles.tiles}>
            {steps.map((step, index) => (
              <li key={index} className={styles.tile}>
                <span
                  aria-hidden="true"
                  className={`${styles.num} ${index === 0 ? styles.numFirst : ""}`}
                >
                  {index + 1}
                </span>
                <b className={styles.tileTitle}>{step.title}</b>
                <span className={styles.tileLine}>{step.line}</span>
              </li>
            ))}
          </ol>
          <p className={styles.note}>
            <InfoIcon className={styles.noteIcon} />
            <span className={styles.noteText}>
              {note.map((line, index) => (
                <span key={index}>{line}</span>
              ))}
            </span>
          </p>
          <div className={styles.calledActions}>
            <span className={styles.calledButton}>
              <Button href={linkTo("/claim/status") as `/${string}`} Link={ShellLink}>
                {t("status")}
              </Button>
            </span>
            {claim.detailsEditable ? (
              <ShellLink
                href={linkTo("/claim")}
                className={`${styles.ghost} ${styles.calledButton} focus-ring`}
              >
                {t("edit")}
              </ShellLink>
            ) : null}
          </div>
        </div>
      </div>
    </Page>
  );
}

// ——— Prize status ———

function StatusPage({ claim, drop, linkTo, api, session }: ClaimScreenProps) {
  const t = useT("claimStatus");
  const rows = useTimeline(claim);
  const who = useWhoLine(claim);
  const notice = useRefusedNotice(claim);
  const config = useConfig(api);
  // The card says Telegram, and the contract only says a URL: the card only for a Telegram link (the shared rule).
  const telegram = config.fromServer ? telegramHref(config.support.chatUrl) : null;
  const photo = safePhoto(drop.product.imageSmall ?? drop.product.image);
  return (
    <Page title={t("title")}>
      <div className={CLAIM_BOX.columns}>
        <div className={`${CLAIM_BOX.main} ${styles.card} ${styles.statusCard}`}>
          {notice ? (
            <p role="status" className={styles.notice}>
              {t("invalidState")}
            </p>
          ) : null}
          <div className={styles.head}>
            <span aria-hidden="true" className={styles.headTile}>
              {photo ? <Photo src={photo} alt="" className={styles.headPhoto} /> : null}
            </span>
            <span className={styles.headText}>
              <b className={styles.headName}>{drop.product.name}</b>
              {who ? <span className={styles.headWho}>{who}</span> : null}
            </span>
            {claim.detailsEditable ? (
              <ShellLink
                href={linkTo("/claim")}
                className={`${styles.ghost} ${styles.headChange} focus-ring`}
              >
                {t("edit")}
              </ShellLink>
            ) : null}
          </div>
          <TimelineSteps rows={rows} look={styles as TimelineLook} className={styles.timeline!} />
        </div>
        <div data-aside="" className={CLAIM_BOX.aside}>
          <PhotoSwitch
            claim={claim}
            api={api}
            session={session}
            look={{ card: styles.photoCard!, title: styles.photoTitle!, sub: styles.photoSub! }}
          />
          {telegram ? <TelegramCard href={telegram} /> : null}
        </div>
      </div>
    </Page>
  );
}

/** "Questions about your prize?": the Telegram chat from `/config` (a new tab; the shared link rule). */
function TelegramCard({ href }: { href: string }) {
  const t = useT("claimStatus");
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-telegram=""
      className={`${styles.telegram} focus-ring`}
    >
      <span aria-hidden="true" className={styles.tgCircle}>
        <svg viewBox="0 0 24 24" className={styles.tgIcon}>
          <path d="M21 4L3 11l6 2 2 6 3-4 4 3z" fill="currentColor" />
        </svg>
      </span>
      <span className={styles.tgText}>
        <b className={styles.tgTitle}>{t("helpT")}</b>
        <span className={styles.tgBody}>{t("helpB")}</span>
      </span>
    </a>
  );
}

"use client";

// "You pick the next prize" (docs/drop-handoff-v3/FRONTEND.md §2 item 9 and §4 item 8; F81), on both Homes:
// - a guest: the prizes with their percent bars, "Sign in to vote" (the sign-in sheet over Home), and "N votes so far ·
//   voting ends {day}"; no row looks chosen (plan D2);
// - signed in, before voting: each prize a button ("Tap a prize to vote · N votes so far"), no bars or percents (D1); a
//   tap locks every row, the tapped one with a spinner, until the server answers (rule 2);
// - signed in, after voting (`Me.openPollChoice` for this poll): your prize with a 2 px indigo border, the bars and
//   percents, "You voted for {label}".
// No poll, a failed read, or a poll a vote found over: no section. `Poll.title` isn't drawn (D3).
import { type Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { createContext, useContext, useId, type CSSProperties, type ReactNode } from "react";
import { ShellLink } from "../../../shell/shell-link";
import { useMe, type HomeDeps } from "../home-data";
import { signInHref } from "../sign-in-href";
import { useEndDay, useServerMinuteNow } from "./end-day";
import { BallotIcon, TickIcon, VoteSpinner } from "./icons";
import { useCurrentPoll, useVote } from "./use-vote";

/** Whether the card sits in a grid (the desktop Home, F93): no top margin of its own. */
const Flush = createContext(false);

type Poll = Schemas["Poll"];
type Option = Schemas["PollOption"];

/** The chosen prize's 2 px indigo border (the board), inline: a one-off, so no new utility in the shared stylesheet. */
const CHOSEN_RING: CSSProperties = { boxShadow: "inset 0 0 0 2px var(--c-indigo)" };
const ROW =
  "relative flex min-h-tap-min w-full items-center gap-s-4 overflow-hidden rounded-box bg-white px-s-6 text-left inset-shadow-ring-1";

/** The radio dot before a prize: empty, or filled for your choice. */
function Dot({ chosen }: { chosen: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex size-5 shrink-0 items-center justify-center rounded-pill ${chosen ? "bg-indigo text-indigo" : "text-muted"}`}
      style={{ boxShadow: "inset 0 0 0 2px currentColor" }}
    >
      {chosen ? <span className="size-2 rounded-pill bg-white" /> : null}
    </span>
  );
}

/** A prize's row inside: the bar (when percents show), the dot, the label and the percent or the spinner. */
function RowInside({
  option,
  chosen,
  showPercent,
  busy,
}: {
  option: Option;
  chosen: boolean;
  showPercent: boolean;
  busy: boolean;
}) {
  const t = useT("home");
  return (
    <>
      {showPercent ? (
        <span
          aria-hidden="true"
          data-bar={option.percent}
          className={`absolute inset-y-0 left-0 ${chosen ? "bg-mint-soft-line" : "bg-line-soft"}`}
          style={{ width: `${option.percent}%`, opacity: chosen ? 0.6 : 1 }}
        />
      ) : null}
      <Dot chosen={chosen} />
      <span className="relative min-w-0 flex-1 text-v2-body font-bold text-text">
        {option.label}
      </span>
      {busy ? (
        <VoteSpinner />
      ) : showPercent ? (
        <span className="relative text-v2-body font-bold text-text tabular-nums">
          {t("votePct", { percent: option.percent })}
        </span>
      ) : null}
      {/* Your prize's border over its bar, all the way round (the board). */}
      {chosen ? (
        <span
          aria-hidden="true"
          data-chosen-ring=""
          className="pointer-events-none absolute inset-0 rounded-box"
          style={CHOSEN_RING}
        />
      ) : null}
    </>
  );
}

/** The card: the tile, the heading and its line, then the rows and whatever goes under them. */
function VoteCard({
  state,
  headingId,
  children,
}: {
  state: "guest" | "before" | "after";
  headingId: string;
  children: ReactNode;
}) {
  const t = useT("home");
  const flush = useContext(Flush);
  return (
    <section
      aria-labelledby={headingId}
      data-vote={state}
      className={`${flush ? "" : "mt-s-10"} rounded-v3-card bg-white p-s-7 shadow-card-v3 inset-shadow-ring-1`}
    >
      <div className="flex gap-s-5">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-box bg-indigo-tint text-indigo"
        >
          <BallotIcon />
        </span>
        <div className="min-w-0">
          <h2 id={headingId} className="text-v2-title text-text">
            {t("voteT")}
          </h2>
          <p className="mt-s-1 text-caption text-text-3">{t("voteSub")}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

/** A guest: the prizes with their percents, Sign in to vote, the votes so far and the end day. */
function GuestVote({ poll }: { poll: Poll }) {
  const t = useT("home");
  const headingId = useId();
  const endDay = useEndDay();
  const now = useServerMinuteNow(Date.parse(poll.endsAt));
  return (
    <VoteCard state="guest" headingId={headingId}>
      <ul className="mt-s-7 flex flex-col gap-s-4">
        {poll.options.map((option) => (
          <li key={option.id} className={ROW}>
            <RowInside option={option} chosen={false} showPercent busy={false} />
          </li>
        ))}
      </ul>
      <ShellLink
        href={signInHref()}
        className="mt-s-5 inline-flex min-h-btn-h-2 w-full items-center justify-center rounded-box bg-indigo px-s-7 text-v2-body font-bold text-white focus-ring active:bg-indigo-2"
      >
        {t("voteBtn")}
      </ShellLink>
      <p className="mt-s-5 text-center text-caption text-text-3">
        {t("voteFoot", { count: poll.totalVotes, day: endDay(poll.endsAt, now) })}
      </p>
    </VoteCard>
  );
}

/** Signed in: tap a prize to vote; once your vote is in, your prize, the percents and "You voted for". */
function PlayerVote({ poll, deps }: { poll: Poll; deps: HomeDeps }) {
  const t = useT("home");
  const common = useT("common");
  const headingId = useId();
  const footId = useId();
  const me = useMe(deps);
  const { vote, retry, pendingOption, failed } = useVote(poll, deps);
  // Your vote, only for the poll shown (a copy from an earlier poll counts as not voted: the contract).
  const choice = me.data?.openPollChoice;
  const chosen =
    choice?.pollId === poll.id ? poll.options.find((o) => o.id === choice.optionId) : undefined;
  // Wait for `/me` (the shell has read it): a player who voted never sees "Tap a prize" first (plan D10).
  if (me.data === undefined && !me.isError) return null;
  if (chosen) {
    return (
      <VoteCard state="after" headingId={headingId}>
        <ul className="mt-s-7 flex flex-col gap-s-4">
          {poll.options.map((option) => {
            const mine = option.id === chosen.id;
            return (
              <li key={option.id} className={ROW} aria-current={mine ? "true" : undefined}>
                <RowInside option={option} chosen={mine} showPercent busy={false} />
              </li>
            );
          })}
        </ul>
        <p className="mt-s-5 flex items-start gap-s-2 text-caption font-semibold text-green-text">
          {/* One text line tall, so the tick sits on the first line when the Amharic line wraps. */}
          <span className="flex h-5 items-center">
            <TickIcon />
          </span>
          {t("voted", { label: chosen.label })}
        </p>
      </VoteCard>
    );
  }
  const locked = pendingOption !== null;
  return (
    <VoteCard state="before" headingId={headingId}>
      <ul className="mt-s-7 flex flex-col gap-s-4">
        {poll.options.map((option) => {
          const busy = pendingOption === option.id;
          return (
            <li key={option.id}>
              <button
                type="button"
                className={`${ROW} focus-ring active:bg-paper`}
                aria-describedby={footId}
                aria-busy={busy || undefined}
                aria-disabled={locked || undefined}
                onClick={() => vote(option.id)}
              >
                <RowInside option={option} chosen={false} showPercent={false} busy={busy} />
                {busy ? <span className="sr-only">{common("busy")}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {failed ? (
        <div className="mt-s-5 flex items-center justify-between gap-s-3">
          <p role="alert" className="text-body-s text-red-text">
            {common("errorTitle")}
          </p>
          <button
            type="button"
            onClick={retry}
            className="min-h-tap-min min-w-tap-min shrink-0 rounded-sm px-s-3 text-body-s font-semibold text-link focus-ring active:bg-line-soft"
          >
            {common("tryAgain")}
          </button>
        </div>
      ) : null}
      <p id={footId} className="mt-s-5 text-center text-caption text-text-3">
        {t("voteNow", { count: poll.totalVotes })}
      </p>
    </VoteCard>
  );
}

/** The section on a Home: nothing without a current poll (or while it loads, or when its read failed). */
export function VoteSection({
  guest,
  deps,
  flush = false,
}: {
  guest: boolean;
  deps: HomeDeps;
  /** In the desktop Home's grid (F93): no space above it, the row's gap does that. */
  flush?: boolean;
}) {
  const poll = useCurrentPoll(deps);
  if (!poll.data) return null;
  return (
    <Flush value={flush}>
      {guest ? <GuestVote poll={poll.data} /> : <PlayerVote poll={poll.data} deps={deps} />}
    </Flush>
  );
}

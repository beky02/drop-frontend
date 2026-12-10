// A finished practice round's figures, carried to Done in its URL (F110 plan D3): the boards put Done after the free
// round, and its chips are the round's (your bids, ETB 0, how long). Practice is client-only (rule 6), so the URL is the
// one place both pages share: it survives a reload and Back, holds nothing personal, and a hand-made one only changes a
// practice page. Read with `useSearchParams` inside `<Suspense>` (static export).

export interface RoundResult {
  /** Your bid was the last when the clock hit 0:00. */
  won: boolean;
  /** How many bids you made (the winning one is the last of them). */
  bids: number;
  /** From Start to 0:00, in whole seconds. */
  seconds: number;
}

/** A round is about a minute: anything past these bounds didn't come from the app. */
const MAX_BIDS = 99;
const MAX_SECONDS = 3600;

/** Done's URL for a finished round. */
export function resultHref({ won, bids, seconds }: RoundResult): `/${string}` {
  return `/practice/done/?r=${won ? "won" : "lost"}&bids=${bids}&s=${seconds}`;
}

const count = (value: string | null, max: number): number | null => {
  if (value === null || !/^\d{1,4}$/.test(value)) return null;
  const n = Number(value);
  return n <= max ? n : null;
};

/** The round in Done's URL, or null (opened bare, or figures the app never writes: a win needs your bid). */
export function parseResult(params: Pick<URLSearchParams, "get">): RoundResult | null {
  const r = params.get("r");
  const bids = count(params.get("bids"), MAX_BIDS);
  const seconds = count(params.get("s"), MAX_SECONDS);
  if ((r !== "won" && r !== "lost") || bids === null || seconds === null) return null;
  if (r === "won" && bids === 0) return null;
  return { won: r === "won", bids, seconds };
}

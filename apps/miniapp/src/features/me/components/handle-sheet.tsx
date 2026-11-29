"use client";

// The rename sheet (`/me/?sheet=handle`, F30c): not drawn on a board, so it is V2MeLanguage's Sheet with V2AuthProfile's
// nickname field (boards.md §5.1). The field opens on the user's nickname; as they type, the check says whether a new
// one is free (features/handle). Save renames it (`PATCH /me/handle`, one key per tap: handle-sheet-save.ts); every
// refusal has its own line, and nothing says the nickname changed until the server has said so and `/me` is read
// again: then the sheet closes with a toast and the card shows the server's nickname (rule 2).
import { isOutcomeUnknown, toProblem, type ApiClient, type Schemas } from "@drop/api";
import { serverNowMs } from "@drop/core-ts";
import { useFormatDate, useT } from "@drop/i18n";
import { useNow } from "@drop/ui";
import { Button, Sheet } from "@drop/ui/kit";
import { useState } from "react";
import { useConfig } from "../../../config/use-config";
import type { Session } from "../../../lib/session";
import { useToasts } from "../../../state/toasts";
import { useServerOffset } from "../../drops/live-slots";
import { reasonLine } from "../../handle/handle-lines";
import { NicknameField } from "../../handle/nickname-field";
import { useHandleCheck } from "../../handle/use-handle-check";
import { isBusy, useHandleSave } from "./handle-sheet-save";
import { PencilIcon } from "./me-icons";

type Me = Schemas["Me"];

/**
 * How far ahead of this phone's estimate of the server's clock a time still counts as now. Since 0.13.26 the server
 * says "allowed" with the time of its answer, which a phone clock behind the server's, or the shared ticker's last
 * minute, would read as a few seconds or minutes ahead: the sheet never shows a block the server lifted. Near a real
 * block's end the server's own TOO_SOON on Save answers, as it always does (F30e).
 */
const NOW_WITHIN_MS = 10 * 60_000;

/** When the next rename is allowed, if it is still ahead on the server's clock (`Me.handleChangeableAt`, 0.13.26). */
function useChangeableAt(me: Me): string | null {
  const now = useNow(60_000);
  const offset = useServerOffset();
  const at = me.handleChangeableAt;
  if (now === null) return null;
  const serverNow = serverNowMs({ clientNowMs: now, serverOffsetMs: offset ?? 0 });
  return Date.parse(at) > serverNow + NOW_WITHIN_MS ? at : null;
}

type SheetProps = {
  open: boolean;
  onClose: () => void;
  me: Me;
  api: ApiClient;
  session: Session;
};

/**
 * Each opening mounts a fresh sheet (review Q3): the nickname the server has now, no earlier answer, line or key. The
 * count moves while rendering (React's "adjust state on a prop change"), never from an effect.
 */
export function HandleSheet(props: SheetProps) {
  const [openings, setOpenings] = useState(props.open ? 1 : 0);
  const [wasOpen, setWasOpen] = useState(props.open);
  if (props.open !== wasOpen) {
    setWasOpen(props.open);
    if (props.open) setOpenings((count) => count + 1);
  }
  return <OpenedSheet key={openings} {...props} />;
}

function OpenedSheet({ open, onClose, me, api, session }: SheetProps) {
  const t = useT("me");
  const auth = useT("auth");
  const common = useT("common");
  const formatDate = useFormatDate();
  const push = useToasts((state) => state.push);
  const rule = useConfig(api).handle;
  const [value, setValue] = useState(me.handle);
  const save = useHandleSave({
    api,
    session,
    onSaved: () => {
      push({ title: t("nickSaved"), tone: "success" });
      onClose();
    },
  });
  // Shut, it checks nothing (review Q4): your own nickname is never sent.
  const check = useHandleCheck(api, open ? value : me.handle, { own: me.handle, rule });
  const changeableAt = useChangeableAt(me);

  // The last answer: a refusal of this nickname shows under the field; the others under it all.
  // An answer lost after the rename landed is no failure: `/me` has the nickname sent (review Q1).
  const landed = save.sentHandle === me.handle && isOutcomeUnknown(save.error);
  const problem = save.error && !landed ? toProblem(save.error) : null;
  const forThis = save.sentHandle === value;
  let fieldError: string | undefined;
  let line: string | null = null;
  let soonUntil = changeableAt;
  let soonUndated = false;
  let retry = false;
  if (problem && !save.busy) {
    if (problem.code === "HANDLE_CHANGE_TOO_SOON") {
      // `nextChangeAt` is "always present with it"; without one (or a malformed one), the rule says why (review Q6).
      if (problem.nextChangeAt) soonUntil = problem.nextChangeAt;
      else soonUndated = soonUntil === null;
    } else if (problem.code === "HANDLE_LOCKED_LIVE") line = t("nickLocked");
    else if (forThis && problem.code === "HANDLE_TAKEN") fieldError = auth("nickTaken");
    else if (forThis && problem.code === "HANDLE_INVALID")
      fieldError = reasonLine(auth, problem.reason ?? "NOT_ALLOWED", rule);
    else if (forThis && isBusy(save.error)) {
      line = t("nickBusy");
      retry = true;
    } else if (forThis) {
      line = t("saveFailed");
      // No answer, or one without a code: the same key goes again (rule 5).
      retry = problem.code === "NETWORK" || problem.code === "UNKNOWN";
    }
  }
  if (soonUntil) line = t("nickTooSoon", { when: formatDate(soonUntil, "startsAt") });
  else if (soonUndated) line = t("nickRule");

  const ready = check.kind === "free" || check.kind === "unknown";
  const disabled = soonUntil !== null || soonUndated || fieldError !== undefined || !ready;

  return (
    <Sheet
      open={open}
      // While the rename is on its way the sheet stays: its answer is never hidden (rule 2, review Q5).
      onClose={save.busy ? () => {} : onClose}
      title={t("nickTitle")}
      thumbnail={
        // The kit's slot is a 52 px tile made for a photo: the icon centred in it.
        <span className="flex size-full items-center justify-center text-text">
          <PencilIcon size={20} />
        </span>
      }
      footer={
        <Button
          variant="primary"
          loading={save.busy}
          busyLabel={common("busy")}
          disabled={disabled && !save.busy}
          onClick={() => save.save(value)}
        >
          {retry ? common("tryAgain") : t("nickSave")}
        </Button>
      }
    >
      <p id="me-nick-rule" className="text-caption text-text-3">
        {t("nickRule")}
      </p>
      <div className="mt-s-6">
        <NicknameField
          value={value}
          onChange={setValue}
          check={check}
          rule={rule}
          {...(check.kind === "same" ? { help: t("nickSame") } : {})}
          {...(fieldError ? { error: fieldError } : {})}
          disabled={save.busy}
        />
      </div>
      {line ? (
        <p role="alert" className="mt-s-5 text-caption font-bold text-red-text">
          {line}
        </p>
      ) : null}
    </Sheet>
  );
}

"use client";

// The live room on desktop (F106; the owner's boards "Desktop · Live room", 1440 px; from 1024 px), in the shell's
// desktop chrome (the top bar with Drops current above, the footer under it): the room's notices across the top, then
// the stage card and the bid log card on the left, the action column on the right. It draws the model the room's one
// hook decided (use-room.ts) and decides nothing itself: the server's state, the lock, the clock and every amount are
// the phone room's. Its copy (`liveRoomEdgeCases`) and stylesheet come with this chunk only.
import { WithMessages, useT } from "@drop/i18n";
import { messages as liveRoomEdgeCases } from "@drop/i18n/messages/liveRoomEdgeCases";
import type { RefObject } from "react";
import { WRAP } from "../../../shell/desktop/skeleton-shapes";
import { RoomBoundary } from "../room-boundary";
import { RoomAnnouncements, RoomNotices } from "../room-notices";
import { unlockSound } from "../room-sound";
import type { RoomModel } from "../use-room";
import { ActionColumn } from "./action-column";
import { BidLog } from "./bid-log";
import styles from "./desktop.module.css";
import { ROOM_BOX } from "./room-skeleton";
import { Stage } from "./stage";

const COPY = { liveRoomEdgeCases } as const;

type Props = {
  model: RoomModel;
  /** The box holding the bid button, where focus goes back when phase 2's top-up sheet closes. */
  barRef: RefObject<HTMLDivElement | null>;
};

export function DesktopRoom(props: Props) {
  return (
    <WithMessages add={COPY}>
      <Room {...props} />
    </WithMessages>
  );
}

function Room({ model, barRef }: Props) {
  const t = useT("live");
  const { dropId, live, snapshot, product, player, off, sound } = model;
  return (
    // A click in the room lets its tones play while Me's "Sound effects" is on (the phone room's rule).
    <main
      data-desktop-room=""
      className={ROOM_BOX.page}
      onClickCapture={sound ? unlockSound : undefined}
      onPointerUpCapture={sound ? unlockSound : undefined}
    >
      <div className={WRAP}>
        <h1 className="sr-only">{t("roomTitle")}</h1>
        <div className={styles.notices}>
          <RoomNotices
            dropId={dropId}
            live={live}
            over={model.over}
            dropPhases={product?.phases ?? null}
          />
        </div>
        <RoomAnnouncements player={player} snapshot={snapshot} leadingSaid={model.leadingSaid} />
        <div className={`${ROOM_BOX.columns} ${off ? styles.off : ""}`}>
          <div className={ROOM_BOX.main}>
            {/* Each card fails alone (the kit throws on input the contract doesn't bound): the clock and the button
                stay (F03b note). */}
            <RoomBoundary>
              <Stage model={model} />
            </RoomBoundary>
            <RoomBoundary fallback={null}>
              <BidLog
                rows={snapshot.recentBids}
                myHandle={model.myHandle}
                serverOffsetMs={model.serverOffsetMs}
              />
            </RoomBoundary>
          </div>
          <div ref={barRef} data-room-actions="" className={ROOM_BOX.aside}>
            <RoomBoundary>
              <ActionColumn model={model} />
            </RoomBoundary>
          </div>
        </div>
      </div>
    </main>
  );
}

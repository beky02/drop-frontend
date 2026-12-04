"use client";

// The room's top-up sheet (phase 2's C9a, `flags.topup`) with its own copy (F73). The room loads this module only when a
// top-up opens (room-screen's `lazy`), so the sheet's lines (`topup`, and `join`'s top-up states) come with it instead of
// in every room page's payload; `live` and `common` are already there.
import { WithMessages } from "@drop/i18n";
import { messages as join } from "@drop/i18n/messages/join";
import { messages as topup } from "@drop/i18n/messages/topup";
import type { ComponentProps } from "react";
import { TopupSheet } from "../topup/topup-sheet";

const COPY = { join, topup };

export function RoomTopupSheet(props: ComponentProps<typeof TopupSheet>) {
  return (
    <WithMessages add={COPY}>
      <TopupSheet {...props} />
    </WithMessages>
  );
}

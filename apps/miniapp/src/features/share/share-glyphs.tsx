// The share targets' marks (F90's share row, F95's desktop menu): the apps' own colours with their glyphs in white.
// Names, not copy (the share sheet's rule): "Telegram", "WhatsApp" and "Facebook" read the same in every language.
import type { ReactNode } from "react";

export type ShareApp = "telegram" | "whatsapp" | "facebook";

export const SHARE_APPS: readonly { key: ShareApp; name: string; bg: string; glyph: ReactNode }[] =
  [
    {
      key: "telegram",
      name: "Telegram",
      bg: "bg-telegram",
      glyph: <path d="M21 4L3 11l6 2 2 6 3-4 4 3z" fill="#fff" />,
    },
    {
      key: "whatsapp",
      name: "WhatsApp",
      bg: "bg-whatsapp",
      glyph: <path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z" fill="#fff" />,
    },
    {
      key: "facebook",
      name: "Facebook",
      bg: "bg-facebook",
      glyph: (
        <path
          d="M13.5 21v-7.5H16l.4-3h-2.9V8.7c0-.9.3-1.4 1.5-1.4h1.5V4.6c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.2H8.1v3h2.5V21z"
          fill="#fff"
        />
      ),
    },
  ];

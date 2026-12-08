"use client";

// Share on desktop (F95 plan D11): the panel's Share button opens a small menu instead of the phone's sheet — Telegram
// and WhatsApp with the approved message and the link, Facebook the link alone (F90's targets, `shareTargets`), and Copy
// link (`copyDropLink`, the approved toasts). A menu button: ↓/↑, Home and End move through it, Esc closes it and
// gives focus back to the button, Tab or a click outside closes it. The link is G6's share page only (`shareLinkFor`).
import { useT } from "@drop/i18n";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useToasts } from "../../state/toasts";
import { SHARE_APPS } from "./share-glyphs";
import { copyDropLink, shareTargets } from "./share-link";
import styles from "./share-menu.module.css";

export function ShareMenu({
  link,
  message,
  className,
  children,
}: {
  /** G6's share page for this drop. */
  link: string;
  /** The approved message (`share.msg`) for Telegram and WhatsApp. */
  message: string;
  /** The trigger's look. */
  className: string;
  /** The trigger's content (its icon and "Share"). */
  children: ReactNode;
}) {
  const share = useT("share");
  const detail = useT("detail");
  const push = useToasts((state) => state.push);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLUListElement>(null);
  const menuId = useId();
  const targets = shareTargets(link, message);
  const items = () => [
    ...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []),
  ];

  // Opened: the first item takes focus; a press anywhere outside closes the menu (focus stays where it was pressed).
  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    const outside = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const onMenuKey = (event: KeyboardEvent) => {
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const to = (index: number) => {
      event.preventDefault();
      list[(index + list.length) % list.length]?.focus();
    };
    switch (event.key) {
      case "ArrowDown":
        return to(at + 1);
      case "ArrowUp":
        return to(at - 1);
      case "Home":
        return to(0);
      case "End":
        return to(list.length - 1);
      case "Escape":
        event.preventDefault();
        return close();
      case "Tab":
        return setOpen(false);
    }
  };
  const copy = async () => {
    close();
    const copied = (await copyDropLink(link)) === "copied";
    push(
      copied
        ? { title: detail("copied"), tone: "success" }
        : { title: detail("shareFailed"), tone: "error" },
    );
  };

  return (
    <div ref={wrap} className={styles.wrap}>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((was) => !was)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={`${className} focus-ring`}
      >
        {children}
      </button>
      {open ? (
        <ul
          ref={menu}
          id={menuId}
          role="menu"
          aria-label={share("title")}
          onKeyDown={onMenuKey}
          className={styles.menu}
        >
          {SHARE_APPS.map(({ key, name, bg, glyph }) => (
            <li key={key} role="none">
              <a
                role="menuitem"
                tabIndex={-1}
                data-target={key}
                href={targets[key]}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className={`${styles.item} focus-ring`}
              >
                <span aria-hidden="true" className={`${styles.mark} ${bg}`}>
                  <svg viewBox="0 0 24 24">{glyph}</svg>
                </span>
                {name}
              </a>
            </li>
          ))}
          <li role="none">
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              data-target="copy"
              onClick={() => void copy()}
              className={`${styles.item} focus-ring`}
            >
              <span aria-hidden="true" className={`${styles.mark} ${styles.copyMark}`}>
                <svg viewBox="0 0 24 24">
                  <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
                </svg>
              </span>
              {share("copy")}
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  );
}

"use client";

import { useT } from "@drop/i18n";
import { useRef } from "react";
import { CloseIcon, SearchIcon } from "../icons";

type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  /** The hint inside the empty field ("Search a nickname or prize"). */
  placeholder: string;
  /** The field's name for assistive tech (the placeholder isn't one). */
  label: string;
};

/**
 * A search box (V2Winners, V2Drops; 05-design-system §4 "SearchField"): 48 px, a leading search icon, a field border at
 * 3:1 (the owner, 26 Nov 2026) that turns into the 2 px indigo ring while typing, and a clear × once there is text.
 * The icon and the placeholder carry meaning, so they take muted-strong, not muted.
 */
export function SearchField({ value, onChange, placeholder, label }: SearchFieldProps) {
  const t = useT("common");
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex h-tap-min items-center rounded-v2-card bg-white pl-s-6 inset-shadow-ring-field has-[input:focus]:inset-shadow-ring-focus">
      <SearchIcon className="size-4.5 text-muted-strong" />
      <input
        ref={input}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="h-full min-w-0 flex-1 bg-transparent px-s-4 text-body-s text-text outline-none placeholder:text-muted-strong [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value ? (
        <button
          type="button"
          aria-label={t("clear")}
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
          className="flex size-tap-min shrink-0 items-center justify-center rounded-pill text-muted-strong focus-ring"
        >
          <CloseIcon className="size-4.5" />
        </button>
      ) : null}
    </div>
  );
}

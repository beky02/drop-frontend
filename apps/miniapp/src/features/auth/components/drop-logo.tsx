// The DROP mark at the top of the sign-in sheet (the V3 boards): the indigo tile with the mint drop, and the wordmark
// (not copy, as the header's). Decorative: the heading says what the sheet is.
export function DropLogo() {
  return (
    <span aria-hidden="true" className="flex items-center gap-s-4">
      <span className="flex size-[30px] items-center justify-center rounded-[9px] bg-indigo">
        <svg width="16" height="16" viewBox="0 0 24 24">
          <path d="M12 2.5s7 7.4 7 12.5a7 7 0 0 1-14 0c0-5.1 7-12.5 7-12.5z" fill="var(--c-mint)" />
          <path
            d="M12 11v4.5l2.5 1.5"
            fill="none"
            stroke="var(--c-indigo)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="text-[18px] leading-none font-bold tracking-[1.2px]" lang="en">
        DROP
      </span>
    </span>
  );
}

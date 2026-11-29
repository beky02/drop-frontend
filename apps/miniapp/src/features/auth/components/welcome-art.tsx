// A1's brand and hero, drawn as the board V2Auth draws them (decorative: the title says what the screen is).

/** The DROP logo: the indigo tile with the mint drop mark, and the wordmark (not copy, as the header's). */
export function DropLogo() {
  return (
    <div className="flex items-center gap-s-4">
      <span className="flex size-12 items-center justify-center rounded-[15px] bg-indigo">
        <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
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
      <span className="text-[24px] leading-none font-bold tracking-[1.5px]" lang="en">
        DROP
      </span>
    </div>
  );
}

/** A product on its stage with the clock chip (the board's 0:30): an illustration, read as nothing. */
export function WelcomeHero() {
  return (
    <div
      aria-hidden="true"
      className="relative mt-[18px] h-[168px] overflow-hidden rounded-[22px] bg-stage"
    >
      <div className="absolute top-[128px] left-[90px] h-3 w-[150px] rounded-[50%] bg-[rgba(27,26,58,0.10)]" />
      <svg width="170" height="136" viewBox="0 0 200 160" className="absolute top-2 left-[50px]">
        <rect x="104" y="18" width="62" height="126" rx="12" fill="#B9CCDA" />
        <rect x="112" y="28" width="22" height="34" rx="8" fill="#1B1A3A" />
        <circle cx="123" cy="38" r="5" fill="#4A4970" />
        <circle cx="123" cy="53" r="5" fill="#4A4970" />
        <rect x="44" y="10" width="64" height="134" rx="12" fill="#1B1A3A" />
        <rect x="48" y="14" width="56" height="126" rx="9" fill="#4C6FFF" />
        <path
          d="M48 96 C 66 76, 86 116, 104 90 V131 a9 9 0 0 1 -9 9 H57 a9 9 0 0 1 -9 -9z"
          fill="#9DB4FF"
        />
        <path
          d="M48 112 C 70 98, 84 128, 104 110 V131 a9 9 0 0 1 -9 9 H57 a9 9 0 0 1 -9 -9z"
          fill="#C7D3FF"
        />
        <circle cx="76" cy="20" r="2" fill="#1B1A3A" />
      </svg>
      <span className="absolute top-[52px] right-[18px] flex h-[52px] items-center rounded-[26px] bg-white px-s-7 text-[28px] font-extrabold tabular-nums shadow-[inset_0_0_0_1px_var(--c-line),0_6px_16px_rgba(27,26,58,0.12)]">
        0:30
      </span>
    </div>
  );
}

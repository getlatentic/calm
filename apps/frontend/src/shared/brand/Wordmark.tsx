import { BRAND } from "./brand";

/** graspy's sprout: two leaves rising from one stem. */
export function SproutMark({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
      <path d="M12 22V11.5" stroke="#0F7838" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M12 13.5C12 8 7.5 4.5 2.6 5.1C2.6 10.6 6.5 14.1 12 13.5Z" fill="#6BC62A" />
      <path d="M12 11.5C12 6.2 16 2.8 21.4 3.4C21.4 8.9 17 12.1 12 11.5Z" fill="#0F7838" />
    </svg>
  );
}

/** "CALM by graspy": the product name with its maker. ``compact`` drops the maker. */
export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2" aria-label={`${BRAND.name} by ${BRAND.maker}`}>
      <SproutMark />
      <span className="font-(family-name:--font-display) text-[17px] font-bold tracking-[0.06em] text-(--ink)">
        {BRAND.name}
      </span>
      {compact ? null : (
        <span className="text-[13px] text-(--ink-2)">
          by{" "}
          <span className="font-(family-name:--font-wordmark) font-extrabold tracking-[-0.01em] text-(--accent)">
            {BRAND.maker}
          </span>
        </span>
      )}
    </span>
  );
}

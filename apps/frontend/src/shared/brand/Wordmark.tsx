import { BRAND } from "./brand";

/** graspy's sprout: two leaves rising from one stem, in graspy blue. */
export function SproutMark({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="#2893C8" aria-hidden="true">
      <path d="M12 22V12" stroke="#2893C8" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 14C12 9 8 5.7 3.4 6.3 3.4 11.3 7 14.5 12 14Z" />
      <path d="M12 12C12 7.3 15.6 4.1 20.6 4.7 20.6 9.7 16.6 12.7 12 12Z" />
    </svg>
  );
}

const SIZES = {
  md: { mark: 22, name: "text-[17px]", maker: "text-[13px]" },
  lg: { mark: 32, name: "text-[24px]", maker: "text-[17px]" },
};

/** "CALM by graspy": the product name with its maker. ``compact`` drops the maker. */
export function Wordmark({ compact = false, size = "md" }: { compact?: boolean; size?: keyof typeof SIZES }) {
  const scale = SIZES[size];
  return (
    <span className="inline-flex items-center gap-2" aria-label={`${BRAND.name} by ${BRAND.maker}`}>
      <SproutMark size={scale.mark} />
      <span className={`font-(family-name:--font-display) font-bold tracking-[0.06em] text-(--ink) ${scale.name}`}>
        {BRAND.name}
      </span>
      {compact ? null : (
        <span className={`text-(--ink-2) ${scale.maker}`}>
          by{" "}
          <span className="font-(family-name:--font-wordmark) font-extrabold tracking-[-0.01em] text-[#2893C8]">
            {BRAND.maker}
          </span>
        </span>
      )}
    </span>
  );
}

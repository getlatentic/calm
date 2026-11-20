import { BRAND } from "./brand";

const SIZES = {
  md: { name: "text-[24px]", maker: "text-[12px]" },
  lg: { name: "text-[34px]", maker: "text-[15px]" },
};

/**
 * "calm by graspy": calm in graspy's own wordmark style (lowercase Poppins, graspy's deep blue),
 * endorsed by the graspy wordmark in graspy blue. CALM has no mark of its own. ``compact`` drops
 * the endorsement.
 */
export function Wordmark({ compact = false, size = "md" }: { compact?: boolean; size?: keyof typeof SIZES }) {
  const scale = SIZES[size];
  return (
    <span
      className="inline-flex items-baseline gap-1.5 font-(family-name:--font-wordmark) font-extrabold leading-none"
      aria-label={`${BRAND.name} by ${BRAND.maker}`}
    >
      <span className={`tracking-[-0.02em] text-[#00477A] ${scale.name}`}>{BRAND.name.toLowerCase()}</span>
      {compact ? null : (
        <span className={`font-(family-name:--font-body) font-medium text-(--ink-2) ${scale.maker}`}>
          by <span className="font-(family-name:--font-wordmark) font-extrabold text-[#2893C8]">{BRAND.maker}</span>
        </span>
      )}
    </span>
  );
}

import { BRAND } from "./brand";

const SIZES = {
  /** In an app's top bar, beside the page's own name. */
  sm: "text-[18px]",
  md: "text-[24px]",
  lg: "text-[34px]",
};

/** "CALM" in graspy's wordmark face (Poppins) and graspy's deep blue. */
export function Wordmark({ size = "md" }: { size?: keyof typeof SIZES }) {
  return (
    <span
      className={`font-(family-name:--font-wordmark) leading-none font-extrabold tracking-[0.01em] text-[#00477A] ${SIZES[size]}`}
    >
      {BRAND.name}
    </span>
  );
}

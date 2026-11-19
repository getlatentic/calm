import type { ImgHTMLAttributes } from "react";

import { useFigureSources } from "./FigureSources";

/**
 * An image loaded from where the host serves it (``FigureSources.textbookImage``), and from the
 * URL the material names where that copy is missing.
 */
export function TextbookImage({
  src,
  alt = "",
  ...rest
}: ImgHTMLAttributes<HTMLImageElement>) {
  const { textbookImage } = useFigureSources();
  if (!src) return null;
  const local = textbookImage ? textbookImage(src) : src;
  return (
    <img
      {...rest}
      src={local}
      alt={alt}
      onError={(event) => {
        const image = event.currentTarget;
        if (local !== src && image.src !== src) image.src = src;
      }}
    />
  );
}

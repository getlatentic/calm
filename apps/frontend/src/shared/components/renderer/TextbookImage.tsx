import type { ImgHTMLAttributes } from "react";

import { localFigureSrc } from "@/shared/utils/figure-url";

/**
 * An image that loads a textbook image from the API's copy, and from its original URL where
 * the copy is missing. Any other image loads as given.
 */
export function TextbookImage({
  src,
  alt = "",
  ...rest
}: ImgHTMLAttributes<HTMLImageElement>) {
  if (!src) return null;
  const local = localFigureSrc(src);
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

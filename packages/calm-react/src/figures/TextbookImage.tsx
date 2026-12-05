import type { ImgHTMLAttributes, SyntheticEvent } from "react";

import { needsOriginal } from "./figures";
import { useFigureSources } from "./FigureSources";

/**
 * An image loaded from where the host serves it (``FigureSources.textbookImage``), and from the
 * URL the material names where that copy is missing.
 */
export function TextbookImage({ src, alt = "", ...rest }: ImgHTMLAttributes<HTMLImageElement>) {
  const { textbookImage } = useFigureSources();
  if (!src) {
    return null;
  }
  const local = textbookImage ? textbookImage(src) : src;
  const loadOriginal = (event: SyntheticEvent<HTMLImageElement>) => {
    const image = event.currentTarget;
    if (needsOriginal({ local, src, shown: image.src })) {
      image.src = src;
    }
  };
  return <img {...rest} alt={alt} src={local} onError={loadOriginal} />;
}

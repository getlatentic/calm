const GENERATED_ID = /(?:^(?:«|base-ui|radix))|:/;
const ID_ATTRIBUTES = ["id", "for", "aria-labelledby", "aria-controls", "aria-describedby"];

const byCodeUnit = (a: string, b: string): number => {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
};

function stripGeneratedIds(element: HTMLElement): void {
  ID_ATTRIBUTES.forEach((attribute) => {
    const value = element.getAttribute(attribute);
    if (value && GENERATED_ID.test(value)) {
      element.removeAttribute(attribute);
    }
  });
}

function sortClassTokens(element: HTMLElement): void {
  const classes = element.getAttribute("class");
  if (classes) {
    element.setAttribute("class", classes.split(/\s+/).filter(Boolean).sort(byCodeUnit).join(" "));
  }
}

/** A copy of the rendered DOM with generated ids removed and class tokens sorted, so a snapshot shows only real markup changes. */
export function snapshotMarkup(container: HTMLElement): HTMLElement {
  const copy = container.cloneNode(true) as HTMLElement;
  [copy, ...copy.querySelectorAll<HTMLElement>("*")].forEach((element) => {
    stripGeneratedIds(element);
    sortClassTokens(element);
  });
  copy.normalize();
  return copy;
}

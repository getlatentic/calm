/** The text of a PDF export button: busy while the file is being made. */
export function pdfExportLabel(exporting: boolean): string {
  return exporting ? "Exporting…" : "PDF";
}

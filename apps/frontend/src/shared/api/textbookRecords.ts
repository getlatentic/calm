import { apiFetch } from "./client";

/** A source textbook chunk, fetched on demand when a reference is opened. */
export type TextbookRecord = {
  chapter_id: null | string;
  chapter_title: null | string;
  content: string;
  heading: null | string;
  record_id: string;
  record_type: string;
  source_anchor_id: null | string;
  source_html_path: null | string;
};

/** Fetches one source textbook record's content by its record id (e.g. ch02-b005). */
export const getTextbookRecord = (recordId: string): Promise<TextbookRecord> =>
  apiFetch<TextbookRecord>(`/artefacts/textbook-records/${encodeURIComponent(recordId)}`);

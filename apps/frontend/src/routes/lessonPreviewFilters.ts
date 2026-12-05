import type { LessonPreviewFilters } from "@/features/lesson-preview/api";

export const ALL = "all";
export const NO_FILTERS: LessonPreviewFilters = { subject: "", grade: "", term: "", week: "" };

const withAll = (allLabel: string, values: string[], label = (value: string) => value) => [
  { value: ALL, label: allLabel },
  ...values.map((value) => ({ value, label: label(value) })),
];

export const FILTERS: {
  key: keyof LessonPreviewFilters;
  label: string;
  options: { label: string; value: string }[];
}[] = [
  { key: "grade", label: "Class", options: withAll("All classes", ["SS1"]) },
  {
    key: "subject",
    label: "Subject",
    options: withAll("All subjects", ["Mathematics (General)", "Mathematics (Further)"]),
  },
  { key: "term", label: "Term", options: withAll("All terms", ["First Term", "Second Term", "Third Term"]) },
  {
    key: "week",
    label: "Week",
    options: withAll(
      "All weeks",
      Array.from({ length: 13 }, (_, index) => String(index + 1)),
      (week) => `Week ${week}`,
    ),
  },
];

/** What a filter's select shows: the chosen value, or "all" when none is chosen. */
export const selectedValue = (filters: LessonPreviewFilters, key: keyof LessonPreviewFilters) => filters[key] || ALL;

/** The filters after one select changes; choosing "all" clears that filter. */
export const withFilter = (
  filters: LessonPreviewFilters,
  key: keyof LessonPreviewFilters,
  value: string,
): LessonPreviewFilters => ({
  ...filters,
  [key]: value === ALL ? "" : value,
});

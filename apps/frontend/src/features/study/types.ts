/** One lesson of the study whose experiment story anyone may read. */
export interface StudyStory {
  experiment_id: string;
  lesson_title: string;
  term: string | null;
  week: number | null;
}

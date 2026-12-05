/** One lesson of the study whose experiment story anyone may read. */
export type StudyStory = {
  experiment_id: string;
  lesson_title: string;
  term: null | string;
  week: null | number;
};

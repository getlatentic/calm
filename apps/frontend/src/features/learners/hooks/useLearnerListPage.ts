import { useState } from "react";

import { tableView } from "@/shared/components/data-table/tableView";

import { classLede, classStanding, classTableMessages } from "../lib/classListView";
import { useLearnerList } from "./useStudentList";

/** The class's learner list: the page being read, whether the class has learners, and the add-learner dialog. */
export function useLearnerListPage() {
  const list = useLearnerList();
  const [adding, setAdding] = useState(false);
  const { query, search } = list;
  const classSize = query.data?.class_size;
  const standing = classStanding(classSize);
  return {
    list,
    adding,
    setAdding,
    startAdding: () => setAdding(true),
    total: query.data?.total ?? 0,
    classSize: classSize ?? 0,
    bandCounts: query.data?.band_counts,
    notesToReview: query.data?.notes_to_review ?? 0,
    lede: classLede(classSize),
    isEmptyClass: standing === "empty",
    hasLearners: standing === "filled",
    showToolbar: standing !== "empty",
    view: tableView(
      { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
      classTableMessages(search),
    ),
  };
}

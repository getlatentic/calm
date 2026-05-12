import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { apiFetch } from "@/shared/api/client";
import { ClassResponse, PaginatedLearnerResponse } from "../types";

export function useLearnerList() {
  const { currentWorkspace } = useTeachingWorkspace();

  // Filters
  const [filterGrade, setFilterGrade] = useState("SS1");
  const [filterTrack, setFilterTrack] = useState("General");
  const [filterClassId, setFilterClassId] = useState("");

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  // Sync workspace grade
  useEffect(() => {
    if (currentWorkspace?.grade_level) {
      setFilterGrade(currentWorkspace.grade_level);
      setPage(1); // Reset page on filter change
    }
  }, [currentWorkspace]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [filterTrack, filterClassId]);

  const learnersQuery = useQuery({
    queryKey: [
      "learners",
      filterGrade,
      filterTrack,
      filterClassId,
      page,
      pageSize,
    ],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filterGrade) params.set("grade", filterGrade);
      if (filterTrack) params.set("track", filterTrack);
      if (filterClassId) params.set("class_id", filterClassId);
      params.set("page", page.toString());
      params.set("page_size", pageSize.toString());

      const query = params.toString();
      return apiFetch<PaginatedLearnerResponse>(`/learners${query ? `?${query}` : ""}`);
    },
    placeholderData: (previousData) => previousData,
  });

  const classesQuery = useQuery({
    queryKey: ["schoolClasses", filterGrade],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filterGrade) params.set("grade", filterGrade);
      return apiFetch<ClassResponse[]>(
        `/school/classes?${params.toString()}`
      );
    },
  });

  const classOptions = useMemo(() => {
    if (!classesQuery.data) return [];
    return classesQuery.data.map((c) => ({ value: c.id, label: c.name }));
  }, [classesQuery.data]);

  return {
    filterGrade,
    setFilterGrade,
    filterTrack,
    setFilterTrack,
    filterClassId,
    setFilterClassId,
    learnersQuery,
    classOptions,
    page,
    setPage,
    pageSize,
    total: learnersQuery.data?.total ?? 0,
  };
}

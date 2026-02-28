import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import { useTeacher } from "@/features/personalization/context/TeacherContext";
import { apiFetch } from "@/shared/api/client";
import { ClassResponse, PaginatedStudentResponse } from "../types";

export function useStudentList() {
  const { currentWorkspace } = useTeacher();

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

  const studentsQuery = useQuery({
    queryKey: [
      "students",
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
      return apiFetch<PaginatedStudentResponse>(
        `/personalization/students${query ? `?${query}` : ""}`
      );
    },
    placeholderData: (previousData) => previousData,
  });

  const classesQuery = useQuery({
    queryKey: ["classes", filterGrade],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filterGrade) params.set("grade", filterGrade);
      return apiFetch<ClassResponse[]>(
        `/personalization/classes?${params.toString()}`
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
    studentsQuery,
    classOptions,
    page,
    setPage,
    pageSize,
    total: studentsQuery.data?.total ?? 0,
  };
}

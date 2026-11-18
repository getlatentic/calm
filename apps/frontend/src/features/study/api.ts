import { apiFetch } from "@/shared/api/client";

import type { StudyStory } from "./types";

export const listStudyStories = () => apiFetch<StudyStory[]>("/study/stories");

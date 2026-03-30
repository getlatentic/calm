import { TeacherProvider } from "@/features/personalization/context/TeacherContext";
import LessonPlanGeneratorPage from "@/features/lesson-plan/pages/LessonPlanGeneratorPage";

export default function LessonPlanNewPage() {
  return (
    <TeacherProvider>
      <LessonPlanGeneratorPage />
    </TeacherProvider>
  );
}

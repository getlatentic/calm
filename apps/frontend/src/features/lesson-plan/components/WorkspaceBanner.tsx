import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

export const WorkspaceBanner = () => {
  const { currentWorkspace } = useTeachingWorkspace();

  if (!currentWorkspace) return null;

  return (
    <div className="w-full bg-white border border-(--line) rounded-xl px-4 py-3 shadow-sm flex items-center gap-6 animate-in fade-in slide-in-from-top-2">
      <div className="flex items-center gap-3">
        <div className="h-8 w-8 rounded-full bg-orange-50 flex items-center justify-center text-orange-600 border border-orange-100">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
          </svg>
        </div>
        <div className="flex flex-col">
          <span className="text-[9px] uppercase tracking-wider font-bold text-(--muted) leading-none mb-0.5">
            Subject
          </span>
          <div className="font-display font-semibold text-(--ink) text-sm leading-none">
            {currentWorkspace.subject_name || "Unknown"}
          </div>
        </div>
      </div>

      <div className="h-8 w-px bg-(--line)" />

      <div className="flex gap-6">
        <div className="flex flex-col">
          <span className="text-[9px] uppercase tracking-wider font-bold text-(--muted) leading-none mb-0.5">
            School
          </span>
          <div className="font-medium text-(--ink) text-sm leading-none">
            {currentWorkspace.school_name || "Unknown"}
          </div>
        </div>
        <div className="flex flex-col">
          <span className="text-[9px] uppercase tracking-wider font-bold text-(--muted) leading-none mb-0.5">
            Class
          </span>
          <div className="font-medium text-(--ink) text-sm leading-none">
            {currentWorkspace.class_name || "Unknown"}
          </div>
        </div>
        <div className="flex flex-col">
          <span className="text-[9px] uppercase tracking-wider font-bold text-(--muted) leading-none mb-0.5">
            Grade
          </span>
          <div className="font-medium text-(--ink) text-sm leading-none">
            {currentWorkspace.grade_level || "Unknown"}
          </div>
        </div>
        <div className="flex flex-col">
          <span className="text-[9px] uppercase tracking-wider font-bold text-(--muted) leading-none mb-0.5">
            Term
          </span>
          <div className="font-medium text-(--ink) text-sm leading-none">
            {currentWorkspace.term || "Unknown"}
          </div>
        </div>
      </div>
    </div>
  );
};

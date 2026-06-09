import { redirect } from "next/navigation";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function TeacherPackRunnerPage({ searchParams }: PageProps) {
  const resolved = (await searchParams) ?? {};
  const params = new URLSearchParams();
  Object.entries(resolved).forEach(([key, value]) => {
    if (typeof value === "string") {
      params.set(key, value);
    } else if (Array.isArray(value)) {
      value.forEach((entry) => params.append(key, entry));
    }
  });
  const query = params.toString();
  redirect(`/research/teacher/lesson-preview${query ? `?${query}` : ""}`);
}

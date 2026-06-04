"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { getAuthCode } from "@/features/teaching-workspace/lib/auth";

/** Gates teacher routes behind an auth code and wraps them in the shared content gutter. */
function TeacherAuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const isLoginPage = pathname === "/teacher/login";

  useEffect(() => {
    if (isLoginPage) {
      setIsAuthorized(true);
      setIsChecking(false);
      return;
    }
    const code = getAuthCode();
    if (!code) {
      router.replace("/teacher/login");
      setIsAuthorized(false);
    } else {
      setIsAuthorized(true);
    }
    setIsChecking(false);
  }, [isLoginPage, router]);

  if (!isLoginPage && (isChecking || !isAuthorized)) return null;

  return <main className="mx-auto w-full max-w-[1200px] flex-1 px-6 py-8">{children}</main>;
}

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return <TeacherAuthGuard>{children}</TeacherAuthGuard>;
}

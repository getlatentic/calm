"use client";

import { useForm } from "react-hook-form";
import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/Card";
import { Input } from "@/shared/components/ui/Form";
import { setAuthCode } from "@/shared/lib/auth";
import { useAuthMe, useRefreshAuthMe } from "@/shared/hooks/useAuthMe";

type CodeForm = { code: string };

/**
 * Gates the research workspace behind the research-manager role. Non-managers
 * (teachers, anonymous callers) get a sign-in panel rather than the surfaces;
 * the backend independently enforces the same role on every write.
 */
export function ResearchManagerGate({ children }: { children: ReactNode }) {
  const { data, isLoading } = useAuthMe();
  const refreshAuthMe = useRefreshAuthMe();
  const { register, handleSubmit, formState } = useForm<CodeForm>({
    defaultValues: { code: "" },
  });

  if (isLoading) {
    return <p className="py-10 text-sm text-(--muted)">Checking research access…</p>;
  }

  if (data?.is_research_manager) {
    return <>{children}</>;
  }

  const hasNonManagerCode = Boolean(data && data.role !== "anonymous");
  const onSubmit = ({ code }: CodeForm) => {
    if (!code.trim()) return;
    setAuthCode(code.trim());
    refreshAuthMe();
  };

  return (
    <div className="flex justify-center py-16">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Research-manager access</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-(--muted)">
            The research workspace is restricted to research managers. Enter your
            research-manager code to continue.
          </p>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <Input
              placeholder="e.g. uncle-tosin"
              autoFocus
              aria-label="Research-manager code"
              {...register("code", { required: true })}
            />
            {hasNonManagerCode ? (
              <p className="text-xs text-(--danger)">
                The current code is signed in as <span className="font-mono">{data?.role}</span>,
                which isn&apos;t a research manager. Enter a research-manager code.
              </p>
            ) : null}
            <Button type="submit" className="w-full" isLoading={formState.isSubmitting}>
              Enter research workspace
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

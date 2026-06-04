"use client";

import { useState } from "react";
import { useStudentAuth } from "../context/StudentContext";
import { Card } from "@/shared/components/ui/Card";

export default function StudentLoginPage() {
  const { login, error, isLoading } = useStudentAuth();
  const [code, setCode] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    await login(code.trim());
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-surface-soft">
      <Card className="w-full max-w-md p-8 animate-fade-up">
        <div className="text-center mb-8">
          <div className="inline-flex rounded-none bg-accent-soft px-4 py-2 text-xs font-semibold uppercase tracking-wider text-accent-deep mb-4">
            Student Portal
          </div>
          <h1 className="text-2xl font-bold text-ink">Welcome back</h1>
          <p className="text-muted text-sm mt-2">
            Enter your student code to access your lessons.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label
              htmlFor="code"
              className="text-sm font-medium text-ink-light"
            >
              Student Code
            </label>
            <input
              id="code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. ST-0aa8a863"
              className="w-full px-4 py-3 rounded-lg border border-line bg-surface focus:outline-hidden focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-mono"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-(--danger-tint) border border-(--danger-tint) text-(--danger-ink) text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading || !code}
            className="w-full btn btn--primary justify-center py-3"
          >
            {isLoading ? "Verifying..." : "Continue"}
          </button>
        </form>

        <p className="mt-8 text-center text-xs text-muted">
          Don&apos;t have a code? Ask your teacher.
        </p>
      </Card>
    </main>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/shared/components/ui/Button";
import { Input } from "@/shared/components/ui/Form";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/shared/components/ui/Card";
import { setAuthCode } from "@/features/teaching-workspace/lib/auth";

export default function GenericLoginPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    setIsLoading(true);
    // Simulate API check or just set code and let the secure page fail if invalid
    // For MVP, just set and redirect.
    // Ideally we'd hit an endpoint to verify, but checking /workspaces on next page works too.
    setAuthCode(code.trim());

    // Slight delay for UX
    setTimeout(() => {
      router.push("/teacher/lesson-plan");
    }, 500);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-soft p-4">
      <Card className="w-full max-w-md animate-fade-in">
        <CardHeader>
          <CardTitle className="text-center">Teacher Access</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="code" className="text-sm font-medium text-ink">
                Enter Access Code
              </label>
              <Input
                id="code"
                placeholder="e.g. uncle-tosin"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoFocus
              />
              <p className="text-xs text-muted-foreground">
                Use your assigned teacher code to verify workspace access.
              </p>
            </div>
            <Button type="submit" className="w-full" isLoading={isLoading}>
              Enter Workspace
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

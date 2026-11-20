import { useState } from "react";
import { useStudentAuth } from "../context/StudentContext";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";

export default function StudentLoginPage() {
  const { login, error, isLoading } = useStudentAuth();
  const [code, setCode] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    await login(code.trim());
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-background">
      <Card className="w-full max-w-md [--card-spacing:--spacing(8)] animate-fade-up"><CardContent>
        <div className="text-center mb-8">
          <div className="mb-4 text-xs font-semibold uppercase tracking-wider text-primary">
            Student Portal
          </div>
          <h1 className="text-2xl font-bold text-foreground">Open a learner's portal</h1>
          <p className="text-muted-foreground text-sm mt-2">
            See the portal as a learner does. Learners sign in at /student.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="code" className="text-muted-foreground">
              Learner ID
            </Label>
            <Input
              id="code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. ST-0aa8a863"
              className="h-auto rounded-none px-4 py-3 font-mono"
            />
          </div>

          {error && (
            <div className="p-3 border border-destructive/10 bg-destructive/10 text-destructive text-sm">
              {error}
            </div>
          )}

          <Button
            type="submit"
            disabled={!code}
            isLoading={isLoading}
            className="w-full justify-center py-3"
          >
            {isLoading ? "Verifying…" : "Continue"}
          </Button>
        </form>

      </CardContent></Card>
    </main>
  );
}

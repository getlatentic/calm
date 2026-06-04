"use client";

import "./globals.css";
import { QueryProvider } from "@/shared/providers/QueryProvider";
import { TeachingWorkspaceProvider } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { AppHeader } from "@/shared/components/layouts/AppHeader";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>
          <TeachingWorkspaceProvider>
            <div className="flex min-h-screen flex-col">
              <AppHeader />
              <div className="flex-1">{children}</div>
            </div>
          </TeachingWorkspaceProvider>
        </QueryProvider>
      </body>
    </html>
  );
}

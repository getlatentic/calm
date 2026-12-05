import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { Card, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Link } from "@/shared/router";

import { ADMIN_PAGES } from "./adminPages";

/** ``/admin``: the platform tools. An admin's teaching lives in their workspace, like any teacher's. */
export function AdminHomePage() {
  return (
    <main className="flex w-full flex-col gap-6">
      <PageHeader lede="Accounts, schools, learners and operations." title="Admin" />
      <ul className="grid gap-3 md:grid-cols-2">
        {ADMIN_PAGES.map((page) => (
          <li key={page.href}>
            <Link className="block h-full no-underline" href={page.href}>
              <Card className="h-full transition-colors hover:border-primary">
                <CardHeader>
                  <CardTitle>{page.label}</CardTitle>
                  <CardDescription>{page.body}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

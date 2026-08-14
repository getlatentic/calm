import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";

import type { TaskInfo } from "../api";

/** What the workers are running or holding reserved right now, with a terminate escape. */
export function InFlightTasksCard({
  tasks,
  onRevoke,
  isRevoking,
}: {
  tasks: TaskInfo[];
  onRevoke: (taskId: string) => void;
  isRevoking: boolean;
}) {
  return (
    <Card padding="md" className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-(--muted)">
        In-flight tasks ({tasks.length})
      </h2>
      {tasks.length === 0 ? (
        <p className="text-sm text-(--muted)">No tasks running or queued on a worker.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-(--muted)">
              <tr>
                <th className="py-1 pr-4">Task</th>
                <th className="py-1 pr-4">State</th>
                <th className="py-1 pr-4">Execution</th>
                <th className="py-1 pr-4" />
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.task_id ?? `${t.name}-${t.worker}`} className="border-t border-(--line)">
                  <td className="py-2 pr-4 font-mono text-xs">{t.name}</td>
                  <td className="py-2 pr-4">{t.state}</td>
                  <td className="py-2 pr-4 font-mono text-xs">{t.execution_id ?? "—"}</td>
                  <td className="py-2 pr-4 text-right">
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={!t.task_id || isRevoking}
                      onClick={() => {
                        if (t.task_id && window.confirm(`Terminate task ${t.task_id}?`)) {
                          onRevoke(t.task_id);
                        }
                      }}
                    >
                      Terminate
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

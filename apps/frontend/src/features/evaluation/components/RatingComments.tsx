import { UseFormRegisterReturn } from "react-hook-form";

import { Textarea } from "@/shared/components/ui/textarea";

import { EvaluationDisclosure } from "./EvaluationDisclosure";

type RatingCommentsProps = {
  summary: string;
  strengths: UseFormRegisterReturn;
  concerns: UseFormRegisterReturn;
  recommendation: UseFormRegisterReturn;
};

export function RatingComments({
  summary,
  strengths,
  concerns,
  recommendation,
}: RatingCommentsProps) {
  return (
    <EvaluationDisclosure defaultOpen={false} summary={summary} title="Add comments">
      <div className="space-y-3">
        <Textarea className="min-h-24" placeholder="Strengths" {...strengths} />
        <Textarea className="min-h-24" placeholder="Concerns" {...concerns} />
        <Textarea className="min-h-24" placeholder="Recommendation" {...recommendation} />
      </div>
    </EvaluationDisclosure>
  );
}

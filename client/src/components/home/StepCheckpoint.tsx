import { useState, useEffect } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Loader2, Brain } from "lucide-react";
import { sessionId } from "@/lib/session";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

// Static reflection questions per step — no API call needed.
const REFLECTION_QUESTIONS: Record<number, string> = {
  1: "Before moving on: what's the one requirement you're least certain about?",
  2: "Before drafting: is there anything about team structure or culture the AI doesn't know yet?",
  3: "Before optimising: does this draft actually sound like your company?",
  4: "Before the strategy phase: what's the single biggest risk in this hiring plan?",
};

interface ReflectData {
  summary: string;
  question: string;
}

export function StepCheckpoint({
  open,
  currentStep,
  workflowId,
  messageCount,
  altPredictEnabled = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  currentStep: number;
  workflowId: number;
  messageCount: number;
  altPredictEnabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [reflect, setReflect] = useState<ReflectData | null>(null);
  const [loading, setLoading] = useState(false);

  // Fetch AI-generated reflection when the checkpoint opens, the step has
  // enough messages, and the alt-predict feature is enabled.
  useEffect(() => {
    if (!open) { setReflect(null); return; }
    if (!altPredictEnabled || messageCount < 6) return;

    setLoading(true);
    fetch(`${base}/api/workflows/${workflowId}/reflect`, {
      method: "POST",
      headers: { "X-Session-ID": sessionId },
    })
      .then((r) => r.json())
      .then((data: ReflectData) => setReflect(data.summary ? data : null))
      .catch(() => setReflect(null))
      .finally(() => setLoading(false));
  }, [open, workflowId, messageCount, altPredictEnabled]);

  const staticQuestion = REFLECTION_QUESTIONS[currentStep] ?? "";

  return (
    <AlertDialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-primary" />
            Step {currentStep} checkpoint
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm">
              {loading ? (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Summarising decisions…
                </div>
              ) : reflect?.summary ? (
                <div className="bg-muted/50 rounded-md p-3 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Decisions made
                  </p>
                  <p className="whitespace-pre-line text-foreground">{reflect.summary}</p>
                </div>
              ) : null}

              {/* Metacognitive reflection question */}
              <div className="bg-amber-50 border border-amber-200 rounded-md p-3">
                <p className="text-xs font-medium text-amber-700 uppercase tracking-wide mb-1">
                  Reflect before proceeding
                </p>
                <p className="text-amber-800">
                  {reflect?.question || staticQuestion}
                </p>
              </div>

              <p className="text-muted-foreground text-xs">
                Take a moment, then continue when ready.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>Stay on this step</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Continue →</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

import { useEffect, useState } from "react";
import { Brain, Zap, Users, Lightbulb, BookOpen, Target, History, GitBranch } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { sessionId } from "@/lib/session";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

interface SessionData {
  workflowCount: number;
  avgTurnsPerStep: number;
  trustMode: "directive" | "collaborative" | "advisory";
  scaffoldLevel: "detailed" | "moderate" | "minimal";
  sessionContext: string;
}

// ─── Trust mode config ────────────────────────────────────────────────────────

const TRUST = {
  directive: {
    label: "Directive",
    icon: Zap,
    dot: "bg-green-500",
    chip: "bg-green-100 text-green-700 border border-green-200",
    description: "AI leads with confident, direct recommendations. Less hedging, fewer options presented.",
    why: (avg: number) =>
      avg <= 3
        ? `You average ~${Math.round(avg)} turns per step — you tend to accept suggestions quickly.`
        : "You've engaged with previous workflows efficiently.",
  },
  collaborative: {
    label: "Collaborative",
    icon: Users,
    dot: "bg-blue-500",
    chip: "bg-blue-100 text-blue-700 border border-blue-200",
    description: "AI balances suggestions with explicit check-ins and flags key decision points.",
    why: () => "Your engagement pattern sits between accepting and actively redirecting.",
  },
  advisory: {
    label: "Advisory",
    icon: Lightbulb,
    dot: "bg-amber-500",
    chip: "bg-amber-100 text-amber-700 border border-amber-200",
    description: "AI presents 2–3 options rather than conclusions, and surfaces its reasoning.",
    why: (avg: number) =>
      `You average ~${Math.round(avg)} turns per step — you engage deeply and redirect often.`,
  },
} as const;

// ─── Scaffold level config ────────────────────────────────────────────────────

const SCAFFOLD = {
  detailed: {
    label: "Detailed guidance",
    icon: BookOpen,
    description: "Full explanations, examples, and step-by-step direction — no assumed knowledge.",
    why: (count: number) =>
      count === 0
        ? "First workflow — starting with full scaffolding."
        : `${count} workflow(s) completed — still building familiarity.`,
  },
  moderate: {
    label: "Moderate guidance",
    icon: Target,
    description: "Skips basics. Focuses on nuances, data-backed choices, and edge cases.",
    why: (count: number) => `${count} workflows completed — basics are covered.`,
  },
  minimal: {
    label: "Minimal guidance",
    icon: Zap,
    description: "No introductory context. Straight to analysis and recommendations.",
    why: (count: number) => `${count} workflows completed — expert mode active.`,
  },
} as const;

// ─── Component ────────────────────────────────────────────────────────────────

export function SessionIntelligenceBadge({
  altPredictEnabled,
  onAltPredictChange,
}: {
  altPredictEnabled: boolean;
  onAltPredictChange: (val: boolean) => void;
}) {
  const [session, setSession] = useState<SessionData | null>(null);

  useEffect(() => {
    fetch(`${base}/api/session`, { headers: { "X-Session-ID": sessionId } })
      .then((r) => r.json())
      .then((data: SessionData) => setSession(data))
      .catch(() => {});
  }, []);

  if (!session) return null;

  const trust = TRUST[session.trustMode];
  const scaffold = SCAFFOLD[session.scaffoldLevel];
  const TrustIcon = trust.icon;
  const ScaffoldIcon = scaffold.icon;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium border transition-colors hover:opacity-80 ${trust.chip}`}
          title="AI intelligence mode — click for details"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${trust.dot}`} />
          {trust.label}
          <Brain className="w-3 h-3 opacity-60" />
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0 overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-gradient-to-br from-primary/10 to-primary/5 border-b">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-primary" />
            <span className="text-sm font-semibold">AI Intelligence Mode</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Adapts automatically based on your session history.
          </p>
        </div>

        <div className="p-4 space-y-4">

          {/* Trust mode */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${trust.dot}`} />
              <TrustIcon className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs font-semibold">{trust.label}</span>
              <span className="text-[10px] text-muted-foreground ml-auto">collaboration mode</span>
            </div>
            <p className="text-xs text-muted-foreground pl-4">{trust.description}</p>
            <p className="text-[11px] text-muted-foreground/70 pl-4 italic">
              {trust.why(session.avgTurnsPerStep)}
            </p>
          </div>

          <div className="border-t" />

          {/* Scaffold level */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <ScaffoldIcon className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs font-semibold">{scaffold.label}</span>
              <span className="text-[10px] text-muted-foreground ml-auto">guidance depth</span>
            </div>
            <p className="text-xs text-muted-foreground pl-5">{scaffold.description}</p>
            <p className="text-[11px] text-muted-foreground/70 pl-5 italic">
              {scaffold.why(session.workflowCount)}
            </p>
          </div>

          {/* Session memory — only shown if there's actual context */}
          {session.sessionContext && (
            <>
              <div className="border-t" />
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <History className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs font-semibold">What I remember</span>
                </div>
                <div className="pl-5 space-y-1">
                  {session.sessionContext.split("\n").filter(Boolean).map((line, i) => (
                    <p key={i} className="text-[11px] text-muted-foreground leading-relaxed">
                      {line}
                    </p>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Alt-predict toggle */}
          <div className="border-t pt-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <GitBranch className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold leading-tight">Alternative stating &amp; predicted decisions</p>
                  <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                    AI names alternatives it considered and predicts key decisions ahead.
                  </p>
                </div>
              </div>
              <Switch
                checked={altPredictEnabled}
                onCheckedChange={onAltPredictChange}
                aria-label="Toggle alternative stating and predicted decisions"
                className="shrink-0"
              />
            </div>
          </div>

          {/* Workflow count footer */}
          <div className="border-t pt-2 flex items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground">
              {session.workflowCount === 0
                ? "First session — mode will adapt as you work."
                : `Based on ${session.workflowCount} completed workflow${session.workflowCount > 1 ? "s" : ""}.`}
            </span>
          </div>

        </div>
      </PopoverContent>
    </Popover>
  );
}

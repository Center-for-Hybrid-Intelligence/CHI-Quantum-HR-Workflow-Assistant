import { useState, useEffect } from "react";
import { TrendingUp, ChevronDown, ChevronUp } from "lucide-react";
import { sessionId } from "@/lib/session";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

interface MarketInsight {
  label: string;
  value: string;
  detail: string;
}

export function InsightPanel({
  workflowId,
  step,
}: {
  workflowId: number;
  step: number;
}) {
  const [insights, setInsights] = useState<MarketInsight[]>([]);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setInsights([]);
    fetch(`${base}/api/workflows/${workflowId}/insights`, {
      headers: { "X-Session-ID": sessionId },
    })
      .then((r) => r.json())
      .then((data) => setInsights(data.insights || []))
      .catch(() => {});
  }, [workflowId, step]);

  if (insights.length === 0) return null;

  return (
    <div className="border-b bg-blue-50/60 backdrop-blur-sm px-4 py-1.5">
      <button
        className="flex items-center gap-1.5 w-full text-left"
        onClick={() => setCollapsed((c) => !c)}
      >
        <TrendingUp className="w-3.5 h-3.5 text-blue-600 shrink-0" />
        <span className="text-xs font-medium text-blue-700">Market Intel</span>
        <span className="text-[10px] text-blue-500 ml-1">
          {insights.length} insight{insights.length !== 1 ? "s" : ""} from {insights.length > 0 ? "3,600+" : ""} quantum listings
        </span>
        <span className="ml-auto text-blue-400">
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </span>
      </button>

      {!collapsed && (
        <div className="flex flex-wrap gap-2 mt-1.5 pb-1">
          {insights.map((ins, i) => (
            <div
              key={i}
              className="flex items-baseline gap-1.5 bg-white/80 border border-blue-200/60 rounded-md px-2.5 py-1 shadow-sm"
            >
              <span className="text-[10px] text-blue-500 font-medium uppercase tracking-wide">
                {ins.label}
              </span>
              <span className="text-xs font-semibold text-blue-800">{ins.value}</span>
              <span className="text-[10px] text-blue-400">{ins.detail}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

import { Sparkles, User } from "lucide-react";
import { MarkdownContent } from "./MarkdownContent";

// Source markers injected by the AI: [DB], [WEB], [INFER], [USER]
// We strip them from rendered text and show them as coloured chips.
const SOURCE_PATTERN = /\[(DB|WEB|INFER|USER)\]/g;

const SOURCE_CONFIG: Record<string, { label: string; className: string }> = {
  DB:    { label: "Market Data",   className: "bg-blue-100 text-blue-700 border border-blue-200" },
  WEB:   { label: "Company Site",  className: "bg-emerald-100 text-emerald-700 border border-emerald-200" },
  INFER: { label: "AI Inference",  className: "bg-amber-100 text-amber-700 border border-amber-200" },
  USER:  { label: "From you",      className: "bg-slate-100 text-slate-600 border border-slate-200" },
};

function extractSources(content: string): { cleanContent: string; sources: string[] } {
  const found = new Set<string>();
  const matches = content.match(SOURCE_PATTERN);
  if (matches) matches.forEach((m) => found.add(m.slice(1, -1)));
  return {
    cleanContent: content.replace(SOURCE_PATTERN, ""),
    sources: Array.from(found),
  };
}

export function ChatMessage({
  message,
  isStreaming,
}: {
  message: { role: string; content: string };
  isStreaming?: boolean;
}) {
  const isUser = message.role === "user";
  const { cleanContent, sources } = isUser
    ? { cleanContent: message.content, sources: [] }
    : extractSources(message.content);

  return (
    <div
      className={`flex gap-3 min-w-0 ${isUser ? "justify-end" : "justify-start"}`}
      data-testid={`message-${message.role}`}
    >
      {!isUser && (
        <div className="flex flex-col items-center gap-1 pt-1">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles className="w-4 h-4 text-primary-foreground" />
          </div>
        </div>
      )}
      <div
        className={`max-w-[90%] sm:max-w-[80%] min-w-0 rounded-xl px-4 py-3 ${
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-white/80 border border-border/60 shadow-sm backdrop-blur-sm"
        }`}
      >
        <MarkdownContent content={cleanContent} />
        {isStreaming && (
          <span className="inline-block w-1.5 h-4 bg-foreground/60 animate-pulse ml-0.5 align-text-bottom" />
        )}
        {!isUser && sources.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-border/30">
            {sources.map((src) => {
              const cfg = SOURCE_CONFIG[src];
              if (!cfg) return null;
              return (
                <span
                  key={src}
                  className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${cfg.className}`}
                >
                  {cfg.label}
                </span>
              );
            })}
          </div>
        )}
      </div>
      {isUser && (
        <div className="flex flex-col items-center gap-1 pt-1">
          <div className="w-9 h-9 rounded-full bg-muted border border-border/50 flex items-center justify-center shrink-0">
            <User className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>
      )}
    </div>
  );
}

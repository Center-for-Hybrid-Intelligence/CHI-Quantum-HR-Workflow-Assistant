import { db } from "./db";
import { hiSessions, type HiSession } from "@shared/schema";
import { eq } from "drizzle-orm";

export type TrustMode = "directive" | "collaborative" | "advisory";
export type ScaffoldLevel = "detailed" | "moderate" | "minimal";

export interface SessionData {
  id: string;
  workflowCount: number;
  avgTurnsPerStep: number;
  trustMode: TrustMode;
  scaffoldLevel: ScaffoldLevel;
  sessionContext: string;
}

// ─── Trust & scaffold computation ────────────────────────────────────────────

function computeTrustMode(avgTurns: number): TrustMode {
  // Few turns per step → user accepts AI quickly → lead confidently
  if (avgTurns <= 3) return "directive";
  // Many turns → user engages deeply, edits a lot → present options
  if (avgTurns >= 9) return "advisory";
  return "collaborative";
}

function computeScaffoldLevel(workflowCount: number): ScaffoldLevel {
  if (workflowCount <= 0) return "detailed";
  if (workflowCount < 3) return "moderate";
  return "minimal";
}

// ─── Session read / create ───────────────────────────────────────────────────

export async function getOrCreateSession(sessionId: string): Promise<SessionData> {
  try {
    const [existing] = await db.select().from(hiSessions).where(eq(hiSessions.id, sessionId));
    if (existing) return rowToData(existing);

    await db.insert(hiSessions).values({ id: sessionId }).onConflictDoNothing();

    const [created] = await db.select().from(hiSessions).where(eq(hiSessions.id, sessionId));
    return created ? rowToData(created) : fallback(sessionId);
  } catch {
    return fallback(sessionId);
  }
}

function fallback(id: string): SessionData {
  return {
    id,
    workflowCount: 0,
    avgTurnsPerStep: 5.0,
    trustMode: "collaborative",
    scaffoldLevel: "detailed",
    sessionContext: "",
  };
}

function rowToData(row: HiSession): SessionData {
  return {
    id: row.id,
    workflowCount: row.workflowCount,
    avgTurnsPerStep: row.avgTurnsPerStep ?? 5.0,
    trustMode: row.trustMode as TrustMode,
    scaffoldLevel: row.scaffoldLevel as ScaffoldLevel,
    sessionContext: row.sessionContext,
  };
}

// ─── Session update after workflow completed ─────────────────────────────────

export async function recordWorkflowCompleted(
  sessionId: string,
  totalMessages: number,
  workflowSummary: string,
): Promise<void> {
  try {
    const session = await getOrCreateSession(sessionId);

    const newCount = session.workflowCount + 1;
    // Approximate turns per step from message count (5 steps, 2 roles = divide by 10)
    const turnsPerStep = Math.max(1, totalMessages / 10);
    // Exponential moving average (α = 0.4) so recent behaviour weighs more
    const newAvg = session.avgTurnsPerStep * 0.6 + turnsPerStep * 0.4;
    const newTrustMode = computeTrustMode(newAvg);
    const newScaffoldLevel = computeScaffoldLevel(newCount);

    const contextLines = session.sessionContext.split("\n").filter(Boolean);
    if (workflowSummary) contextLines.push(workflowSummary);
    const newContext = contextLines.slice(-5).join("\n"); // cap at 5 workflow summaries

    await db
      .insert(hiSessions)
      .values({
        id: sessionId,
        workflowCount: newCount,
        avgTurnsPerStep: newAvg,
        trustMode: newTrustMode,
        scaffoldLevel: newScaffoldLevel,
        sessionContext: newContext,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: hiSessions.id,
        set: {
          workflowCount: newCount,
          avgTurnsPerStep: newAvg,
          trustMode: newTrustMode,
          scaffoldLevel: newScaffoldLevel,
          sessionContext: newContext,
          updatedAt: new Date(),
        },
      });
  } catch (err) {
    console.warn("[userModel] recordWorkflowCompleted:", err instanceof Error ? err.message : err);
  }
}

// ─── Hybrid Intelligence system prompt block ─────────────────────────────────

/**
 * Builds the system prompt block that implements all 10 HI principles.
 * Injected once per request into buildChatHistory.
 */
export function buildHybridIntelligencePrompt(session: SessionData, altPredict = true): string {
  const lines: string[] = [];

  // ── Principle 10: Long-Term Professional Grounding
  if (session.workflowCount > 0) {
    const past = session.sessionContext
      ? `\nPast workflow patterns:\n${session.sessionContext}`
      : "";
    lines.push(
      `PROFESSIONAL GROUNDING — This user has completed ${session.workflowCount} hiring workflow(s).${past} Calibrate depth and expectations accordingly.`
    );
  }

  // ── Principle 9: Adaptive Process Scaffolding
  const scaffoldMap: Record<ScaffoldLevel, string> = {
    detailed:
      "SCAFFOLDING — First-time user. Explain every concept, offer examples, guide step by step. Do not assume prior HR or quantum-domain knowledge.",
    moderate:
      "SCAFFOLDING — Experienced user. Skip basics. Focus on nuances, data-backed choices, and edge cases.",
    minimal:
      "SCAFFOLDING — Expert user. Be direct and efficient. Drop all introductory preamble and go straight to analysis.",
  };
  lines.push(scaffoldMap[session.scaffoldLevel]);

  // ── Principle 1: Adaptive Trust Architecture (governs collaboration mode)
  const trustMap: Record<TrustMode, string> = {
    directive:
      "COLLABORATION MODE — Directive: this user accepts AI recommendations readily. Lead with clear, confident conclusions. Minimise hedging.",
    collaborative:
      "COLLABORATION MODE — Collaborative: balance AI suggestions with explicit human check-ins. Flag key decision points.",
    advisory:
      "COLLABORATION MODE — Advisory: this user actively edits and redirects. Present 2–3 options instead of one conclusion. Surface your reasoning so they can adjust it.",
  };
  lines.push(trustMap[session.trustMode]);

  // ── Principle 3: Contextual Prediction-Judgment Complementarity
  if (altPredict) {
    lines.push(
      "PREDICTION-JUDGMENT — At the start of each step, briefly state what you predict the key decisions will be based on context so far, then ask your first focused question. This makes your assumptions visible before acting on them."
    );
  }

  // ── Principle 7: Judgment & Preference Explicitation
  lines.push(
    'ASSUMPTION SURFACING — When you assume something the user has not explicitly stated (seniority expectations, company culture, team structure, salary range), flag it inline: "I\'m assuming [X] — correct me if needed." Do this every time, not just once.'
  );

  // ── Principle 4: Seamful Interaction Design (source markers)
  lines.push(
    "SOURCE MARKERS — Tag every factual claim with its source at the start of the sentence: [DB] for quantum job-market database statistics, [WEB] for company website content, [INFER] for your own reasoning or inference, [USER] for facts the user stated. Example: \"[DB] 62% of hardware roles require a PhD.\""
  );

  // ── Principle 6: Problem & Solution Space Exploration (step 3 specific)
  if (altPredict) {
    lines.push(
      "SOLUTION SPACE — When producing a first draft or major recommendation, briefly name 2–3 alternative approaches you considered and why you chose this one. Keep it to one sentence per alternative."
    );
  }

  return lines.join("\n\n");
}

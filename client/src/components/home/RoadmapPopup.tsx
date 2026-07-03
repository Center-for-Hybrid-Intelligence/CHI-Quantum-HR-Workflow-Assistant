import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Map, Cpu, UserCheck, Handshake, Download } from "lucide-react";
import type { Message } from "@shared/schema";
import { MarkdownContent } from "./MarkdownContent";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface RoadmapItem {
    phase: string;
    action: string;
    timeline: string;
    type: "ai" | "human" | "hybrid";
    owner: string;
    dependencies: string;
}

export function parseRoadmapType(raw: string): "ai" | "human" | "hybrid" {
    const lower = raw.toLowerCase();
    if (lower.includes("hybrid") || lower.includes("🤝")) return "hybrid";
    if (lower.includes("ai") || lower.includes("🤖") || lower.includes("automat")) return "ai";
    if (lower.includes("human") || lower.includes("👤")) return "human";
    return "hybrid";
}

function parseTableRow(line: string): string[] {
    let trimmed = line.trim();
    if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
    if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
    return trimmed.split("|").map((c) => c.trim());
}

function isSeparatorRow(cells: string[]): boolean {
    return cells.every((c) => /^[-:]+$/.test(c) || c === "");
}

export function parseRoadmapFromMarkdown(content: string): RoadmapItem[] {
    const items: RoadmapItem[] = [];
    const lines = content.split("\n");
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.includes("|")) continue;
        const cells = parseTableRow(trimmed);
        if (cells.length < 4) continue;
        if (isSeparatorRow(cells)) continue;
        if (/phase/i.test(cells[0]) && /action/i.test(cells[1])) continue;
        items.push({
            phase: cells[0] || "",
            action: cells[1] || "",
            timeline: cells[2] || "",
            type: parseRoadmapType(cells[3] || ""),
            owner: cells[4] || "",
            dependencies: cells[5] || "",
        });
    }
    return items;
}

export function groupByPhase(items: RoadmapItem[]): { phase: string; items: RoadmapItem[] }[] {
    const groups: { phase: string; items: RoadmapItem[] }[] = [];
    let currentPhase = "";
    for (const item of items) {
        const phase = item.phase || currentPhase || "Implementation";
        if (phase !== currentPhase || groups.length === 0) {
            groups.push({ phase, items: [item] });
            currentPhase = phase;
        } else {
            groups[groups.length - 1].items.push(item);
        }
    }
    return groups;
}

export const TYPE_CONFIG = {
    ai: {
        label: "AI-driven",
        icon: Cpu,
        bg: "bg-violet-500/10",
        border: "border-violet-200",
        text: "text-violet-700",
        badgeBg: "bg-violet-50 dark:bg-violet-950",
        badgeBorder: "border-violet-200 dark:border-violet-800",
        badgeText: "text-violet-700 dark:text-violet-300",
        barColor: "bg-violet-500",
    },
    human: {
        label: "Human-driven",
        icon: UserCheck,
        bg: "bg-sky-500/10",
        border: "border-sky-200",
        text: "text-sky-700",
        badgeBg: "bg-sky-50 dark:bg-sky-950",
        badgeBorder: "border-sky-200 dark:border-sky-800",
        badgeText: "text-sky-700 dark:text-sky-300",
        barColor: "bg-sky-500",
    },
    hybrid: {
        label: "Hybrid",
        icon: Handshake,
        bg: "bg-amber-500/10",
        border: "border-amber-200",
        text: "text-amber-700",
        badgeBg: "bg-amber-50 dark:bg-amber-950",
        badgeBorder: "border-amber-200 dark:border-amber-800",
        badgeText: "text-amber-700 dark:text-amber-300",
        barColor: "bg-amber-500",
    },
};

export function TypeBadge({ type }: { type: "ai" | "human" | "hybrid" }) {
    const cfg = TYPE_CONFIG[type];
    const Icon = cfg.icon;
    return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.badgeBg} ${cfg.badgeBorder} ${cfg.badgeText}`}>
            <Icon className="w-3 h-3" />
            {cfg.label}
        </span>
    );
}

const TYPE_COLORS: Record<"ai" | "human" | "hybrid", [number, number, number]> = {
    ai: [109, 40, 217],
    human: [14, 116, 144],
    hybrid: [180, 83, 9],
};

export function RoadmapPopup({ messages, open, onOpenChange }: { messages: Message[]; open: boolean; onOpenChange: (open: boolean) => void }) {
    const step5Messages = messages.filter((m) => m.step === 5 && m.role === "assistant");

    // The AI is instructed to emit a complete, updated roadmap table in every
    // Step 5 response.  We therefore use the most recent assistant message that
    // contains a table ("|" character) rather than naively concatenating all
    // messages, which would produce duplicate rows.
    const latestWithTable = [...step5Messages].reverse().find((m) => m.content.includes("|"));
    const roadmapContent = latestWithTable?.content
        ?? step5Messages.map((m) => m.content).join("\n\n");

    const roadmapItems = parseRoadmapFromMarkdown(roadmapContent);
    const phaseGroups = groupByPhase(roadmapItems);
    const hasVisualRoadmap = roadmapItems.length > 0;

    function downloadAsPDF() {
        const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
        const pageW = doc.internal.pageSize.getWidth();

        // Title
        doc.setFontSize(18);
        doc.setTextColor(30, 30, 30);
        doc.text("Implementation Roadmap", pageW / 2, 40, { align: "center" });

        // Legend row
        const legendY = 58;
        doc.setFontSize(8);
        const legendItems: Array<{ label: string; color: [number, number, number] }> = [
            { label: "AI-driven", color: TYPE_COLORS.ai },
            { label: "Human-driven", color: TYPE_COLORS.human },
            { label: "Hybrid", color: TYPE_COLORS.hybrid },
        ];
        let lx = 40;
        for (const { label, color } of legendItems) {
            doc.setFillColor(...color);
            doc.circle(lx + 4, legendY - 1, 4, "F");
            doc.setTextColor(80, 80, 80);
            doc.text(label, lx + 12, legendY + 3);
            lx += 80;
        }

        let cursorY = legendY + 20;

        phaseGroups.forEach((group, gi) => {
            // Phase heading
            if (cursorY > doc.internal.pageSize.getHeight() - 80) {
                doc.addPage();
                cursorY = 40;
            }
            doc.setFontSize(11);
            doc.setTextColor(30, 30, 30);
            doc.setFillColor(240, 240, 255);
            doc.roundedRect(40, cursorY - 12, pageW - 80, 18, 3, 3, "F");
            doc.text(`${gi + 1}. ${group.phase}`, 50, cursorY);
            cursorY += 8;

            autoTable(doc, {
                startY: cursorY,
                margin: { left: 40, right: 40 },
                head: [["Action", "Timeline", "Type", "Owner", "Dependencies"]],
                body: group.items.map((item) => [
                    item.action,
                    item.timeline || "—",
                    TYPE_CONFIG[item.type].label,
                    item.owner || "—",
                    item.dependencies || "—",
                ]),
                styles: { fontSize: 8.5, cellPadding: 5, overflow: "linebreak" },
                headStyles: { fillColor: [55, 65, 81], textColor: 255, fontStyle: "bold" },
                columnStyles: {
                    0: { cellWidth: "auto" },
                    1: { cellWidth: 70 },
                    2: { cellWidth: 80 },
                    3: { cellWidth: 80 },
                    4: { cellWidth: 100 },
                },
                didParseCell(data) {
                    if (data.section === "body" && data.column.index === 2) {
                        const type = group.items[data.row.index]?.type;
                        if (type) {
                            const [r, g, b] = TYPE_COLORS[type];
                            data.cell.styles.textColor = [r, g, b];
                            data.cell.styles.fontStyle = "bold";
                        }
                    }
                },
                didDrawPage(data) {
                    cursorY = (data.cursor?.y ?? cursorY) + 16;
                },
            });

            cursorY = (doc as any).lastAutoTable.finalY + 20;
        });

        doc.save("implementation-roadmap.pdf");
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-6xl w-[96vw] h-[90vh] flex flex-col p-0" data-testid="roadmap-popup">
                <DialogHeader className="pl-4 sm:pl-6 pr-12 pt-5 pb-4 border-b shrink-0">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                                <Map className="w-5 h-5 text-primary" />
                            </div>
                            <DialogTitle className="text-lg sm:text-xl">Implementation Roadmap</DialogTitle>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            {(["ai", "human", "hybrid"] as const).map((type) => (
                                <TypeBadge key={type} type={type} />
                            ))}
                            {hasVisualRoadmap && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={downloadAsPDF}
                                    className="gap-1.5 text-xs h-7 px-2.5"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    Download PDF
                                </Button>
                            )}
                        </div>
                    </div>
                </DialogHeader>
                <ScrollArea className="flex-1 overflow-auto">
                    <div className="px-6 py-4">
                        {hasVisualRoadmap ? (
                            <div className="space-y-5" data-testid="roadmap-visual">
                                {phaseGroups.map((group, gi) => (
                                    <div key={gi} data-testid={`roadmap-phase-${gi}`}>
                                        <div className="flex items-center gap-2 mb-2">
                                            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-[11px] font-bold">
                                                {gi + 1}
                                            </span>
                                            <h3 className="text-sm font-semibold">{group.phase}</h3>
                                        </div>
                                        <div className="rounded-lg border overflow-x-auto">
                                            <table className="w-full text-sm min-w-[600px]" data-testid={`roadmap-table-${gi}`}>
                                                <thead>
                                                    <tr className="bg-muted/50">
                                                        <th className="text-left font-medium text-muted-foreground px-4 py-2.5 w-[4%]"></th>
                                                        <th className="text-left font-medium text-muted-foreground px-4 py-2.5 w-[36%]">Action</th>
                                                        <th className="text-left font-medium text-muted-foreground px-4 py-2.5 w-[15%]">Timeline</th>
                                                        <th className="text-left font-medium text-muted-foreground px-4 py-2.5 w-[15%]">Type</th>
                                                        <th className="text-left font-medium text-muted-foreground px-4 py-2.5 w-[15%]">Owner</th>
                                                        <th className="text-left font-medium text-muted-foreground px-4 py-2.5 w-[15%]">Dependencies</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {group.items.map((item, ii) => {
                                                        const cfg = TYPE_CONFIG[item.type];
                                                        return (
                                                            <tr
                                                                key={ii}
                                                                className="border-t hover:bg-muted/30 transition-colors"
                                                                data-testid={`roadmap-item-${gi}-${ii}`}
                                                            >
                                                                <td className="px-4 py-3 align-top">
                                                                    <span className={`block w-3 h-3 rounded-full mt-0.5 ${cfg.barColor}`} />
                                                                </td>
                                                                <td className="px-4 py-3 align-top font-medium">{item.action}</td>
                                                                <td className="px-4 py-3 align-top text-muted-foreground">{item.timeline || "—"}</td>
                                                                <td className="px-4 py-3 align-top">
                                                                    <TypeBadge type={item.type} />
                                                                </td>
                                                                <td className="px-4 py-3 align-top text-muted-foreground">{item.owner || "—"}</td>
                                                                <td className="px-4 py-3 align-top text-muted-foreground">{item.dependencies || "—"}</td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : roadmapContent ? (
                            <MarkdownContent content={roadmapContent} />
                        ) : (
                            <div className="flex flex-col items-center justify-center py-12 text-center">
                                <Map className="w-12 h-12 text-muted-foreground/30 mb-3" />
                                <p className="text-sm text-muted-foreground">
                                    The implementation roadmap will be generated during Step 5.
                                </p>
                                <p className="text-xs text-muted-foreground mt-1">
                                    Continue the conversation in Step 5 to build your roadmap.
                                </p>
                            </div>
                        )}
                    </div>
                </ScrollArea>
            </DialogContent>
        </Dialog>
    );
}

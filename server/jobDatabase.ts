/**
 * Quantum Job Database loader.
 *
 * Reads the Excel job-listings file at startup, builds a compact market-summary
 * string, and caches it.  The summary is injected as a system message into every
 * chat so the AI can ground its recommendations in real quantum-industry data.
 *
 * The raw file is never exposed over HTTP – it lives only in server memory.
 */

import path from "path";
import { fileURLToPath } from "url";

function getDbPath(): string {
  try {
    return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../database/processed_offers_230125.xlsx");
  } catch {
    // esbuild CJS bundle: import.meta.url is undefined, fall back to cwd
    return path.resolve(process.cwd(), "database/processed_offers_230125.xlsx");
  }
}

const DB_PATH = getDbPath();

// Cache – built once on first call.
let _contextCache: string | null = null;
let _loadPromise: Promise<string> | null = null;

export interface MarketInsight {
  label: string;
  value: string;
  detail: string;
}

// Cached structured stats built alongside the text summary.
let _insightCache: MarketInsight[] | null = null;

/** Returns structured market insight cards relevant to a given step. */
export function getStructuredInsights(step: number): MarketInsight[] {
  if (!_insightCache) return [];
  // Return the subset most relevant to the current step
  const stepMap: Record<number, number[]> = {
    1: [0, 1, 2],      // role distribution, sector split, top pillar
    2: [3, 4, 5],      // degree requirements, domains, company sizes
    3: [6, 7, 8],      // top countries, continents, pillar hardware
    4: [0, 3, 6],      // mixed for optimization context
    5: [1, 4, 7],      // mixed for strategy context
  };
  const indices = stepMap[step] ?? [0, 1, 2];
  return indices
    .map((i) => _insightCache![i])
    .filter(Boolean);
}

/** Returns the quantum-job market summary string, or "" if unavailable. */
export function getQuantumJobContext(): Promise<string> {
  if (_loadPromise) return _loadPromise;
  _loadPromise = _load();
  return _loadPromise;
}

async function _load(): Promise<string> {
  if (_contextCache !== null) return _contextCache;

  try {
    // Dynamic import so the server still starts if xlsx is not yet installed.
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore – xlsx is a runtime dependency; types unavailable until npm install
    const xlsxModule = await import("xlsx");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const XLSX: any = xlsxModule.default ?? xlsxModule;

    const wb = XLSX.readFile(DB_PATH);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(ws);

    const result = _buildSummary(rows);
    _contextCache = result.summary;
    _insightCache = result.insights;
    console.log(`[jobDatabase] Loaded ${rows.length} quantum job listings.`);
    return _contextCache;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[jobDatabase] Quantum job database unavailable: ${msg}`);
    _contextCache = "";
    return "";
  }
}

function _top(
  counts: Record<string, number>,
  total: number,
  n: number,
): string {
  return Object.entries(counts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, n)
    .map(([k, v]) => `  • ${k}: ${v} (${Math.round((v * 100) / total)}%)`)
    .join("\n");
}

function _buildSummary(rows: Record<string, unknown>[]): { summary: string; insights: MarketInsight[] } {
  const total = rows.length;

  const role: Record<string, number> = {};
  const degree: Record<string, number> = {};
  const degreeDomain: Record<string, number> = {};
  const continent: Record<string, number> = {};
  const country: Record<string, number> = {};
  const size: Record<string, number> = {};
  let pComp = 0, pSense = 0, pComms = 0, pHW = 0;
  let academicCount = 0;

  for (const r of rows) {
    const inc = (obj: Record<string, number>, key: unknown) => {
      if (key && typeof key === "string") obj[key] = (obj[key] ?? 0) + 1;
    };
    inc(role, r["job_role"]);
    inc(degree, r["degree_level"]);
    inc(continent, r["gpt_continent"]);
    inc(country, r["gpt_country"]);
    inc(size, r["Company size"]);

    // degree_domains is stored as a Python list string: "['software', 'physics', ...]"
    const rawDomains = r["degree_domains"];
    if (typeof rawDomains === "string") {
      const matches = rawDomains.match(/['"]([^'"]+)['"]/g);
      if (matches) {
        for (const m of matches) inc(degreeDomain, m.replace(/['"]/g, ""));
      }
    }

    if (r["pillar_quantum_computation_and_simulation"]) pComp++;
    if (r["pillar_quantum_sensing_and_metrology"]) pSense++;
    if (r["pillar_quantum_communications"]) pComms++;
    if (r["pillar_hardware_and_materials"]) pHW++;

    // academic field comes as boolean true/false from xlsx
    if (r["academic"] === true) academicCount++;
  }

  const industryPct = Math.round(((total - academicCount) * 100) / total);
  const academicPct = Math.round((academicCount * 100) / total);
  const domainTotal = Object.values(degreeDomain).reduce((a, b) => a + b, 0);

  const topRoles = Object.entries(role).sort(([, a], [, b]) => b - a).slice(0, 3);
  const topCountries = Object.entries(country).sort(([, a], [, b]) => b - a).slice(0, 3);
  const topDegrees = Object.entries(degree).sort(([, a], [, b]) => b - a).slice(0, 3);
  const topSizes = Object.entries(size).sort(([, a], [, b]) => b - a).slice(0, 3);
  const topDomains = Object.entries(degreeDomain).sort(([, a], [, b]) => b - a).slice(0, 3);
  const topContinents = Object.entries(continent).sort(([, a], [, b]) => b - a).slice(0, 3);

  const insights: MarketInsight[] = [
    // index 0 — top role
    topRoles[0] ? {
      label: "Most common role",
      value: topRoles[0][0],
      detail: `${Math.round((topRoles[0][1] * 100) / total)}% of ${total.toLocaleString()} listings`,
    } : null,
    // index 1 — sector split
    {
      label: "Industry vs academic",
      value: `${industryPct}% industry`,
      detail: `${total - academicCount} private-sector listings vs ${academicCount} academic`,
    },
    // index 2 — top pillar
    {
      label: "Largest tech pillar",
      value: "Computation & Simulation",
      detail: `${Math.round((pComp * 100) / total)}% of listings (${pComp.toLocaleString()})`,
    },
    // index 3 — top degree
    topDegrees[0] ? {
      label: "Most required degree",
      value: topDegrees[0][0],
      detail: `${Math.round((topDegrees[0][1] * 100) / total)}% of listings`,
    } : null,
    // index 4 — top domain
    topDomains[0] ? {
      label: "Top degree domain",
      value: topDomains[0][0],
      detail: `${Math.round((topDomains[0][1] * 100) / domainTotal)}% of domain mentions`,
    } : null,
    // index 5 — top company size
    topSizes[0] ? {
      label: "Most common company size",
      value: topSizes[0][0],
      detail: `${Math.round((topSizes[0][1] * 100) / total)}% of listings`,
    } : null,
    // index 6 — top country
    topCountries[0] ? {
      label: "Top hiring country",
      value: topCountries[0][0],
      detail: `${Math.round((topCountries[0][1] * 100) / total)}% of listings`,
    } : null,
    // index 7 — top continent
    topContinents[0] ? {
      label: "Top hiring region",
      value: topContinents[0][0],
      detail: `${Math.round((topContinents[0][1] * 100) / total)}% of listings`,
    } : null,
    // index 8 — hardware pillar
    {
      label: "Hardware & Materials pillar",
      value: `${Math.round((pHW * 100) / total)}% of listings`,
      detail: `${pHW.toLocaleString()} roles focused on hardware`,
    },
  ].filter((x): x is MarketInsight => x !== null);

  const summary = `\
QUANTUM COMPUTING JOB MARKET DATABASE (${total.toLocaleString()} verified listings — cite these numbers when making comparisons):

JOB ROLE DISTRIBUTION:
${_top(role, total, 10)}

SECTOR SPLIT:
  • Industry / private sector: ${total - academicCount} listings (${industryPct}%)
  • Academic / research: ${academicCount} listings (${academicPct}%)

DEGREE LEVEL REQUIRED:
${_top(degree, total, 6)}

DEGREE DOMAINS (fields of study mentioned):
${_top(degreeDomain, domainTotal, 8)}

TOP HIRING COUNTRIES:
${_top(country, total, 8)}

GEOGRAPHIC DISTRIBUTION (continent):
${_top(continent, total, 6)}

QUANTUM TECHNOLOGY PILLARS:
  • Quantum Computation & Simulation : ${pComp} listings (${Math.round((pComp * 100) / total)}%)
  • Hardware & Materials             : ${pHW} listings (${Math.round((pHW * 100) / total)}%)
  • Quantum Sensing & Metrology      : ${pSense} listings (${Math.round((pSense * 100) / total)}%)
  • Quantum Communications           : ${pComms} listings (${Math.round((pComms * 100) / total)}%)

COMPANY SIZES:
${_top(size, total, 6)}

USAGE INSTRUCTIONS: When making any claim about market norms, cite specific numbers from \
this database (e.g. "our database shows X% of listings require…"). \
Never invent statistics not present here.`;

  return { summary, insights };
}

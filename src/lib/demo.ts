import { addDays, nice, todayWib } from "./calendar";
import fixture from "./demo-fixture.json";
import auditFixture from "./demo-audit.json";
import type { Cell, CellOp, Grid } from "./tracker";
import type { Merge } from "./sheets";

type Store = { real: Grid; prep: Grid };
export interface DemoTab { grid: Grid; merges: Merge[] }
export interface DemoAudit { q: Record<string, DemoTab>; m: DemoTab }
const g = globalThis as unknown as { __gvDemo?: Record<string, Store>; __gvAud?: DemoAudit };

export function demoStore(product = "gv"): Store {
  g.__gvDemo ??= {};
  if (!g.__gvDemo[product]) {
    const s = JSON.parse(JSON.stringify(fixture)) as Store;
    // RE dates around today, so the calendar always has something to show. Tiara has none yet.
    const row = s.prep.findIndex((r) => r?.[1]?.v === "Timeline"), t = todayWib();
    for (let c = 3; c < 14; c++) if (s.prep[9][c]?.v) s.prep[row][c] = { v: `${nice(addDays(t, c * 8 - 66), { day: "numeric", month: "long", year: "numeric" })} - ${nice(addDays(t, c * 8 - 27), { day: "numeric", month: "long", year: "numeric" })}` };
    // Dimas has every document, to show what a complete EP looks like.
    const fill = (grid: Grid, col: number, label: number, start: number, tick: boolean) => {
      for (let r = start; col > 0 && r < grid.length; r++) if (grid[r]?.[label]?.v && !grid[r][label]!.v!.startsWith("*")) {
        grid[r][col] = { v: "Here", l: "https://drive.google.com/file/d/DEMOcomplete/view" };
        if (tick) grid[r][col + 1] = { v: "TRUE", b: true };
      }
    };
    fill(s.real, s.real[4].findIndex((c) => c?.v === "Dimas Aryanto"), 5, 13, true);
    fill(s.prep, s.prep[9].findIndex((c) => c?.v === "Dimas Aryanto"), 1, 20, false);
    s.prep[s.prep.findIndex((r) => r?.[1]?.v === "Status")] = [null, { v: "Status" }];
    if (product !== "gv") { // second product: one EP only
      const hr = 4;
      for (let c = 8; c < (s.real[hr]?.length ?? 0); c++) s.real[hr][c] = null;
      s.real[hr][6] = { v: "Gita Ardiansyah" }; s.real[6][6] = { v: "01. Gita Ardiansyah" };
      for (let c = 3; c < (s.prep[9]?.length ?? 0); c++) s.prep[9][c] = null;
      s.prep[9][2] = { v: "Gita Ardiansyah" };
      s.real[hr][8] = { v: "EP Name" }; // blank template column: must be skipped
    }
    g.__gvDemo[product] = s;
  }
  return g.__gvDemo[product];
}

export function applyToGrid(grid: Grid, ops: CellOp[]) {
  for (const o of ops) {
    while (grid.length <= o.row) grid.push([]);
    const row = grid[o.row];
    while (row.length <= o.col) row.push(null);
    const prev: Cell = row[o.col];
    if (o.kind === "bool") row[o.col] = { v: o.value ? "TRUE" : "FALSE", b: o.value };
    else if (o.kind === "text") row[o.col] = { v: o.text };
    else if (o.kind === "date") row[o.col] = o.serial === null ? null : { v: new Date(Date.UTC(1899, 11, 30) + o.serial * 86400000).toLocaleDateString("en-GB", { timeZone: "UTC" }), n: o.serial };
    else row[o.col] = { v: o.text, l: o.url, b: prev?.b };
  }
}

export function demoApply(ops: CellOp[], product = "gv") {
  const s = demoStore(product);
  applyToGrid(s.real, ops.filter((o) => o.tab === "real"));
  applyToGrid(s.prep, ops.filter((o) => o.tab === "prep"));
}

export function demoAudit(): DemoAudit {
  if (!g.__gvAud) {
    const a = (g.__gvAud = JSON.parse(JSON.stringify(auditFixture)) as DemoAudit);
    // Nadine went on break and came back with a new account, so she is listed twice.
    const grid = a.q.gv.grid, put = (r: number, c: number, v: string) => { while (grid[r].length <= c) grid[r].push(null); grid[r][c] = { v }; };
    const from = grid[7].findIndex((c) => c?.v === "Nadine Hartono"), to = Math.max(...grid.map((r) => r.length)) + 1;
    put(7, to, "[BREAK APD] Nadine Hartono"); put(14, to, "02/07/2026"); put(15, to, "20/08/2026"); put(16, to, "23/09/2026");
    put(14, from, "10/08/2026");
  }
  return g.__gvAud;
}

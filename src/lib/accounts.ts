/**
 * People and their "accounts".
 *
 * One person can appear twice in the sheets: an old account that went on break ("[BREAK APD] Nadira")
 * and a new active one ("Nadira"). They must never share documents or progress, so everything that has to
 * line up a person between two sheets goes through pairAccounts(), which gives each row to ONE account only.
 */
export type BreakKind = "apd" | "re" | "unknown";
export interface Account { name: string; tag?: string; id?: string; approved?: Date | null }

const TAG = /\[([^\]]*)\]|\(([^)]*break[^)]*)\)/i;

/** "[BREAK APD] Nadira" -> { name: "Nadira", tag: "BREAK APD" } */
export function splitTag(raw: string): { name: string; tag?: string } {
  const m = TAG.exec(raw);
  const name = raw.replace(TAG, " ").replace(/\s+/g, " ").trim();
  return { name, tag: (m?.[1] ?? m?.[2])?.trim() || undefined };
}

export function breakKind(text?: string): BreakKind | undefined {
  if (!text || !/\bbreak/i.test(text)) return undefined;
  if (/\b(apd|approv\w*)\b/i.test(text)) return "apd";
  if (/\b(re|reali[sz]\w*)\b/i.test(text)) return "re";
  return "unknown";
}

const PLACEHOLDERS = new Set([
  "ep", "name", "nama", "ep name", "nama ep", "name of ep", "full name", "ep full name", "participant", "participant name",
  "exchange participant", "insert name", "insert ep name", "tbd", "tba", "example", "template",
]);
/** Template columns that nobody has filled in yet ("EP Name", "EP Name 3", "#N/A"...). */
export function isPlaceholderName(raw: string): boolean {
  const { name } = splitTag(raw);
  if (!/\p{L}/u.test(name) || name.startsWith("#")) return true;
  return PLACEHOLDERS.has(name.toLowerCase().replace(/[^\p{L} ]/gu, " ").replace(/\s+/g, " ").trim());
}

/* ---------- fuzzy name matching (sheets spell names slightly differently) ---------- */
function lev(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}
const tokens = (s: string) => splitTag(s).name.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(Boolean);
export function nameScore(a: string, b: string): number {
  const ta = tokens(a), tb = tokens(b);
  if (!ta.length || !tb.length) return 0;
  let hit = 0;
  for (const x of ta) if (tb.some((y) => x === y || (Math.min(x.length, y.length) >= 5 && lev(x, y) <= 1))) hit++;
  if (hit < Math.min(2, ta.length, tb.length)) return 0;
  return hit / Math.max(ta.length, tb.length);
}
export const NAME_MATCH = 0.6;

const kindOf = (a: Account) => breakKind(a.tag) ?? breakKind(splitTag(a.name).tag);
const day = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

function accountScore(a: Account, b: Account): number {
  let s = nameScore(a.name, b.name);
  if (s < NAME_MATCH) return 0;
  if (a.id && b.id && a.id === b.id) s += 1;
  const da = day(a.approved), db = day(b.approved);
  if (da && db) s += da === db ? 1 : -0.1;
  const ka = kindOf(a), kb = kindOf(b);
  if (!!ka === !!kb) s += 0.2;
  if (ka && kb && ka !== kb && ka !== "unknown" && kb !== "unknown") s -= 0.1;
  return s;
}

/** One-to-one matching. The strongest evidence wins: EP ID and approval date, then the break tag, then the name. */
export function pairAccounts<A extends Account, B extends Account>(as: A[], bs: B[]): Map<A, B> {
  const all: { a: A; b: B; s: number }[] = [];
  for (const a of as) for (const b of bs) { const s = accountScore(a, b); if (s > 0) all.push({ a, b, s }); }
  all.sort((x, y) => y.s - x.s);
  const out = new Map<A, B>(), used = new Set<B>();
  for (const { a, b } of all) if (!out.has(a) && !used.has(b)) { out.set(a, b); used.add(b); }
  return out;
}

/** True for every entry whose person also has another account in the same list. */
export const hasTwin = (list: Account[], i: number) => list.some((o, k) => k !== i && nameScore(o.name, list[i].name) === 1);

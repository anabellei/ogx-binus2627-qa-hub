import type { EpView, ItemDef } from "./types";

export interface Todo { key: string; label: string; why: "missing" | "check"; note?: string }
/** Documents of one EP that still need work, in checklist order. EPs on break have none. */
export function todosOf(ep: EpView, items: ItemDef[]): Todo[] {
  if (ep.onBreak) return [];
  return items.flatMap((i): Todo[] => {
    const s = ep.states[i.key];
    if (!s || !i.required || (s.status !== "missing" && s.status !== "attention")) return [];
    return [{ key: i.key, label: i.label.trim(), why: s.status === "missing" ? "missing" : "check", note: s.note }];
  });
}
/** Message to paste into WhatsApp (*bold* is WhatsApp formatting). */
export function reminderText(to: string, eps: { ep: EpView; todos: Todo[] }[], product: string, origin: string): string {
  const parts = eps.filter((e) => e.todos.length).map(({ ep, todos }) =>
    [`*${ep.name}* (${todos.length} left)`, ...todos.map((t) => `- ${t.label}${t.why === "check" ? " (please check)" : ""}`), `${origin}/ep/${ep.key}?p=${product}&show=missing`].join("\n"));
  return `Hi ${to.split(" ")[0]}! These exchange documents still need your help:\n\n${parts.join("\n\n")}\n\nThank you!`;
}

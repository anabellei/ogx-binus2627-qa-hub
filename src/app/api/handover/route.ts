import type { NextRequest } from "next/server";
import { updateConfig } from "@/lib/appconfig";
import { getCtx, requireAdmin } from "@/lib/auth";
import { errorJson } from "@/lib/service";

export const dynamic = "force-dynamic";

/** Tick or untick a handover step, or clear all of them for the next term. */
export async function POST(req: NextRequest) {
  try {
    const c = await getCtx(req); requireAdmin(c);
    const b = await req.json();
    const id = String(b.id ?? "").slice(0, 40);
    const cfg = await updateConfig(c.token, (x) => ({ ...x, handover: b.reset ? [] : [...x.handover.filter((i) => i !== id), ...(b.done ? [id] : [])] }));
    return Response.json({ done: cfg.handover });
  } catch (e) { return errorJson(e); }
}

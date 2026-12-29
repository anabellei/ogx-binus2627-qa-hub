import type { NextRequest } from "next/server";
import { getCtx } from "@/lib/auth";
import { saveDates } from "@/lib/audit-service";
import { errorJson } from "@/lib/service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { token } = await getCtx(req);
    const b = await req.json();
    const changes = (Array.isArray(b.dates) ? b.dates : []).map((x: Record<string, unknown>) => ({ label: String(x.label), value: String(x.value ?? ""), was: String(x.was ?? "") }));
    return Response.json({ detail: await saveDates(token, String(b.audit), b.product, String(b.ep), changes) });
  } catch (e) { return errorJson(e); }
}

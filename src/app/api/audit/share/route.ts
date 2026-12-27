import type { NextRequest } from "next/server";
import { getCtx, requireAdmin } from "@/lib/auth";
import { shareAudit } from "@/lib/audit-service";
import { errorJson } from "@/lib/service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const c = await getCtx(req); requireAdmin(c);
    const { token } = c;
    return Response.json(await shareAudit(token, String((await req.json()).audit)));
  } catch (e) { return errorJson(e); }
}

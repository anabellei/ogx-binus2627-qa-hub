import type { NextRequest } from "next/server";
import { getCtx } from "@/lib/auth";
import { startAuditUpload } from "@/lib/audit-service";
import { HttpError } from "@/lib/config";
import { errorJson } from "@/lib/service";
import { MAX_FILE_BYTES } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const { token, user } = await getCtx(req);
    const b = await req.json();
    const files = (Array.isArray(b.files) ? b.files : []).map((f: Record<string, unknown>) => ({ name: String(f.name ?? ""), type: String(f.type ?? ""), size: Number(f.size) }));
    if (!files.length || files.length > 20) throw new HttpError(400, "Upload between 1 and 20 files at a time.");
    for (const f of files) {
      if (!f.name || !(f.size > 0)) throw new HttpError(400, `${f.name || "A file"} is empty.`);
      if (f.size > MAX_FILE_BYTES) throw new HttpError(413, `${f.name} is too large (max 250 MB).`);
    }
    return Response.json({ sessions: await startAuditUpload(token, user.email || user.name, { auditId: String(b.audit), product: b.product, ep: String(b.ep), slot: String(b.slot), files }) });
  } catch (e) { return errorJson(e); }
}

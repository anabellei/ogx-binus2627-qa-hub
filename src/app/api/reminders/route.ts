import type { NextRequest } from "next/server";
import { getCtx } from "@/lib/auth";
import { reminderAction } from "@/lib/reminders";
import { errorJson } from "@/lib/service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Add, change, finish or delete a reminder. */
export async function POST(req: NextRequest) {
  try { return Response.json({ reminders: await reminderAction(await getCtx(req), await req.json()) }); }
  catch (e) { return errorJson(e); }
}

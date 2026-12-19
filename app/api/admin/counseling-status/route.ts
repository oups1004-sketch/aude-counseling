import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getApplicationStatus, setApplicationStatus } from "../../../lib/counseling-status";
import { verifyAdminSession } from "../../../lib/supabase";

export const runtime = "nodejs";

async function authorized() {
  const store = await cookies();
  return verifyAdminSession(store.get("aude_admin_token")?.value);
}

export async function GET() {
  if (!(await authorized())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await getApplicationStatus());
  } catch (error) {
    console.error("Admin counseling status read failed", error);
    return NextResponse.json({ error: "상담 신청 상태를 불러오지 못했습니다." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  if (!(await authorized())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const input = await request.json();
    if (typeof input.counselingOpen !== "boolean" || typeof input.assessmentOpen !== "boolean") {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    const {counseling='',assessment='',both=''}=input
    if(![counseling,assessment,both].every(v=>typeof v==='string'&&v.length<=200))return NextResponse.json({error:'Invalid notice'},{status:400})
    const messages={counseling:counseling.trim(),assessment:assessment.trim(),both:both.trim()}
    await setApplicationStatus(input.counselingOpen,input.assessmentOpen,messages);
    return NextResponse.json({ ...messages,counselingOpen: input.counselingOpen, assessmentOpen: input.assessmentOpen });
  } catch (error) {
    console.error("Admin counseling status update failed", error);

    return NextResponse.json({ error: "상담 신청 상태를 변경하지 못했습니다." }, { status: 500 });
  }
}

import { randomBytes, randomUUID } from "node:crypto";
import { admin } from "../../../lib/tat";
import { supabaseAdminRequest } from "../../../lib/supabase";
import { encodePassword } from "../../../lib/room-login";
import { contactValue } from "../../../account/contact";

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function manage(request: Request, reset: boolean) {
  if (!await admin()) return reply({}, 401);
  const phone = contactValue("kakao", process.env.AUDE_TEST_PHONE);
  const email = contactValue("email", process.env.AUDE_TEST_EMAIL);
  const key = process.env.AUDE_DIRECTOR_RESET_KEY;
  if (!phone || !email || !key || key.length < 16) {
    return reply({ message: "센터장 전용 테스트 설정이 필요합니다." }, 503);
  }
  const body = reset ? await request.json().catch(() => null) : null;
  if (reset && (request.headers.get("origin") !== new URL(request.url).origin ||
      request.headers.get("content-type") !== "application/json" ||
      body?.key !== key || body?.confirm !== true)) {
    return reply({ message: "센터장 확인 키를 확인해 주세요." }, 403);
  }
  const mask = "010-****-" + phone.slice(-4);
  const target = "/rest/v1/aude_members?withdrawn_at=is.null&email=is.null&phone=eq." + phone;
  try {
    const rows = await (await supabaseAdminRequest(target + "&select=id,delivery_email,linked_case,preview&limit=2")).json();
    if (!rows.length && !reset) return reply({ mask, message: "가입 가능한 상태입니다." });
    const row = rows[0];
    if (rows.length !== 1 || row.delivery_email !== email || row.linked_case !== null ||
        (reset && row.id !== body.id)) {
      return reply({ mask, message: "대상 정보가 다르거나 연결된 상담 사례가 있어 초기화할 수 없습니다." }, 409);
    }
    if (!reset) return reply({ mask, id: row.id, message: row.preview ? "미리보기 계정" : "가입 완료" });
    const filter = target + "&id=eq." + encodeURIComponent(row.id) +
      "&linked_case=is.null&delivery_email=eq." + encodeURIComponent(email) + "&select=id";
    const updated = await (await supabaseAdminRequest(filter, {
      method: "PATCH", headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        withdrawn_at: new Date().toISOString(), delivery_email: null, room_signal: randomUUID(),
        session_hash: null, session_until: null, password_digest: await encodePassword(randomBytes(32).toString("hex"))
      })
    })).json();
    if (updated.length !== 1) return reply({ message: "상태가 변경됐습니다. 다시 확인해 주세요." }, 409);
    return reply({ mask, message: "초기화 완료. 새 시크릿 창에서 가입해 주세요." });
  } catch {
    return reply({ message: "처리 결과를 확인할 수 없습니다. 다시 열어 상태를 확인해 주세요." }, 503);
  }
}

export function GET(request: Request) { return manage(request, false); }
export function POST(request: Request) { return manage(request, true); }

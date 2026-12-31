import { randomBytes } from "node:crypto";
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
  const reserved = "/rest/v1/aude_members?preview=is.false&test_reset_at=is.null&email=is.null&phone=eq." + phone;
  const target = reserved + "&withdrawn_at=is.null";
  try {
    const rows = await (await supabaseAdminRequest(target + "&select=id,delivery_email,linked_case,preview&limit=2")).json();
    if (!rows.length && !reset) {
      const blockers = await (await supabaseAdminRequest(reserved + "&select=id&limit=1")).json();
      if (blockers.length) return reply({ mask, message: "기존 탈퇴 기록이 번호를 점유하고 있습니다. 관리자에게 문의해 주세요." }, 409);
      return reply({ mask, message: "가입 가능한 상태입니다. 미리보기 계정과 별도로 가입할 수 있습니다." });
    }
    const row = rows[0];
    if (rows.length !== 1 || (reset && row.id !== body.id)) {
      return reply({ mask, message: "실제 가입 계정이 없거나 상태가 변경되었습니다. 다시 확인해 주세요." }, 409);
    }
    if (row.delivery_email !== email) {
      return reply({ mask, message: "가입 이메일이 지정된 테스트 이메일과 일치하지 않습니다." }, 409);
    }
    if (row.linked_case !== null) {
      return reply({ mask, message: "실제 가입 계정에 연결된 상담 사례가 있어 초기화할 수 없습니다." }, 409);
    }
    if (!reset) return reply({ mask, id: row.id, message: "실제 회원가입 완료 · 초기화 가능" });
    const filter = target + "&id=eq." + encodeURIComponent(row.id) +
      "&linked_case=is.null&delivery_email=eq." + encodeURIComponent(email) + "&select=id";
    const now = new Date().toISOString();
    const updated = await (await supabaseAdminRequest(filter, {
      method: "PATCH", headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        withdrawn_at: now, test_reset_at: now, delivery_email: null,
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

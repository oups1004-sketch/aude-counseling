import {channels,sendChatReminder,reminderText} from '../../account/phone'
import {roomTopic,wakeRoom} from '../../lib/room-events'
import {after} from 'next/server'
import {notify,notifyOffice} from '../../forms/delivery'
import { currentMember } from "../../account/actions";
import { encodePassword, passwordMatches } from "../../lib/room-login";
import { randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { admin, digest, newCode, validId } from "../../lib/tat";
import { supabaseAdminRequest } from "../../lib/supabase";
import { isConfirmedClient } from "../../lib/client-eligibility";
import { trustedOperation } from "../../lib/operations";
import type { OperationRow } from "../../lib/operations-model";

const cookieName = "aude_room";
const day = 86400;
function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
const denied = () =>
  reply({ error: "입장 코드가 만료되었거나 접근 권한이 없습니다." }, 401);
const invalid = () => reply({ error: "요청 내용을 확인하세요." }, 400);
const expires = (seconds: number) =>
  new Date(Date.now() + seconds * 1000).toISOString();
async function rows(
  path: string,
  method = "GET",
  body?: object,
  prefer = "return=representation",
) {
  const r = await supabaseAdminRequest("/rest/v1/" + path, {
    method,
    headers: { Prefer: prefer },
    body: body ? JSON.stringify(body) : undefined,
  });
  return r.json();
}
async function confirmed(id: string) {
  const [row] = await rows("counseling_requests?id=eq." + id + "&select=data");
  return isConfirmedClient(row?.data);
}

async function appointments(id: string) {
  const list: OperationRow[] = await rows(
    "counseling_requests?select=id,created_at,data&data->>type=eq.aude-appointment&data->>clientId=eq." +
      id +
      "&data->>status=eq." +
      encodeURIComponent("예약"),
  );
  return list
    .filter(trustedOperation)
    .map((r) => r.data)
    .filter(
      (a) =>
        !a.archived &&
        a.clientId === id &&
        a.startAt &&
        Date.parse(a.startAt) + (a.duration || 60) * 60000 > Date.now(),
    )
    .sort((a, b) => Date.parse(a.startAt!) - Date.parse(b.startAt!))
    .map(({ startAt, duration, kind }) => ({ startAt, duration, kind }));
}

function sessionReply(value: string, lifetime = 7 * day) {
  const response = reply({ ok: true });
  response.cookies.set(cookieName, value, {
    path: "/api/room",
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: value ? lifetime : 0,
  });
  return response;
}

export async function POST(request: Request) {
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return invalid();
  try {
    const input = await request.json();
    const { action } = input;
    const current = "&expires_at=gt." + encodeURIComponent(expires(0));
    const lifetime = input.remember === true ? 30 * day : 7 * day;
    if (action === "login" || action === "setup") {
      const name =
        typeof input.name === "string" ? input.name.trim().toLowerCase() : "";
      const password = input.password;
      if (
        !/^[a-z0-9._-]{4,32}$/.test(name) ||
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 128
      )
        return reply(
          {
            error:
              "아이디는 영문·숫자 및 . _ - 4~32자, 비밀번호는 12~128자로 입력해 주세요.",
          },
          400,
        );
      const identifier = digest("office-login:" + name);
      const secret = randomBytes(32).toString("hex");
      const credentials = {
        session_hash: digest(secret),
        expires_at: expires(lifetime),
        login_version: randomUUID(),
        attempts: 0,
        attempt_start: null,
      };
      if (action === "login") {
        const [record] = await rows("rpc/office_login_attempt", "POST", {
          identifier,
        });
        if (!(await passwordMatches(password, record?.password_digest)))
          return reply(
            {
              error:
                "로그인 정보를 확인해 주세요. 여러 번 실패했다면 15분 후 다시 시도해 주세요.",
            },
            400,
          );
        if (!(await confirmed(record.client_id))) return denied();
        const [saved] = await rows(
          "office_rooms?login_version=eq." +
            record.login_version +
            "&client_id=eq." +
            record.client_id,
          "PATCH",
          credentials,
        );
        return saved ? sessionReply(secret, lifetime) : denied();
      }
      const token = (await cookies()).get(cookieName)?.value;
      if (!token) return denied();
      const target =
        "office_rooms?session_hash=eq." +
        digest(token) +
        "&login_id=is.null" +
        current;
      const [existing] = await rows(target + "&select=client_id");
      if (!existing || !(await confirmed(existing.client_id))) return denied();
      try {
        const [saved] = await rows(target, "PATCH", {
          ...credentials,
          login_id: identifier,
          password_digest: await encodePassword(password),
        });
        return saved ? sessionReply(secret, lifetime) : denied();
      } catch (e) {
        if (e instanceof Error && e.message.includes("23505"))
          return reply({ error: "다른 아이디를 선택해 주세요." }, 409);
        throw e;
      }
    }
    if (action === "enter") {
      const code = String(input.code).replace(/[\s-]/g, "").toUpperCase();
      if (!/^[A-F0-9]{20}$/.test(code)) return denied();
      const secret = randomBytes(32).toString("hex");
      // Only the first request matching the unused invite can redeem it.
      const [room] = await rows(
        "office_rooms?invitation=eq." + digest(code) + current,
        "PATCH",
        {
          invitation: null,
          session_hash: digest(secret),
          expires_at: expires(day * 7),
        },
      );
      if (!room || !(await confirmed(room.client_id))) return denied();
      return sessionReply(secret);
    }
    const staff = input.scope === "office";
    if (staff && !(await admin())) return denied();
    if (staff && action === "unread") {
      const messages = await rows(
        "office_messages?select=client_id&sender=eq.client&seen=eq.false",
      );
      return reply(
        Array.from(
          new Set(messages.map((m: { client_id: string }) => m.client_id)),
        ),
      );
    }
    if (input.preview) {
      if (!(staff && action==="remind") && !["read","send","seen"].includes(action)) return denied();
      const member = staff ? null : await currentMember();
      const id = staff ? input.clientId : member?.id;
      if (!validId(id || "") || (!staff && input.memberId !== id)) return denied();
      const [allowed] = await rows("member_preview_items?select=id&kind=eq.request&limit=1&client_id=eq." + id);
      if (!allowed && !(await rows('member_preview_items?select=id&kind=eq.chat&sender=eq.office&limit=1&client_id=eq.'+id)).length) return denied();
      return await conversation(input, id, staff, true, true);
    }
    const token = (await cookies()).get(cookieName)?.value;
    const session = "session_hash=eq." + digest(token || "");
    if (!staff && action === "exit") {
      if (token)
        await rows("office_rooms?" + session, "PATCH", {
          session_hash: null,
          expires_at: expires(0),
        });
      return sessionReply("");
    }
    if (
      staff
        ? typeof input.clientId !== "string" || !validId(input.clientId)
        : !token
    )
      return denied();
    const filter = staff ? "client_id=eq." + input.clientId : session + current;
    const [room] = await rows(
      "office_rooms?select=client_id,expires_at,invitation,login_id&" + filter,
    );
    const id = staff ? input.clientId : room?.client_id;
    if (!id || !(await confirmed(id))) return denied();
    const reset = {
      login_id: null,
      password_digest: null,
      login_version: randomUUID(),
      attempts: 0,
      attempt_start: null,
    };
    if (staff && action === "invite") {
      const code = newCode();
      await rows(
        "office_rooms?on_conflict=client_id",
        "POST",
        {
          ...reset,
          client_id: id,
          invitation: digest(code),
          session_hash: null,
          expires_at: expires(day),
        },
        "resolution=merge-duplicates,return=representation",
      );
      return reply({ code });
    }
    if (staff && action === "revoke") {
      await rows("office_rooms?" + filter, "PATCH", {
        ...reset,
        invitation: null,
        session_hash: null,
        expires_at: expires(0),
      });
      return reply({ ok: true });
    }
    const active =
      room && (room.login_id || Date.parse(room.expires_at) > Date.now());
    return await conversation(input, id, staff, !!active, false, room);
  } catch {
    return reply(
      { error: "상담실에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요." },
      503,
    );
  }
}

async function conversation(input: Record<string, any>, id:string, staff:boolean, active:boolean, preview:boolean,
  room?: {login_id?:string; invitation?:string; expires_at?:string}) {
    const {action} = input;
    const table = preview ? "member_preview_items" : "office_messages";
    const thread = "client_id=eq." + id + (preview ? "&kind=eq.chat" : "");
    const key = digest((preview ? "preview:" : "room:") + id);
    if (action==="remind" && staff && preview && active && input.key===key) {
      if(!channels.sms)return reply({error:"문자 발송 설정을 확인해 주세요."},409)
      const [member]=await rows('aude_members?select=name,phone&id=eq.'+id+'&preview=is.false&withdrawn_at=is.null&phone_verified_at=not.is.null')
      const phone=String(member?.phone||'').replace(/[ -]/g,'')
      if(!/^010\d{8}$/.test(phone))return reply({error:"인증된 휴대전화가 있는 실제 회원에게만 보낼 수 있어요."},409)
      const filter=table+'?'+thread+'&sender=eq.office&seen=eq.false'
      const [first]=await rows(filter+'&select=id,details&order=sent_at.asc,id.asc&limit=1')
      if(!first)return reply({error:"이미 모든 메시지를 확인했어요."},409)
      const last=first.details?.manualReminderAt
      if(last && Date.now()-Date.parse(last)<60000)return reply({error:"방금 재알림을 요청했어요. 1분 후 다시 시도해 주세요."},429)
      const proof=digest([key,phone,first.id,last||''].join(':'))
      if(!input.proof)return reply({proof,preview:member.name+'님 (끝자리 '+phone.slice(-4)+')에게 아래 문자를 보낼까요?\n\n'+reminderText})
      if(input.proof!==proof)return reply({error:"수신자 또는 읽음 상태가 변경됐어요. 다시 확인해 주세요."},409)
      const [claimed]=await rows(filter+'&id=eq.'+first.id+'&details->>manualReminderAt='+(last?'eq.'+encodeURIComponent(last):'is.null'),'PATCH',{details:{...first.details,manualReminderAt:new Date().toISOString()}})
      if(!claimed)return reply({error:"이미 읽었거나 다른 발송 요청이 있어요."},409)
      const accepted=await sendChatReminder(phone).catch(()=>false)
      return accepted?reply({ok:true}):reply({error:"접수 여부를 확인하지 못했어요. 솔라피 발송 내역을 확인해 주세요."},502)
    }
    if (action === "read") {
      let cursor = "";
      if (input.before) {
        const { sent_at, id: messageId } = input.before;
        if (
          typeof sent_at !== "string" ||
          !/^[0-9T:.+Z-]{10,40}$/.test(sent_at) ||
          !Number.isFinite(Date.parse(sent_at)) ||
          typeof messageId !== "string" ||
          !validId(messageId)
        )
          return invalid();
        const time = encodeURIComponent(sent_at);
        cursor =
          "&or=(sent_at.lt." +
          time +
          ",and(sent_at.eq." +
          time +
          ",id.lt." +
          messageId +
          "))";
      }
      const [messages, schedule,signals] = await Promise.all([
        rows(
          table + "?" +
            thread +
            "&select=id,sent_at,sender,body,seen"+(preview?",details":"")+"&order=sent_at.desc,id.desc&limit=101" +
            cursor,
        ),
        preview || staff || cursor ? [] : appointments(id),
        preview&&!cursor?rows('aude_members?select=room_signal&id=eq.'+id):[],
      ]);
      return reply({
        signal:preview?signals[0]?.room_signal:roomTopic(key),
        messages: messages.slice(0, 100).reverse(),
        hasMore: messages.length > 100,
        configured: preview || !!room?.login_id,
        schedule,
        key,
        state: !active ? "closed" : room?.invitation ? "pending" : "open",
        expires: room?.expires_at,
      });
    }
    if (
      (staff || preview) &&
      action === "seen" &&
      Array.isArray(input.ids) &&
      input.ids.length &&
      input.ids.length <= 100 &&
      input.ids.every((i: unknown) => typeof i === "string" && validId(i))
    ) {
      await rows(
        table + "?" +
          thread +
          "&sender=eq."+(staff?"client":"office")+"&id=in.(" +
          input.ids.join(",") +
          ")",
        "PATCH",
        { seen: true },
      );
      after(()=>wakeRoom(key,preview))
      return reply({ ok: true });
    }
    if (
      action !== "send" ||
      !active ||
      input.key !== key ||
      typeof input.id !== "string" ||
      !validId(input.id) ||
      typeof input.body !== "string" ||
      !input.body.trim() ||
      input.body.length > 1500
    )
      return invalid();
    if(input.attachment)return invalid()
    const message = {
      ...(preview?{kind:"chat"}:{}),

      client_id: id,
      id: input.id,
      sender: staff ? "office" : "client",
      body: input.body.trim(),
    };
    const inserted=await rows(
      table + "?on_conflict=id",
      "POST",
      message,
      "resolution=ignore-duplicates,return=representation",
    );
    if(inserted.length)after(()=>wakeRoom(key,preview))
    if(preview&&inserted.length)after(async()=>{
      if(staff){
        const [first]=await rows(table+'?'+thread+'&sender=eq.office&seen=eq.false&select=id&order=sent_at.asc,id.asc&limit=1').catch(()=>[])
        if(first?.id===input.id)await notify(id,'MESSAGE',input.id).catch(()=>false)
        return
      }
      const recent=await rows(table+'?'+thread+'&sender=eq.'+message.sender+'&select=id&sent_at=gte.'+encodeURIComponent(new Date(Date.now()-300000).toISOString())+'&order=sent_at.asc,id.asc&limit=1').catch(()=>[])
      if(recent[0]?.id===input.id)await notifyOffice(id,input.id).catch(()=>false)
    })
    const saved=inserted[0]
    return reply({ok:true,message:saved?{id:saved.id,body:message.body,sender:message.sender,sent_at:saved.sent_at,seen:!!saved.seen,details:saved.details?.ext?{ext:saved.details.ext}:undefined}:undefined})
}

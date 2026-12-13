import { randomBytes } from "node:crypto";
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

function sessionReply(value: string) {
  const response = reply({ ok: true });
  response.cookies.set(cookieName, value, {
    path: "/api/room",
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: value ? 7 * day : 0,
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
      "office_rooms?select=client_id,expires_at,invitation&" + filter,
    );
    const id = staff ? input.clientId : room?.client_id;
    if (!id || !(await confirmed(id))) return denied();
    if (staff && action === "invite") {
      const code = newCode();
      await rows(
        "office_rooms?on_conflict=client_id",
        "POST",
        {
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
        invitation: null,
        session_hash: null,
        expires_at: expires(0),
      });
      return reply({ ok: true });
    }
    const thread = "client_id=eq." + id;
    const active = room && Date.parse(room.expires_at) > Date.now();
    const key = digest("room:" + id);
    if (action === "read") {
      const [messages, schedule] = await Promise.all([
        rows(
          "office_messages?" +
            thread +
            "&select=id,sent_at,sender,body,seen&order=sent_at.desc,id.desc&limit=100",
        ),
        staff ? [] : appointments(id),
      ]);
      return reply({
        messages: messages.reverse(),
        schedule,
        key,
        state: !active ? "closed" : room.invitation ? "pending" : "open",
        expires: room?.expires_at,
      });
    }
    if (
      staff &&
      action === "seen" &&
      Array.isArray(input.ids) &&
      input.ids.length &&
      input.ids.length <= 100 &&
      input.ids.every((i: unknown) => typeof i === "string" && validId(i))
    ) {
      await rows(
        "office_messages?" +
          thread +
          "&sender=eq.client&id=in.(" +
          input.ids.join(",") +
          ")",
        "PATCH",
        { seen: true },
      );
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
    const message = {
      client_id: id,
      id: input.id,
      sender: staff ? "office" : "client",
      body: input.body.trim(),
    };
    await rows(
      "office_messages?on_conflict=id",
      "POST",
      message,
      "resolution=ignore-duplicates,return=representation",
    );
    return reply({ ok: true });
  } catch {
    return reply(
      { error: "상담실에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요." },
      503,
    );
  }
}

// 대표 텔레그램 알림: 새 멤버 가입 신청, 예약 요청, 결제 완료를 알린다.
// 봇 토큰: 비밀값 TELEGRAM_BOT_TOKEN 또는 troon_settings.telegram_bot_token (서버 전용 표), TELEGRAM_CHAT_ID (선택: 없으면 봇에게 마지막으로 말을 건 대화방을 찾아 troon_settings에 저장)
// 화면에서 부를 때(JWT 확인 끔): { kind: "signup", user_id } → 15분 안에 만들어진 승인 대기 멤버일 때만 보낸다.
// 다른 함수에서 부를 때: notify(admin, text) 를 복사해 쓴다. 관리자 시험: { kind: "test" } + 관리자 로그인.
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const sent = new Set<string>();

async function chatId(admin: SupabaseClient, token: string): Promise<string | null> {
  const env = Deno.env.get("TELEGRAM_CHAT_ID");
  if (env) return env;
  const { data } = await admin.from("troon_settings").select("value").eq("key", "telegram_chat_id").maybeSingle();
  if (data?.value) return data.value;
  const r = await fetch(`https://api.telegram.org/bot${token}/getUpdates`).then((x) => x.json()).catch(() => null);
  // deno-lint-ignore no-explicit-any
  const ups: any[] = r?.result ?? [];
  const last = ups.reverse().find((u) => u.message?.chat?.type === "private");
  if (!last) return null;
  const id = String(last.message.chat.id);
  await admin.from("troon_settings").upsert({ key: "telegram_chat_id", value: id, updated_at: new Date().toISOString() });
  return id;
}

async function notify(admin: SupabaseClient, text: string): Promise<string | null> {
  let token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token) {
    const { data } = await admin.from("troon_settings").select("value").eq("key", "telegram_bot_token").maybeSingle();
    token = data?.value ?? undefined;
  }
  if (!token) return "텔레그램 봇 토큰이 없습니다.";
  const id = await chatId(admin, token);
  if (!id) return "봇에게 먼저 아무 말이나 한 번 보내 주세요.";
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: id, text, disable_web_page_preview: true }),
  }).then((x) => x.json()).catch(() => null);
  return r?.ok ? null : "텔레그램 전송 실패: " + (r?.description ?? "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let body: { kind?: string; user_id?: string; order_id?: string };
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }

  if (body.kind === "test") {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: u } = await admin.auth.getUser(token);
    const { data: me } = u?.user ? await admin.from("troon_members").select("tier,status").eq("id", u.user.id).maybeSingle() : { data: null };
    if (!me || me.tier !== "admin" || me.status !== "active") return json({ error: "admin only" }, 403);
    const err = await notify(admin, "✅ 트룬 멤버 알림이 연결되었습니다. 가입 신청이 오면 여기로 알려 드립니다.");
    return err ? json({ error: err }, 500) : json({ ok: true });
  }

  if (body.kind === "signup" && body.user_id) {
    if (sent.has(body.user_id)) return json({ ok: true });
    const { data: m } = await admin.from("troon_members").select("name,phone,email,status,created_at").eq("id", body.user_id).maybeSingle();
    if (!m || m.status !== "pending" || Date.now() - new Date(m.created_at).getTime() > 15 * 60e3) return json({ ok: true });
    sent.add(body.user_id);
    const err = await notify(admin,
      `🆕 트룬 멤버 가입 신청\n이름: ${m.name ?? "-"}\n연락처: ${m.phone ?? "-"}\n이메일: ${m.email ?? "-"}\n\n승인하기: https://troon.kr/ko/members/admin/`);
    return err ? json({ error: err }, 500) : json({ ok: true });
  }
  if (body.kind === "booking" && body.order_id) {
    if (sent.has(body.order_id)) return json({ ok: true });
    const { data: b } = await admin.from("troon_bookings")
      .select("order_name,party_size,amount_krw,status,phone,note,created_at,member_id").eq("order_id", body.order_id).maybeSingle();
    if (!b || b.status !== "requested" || Date.now() - new Date(b.created_at).getTime() > 15 * 60e3) return json({ ok: true });
    sent.add(body.order_id);
    const { data: m } = await admin.from("troon_members").select("name").eq("id", b.member_id).maybeSingle();
    const err = await notify(admin,
      `📩 투어 예약 요청 (상담 후 결제)\n${b.order_name}\n회원: ${m?.name ?? "-"} / ${b.phone ?? "-"}\n금액: ${b.amount_krw.toLocaleString("ko-KR")}원\n${b.note ? "요청: " + b.note + "\n" : ""}\n확인하기: https://troon.kr/ko/members/admin/`);
    return err ? json({ error: err }, 500) : json({ ok: true });
  }
  return json({ ok: true });
});

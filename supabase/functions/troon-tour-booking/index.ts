// 멤버 전용 투어 예약 만들기: 금액은 서버에서 계산하고 결제 대기 예약을 만든 뒤 페이앱 결제창 주소를 돌려준다.
// 페이앱 문서: https://docs.payapp.kr/dev_center01.html  (REST payrequest)
// 비밀값(대시보드 Edge Functions → Secrets): PAYAPP_USERID, PAYAPP_LINKKEY, PAYAPP_LINKVAL, PAYAPP_REQUESTKEY
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const PAYAPP_API = "https://api.payapp.kr/oapi/v2";
const sha256 = async (t: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))))
    .map((b) => b.toString(16).padStart(2, "0")).join("");
// 페이앱 요청 시각: 한국 시간 yyyymmddhhiiss (±15분)
const kstStamp = () => new Date(Date.now() + 9 * 3600e3).toISOString().replace(/[-:T]/g, "").slice(0, 14);
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u, error: uerr } = await admin.auth.getUser(token);
  if (uerr || !u?.user) return json({ error: "로그인이 필요합니다." }, 401);
  const user = u.user;

  let body: { mode?: string; departure_id?: string; party_size?: number; note?: string; phone?: string; courses?: string[] };
  try { body = await req.json(); } catch { return json({ error: "잘못된 요청입니다." }, 400); }
  const party = Number(body.party_size);
  if (!body.departure_id || !Number.isInteger(party) || party < 1) return json({ error: "출발일과 인원을 확인해 주세요." }, 400);

  const isRequest = body.mode === "request";   // 예약 요청(상담 후 결제): 결제 없이 접수만
  const userid = Deno.env.get("PAYAPP_USERID") ?? "", requestkey = Deno.env.get("PAYAPP_REQUESTKEY") ?? "";
  if (!isRequest && (!userid || !requestkey)) return json({ error: "결제 설정을 준비 중입니다. 잠시 뒤 다시 시도해 주세요." }, 503);

  const { data: member } = await admin.from("troon_members").select("status,name,phone").eq("id", user.id).maybeSingle();
  if (!member || member.status !== "active") return json({ error: "승인된 멤버만 예약할 수 있습니다." }, 403);

  const { data: dep } = await admin.from("troon_tour_departures")
    .select("id,status,start_date,tour_id,troon_tours(id,title,price_krw,min_party,max_party,is_published,nights,courses)")
    .eq("id", body.departure_id).maybeSingle();
  // deno-lint-ignore no-explicit-any
  const tour: any = dep?.troon_tours;
  if (!dep || !tour || !tour.is_published || dep.status !== "open") return json({ error: "예약할 수 없는 일정입니다." }, 400);
  if (new Date(dep.start_date) <= new Date()) return json({ error: "이미 지난 일정입니다." }, 400);
  if (party < tour.min_party || party > tour.max_party)
    return json({ error: `인원은 ${tour.min_party}~${tour.max_party}명으로 신청해 주세요.` }, 400);

  const { data: left } = await admin.rpc("troon_seats_left", { dep: dep.id });
  if (!isRequest && (left ?? 0) < party) return json({ error: `남은 자리가 ${left ?? 0}석입니다.` }, 409);

  const phone = String(body.phone || member.phone || "").replace(/\D/g, "");
  if (phone.length < 10) return json({ error: "결제 안내를 받을 휴대폰 번호를 입력해 주세요." }, 400);

  // 코스 선택형: 라운드 수(박 수)만큼 투어의 코스 중에서 고른다. 추가 요금 없음(대표 12/19).
  const names: string[] = Array.isArray(tour.courses) ? tour.courses.map((c: { name: string }) => c.name) : [];
  const rounds = names.length > 1 ? Math.max(1, tour.nights || 1) : 0;
  const picks = Array.isArray(body.courses) ? body.courses.map(String) : [];
  if (rounds && (picks.length !== rounds || picks.some((p) => !names.includes(p))))
    return json({ error: "라운드별 희망 코스를 골라 주세요." }, 400);
  const courseLine = picks.length ? "희망 코스: " + picks.map((p, i) => `${i + 1}R ${p}`).join(", ") : "";
  const userNote = (body.note ?? "").toString().slice(0, 400);

  const amount = tour.price_krw * party;
  const orderId = `TGA-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 8)}`;
  const orderName = `${tour.title} ${dep.start_date} ${party}명`.slice(0, 100);

  const { error: insErr } = await admin.from("troon_bookings").insert({
    order_id: orderId, member_id: user.id, tour_id: tour.id, departure_id: dep.id,
    party_size: party, amount_krw: amount, order_name: orderName, phone,
    note: [courseLine, userNote].filter(Boolean).join(" / ") || null,
    status: isRequest ? "requested" : "pending_payment",
  });
  if (insErr) return json({ error: "예약을 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, 500);
  if (isRequest) return json({ order_id: orderId, amount, order_name: orderName, requested: true });

  const origin = (req.headers.get("Origin") || "").replace(/\/$/, "");
  const site = /^https:\/\/(www\.)?troon\.kr$/.test(origin) ? origin : "https://troon.kr";
  const requestdate = kstStamp();
  const form = new URLSearchParams({
    cmd: "payrequest", userid, goodname: orderName, price: String(amount), recvphone: phone,
    feedbackurl: `${Deno.env.get("SUPABASE_URL")}/functions/v1/troon-payapp-feedback`,
    var1: orderId, smsuse: "n", checkretry: "y",
    returnurl: `${site}/ko/members/pay/success/?orderId=${orderId}`,
    requestdate, hash: await sha256(userid + requestdate + requestkey),
  });
  const res = await fetch(PAYAPP_API, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded; charset=utf-8" }, body: form.toString() });
  const out = Object.fromEntries(new URLSearchParams(await res.text()));
  if (out.state !== "1" || !out.payurl) {
    await admin.from("troon_bookings").update({ status: "failed", payment_raw: out }).eq("order_id", orderId);
    return json({ error: "결제창을 열지 못했습니다. " + (out.errorMessage || "잠시 뒤 다시 시도해 주세요.") }, 502);
  }
  await admin.from("troon_bookings").update({ payment_key: out.mul_no, pay_url: out.payurl }).eq("order_id", orderId);

  return json({ order_id: orderId, amount, order_name: orderName, pay_url: out.payurl });
});

// 관리자 결제 요청: '상담 대기' 예약을 확인한 뒤 페이앱 결제 요청을 만들고, 페이앱이 고객 휴대폰으로 결제 링크 문자를 보낸다.
// 호출: 관리자(troon_members.tier = 'admin', status = 'active')만. 비밀값은 troon-tour-booking과 같다.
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
  const { data: me } = await admin.from("troon_members").select("status,tier").eq("id", u.user.id).maybeSingle();
  if (!me || me.status !== "active" || me.tier !== "admin") return json({ error: "관리자만 결제 요청을 보낼 수 있습니다." }, 403);

  let body: { booking_id?: string; amount?: number };
  try { body = await req.json(); } catch { return json({ error: "잘못된 요청입니다." }, 400); }
  const amount = Number(body.amount);
  if (!body.booking_id || !Number.isInteger(amount) || amount < 1000 || amount > 100_000_000)
    return json({ error: "금액을 확인해 주세요." }, 400);

  const userid = Deno.env.get("PAYAPP_USERID"), requestkey = Deno.env.get("PAYAPP_REQUESTKEY");
  if (!userid || !requestkey) return json({ error: "결제 설정이 없습니다." }, 503);

  const { data: bk } = await admin.from("troon_bookings")
    .select("id,order_id,order_name,status,phone,member_id,pay_requested_at").eq("id", body.booking_id).maybeSingle();
  if (!bk) return json({ error: "예약을 찾지 못했습니다." }, 404);
  if (!(bk.status === "requested" || (bk.status === "pending_payment" && bk.pay_requested_at)))
    return json({ error: "상담 대기 중인 예약에만 결제 요청을 보낼 수 있습니다." }, 409);
  let phone = String(bk.phone || "").replace(/\D/g, "");
  if (phone.length < 10) {
    const { data: m } = await admin.from("troon_members").select("phone").eq("id", bk.member_id).maybeSingle();
    phone = String(m?.phone || "").replace(/\D/g, "");
  }
  if (phone.length < 10) return json({ error: "고객 휴대폰 번호가 없습니다." }, 400);

  const requestdate = kstStamp();
  const form = new URLSearchParams({
    cmd: "payrequest", userid, goodname: bk.order_name.slice(0, 100), price: String(amount), recvphone: phone,
    feedbackurl: `${Deno.env.get("SUPABASE_URL")}/functions/v1/troon-payapp-feedback`,
    var1: bk.order_id, smsuse: "y", checkretry: "y",
    returnurl: `https://troon.kr/ko/members/pay/success/?orderId=${bk.order_id}`,
    requestdate, hash: await sha256(userid + requestdate + requestkey),
  });
  const res = await fetch(PAYAPP_API, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded; charset=utf-8" }, body: form.toString() });
  const out = Object.fromEntries(new URLSearchParams(await res.text()));
  if (out.state !== "1" || !out.payurl) return json({ error: "결제 요청을 만들지 못했습니다. " + (out.errorMessage || "") }, 502);

  await admin.from("troon_bookings").update({
    status: "pending_payment", amount_krw: amount, payment_key: out.mul_no, pay_url: out.payurl,
    pay_requested_at: new Date().toISOString(),
  }).eq("id", bk.id);
  return json({ ok: true, pay_url: out.payurl });
});

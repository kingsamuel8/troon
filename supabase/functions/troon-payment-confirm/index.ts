// 토스페이먼츠 결제 승인: 예약 금액과 결제 금액이 같은지 확인한 뒤 승인 API를 부른다.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  // 실제 키(TOSS_SECRET_KEY)가 없으면 토스 공개 문서용 테스트 키로 동작한다 (실제 돈이 나가지 않음).
  // 오픈 때 대시보드 Edge Functions → Secrets 에 live_gsk_... 키를 넣고, config.js 클라이언트 키도 live 로 바꾼다.
  const secret = Deno.env.get("TOSS_SECRET_KEY") || "test_gsk_docs_OaPz8L5KdmQXkzRz3y47BMw6";

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u } = await admin.auth.getUser(token);
  if (!u?.user) return json({ error: "로그인이 필요합니다." }, 401);

  let b: { paymentKey?: string; orderId?: string; amount?: number | string };
  try { b = await req.json(); } catch { return json({ error: "잘못된 요청입니다." }, 400); }
  const amount = Number(b.amount);
  if (!b.paymentKey || !b.orderId || !Number.isFinite(amount)) return json({ error: "결제 정보가 없습니다." }, 400);

  const { data: bk } = await admin.from("troon_bookings").select("*").eq("order_id", b.orderId).maybeSingle();
  if (!bk || bk.member_id !== u.user.id) return json({ error: "예약을 찾을 수 없습니다." }, 404);
  if (bk.status === "paid") return json({ ok: true, booking: bk });
  if (bk.status !== "pending_payment") return json({ error: "결제할 수 없는 예약입니다." }, 400);
  if (bk.amount_krw !== amount) {
    await admin.from("troon_bookings").update({ status: "failed" }).eq("id", bk.id);
    return json({ error: "결제 금액이 예약 금액과 다릅니다." }, 400);
  }

  const res = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
    method: "POST",
    headers: {
      Authorization: "Basic " + btoa(secret + ":"),
      "Content-Type": "application/json",
      "Idempotency-Key": bk.order_id,
    },
    body: JSON.stringify({ paymentKey: b.paymentKey, orderId: bk.order_id, amount }),
  });
  const pay = await res.json();
  if (!res.ok) {
    await admin.from("troon_bookings").update({ status: "failed", payment_raw: pay }).eq("id", bk.id);
    return json({ error: pay?.message ?? "결제 승인에 실패했습니다.", code: pay?.code }, 400);
  }

  const { data: done } = await admin.from("troon_bookings").update({
    status: "paid", payment_key: pay.paymentKey, payment_method: pay.method,
    receipt_url: pay.receipt?.url ?? null, paid_at: pay.approvedAt ?? new Date().toISOString(), payment_raw: pay,
  }).eq("id", bk.id).select().single();

  return json({ ok: true, booking: done });
});

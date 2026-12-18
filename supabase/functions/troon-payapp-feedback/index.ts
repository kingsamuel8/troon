// 페이앱 결제통보(feedbackurl). 페이앱 서버가 결제 완료·취소 때 form POST로 부른다 (JWT 없음).
// 확인: userid·linkkey·linkval 일치, hash = sha256(userid + responsedate + requestkey), 금액·결제요청번호 일치.
// 응답 본문이 정확히 SUCCESS 여야 페이앱이 재전송을 멈춘다. 같은 통보가 여러 번 올 수 있어 중복에 안전하게 처리한다.
// 문서: https://docs.payapp.kr/dev_center01.html
import { createClient } from "npm:@supabase/supabase-js@2";

const sha256 = async (t: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))))
    .map((b) => b.toString(16).padStart(2, "0")).join("");
const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const text = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "text/plain" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return text("FAIL", 405);
  const userid = Deno.env.get("PAYAPP_USERID"), linkkey = Deno.env.get("PAYAPP_LINKKEY"),
    linkval = Deno.env.get("PAYAPP_LINKVAL"), requestkey = Deno.env.get("PAYAPP_REQUESTKEY");
  if (!userid || !linkkey || !linkval || !requestkey) return text("FAIL", 500);

  const f = Object.fromEntries(new URLSearchParams(await req.text()));
  if (f.userid !== userid || !same(f.linkkey, linkkey) || !same(f.linkval, linkval)) return text("FAIL", 403);
  if (!f.responsedate || !same(f.hash, await sha256(userid + f.responsedate + requestkey))) return text("FAIL", 403);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: bk } = await admin.from("troon_bookings").select("*").eq("order_id", f.var1 ?? "").maybeSingle();
  if (!bk) return text("FAIL", 404);
  if (bk.payment_key && String(bk.payment_key) !== String(f.mul_no)) return text("FAIL", 409);

  const state = Number(f.pay_state);
  if (state === 4) { // 결제완료
    if (Number(f.price) !== bk.amount_krw) return text("FAIL", 409);
    if (bk.status !== "paid") {
      await admin.from("troon_bookings").update({
        status: "paid", payment_key: f.mul_no, payment_method: f.pay_type ?? null,
        paid_at: new Date().toISOString(), payment_raw: f,
      }).eq("id", bk.id);
    }
  } else if ([8, 32].includes(state)) { // 결제 요청 취소
    if (bk.status === "pending_payment") await admin.from("troon_bookings").update({ status: "failed", payment_raw: f }).eq("id", bk.id);
  } else if ([9, 64, 70, 71].includes(state)) { // 승인 취소·부분 취소
    await admin.from("troon_bookings").update({ status: "cancelled", payment_raw: f }).eq("id", bk.id);
  }
  return text("SUCCESS");
});

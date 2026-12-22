// 프로그램 신청 접수 (로그인 없는 공개 신청서라 JWT 확인 끔). 값을 확인해 저장하고 사무국에 메일로 알린다.
// 비밀값(대시보드 Edge Functions → Secrets): TROON_SMTP_USER(보내는 Gmail 주소), TROON_SMTP_PASS(Gmail 앱 비밀번호).
// 비밀값이 없거나 메일이 실패해도 신청은 저장된다 (notified_at 이 비어 있음).
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

const NOTIFY_TO = "troongolfacademyoffice@gmail.com";
const PROGRAMS: Record<string, { name: string; min: number }> = {
  "recovery-2d": { name: "골프 리커버리 1박2일", min: 2 },
  "recovery-3d": { name: "골프 리커버리 2박3일", min: 1 },
  "rebuild-7d": { name: "골프 리빌드 6박7일", min: 1 },
  "allback-2d": { name: "올백 필드 집중 훈련 1박2일", min: 1 },
};
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const line = (v: unknown, max: number) => String(v ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  if (!b || typeof b !== "object") return json({ error: "bad_request" }, 400);
  if (b.website) return json({ application_no: "PG-OK" }); // 사람 눈에 안 보이는 칸을 채운 건 자동 스팸

  const program = PROGRAMS[String(b.program)] && Object.hasOwn(PROGRAMS, String(b.program)) ? String(b.program) : "";
  const name = line(b.name, 60);
  const phone = String(b.phone ?? "").replace(/[^\d+]/g, "");
  const email = line(b.email, 120);
  const start = String(b.start_date ?? ""), alt = String(b.alt_date ?? "");
  const party = Number(b.party_size);
  const message = String(b.message ?? "").trim().slice(0, 1000);
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜

  if (!program) return json({ error: "program" }, 400);
  if (!name) return json({ error: "name" }, 400);
  if (!/^\+?\d{8,15}$/.test(phone)) return json({ error: "phone" }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "email" }, 400);
  if (!isDate(start) || start <= today || (alt && (!isDate(alt) || alt <= today))) return json({ error: "date" }, 400);
  if (!Number.isInteger(party) || party < PROGRAMS[program].min || party > 20) return json({ error: "party" }, 400);
  if (b.agree !== true) return json({ error: "agree" }, 400);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const table = () => db.from("troon_program_applications");

  // 같은 내용을 두 번 누른 경우 새로 만들지 않는다
  const { data: dup } = await table().select("application_no").eq("phone", phone).eq("program", program).eq("start_date", start)
    .gte("created_at", new Date(Date.now() - 10 * 60e3).toISOString()).limit(1);
  if (dup?.length) return json({ application_no: dup[0].application_no });

  // 도배 방지: 같은 번호 하루 5건, 전체 한 시간 200건
  const since = (ms: number) => new Date(Date.now() - ms).toISOString();
  const [mine, all] = await Promise.all([
    table().select("id", { count: "exact", head: true }).eq("phone", phone).gte("created_at", since(86400e3)),
    table().select("id", { count: "exact", head: true }).gte("created_at", since(3600e3)),
  ]);
  if ((mine.count ?? 0) >= 5 || (all.count ?? 0) >= 200) return json({ error: "too_many" }, 429);

  const { data: row, error } = await table().insert({
    program, name, phone, email: email || null, start_date: start, alt_date: alt || null,
    party_size: party, message: message || null, lang: b.lang === "en" ? "en" : "ko",
  }).select("id,application_no").single();
  if (error || !row) { console.error("insert failed", error?.message); return json({ error: "server" }, 500); }

  const user = Deno.env.get("TROON_SMTP_USER"), pass = Deno.env.get("TROON_SMTP_PASS");
  if (user && pass) {
    try {
      const mail = nodemailer.createTransport({
        host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass: pass.replace(/\s/g, "") },
        connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 8000,
      });
      await mail.sendMail({
        from: { name: "트룬 골프 아카데미 신청 알림", address: user }, to: NOTIFY_TO, replyTo: email || undefined,
        subject: `[프로그램 신청] ${PROGRAMS[program].name} · ${name} · ${party}명`,
        text: [
          `접수 번호: ${row.application_no}`, `프로그램: ${PROGRAMS[program].name}`, `이름: ${name}`, `휴대폰: ${phone}`,
          `이메일: ${email || "-"}`, `희망 시작일: ${start}${alt ? ` (다른 가능일 ${alt})` : ""}`, `인원: ${party}명`,
          `요청 사항: ${message || "-"}`, "", "관리자 페이지: https://troon.kr/ko/members/admin/#programs",
        ].join("\n"),
      });
      await table().update({ notified_at: new Date().toISOString() }).eq("id", row.id);
    } catch (e) { console.error("mail failed", (e as Error).message); }
  }
  return json({ application_no: row.application_no });
});

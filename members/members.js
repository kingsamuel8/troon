/* 트룬 골프 아카데미 멤버십 공용 스크립트 */
(function () {
  const C = window.TGA_CONFIG || {};
  const ready = !!(C.supabaseUrl && C.supabaseKey && window.supabase);
  const sb = ready ? window.supabase.createClient(C.supabaseUrl, C.supabaseKey) : null;

  const won = (n) => Number(n).toLocaleString("ko-KR") + "원";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (sel) => document.querySelector(sel);
  const fmtDate = (d) => { const x = new Date(d + "T00:00:00"); return `${x.getFullYear()}.${x.getMonth() + 1}.${x.getDate()}`; };

  async function session() {
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data.session;
  }
  async function member() {
    const s = await session();
    if (!s) return { session: null, member: null };
    const { data } = await sb.from("troon_members").select("*").eq("id", s.user.id).maybeSingle();
    return { session: s, member: data };
  }
  // 승인 회원만 들어올 수 있는 페이지에서 부른다.
  async function requireActive() {
    if (!sb) { notReady(); return null; }
    const m = await member();
    if (!m.session) { location.href = "/ko/members/?next=" + encodeURIComponent(location.pathname + location.search); return null; }
    if (!m.member || m.member.status !== "active") { location.href = "/ko/members/"; return null; }
    paintHeader(m);
    return m;
  }
  function notReady() {
    const box = $("#app") || document.body;
    box.innerHTML = '<div class="m-empty"><p class="eyebrow">Members</p><h1 class="h2">멤버십 서비스 준비 중입니다</h1><p class="lead">곧 문을 엽니다. 먼저 상담을 원하시면 문의해 주세요.</p><a class="btn btn-solid" href="/ko/#contact">상담 문의</a></div>';
  }
  function paintHeader(m) {
    const el = $("#m-user");
    if (!el) return;
    if (m && m.session) {
      el.innerHTML = `<a href="/ko/members/advantage/">어드밴티지 예약</a><a href="/ko/members/tours/">멤버 투어</a><a href="/ko/members/mypage/">내 예약</a>${m.member?.tier === "admin" ? '<a href="/ko/members/admin/">관리자</a>' : ""}<button type="button" class="m-link" id="m-logout">로그아웃</button>`;
      $("#m-logout").onclick = async () => { await sb.auth.signOut(); location.href = "/ko/members/"; };
    } else {
      el.innerHTML = `<a href="/ko/members/">멤버 로그인</a>`;
    }
  }
  async function callFn(name, body) {
    const s = await session();
    const res = await fetch(`${C.supabaseUrl}/functions/v1/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${s?.access_token ?? ""}`, apikey: C.supabaseKey },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "요청을 처리하지 못했습니다.");
    return data;
  }
  const STATUS = { pending_payment: "결제 대기", paid: "예약 확정", failed: "결제 실패", cancel_requested: "취소 요청", cancelled: "취소됨" };

  const ADV_STATUS = { requested: { t: "요청 접수", c: "pending" }, checking: { t: "골프장 확인 중", c: "cancel_requested" }, confirmed: { t: "예약 확정", c: "paid" }, unavailable: { t: "예약 불가", c: "failed" }, cancelled: { t: "취소됨", c: "cancelled" } };

  window.TGA = { sb, ready, C, won, esc, $, fmtDate, session, member, requireActive, notReady, paintHeader, callFn, STATUS, ADV_STATUS };
})();

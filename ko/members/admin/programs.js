/* 관리자 페이지 '프로그램 신청' 탭 */
(async () => {
  const { sb, esc, $, fmtDate, member } = TGA;
  if (!sb) return;
  const panel = $("#p-programs"), tab = $('[data-tab="programs"]');
  document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { panel.hidden = b !== tab; }));
  const m = await member();
  if (m.member?.status !== "active" || m.member.tier !== "admin") return;

  const PROGRAM = { "recovery-2d": "리커버리 1박2일", "recovery-3d": "리커버리 2박3일", "rebuild-7d": "리빌드 6박7일", "allback-2d": "올백 1박2일" };
  const ST = { new: ["신규", "pending"], contacted: ["상담 중", "cancel_requested"], confirmed: ["확정", "paid"], cancelled: ["취소", "cancelled"] };
  const when = (s) => new Date(s).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", year: "2-digit", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const say = (t, bad) => { $("#msg").textContent = t; $("#msg").classList.toggle("bad", !!bad); };
  let rows = [];

  async function set(id, status, memo, ok) {
    const { error } = await sb.rpc("troon_admin_set_program_application", { p_id: id, p_status: status, p_memo: memo });
    if (error) return say("바꾸지 못했습니다: " + error.message, true);
    say(ok); load();
  }
  async function load() {
    const { data, error } = await sb.from("troon_program_applications").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) { panel.innerHTML = '<p class="m-msg bad">프로그램 신청을 불러오지 못했습니다. 새로고침해 주세요.</p>'; return; }
    rows = data;
    const fresh = rows.filter((r) => r.status === "new").length;
    $("#c-programs").textContent = fresh ? `(${fresh})` : "";
    panel.innerHTML = `<table class="m-table"><thead><tr><th>접수</th><th>신청자</th><th>프로그램</th><th>희망일·인원</th><th>상태·메모</th><th></th></tr></thead><tbody>${
      rows.map((r) => `<tr><td>${esc(r.application_no)}<small>${when(r.created_at)}${r.lang === "en" ? " · 영어" : ""}</small></td>
        <td>${esc(r.name)}<small><a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></small>${r.email ? `<small>${esc(r.email)}</small>` : ""}</td>
        <td>${PROGRAM[r.program]}${r.message ? `<small class="m-wrap">요청: ${esc(r.message)}</small>` : ""}</td>
        <td>${fmtDate(r.start_date)}${r.alt_date ? `<small>다른 날 ${fmtDate(r.alt_date)}</small>` : ""}<small>${r.party_size}명</small></td>
        <td><span class="m-badge s-${ST[r.status][1]}">${ST[r.status][0]}</span>${r.admin_memo ? `<small class="m-wrap">${esc(r.admin_memo)}</small>` : ""}</td>
        <td class="m-act"><select class="m-pick" data-id="${r.id}" aria-label="${esc(r.name)} 상태">${
          Object.entries(ST).map(([k, v]) => `<option value="${k}"${k === r.status ? " selected" : ""}>${v[0]}</option>`).join("")
        }</select><button class="m-btn line" data-memo="${r.id}">메모</button></td></tr>`).join("") || '<tr><td colspan="6">아직 신청이 없습니다.</td></tr>'
    }</tbody></table><p class="m-fine">메모는 관리자에게만 보입니다. 상태를 바꿔도 신청자에게 연락이 가지 않으니 전화로 안내해 주세요.</p>`;
    panel.querySelectorAll("[data-id]").forEach((s) => s.onchange = () => set(s.dataset.id, s.value, null, "상태를 바꿨습니다."));
    panel.querySelectorAll("[data-memo]").forEach((b) => b.onclick = () => {
      const r = rows.find((x) => x.id === b.dataset.memo);
      const memo = prompt("상담 메모", r.admin_memo || "");
      if (memo !== null) set(r.id, r.status, memo.trim().slice(0, 1000), "메모를 저장했습니다.");
    });
  }
  await load();
  if (location.hash === "#programs") tab.click();
})();

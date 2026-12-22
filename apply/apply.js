/* 프로그램 신청서 (한·영 공용). 저장·메일 알림은 Edge Function troon-program-apply 가 한다. */
(() => {
  const en = document.documentElement.lang === "en";
  const T = en ? {
    sending: "Sending…", done: "Your application has been received.", no: "Application number",
    next: "We will call you to confirm dates and details. Your place is confirmed only after that call, and payment is arranged then.",
    back: "Back to programmes", home: "/#camp",
    allback: "All-Back is priced for groups of two. You can apply alone for an additional fee, which we will confirm when we call.", min2: "This programme starts from two people.",
    err: { program: "Please choose a programme.", name: "Please enter your name.", phone: "Please check your phone number.", email: "Please check your email address.",
      date: "Please choose dates from tomorrow onwards.", party: "Please check the number of people.", agree: "Please agree to the collection of personal information.",
      too_many: "Too many applications from this number. Please call us." },
    fail: "We could not send your application. Please try again shortly or call +82 10-5778-8128.",
  } : {
    sending: "신청을 보내는 중입니다…", done: "신청이 접수되었습니다.", no: "접수 번호",
    next: "담당자가 전화로 일정과 세부 내용을 확인해 드립니다. 상담 후 참가가 확정되며, 결제도 그때 안내해 드립니다.",
    back: "프로그램 다시 보기", home: "/ko/#camp",
    allback: "올백은 2인 1조가 기본입니다. 1인 신청도 가능하며, 추가 비용은 상담 때 안내해 드립니다.", min2: "이 프로그램은 최소 2인부터 신청할 수 있습니다.",
    err: { program: "프로그램을 골라 주세요.", name: "이름을 입력해 주세요.", phone: "휴대폰 번호를 확인해 주세요.", email: "이메일 주소를 확인해 주세요.",
      date: "날짜는 내일 이후로 골라 주세요.", party: "인원을 확인해 주세요.", agree: "개인정보 수집·이용에 동의해 주세요.",
      too_many: "같은 번호로 신청이 여러 번 접수되었습니다. 전화로 문의해 주세요." },
    fail: "신청을 보내지 못했습니다. 잠시 뒤 다시 시도하시거나 010-5778-8128로 전화해 주세요.",
  };
  const f = document.getElementById("f-apply"), msg = document.getElementById("msg"), hint = document.getElementById("party-hint");
  const say = (t, bad) => { msg.textContent = t; msg.classList.toggle("bad", !!bad); };

  const wanted = new URLSearchParams(location.search).get("program");
  if ([...f.program.options].some((o) => o.value === wanted)) f.program.value = wanted;
  const tomorrow = new Date(Date.now() + 9 * 3600e3 + 86400e3).toISOString().slice(0, 10); // 한국 날짜 기준
  f.start_date.min = f.alt_date.min = tomorrow;
  const sync = () => {
    const two = f.program.value === "recovery-2d";
    f.party_size.min = two ? 2 : 1;
    if (two && Number(f.party_size.value) < 2) f.party_size.value = 2;
    hint.textContent = two ? T.min2 : f.program.value === "allback-2d" ? T.allback : "";
  };
  f.program.onchange = sync; sync();

  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = f.querySelector("[type=submit]");
    btn.disabled = true; say(T.sending);
    const d = Object.fromEntries(new FormData(f));
    let res, data;
    try {
      res = await fetch(`${TGA_CONFIG.supabaseUrl}/functions/v1/troon-program-apply`, {
        method: "POST", headers: { "Content-Type": "application/json", apikey: TGA_CONFIG.supabaseKey },
        body: JSON.stringify({ ...d, party_size: Number(d.party_size), agree: f.agree.checked, lang: en ? "en" : "ko" }),
      });
      data = await res.json();
    } catch { res = null; }
    if (!res || !res.ok || !data.application_no) { btn.disabled = false; return say(T.err[data?.error] || T.fail, true); }

    const box = document.getElementById("apply-box");
    box.innerHTML = '<h2 class="h3" tabindex="-1"></h2><p class="apply-no"></p><p class="lead"></p><a class="btn btn-line"></a>';
    const [h, no, p, a] = box.children;
    h.textContent = T.done; no.textContent = `${T.no} ${data.application_no}`; p.textContent = T.next; a.textContent = T.back; a.href = T.home;
    h.focus(); box.scrollIntoView({ block: "center" });
  };
})();

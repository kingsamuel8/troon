/* 트룬골프아카데미 · 올림픽 스포츠 칼리지 운영 앱 (1차 시안)
   회원 · 소속 프로 · 운영자 화면. 지금은 데이터를 이 브라우저(localStorage)에만 저장한다. */
(function () {
  'use strict';
  const KEY = 'tga-app-v1', SKEY = 'tga-session-v1';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = (n) => (Math.round(n) || 0).toLocaleString('ko-KR') + '원';
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const fromMin = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const today = () => TGA.ymd(new Date());
  const addDays = (ds, n) => { const t = new Date(ds + 'T00:00:00'); t.setDate(t.getDate() + n); return TGA.ymd(t); };
  const addMonths = (ds, n) => { const t = new Date(ds + 'T00:00:00'); t.setMonth(t.getMonth() + n); t.setDate(t.getDate() - 1); return TGA.ymd(t); };
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const wday = (ds) => new Date(ds + 'T00:00:00').getDay();
  const fmtDate = (ds) => { const t = new Date(ds + 'T00:00:00'); return (t.getMonth() + 1) + '월 ' + t.getDate() + '일 (' + WD[t.getDay()] + ')'; };
  const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const STATUS = { booked: '예약', done: '완료', noshow: '노쇼', cancel: '취소' };

  let S = load();
  let ses = (() => { try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } })() || { role: 'member', memberId: 'm1', proId: 'pr1', tab: 'home' };
  const ui = { book: {}, adminDate: today(), month: today().slice(0, 7), q: '' };

  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return s; } catch (e) { /* 새로 만든다 */ }
    const s = TGA.seed(); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 저장 불가 */ } return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 불가: 화면에서만 유지 */ } }
  function saveSes() { try { localStorage.setItem(SKEY, JSON.stringify(ses)); } catch (e) { /* 무시 */ } }

  /* ---------- 조회 도우미 ---------- */
  const svc = (id) => TGA.SERVICES.find((x) => x.id === id);
  const passDef = (id) => TGA.PASSES.find((x) => x.id === id);
  const mem = (id) => S.members.find((x) => x.id === id);
  const pro = (id) => S.pros.find((x) => x.id === id);
  const age = (birth) => { if (!birth) return 99; const b = new Date(birth + 'T00:00:00'), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };
  const isMinor = (m) => age(m.birth) < 14;
  const consentOk = (m) => !!m.consents.privacy && (!isMinor(m) || !!m.consents.guardian);
  const svcName = (b) => { const s = svc(b.serviceId); const v = b.variant && s.variants ? s.variants.find((x) => x.id === b.variant) : null; return s.name + (v ? ' · ' + v.name : ''); };
  const priceOf = (m, s, variant) => { if (s.variants) { const v = s.variants.find((x) => x.id === variant); return v ? v.price : 0; } return m.member ? s.mem : s.non; };
  const paymentFor = (bid) => S.payments.find((p) => p.item === 'booking' && p.refId === bid);

  /* 회원권 남은 횟수 = 받은 횟수 - 쓴 횟수 - 앞으로 잡힌 예약 */
  function remaining(ps, kind) {
    const reserved = S.bookings.filter((b) => b.usePass === ps.id && b.status === 'booked' && svc(b.serviceId).lesson === kind).length;
    return (ps.grants[kind] || 0) - (ps.used[kind] || 0) - reserved;
  }
  function usablePasses(memberId, kind, date) {
    return S.passes.filter((ps) => ps.memberId === memberId && ps.grants[kind] && ps.end >= (date || today()) && ps.start <= (date || today()) && remaining(ps, kind) > 0);
  }
  function overlaps(proId, date, start, dur, ignoreId) {
    return S.bookings.some((b) => b.id !== ignoreId && b.proId === proId && b.date === date && (b.status === 'booked' || b.status === 'done') &&
      start < toMin(b.time) + svc(b.serviceId).dur && toMin(b.time) < start + dur);
  }
  /* 프로가 등록한 가능 시간 안에서 30분 단위로 빈 시간을 찾는다 */
  function freeTimes(proId, date, s) {
    const p = pro(proId); if (!p) return [];
    const nowMin = date === today() ? new Date().getHours() * 60 + new Date().getMinutes() + 60 : -1;
    if (date < today()) return [];
    if (s.fixed) { const st = toMin(s.fixed); return overlaps(proId, date, st, s.dur) || st < nowMin ? [] : [s.fixed]; }
    const a = p.avail[wday(date)]; if (!a) return [];
    const out = [];
    for (let t = toMin(a[0]); t + s.dur <= toMin(a[1]); t += 30) if (t >= nowMin && !overlaps(proId, date, t, s.dur)) out.push(fromMin(t));
    return out;
  }

  /* ---------- 공통 틀 ---------- */
  const TABS = {
    member: [['home', '홈'], ['book', '예약하기'], ['mine', '내 예약'], ['consent', '동의서']],
    pro: [['today', '오늘 수업'], ['sched', '내 일정'], ['avail', '가능 시간']],
    admin: [['board', '예약표'], ['members', '회원'], ['pay', '수납'], ['settle', '정산'], ['settings', '설정']]
  };
  function render() {
    if (!TABS[ses.role].some((t) => t[0] === ses.tab)) ses.tab = TABS[ses.role][0][0];
    if (ses.role === 'member' && !mem(ses.memberId)) ses.memberId = S.members[0].id;
    if (ses.role === 'pro' && !pro(ses.proId)) ses.proId = S.pros[0].id;
    saveSes();
    const people = ses.role === 'member' ? S.members.map((m) => [m.id, m.name]) : ses.role === 'pro' ? S.pros.map((p) => [p.id, p.name]) : [];
    const cur = ses.role === 'member' ? ses.memberId : ses.proId;
    $('#demo').innerHTML = '<span class="demo-tag">시안</span><span class="demo-note">데이터는 이 브라우저에만 저장됩니다</span>' +
      '<label class="demo-sel">화면 <select data-change="role">' +
      [['member', '회원'], ['pro', '소속 프로'], ['admin', '운영자']].map(([v, l]) => '<option value="' + v + '"' + (ses.role === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
      (people.length ? '<label class="demo-sel">사람 <select data-change="person">' + people.map(([v, l]) => '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label>' : '');
    $('#who').textContent = ses.role === 'member' ? mem(ses.memberId).name + ' 님' : ses.role === 'pro' ? pro(ses.proId).name + ' 프로' : '운영자';
    $('#tabs').innerHTML = TABS[ses.role].map(([id, l]) => '<button data-act="tab" data-id="' + id + '"' + (ses.tab === id ? ' aria-current="page"' : '') + '>' + l + '</button>').join('');
    $('#tabs').style.setProperty('--n', TABS[ses.role].length);
    document.body.dataset.role = ses.role;
    $('#view').innerHTML = VIEWS[ses.role + ':' + ses.tab]();
  }
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2400); }
  function sheet(html) { const s = $('#sheet'); s.innerHTML = '<div class="sheet-bg" data-act="close"></div><div class="sheet-box" role="dialog" aria-modal="true"><button class="x" data-act="close" aria-label="닫기">×</button>' + html + '</div>'; s.hidden = false; }
  let pending = null;
  /* 브라우저 confirm 대신 앱 안의 확인 창 (앱 미리보기 창에서는 confirm이 막힌다) */
  function ask(msg, fn) { pending = fn; sheet('<h2>' + esc(msg) + '</h2><div class="acts"><button class="btn-sm line" data-act="close">아니요</button><button class="btn-sm" data-act="yes">예</button></div>'); }
  function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; }

  const bookingLine = (b, who) => {
    const s = svc(b.serviceId), m = mem(b.memberId), p = pro(b.proId);
    const end = fromMin(toMin(b.time) + s.dur);
    const payTag = b.usePass ? '<span class="tag">회원권 사용</span>' : paymentFor(b.id) ? '<span class="tag ok">수납 완료</span>' : (b.status === 'cancel' ? '' : '<span class="tag warn">현장 결제</span>');
    return '<div class="item"><div class="when"><b>' + b.time + '</b><small>~' + end + '</small></div><div class="what"><b>' + esc(svcName(b)) + '</b><small>' +
      (who === 'pro' ? esc(m.name) : who === 'member' ? esc(p.name) + ' 프로' : esc(m.name) + ' · ' + esc(p.name) + ' 프로') + ' · ' + esc(s.place) + '</small>' +
      '<div class="tags"><span class="st st-' + b.status + '">' + STATUS[b.status] + '</span>' + payTag + '</div></div>';
  };

  /* ---------- 회원 화면 ---------- */
  const VIEWS = {};
  VIEWS['member:home'] = () => {
    const m = mem(ses.memberId);
    const next = S.bookings.filter((b) => b.memberId === m.id && b.status === 'booked' && b.date >= today()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const passes = S.passes.filter((p) => p.memberId === m.id && p.end >= today());
    let h = '<section class="hello"><p class="eyebrow">' + (m.member ? '트룬 회원' : '비회원') + '</p><h1>' + esc(m.name) + ' 님, 안녕하세요</h1></section>';
    if (!consentOk(m)) h += '<div class="alert">예약 전에 동의서를 먼저 작성해 주세요. <button class="link" data-act="tab" data-id="consent">동의서 쓰기</button></div>';
    h += '<h2 class="sec">다음 예약</h2>';
    h += next.length ? '<div class="card">' + '<p class="date">' + fmtDate(next[0].date) + '</p>' + bookingLine(next[0], 'member') + '</div></div>' + (next.length > 1 ? '<p class="muted">이후 예약 ' + (next.length - 1) + '건 더 있음</p>' : '')
      : '<div class="card empty">잡힌 예약이 없습니다. <button class="link" data-act="tab" data-id="book">예약하기</button></div>';
    h += '<h2 class="sec">남은 횟수</h2>';
    h += passes.length ? passes.map((ps) => passCard(ps)).join('') : '<div class="card empty">사용 중인 회원권이 없습니다. 회원권은 프런트에서 구매할 수 있습니다.</div>';
    return h;
  };
  function passCard(ps) {
    const d = passDef(ps.passId);
    return '<div class="card pass"><div class="pass-head"><b>' + esc(d.name) + '</b><small>' + ps.start.replace(/-/g, '.') + ' ~ ' + ps.end.replace(/-/g, '.') + '</small></div>' +
      Object.keys(ps.grants).map((k) => {
        const left = remaining(ps, k), total = ps.grants[k], pct = Math.max(0, left / total * 100);
        return '<div class="meter"><span>' + TGA.LESSON_NAMES[k] + '</span><b>' + left + '<small> / ' + total + '회</small></b><i style="--p:' + pct + '%"></i></div>';
      }).join('') + '</div>';
  }

  VIEWS['member:book'] = () => {
    const m = mem(ses.memberId), B = ui.book;
    if (!consentOk(m)) return '<div class="alert">예약하려면 먼저 동의서를 작성해 주세요. <button class="link" data-act="tab" data-id="consent">동의서 쓰기</button></div>';
    let h = '<h1 class="title">예약하기</h1><ol class="steps">';
    h += '<li class="step"><h2>1. 무엇을 예약할까요?</h2><div class="opts">' + TGA.SERVICES.map((s) => {
      const price = s.variants ? won(s.variants[0].price) + '부터' : won(priceOf(m, s));
      return '<button class="opt' + (B.serviceId === s.id ? ' on' : '') + '" data-act="b-svc" data-id="' + s.id + '"><b>' + esc(s.name) + '</b><small>' + price + (s.variants ? '' : ' · ' + (m.member ? '회원가' : '비회원가')) + '</small></button>';
    }).join('') + '</div></li>';
    const s = B.serviceId && svc(B.serviceId);
    if (s && s.variants) h += '<li class="step"><h2>1-1. 구성을 고르세요</h2><div class="opts">' + s.variants.map((v) => '<button class="opt' + (B.variant === v.id ? ' on' : '') + '" data-act="b-var" data-id="' + v.id + '"><b>' + esc(v.name) + '</b><small>' + won(v.price) + '</small></button>').join('') + '</div><p class="muted">숙박·2식·카트비 포함, 캐디피 별도. 막팀 뒤 17시 전후 시작, 다음 날 첫 티 라운드.</p></li>';
    if (s && (!s.variants || B.variant)) {
      h += '<li class="step"><h2>2. 프로를 고르세요</h2><div class="opts">' + S.pros.map((p) => '<button class="opt' + (B.proId === p.id ? ' on' : '') + '" data-act="b-pro" data-id="' + p.id + '"><b>' + esc(p.name) + '</b><small>' + esc(p.title) + '</small></button>').join('') + '</div></li>';
    }
    if (s && B.proId) {
      const days = []; for (let i = 0; i < 14; i++) days.push(addDays(today(), i));
      h += '<li class="step"><h2>3. 날짜</h2><div class="chips">' + days.map((d) => {
        const n = freeTimes(B.proId, d, s).length;
        return '<button class="chip' + (B.date === d ? ' on' : '') + '"' + (n ? '' : ' disabled') + ' data-act="b-date" data-id="' + d + '"><small>' + WD[wday(d)] + '</small><b>' + Number(d.slice(8)) + '</b></button>';
      }).join('') + '</div></li>';
    }
    if (s && B.proId && B.date) {
      const ts = freeTimes(B.proId, B.date, s);
      h += '<li class="step"><h2>4. 시간 <small>' + s.dur + '분</small></h2>' + (ts.length ? '<div class="chips times">' + ts.map((t) => '<button class="chip' + (B.time === t ? ' on' : '') + '" data-act="b-time" data-id="' + t + '">' + t + '</button>').join('') + '</div>' : '<p class="muted">이 날은 빈 시간이 없습니다.</p>') + '</li>';
    }
    if (s && B.time) {
      const ps = s.lesson ? usablePasses(m.id, s.lesson, B.date) : [];
      if (B.pay === undefined || (B.pay !== 'site' && !ps.some((p) => p.id === B.pay))) B.pay = ps.length ? ps[0].id : 'site';
      h += '<li class="step"><h2>5. 결제</h2><div class="opts">' + ps.map((p) => '<button class="opt' + (B.pay === p.id ? ' on' : '') + '" data-act="b-pay" data-id="' + p.id + '"><b>회원권에서 1회 사용</b><small>' + esc(passDef(p.passId).name) + ' · ' + remaining(p, s.lesson) + '회 남음</small></button>').join('') +
        '<button class="opt' + (B.pay === 'site' ? ' on' : '') + '" data-act="b-pay" data-id="site"><b>현장 결제 ' + won(priceOf(m, s, B.variant)) + '</b><small>올림픽 스포츠 칼리지 프런트에서 결제</small></button></div></li>';
      h += '</ol><div class="confirm"><p><b>' + fmtDate(B.date) + ' ' + B.time + '</b> · ' + esc(pro(B.proId).name) + ' 프로<br>' + esc(s.name) + '</p><button class="btn" data-act="b-ok">예약 확정</button></div>';
      return h;
    }
    return h + '</ol>';
  };

  VIEWS['member:mine'] = () => {
    const m = mem(ses.memberId);
    const all = S.bookings.filter((b) => b.memberId === m.id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    const up = all.filter((b) => b.status === 'booked' && b.date >= today()).reverse();
    const past = all.filter((b) => !(b.status === 'booked' && b.date >= today()));
    let h = '<h1 class="title">내 예약</h1><h2 class="sec">다가오는 예약</h2>';
    h += up.length ? up.map((b) => {
      const hrs = (new Date(b.date + 'T' + b.time) - new Date()) / 36e5;
      return '<div class="card"><p class="date">' + fmtDate(b.date) + '</p>' + bookingLine(b, 'member') +
        (hrs >= 24 ? '<button class="btn-sm line" data-act="m-cancel" data-id="' + b.id + '">취소</button>' : '<small class="muted">24시간 이내라 앱에서 취소할 수 없습니다. 프런트로 연락해 주세요.</small>') + '</div></div>';
    }).join('') : '<div class="card empty">다가오는 예약이 없습니다.</div>';
    h += '<h2 class="sec">지난 예약</h2>' + (past.length ? '<div class="card list">' + past.map((b) => '<p class="date">' + fmtDate(b.date) + '</p>' + bookingLine(b, 'member') + '</div>').join('') + '</div>' : '<div class="card empty">기록이 없습니다.</div>');
    return h;
  };

  VIEWS['member:consent'] = () => {
    const m = mem(ses.memberId), minor = isMinor(m);
    const list = minor ? [TGA.GUARDIAN_CONSENT].concat(TGA.CONSENTS) : TGA.CONSENTS;
    let h = '<h1 class="title">동의서</h1><p class="muted">필수 항목에 동의해야 예약할 수 있습니다. 선택 항목은 언제든 바꿀 수 있습니다.</p>';
    if (minor) h += '<div class="alert">만 14세 미만 회원이라 보호자 동의가 필요합니다.</div>';
    h += '<form id="consentForm" class="card consent">' + list.map((c) => {
      const on = !!m.consents[c.id];
      return '<label class="cbox"><input type="checkbox" name="' + c.id + '"' + (on ? ' checked' : '') + '><span><b>' + esc(c.name) + ' <em class="' + (c.required ? 'req' : 'opt-t') + '">' + (c.required ? '필수' : '선택') + '</em></b><small>' + esc(c.text) + '</small>' + (on ? '<small class="ok-t">' + m.consents[c.id] + ' 동의</small>' : '') + '</span></label>';
    }).join('') + (minor ? '<label class="field">보호자 이름<input name="guardianName" value="' + esc(m.guardianName || '') + '" required></label>' : '') +
      '<button class="btn" type="submit">저장</button></form>';
    return h;
  };

  /* ---------- 소속 프로 화면 ---------- */
  VIEWS['pro:today'] = () => {
    const list = S.bookings.filter((b) => b.proId === ses.proId && b.date === today() && b.status !== 'cancel').sort((a, b) => a.time.localeCompare(b.time));
    let h = '<h1 class="title">오늘 수업 <small>' + fmtDate(today()) + '</small></h1>';
    if (!list.length) return h + '<div class="card empty">오늘 잡힌 수업이 없습니다.</div>';
    return h + list.map((b) => '<div class="card">' + bookingLine(b, 'pro') + (b.status === 'booked' ? '<div class="acts"><button class="btn-sm" data-act="done" data-id="' + b.id + '">수업 완료</button><button class="btn-sm line" data-act="noshow" data-id="' + b.id + '">노쇼</button></div>' : '') + '</div></div>').join('') +
      '<p class="muted">수업 완료를 누르면 회원권 횟수가 1회 차감됩니다. 노쇼도 1회 차감합니다(운영 규정 확인 필요).</p>';
  };
  VIEWS['pro:sched'] = () => {
    const list = S.bookings.filter((b) => b.proId === ses.proId && b.date >= today() && b.status === 'booked').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    let h = '<h1 class="title">내 일정</h1>';
    if (!list.length) return h + '<div class="card empty">앞으로 잡힌 수업이 없습니다.</div>';
    let last = '';
    list.forEach((b) => { if (b.date !== last) { h += (last ? '</div>' : '') + '<h2 class="sec">' + fmtDate(b.date) + '</h2><div class="card list">'; last = b.date; } h += bookingLine(b, 'pro') + '</div>'; });
    return h + '</div>';
  };
  VIEWS['pro:avail'] = () => {
    const p = pro(ses.proId);
    const opts = (sel) => { let o = ''; for (let t = 5 * 60; t <= 23 * 60; t += 30) o += '<option' + (fromMin(t) === sel ? ' selected' : '') + '>' + fromMin(t) + '</option>'; return o; };
    let h = '<h1 class="title">가능 시간</h1><p class="muted">요일마다 레슨할 수 있는 시간을 정해 두면 회원 예약 화면에 그 시간만 열립니다.</p><form id="availForm" class="card avail">';
    [1, 2, 3, 4, 5, 6, 0].forEach((d) => {
      const a = p.avail[d];
      h += '<div class="arow"><label class="cbox inline"><input type="checkbox" name="on' + d + '"' + (a ? ' checked' : '') + '><b>' + WD[d] + '</b></label>' +
        '<select name="s' + d + '">' + opts(a ? a[0] : '09:00') + '</select><span>~</span><select name="e' + d + '">' + opts(a ? a[1] : '18:00') + '</select></div>';
    });
    return h + '<button class="btn" type="submit">저장</button></form>';
  };

  /* ---------- 운영자 화면 ---------- */
  VIEWS['admin:board'] = () => {
    const d = ui.adminDate, start = 6 * 60, end = 22 * 60, step = 30, rows = (end - start) / step;
    let h = '<div class="boardbar"><button class="btn-sm line" data-act="day" data-id="-1" aria-label="전날">‹</button><input type="date" value="' + d + '" data-change="adate"><button class="btn-sm line" data-act="day" data-id="1" aria-label="다음 날">›</button><button class="btn-sm line" data-act="day" data-id="0">오늘</button><b>' + fmtDate(d) + '</b><button class="btn-sm" data-act="a-new">예약 추가</button></div>';
    h += '<div class="board" style="--cols:' + S.pros.length + ';--rows:' + rows + '"><div class="bh corner"></div>' + S.pros.map((p) => '<div class="bh">' + esc(p.name) + '</div>').join('');
    for (let i = 0; i < rows; i++) h += '<div class="bt" style="grid-row:' + (i + 2) + '">' + (i % 2 === 0 ? fromMin(start + i * step) : '') + '</div>';
    S.pros.forEach((p, ci) => {
      const a = p.avail[wday(d)];
      for (let i = 0; i < rows; i++) {
        const t = start + i * step, open = a && t >= toMin(a[0]) && t < toMin(a[1]);
        h += '<div class="bc' + (open ? ' open' : '') + '" style="grid-column:' + (ci + 2) + ';grid-row:' + (i + 2) + '"></div>';
      }
      S.bookings.filter((b) => b.proId === p.id && b.date === d && b.status !== 'cancel').forEach((b) => {
        const s = svc(b.serviceId), r0 = Math.max(0, Math.floor((toMin(b.time) - start) / step)), span = Math.max(1, Math.ceil(s.dur / step));
        h += '<button class="bk st-' + b.status + '" style="grid-column:' + (ci + 2) + ';grid-row:' + (r0 + 2) + ' / span ' + Math.min(span, rows - r0) + '" data-act="a-bk" data-id="' + b.id + '"><b>' + b.time + ' ' + esc(mem(b.memberId).name) + '</b><small>' + esc(s.name) + '</small></button>';
      });
    });
    return h + '</div><p class="muted">밝은 칸이 프로가 등록한 가능 시간입니다. 예약을 누르면 완료·노쇼·취소·수납을 처리합니다.</p>';
  };

  VIEWS['admin:members'] = () => {
    const q = ui.q.trim();
    const list = S.members.filter((m) => !q || m.name.includes(q) || m.phone.replace(/-/g, '').includes(q.replace(/-/g, '')));
    let h = '<div class="boardbar"><input type="search" placeholder="이름·전화번호 검색" value="' + esc(ui.q) + '" data-change="q"><button class="btn-sm" data-act="a-newmem">회원 추가</button></div><div class="card list">';
    h += list.map((m) => {
      const ps = S.passes.filter((p) => p.memberId === m.id && p.end >= today());
      const left = ps.map((p) => Object.keys(p.grants).map((k) => TGA.LESSON_NAMES[k] + ' ' + remaining(p, k) + '회').join(', ')).join(' / ');
      return '<button class="item row-btn" data-act="a-mem" data-id="' + m.id + '"><div class="what"><b>' + esc(m.name) + '</b><small>' + esc(m.phone) + (left ? ' · ' + left : '') + '</small>' +
        '<div class="tags"><span class="tag' + (m.member ? ' ok' : '') + '">' + (m.member ? '회원' : '비회원') + '</span>' + (consentOk(m) ? '' : '<span class="tag warn">동의서 미작성</span>') + (isMinor(m) ? '<span class="tag">만 14세 미만</span>' : '') + '</div></div><span class="chev">›</span></button>';
    }).join('') || '<p class="empty">찾는 회원이 없습니다.</p>';
    return h + '</div>';
  };

  VIEWS['admin:pay'] = () => {
    const unpaid = S.bookings.filter((b) => !b.usePass && !paymentFor(b.id) && (b.status === 'done' || b.status === 'booked')).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const recent = S.payments.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
    let h = '<h1 class="title">수납</h1><p class="muted">수강료는 계약에 따라 주식회사 올림픽CC 명의로 받습니다. 받은 돈을 여기에 기록하면 정산표에 들어갑니다.</p>';
    h += '<h2 class="sec">받을 돈 <small>' + unpaid.length + '건</small></h2>';
    h += unpaid.length ? '<div class="card list">' + unpaid.map((b) => '<p class="date">' + fmtDate(b.date) + '</p>' + bookingLine(b, 'admin') + '<div class="acts"><b class="amt">' + won(priceOf(mem(b.memberId), svc(b.serviceId), b.variant)) + '</b><button class="btn-sm" data-act="a-collect" data-id="' + b.id + '">수납 기록</button></div></div>').join('') + '</div>' : '<div class="card empty">받을 돈이 없습니다.</div>';
    h += '<h2 class="sec">최근 수납</h2><div class="card list">' + (recent.map((p) => '<div class="item"><div class="when"><b>' + p.date.slice(5).replace('-', '.') + '</b></div><div class="what"><b>' + esc(p.name) + '</b><small>' + esc((mem(p.memberId) || {}).name) + ' · ' + esc(p.method) + '</small></div><b class="amt">' + won(p.amount) + '</b></div>').join('') || '<p class="empty">기록이 없습니다.</p>') + '</div>';
    return h;
  };

  function settleRows(month) {
    const pays = S.payments.filter((p) => p.date.slice(0, 7) === month);
    const g = {};
    pays.forEach((p) => { const k = p.name; g[k] = g[k] || { name: k, n: 0, sum: 0 }; g[k].n++; g[k].sum += p.amount; });
    const rows = Object.values(g).sort((a, b) => b.sum - a.sum);
    const share = S.eduShare / 100;
    rows.forEach((r) => { r.edu = Math.round(r.sum * share); r.fac = r.sum - r.edu; });
    const tot = rows.reduce((t, r) => ({ n: t.n + r.n, sum: t.sum + r.sum, edu: t.edu + r.edu, fac: t.fac + r.fac }), { n: 0, sum: 0, edu: 0, fac: 0 });
    const byPro = S.pros.map((p) => {
      const done = S.bookings.filter((b) => b.proId === p.id && b.date.slice(0, 7) === month && (b.status === 'done' || b.status === 'noshow'));
      return { name: p.name, n: done.filter((b) => b.status === 'done').length, pass: done.filter((b) => b.usePass).length, ns: done.filter((b) => b.status === 'noshow').length };
    });
    return { rows, tot, byPro };
  }
  VIEWS['admin:settle'] = () => {
    const { rows, tot, byPro } = settleRows(ui.month);
    const [y, mo] = ui.month.split('-');
    let h = '<div class="boardbar"><h1 class="title">월 정산</h1><input type="month" value="' + ui.month + '" data-change="month"><button class="btn-sm line" data-act="csv">CSV 내려받기</button></div>';
    h += '<div class="kpis"><div><small>총 수납</small><b>' + won(tot.sum) + '</b></div><div><small>교육비 · 젠핏엑스</small><b>' + won(tot.edu) + '</b></div><div><small>시설이용료 · 올림픽CC</small><b>' + won(tot.fac) + '</b></div></div>';
    h += '<p class="muted">' + y + '년 ' + Number(mo) + '월 수납분. 교육비 ' + S.eduShare + '% / 시설이용료 ' + (100 - S.eduShare) + '%로 나눴습니다 (계약서 별첨 3 확정 전 가정값, 설정에서 변경). 교육비는 익월 25일 정산.</p>';
    h += '<div class="card tbl"><table><thead><tr><th>항목</th><th>건수</th><th>수납액</th><th>교육비</th><th>시설이용료</th></tr></thead><tbody>' +
      (rows.map((r) => '<tr><td>' + esc(r.name) + '</td><td>' + r.n + '</td><td>' + won(r.sum) + '</td><td>' + won(r.edu) + '</td><td>' + won(r.fac) + '</td></tr>').join('') || '<tr><td colspan="5" class="empty">이 달 수납 기록이 없습니다.</td></tr>') +
      '</tbody><tfoot><tr><td>합계</td><td>' + tot.n + '</td><td>' + won(tot.sum) + '</td><td>' + won(tot.edu) + '</td><td>' + won(tot.fac) + '</td></tr></tfoot></table></div>';
    h += '<h2 class="sec">프로별 수업</h2><div class="card tbl"><table><thead><tr><th>프로</th><th>완료</th><th>그중 회원권</th><th>노쇼</th></tr></thead><tbody>' +
      byPro.map((r) => '<tr><td>' + esc(r.name) + '</td><td>' + r.n + '</td><td>' + r.pass + '</td><td>' + r.ns + '</td></tr>').join('') + '</tbody></table></div>';
    return h;
  };

  VIEWS['admin:settings'] = () => '<h1 class="title">설정</h1><form id="setForm" class="card"><label class="field">교육비(젠핏엑스) 비율 %<input type="number" name="edu" min="0" max="100" value="' + S.eduShare + '"></label><p class="muted">나머지는 시설이용료(올림픽CC)입니다. 계약서 별첨 3에서 프로그램별 금액이 정해지면 상품마다 따로 넣도록 바꿉니다.</p><button class="btn" type="submit">저장</button></form>' +
    '<div class="card"><h2 class="sec">시안 데이터</h2><p class="muted">예시 회원·예약으로 되돌립니다. 이 브라우저에서 입력한 내용은 지워집니다.</p><button class="btn-sm line" data-act="reset">예시 데이터로 되돌리기</button></div>';

  /* ---------- 운영자 시트 ---------- */
  function bookingSheet(b) {
    const m = mem(b.memberId), s = svc(b.serviceId), pay = paymentFor(b.id);
    let h = '<h2>' + esc(svcName(b)) + '</h2><dl class="dl"><dt>회원</dt><dd>' + esc(m.name) + ' · ' + esc(m.phone) + '</dd><dt>프로</dt><dd>' + esc(pro(b.proId).name) + '</dd><dt>일시</dt><dd>' + fmtDate(b.date) + ' ' + b.time + ' (' + s.dur + '분)</dd><dt>상태</dt><dd>' + STATUS[b.status] + '</dd><dt>결제</dt><dd>' +
      (b.usePass ? '회원권 사용 (' + esc(passDef(S.passes.find((p) => p.id === b.usePass).passId).name) + ')' : pay ? won(pay.amount) + ' ' + esc(pay.method) + ' 수납' : '현장 결제 ' + won(priceOf(m, s, b.variant)) + ' · 미수납') + '</dd></dl><div class="acts">';
    if (b.status === 'booked') h += '<button class="btn-sm" data-act="done" data-id="' + b.id + '">수업 완료</button><button class="btn-sm line" data-act="noshow" data-id="' + b.id + '">노쇼</button><button class="btn-sm line" data-act="a-cancel" data-id="' + b.id + '">예약 취소</button>';
    if (!b.usePass && !pay && b.status !== 'cancel') h += '<button class="btn-sm" data-act="a-collect" data-id="' + b.id + '">수납 기록</button>';
    return h + '</div>';
  }
  function memberSheet(m) {
    const ps = S.passes.filter((p) => p.memberId === m.id);
    const bk = S.bookings.filter((b) => b.memberId === m.id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 6);
    return '<h2>' + esc(m.name) + '</h2><dl class="dl"><dt>전화</dt><dd>' + esc(m.phone) + '</dd><dt>생년월일</dt><dd>' + esc(m.birth || '-') + (isMinor(m) ? ' (만 14세 미만)' : '') + '</dd><dt>구분</dt><dd>' + (m.member ? '트룬 회원' : '비회원') + '</dd><dt>동의</dt><dd>' +
      ([TGA.GUARDIAN_CONSENT].concat(TGA.CONSENTS).filter((c) => m.consents[c.id]).map((c) => esc(c.name.replace(' 동의', ''))).join(', ') || '없음') + '</dd></dl>' +
      '<h3 class="sec">회원권</h3>' + (ps.length ? ps.map(passCard).join('') : '<p class="muted">없음</p>') +
      '<form id="sellForm" class="card sell" data-id="' + m.id + '"><h3 class="sec">회원권 판매</h3><select name="pass">' + TGA.PASSES.filter((p) => !p.memberOnly || m.member).map((p) => '<option value="' + p.id + '">' + esc(p.name) + ' · ' + won(p.price) + '</option>').join('') + '</select>' +
      '<select name="method"><option>카드</option><option>계좌이체</option><option>현금</option></select><button class="btn-sm" type="submit">판매 기록</button><small class="muted">회원 전용 상품은 트룬 회원에게만 보입니다.</small></form>' +
      '<h3 class="sec">최근 예약</h3><div class="list">' + (bk.map((b) => '<p class="date">' + fmtDate(b.date) + '</p>' + bookingLine(b, 'member') + '</div>').join('') || '<p class="muted">없음</p>') + '</div>';
  }
  function newBookingSheet(f) {
    f = f || {};
    const s = svc(f.serviceId || 'reg50'), m = mem(f.memberId || S.members[0].id), proId = f.proId || S.pros[0].id, date = f.date || ui.adminDate;
    const ts = freeTimes(proId, date, s);
    const ps = s.lesson ? usablePasses(m.id, s.lesson, date) : [];
    const sel = (name, items, cur) => '<select name="' + name + '" data-change="nb">' + items.map(([v, l]) => '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';
    return '<h2>예약 추가</h2><form id="nbForm" class="grid2">' +
      '<label class="field">회원' + sel('memberId', S.members.map((x) => [x.id, x.name]), m.id) + '</label>' +
      '<label class="field">상품' + sel('serviceId', TGA.SERVICES.map((x) => [x.id, x.name]), s.id) + '</label>' +
      (s.variants ? '<label class="field">구성' + sel('variant', s.variants.map((v) => [v.id, v.name + ' · ' + won(v.price)]), f.variant || s.variants[0].id) + '</label>' : '') +
      '<label class="field">프로' + sel('proId', S.pros.map((x) => [x.id, x.name]), proId) + '</label>' +
      '<label class="field">날짜<input type="date" name="date" value="' + date + '" data-change="nb"></label>' +
      '<label class="field">시간' + (ts.length ? sel('time', ts.map((t) => [t, t]), f.time) : '<span class="muted">빈 시간 없음</span>') + '</label>' +
      '<label class="field">결제' + sel('pay', ps.map((p) => [p.id, '회원권 · ' + passDef(p.passId).name + ' (' + remaining(p, s.lesson) + '회 남음)']).concat([['site', '현장 결제 ' + won(priceOf(m, s, f.variant || (s.variants && s.variants[0].id)))]]), f.pay) + '</label>' +
      (consentOk(m) ? '' : '<p class="alert">이 회원은 동의서를 아직 안 썼습니다. 예약은 되지만 첫 수업 전에 받아 주세요.</p>') +
      '<button class="btn" type="submit"' + (ts.length ? '' : ' disabled') + '>예약 저장</button></form>';
  }
  function collectSheet(b) {
    const m = mem(b.memberId), s = svc(b.serviceId);
    return '<h2>수납 기록</h2><p>' + esc(m.name) + ' · ' + esc(svcName(b)) + ' · ' + fmtDate(b.date) + '</p><form id="collectForm" data-id="' + b.id + '" class="grid2"><label class="field">금액<input type="number" name="amount" value="' + priceOf(m, s, b.variant) + '" step="1000"></label><label class="field">방법<select name="method"><option>카드</option><option>계좌이체</option><option>현금</option></select></label><button class="btn" type="submit">저장</button></form>';
  }

  /* ---------- 처리 ---------- */
  function complete(id, status) {
    const b = S.bookings.find((x) => x.id === id); if (!b || b.status !== 'booked') return;
    b.status = status;
    if (b.usePass) { const ps = S.passes.find((p) => p.id === b.usePass), k = svc(b.serviceId).lesson; ps.used[k] = (ps.used[k] || 0) + 1; }
    save(); closeSheet(); render(); toast(status === 'done' ? '수업 완료로 기록했습니다' : '노쇼로 기록했습니다');
  }
  function makeBooking(o) {
    const s = svc(o.serviceId);
    if (overlaps(o.proId, o.date, toMin(o.time), s.dur)) { toast('그 시간은 이미 예약이 있습니다'); return false; }
    S.bookings.push({ id: uid('b'), memberId: o.memberId, proId: o.proId, serviceId: o.serviceId, variant: o.variant || undefined, date: o.date, time: o.time, status: 'booked', usePass: o.pay && o.pay !== 'site' ? o.pay : undefined, created: new Date().toISOString() });
    save(); return true;
  }

  const ACT = {
    tab: (id) => { ses.tab = id; render(); $('#view').focus(); window.scrollTo(0, 0); },
    close: closeSheet,
    'b-svc': (id) => { ui.book = { serviceId: id }; render(); },
    'b-var': (id) => { ui.book = { serviceId: ui.book.serviceId, variant: id }; render(); },
    'b-pro': (id) => { ui.book = { serviceId: ui.book.serviceId, variant: ui.book.variant, proId: id }; render(); },
    'b-date': (id) => { ui.book.date = id; delete ui.book.time; render(); },
    'b-time': (id) => { ui.book.time = id; render(); },
    'b-pay': (id) => { ui.book.pay = id; render(); },
    'b-ok': () => {
      const B = ui.book;
      if (makeBooking({ memberId: ses.memberId, proId: B.proId, serviceId: B.serviceId, variant: B.variant, date: B.date, time: B.time, pay: B.pay })) {
        toast('예약했습니다'); ui.book = {}; ses.tab = 'mine'; render();
      }
    },
    'm-cancel': (id) => ask('이 예약을 취소할까요?', () => { S.bookings.find((b) => b.id === id).status = 'cancel'; save(); render(); toast('예약을 취소했습니다'); }),
    yes: () => { const f = pending; pending = null; closeSheet(); if (f) f(); },
    done: (id) => complete(id, 'done'),
    noshow: (id) => complete(id, 'noshow'),
    day: (n) => { ui.adminDate = n === '0' ? today() : addDays(ui.adminDate, Number(n)); render(); },
    'a-bk': (id) => sheet(bookingSheet(S.bookings.find((b) => b.id === id))),
    'a-cancel': (id) => ask('예약을 취소할까요?', () => { S.bookings.find((b) => b.id === id).status = 'cancel'; save(); render(); toast('취소했습니다'); }),
    'a-collect': (id) => sheet(collectSheet(S.bookings.find((b) => b.id === id))),
    'a-new': () => { ui.nb = {}; sheet(newBookingSheet(ui.nb)); },
    'a-mem': (id) => sheet(memberSheet(mem(id))),
    'a-newmem': () => sheet('<h2>회원 추가</h2><form id="memForm" class="grid2"><label class="field">이름<input name="name" required></label><label class="field">전화번호<input name="phone" inputmode="tel" required placeholder="010-0000-0000"></label><label class="field">생년월일<input type="date" name="birth"></label><label class="cbox inline"><input type="checkbox" name="member"><b>트룬 회원</b></label><button class="btn" type="submit">추가</button></form>'),
    csv: () => {
      const { rows, tot } = settleRows(ui.month);
      const lines = [['항목', '건수', '수납액', '교육비(젠핏엑스)', '시설이용료(올림픽CC)']].concat(rows.map((r) => [r.name, r.n, r.sum, r.edu, r.fac]), [['합계', tot.n, tot.sum, tot.edu, tot.fac]]);
      const csv = '﻿' + lines.map((l) => l.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = '트룬_올림픽_정산_' + ui.month + '.csv'; a.click();
    },
    reset: () => ask('예시 데이터로 되돌릴까요?', () => { S = TGA.seed(); save(); render(); toast('되돌렸습니다'); })
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
    const f = ACT[el.dataset.act]; if (f) { e.preventDefault(); f(el.dataset.id); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
  document.addEventListener('change', (e) => {
    const el = e.target, k = el.dataset.change; if (!k) return;
    if (k === 'role') { ses.role = el.value; ses.tab = TABS[el.value][0][0]; ui.book = {}; closeSheet(); render(); }
    else if (k === 'person') { if (ses.role === 'member') { ses.memberId = el.value; ui.book = {}; } else ses.proId = el.value; render(); }
    else if (k === 'adate') { if (el.value) { ui.adminDate = el.value; render(); } }
    else if (k === 'month') { if (el.value) { ui.month = el.value; render(); } }
    else if (k === 'nb') {
      const fd = Object.fromEntries(new FormData($('#nbForm')));
      if (el.name === 'serviceId') { delete fd.variant; delete fd.pay; }
      if (el.name !== 'time') delete fd.time;
      if (el.name === 'memberId') delete fd.pay;
      ui.nb = fd; $('#sheet .sheet-box').innerHTML = '<button class="x" data-act="close" aria-label="닫기">×</button>' + newBookingSheet(fd);
    }
  });
  document.addEventListener('input', (e) => {
    if (e.target.dataset.change === 'q') { ui.q = e.target.value; const pos = e.target.selectionStart; render(); const i = $('[data-change="q"]'); i.focus(); i.setSelectionRange(pos, pos); }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target; e.preventDefault();
    const fd = Object.fromEntries(new FormData(f));
    if (f.id === 'consentForm') {
      const m = mem(ses.memberId), list = (isMinor(m) ? [TGA.GUARDIAN_CONSENT] : []).concat(TGA.CONSENTS);
      const miss = list.filter((c) => c.required && !fd[c.id]);
      if (miss.length) { toast(miss[0].name + '는 필수입니다'); return; }
      list.forEach((c) => { if (fd[c.id]) m.consents[c.id] = m.consents[c.id] || today(); else delete m.consents[c.id]; });
      if (isMinor(m)) m.guardianName = fd.guardianName;
      save(); render(); toast('동의서를 저장했습니다');
    } else if (f.id === 'availForm') {
      const p = pro(ses.proId), av = {};
      for (const d of [0, 1, 2, 3, 4, 5, 6]) if (fd['on' + d]) {
        if (toMin(fd['e' + d]) <= toMin(fd['s' + d])) { toast(WD[d] + '요일 끝 시간이 시작보다 빠릅니다'); return; }
        av[d] = [fd['s' + d], fd['e' + d]];
      }
      p.avail = av; save(); render(); toast('가능 시간을 저장했습니다');
    } else if (f.id === 'nbForm') {
      if (!fd.time) return;
      if (makeBooking(fd)) { ui.adminDate = fd.date; closeSheet(); render(); toast('예약을 저장했습니다'); }
    } else if (f.id === 'collectForm') {
      const b = S.bookings.find((x) => x.id === f.dataset.id);
      S.payments.push({ id: uid('y'), date: today(), memberId: b.memberId, item: 'booking', refId: b.id, name: svcName(b), amount: Number(fd.amount) || 0, method: fd.method });
      save(); closeSheet(); render(); toast('수납을 기록했습니다');
    } else if (f.id === 'sellForm') {
      const m = mem(f.dataset.id), d = passDef(fd.pass), start = today();
      const used = {}; Object.keys(d.grants).forEach((k) => { used[k] = 0; });
      S.passes.push({ id: uid('ps'), memberId: m.id, passId: d.id, start, end: addMonths(start, d.months), grants: Object.assign({}, d.grants), used });
      S.payments.push({ id: uid('y'), date: start, memberId: m.id, item: 'pass', refId: d.id, name: d.name, amount: d.price, method: fd.method });
      if (d.makesMember) m.member = true;
      save(); sheet(memberSheet(m)); render(); toast('판매를 기록했습니다');
    } else if (f.id === 'memForm') {
      S.members.push({ id: uid('m'), name: fd.name.trim(), phone: fd.phone.trim(), birth: fd.birth || '', member: !!fd.member, consents: {} });
      save(); closeSheet(); render(); toast('회원을 추가했습니다');
    } else if (f.id === 'setForm') {
      const v = Math.min(100, Math.max(0, Number(fd.edu))); S.eduShare = isNaN(v) ? TGA.DEFAULT_EDU_SHARE : v; save(); render(); toast('저장했습니다');
    }
  });

  render();
})();

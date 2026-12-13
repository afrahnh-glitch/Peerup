/* ==================================================================
   مسار التعلم الذاتي — طبقة فوق PeerUp (وحدات ← دروس ← مسار الدرس).
   وحدة مستقلة: لا تستورد شيئًا من Firebase بنفسها؛ يمرّر auth.js الدوال
   والاعتماديات عبر initLearn(). واجهتها داخل #lr-root وتُدار محليًا
   (لا تعتمد على إعادة رسم PeerUp العامة) حتى لا تُقطع اللعبة أو المحاكاة.
   مسار الدرس: الهدف ← استكشاف ← 4 أجزاء شرح مع أسئلة تحقق ← لعبة ← تقييم ← شاركي.
   ================================================================== */
import { UNITS, GAME_ROUNDS, PASS_SCORE } from './learn-content.js';

let D = null;                       // الاعتماديات
export function initLearn(deps){ D = deps; }

const LS = {
  progress: {},        // lessonId → سجل التقدم للطالبة الحالية
  all: null,           // (للمعلمة) كل السجلات
  view: null, root: null,
  lessonId: null, stepIdx: 0,
  hook: null,          // توقّع الطالبة قبل الشرح
  seg: null,           // حالة جزء الشرح: {phase:'read'|'check', ci, correct, results}
  q: null,             // السؤال الجاري (تحقق/تقييم)
  fin: null,           // حالة التقييم الختامي
  sim: null, game: null,
  simTouched: {t: false, m: false},
  saveWarned: false,
};

/* ---------- أدوات صغيرة ---------- */
const esc = (s) => D.esc(s);
const SVG = {
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="M4 12.5 9.5 18 20 6.5"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  play: '<path d="M7 4.5v15l12-7.5-12-7.5Z"/>',
  medal: '<circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5 7 21l5-2.5 5 2.5-1.5-7.5"/><path d="m12 6.5.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1L9 8.7l2.1-.3.9-1.9Z"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.6 6.8 19.7l1-5.9-4.3-4.1 5.9-.8L12 3.5Z"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
  therm: '<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0Z"/><path d="M12 9v7"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 20c.4-3.6 2.8-5.5 6-5.5s5.6 1.9 6 5.5"/><path d="M16 5.6a3 3 0 0 1 0 5.8"/><path d="M18 14.6c1.8.6 3 2.2 3.3 5.4"/>',
  redo: '<path d="M20 5v5h-5"/><path d="M19 10a7.5 7.5 0 1 0 .5 5"/>',
  next: '<path d="M15 5 8 12l7 7"/>',
};
const ic = (n, s = 18) => `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[n] || ''}</svg>`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = (arr) => { const a = arr.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const normNum = (s) => {
  const map = {'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9','٫':'.','٬':'','،':'',',':''};
  const t = String(s || '').replace(/[٠-٩٫٬،,]/g, (c) => map[c]).replace(/\s+/g, '').replace('−', '-');
  if(!/^-?\d*\.?\d+(e[+-]?\d+)?$/i.test(t)) return NaN;
  return Number(t);
};

function allLessons(){ const out = []; UNITS.forEach(u => u.lessons.forEach(l => out.push({unit: u, lesson: l}))); return out; }
function findLesson(id){ const f = allLessons().find(x => x.lesson.id === id); return f ? f.lesson : null; }
function unitOfLesson(id){ const f = allLessons().find(x => x.lesson.id === id); return f ? f.unit : null; }

function stepsOf(lesson){
  return [
    {id: 'intro', label: 'الهدف'},
    {id: 'explore', label: 'استكشاف'},
    ...lesson.segments.map((s, i) => ({id: s.id, label: 'الجزء ' + (i + 1)})),
    {id: 'game', label: 'لعبة'},
    {id: 'final', label: 'التقييم'},
    {id: 'share', label: 'شاركي'},
  ];
}

/* ---------- التقدّم (Firestore: learnProgress/{uid}_{lessonId}) ---------- */
function blankRec(lesson){
  const p = (D.getState().profile) || {};
  return {
    studentUid: p.uid, studentName: String(p.displayName || '').slice(0, 60), section: String(p.section || ''),
    unitId: unitOfLesson(lesson.id).id, lessonId: lesson.id,
    maxStep: 0, checkCorrect: 0, checkTotal: 0, gameScore: 0,
    finalScore: 0, finalCorrect: 0, finalTotal: 0, missed: [], attempts: 0,
    mastered: false, completed: false, completedAtMs: 0,
    createdAtMs: Date.now(), updatedAtMs: Date.now(),
  };
}
async function persist(lessonId, patch){
  const lesson = findLesson(lessonId);
  const rec = Object.assign(LS.progress[lessonId] || blankRec(lesson), patch, {updatedAtMs: Date.now()});
  LS.progress[lessonId] = rec;
  try{
    await D.fs.setDoc(D.fs.doc(D.db, 'learnProgress', rec.studentUid + '_' + lessonId), rec);
  }catch(err){
    if(!LS.saveWarned){ LS.saveWarned = true; D.showToast('تعذّر حفظ تقدمك على الخادم. أكملي، وسنحاول مجددًا لاحقًا.'); }
  }
}
export async function loadProgress(){
  const uid = D.getState().profile.uid;
  try{
    const snap = await D.fs.getDocs(D.fs.query(D.fs.collection(D.db, 'learnProgress'), D.fs.where('studentUid', '==', uid)));
    LS.progress = {};
    snap.docs.forEach(d => { const r = d.data(); LS.progress[r.lessonId] = r; });
  }catch(err){ /* نكمل بدون تقدم محفوظ */ }
}
export async function loadAllProgress(){
  try{
    const snap = await D.fs.getDocs(D.fs.collection(D.db, 'learnProgress'));
    LS.all = snap.docs.map(d => d.data());
  }catch(err){ LS.all = []; }
}

/* ---------- نقاط الدخول (يستدعيها auth.js) ---------- */
export function openLessonById(lessonId){
  const lesson = findLesson(lessonId);
  const rec = LS.progress[lessonId];
  LS.lessonId = lessonId;
  LS.stepIdx = rec ? clamp(rec.maxStep || 0, 0, stepsOf(lesson).length - 1) : 0;
  LS.hook = null; LS.seg = null; LS.q = null; LS.fin = null; LS.game = null;
  LS.simTouched = {t: false, m: false};
}
export function isLearnView(v){ return v === 'learnPath' || v === 'learnLesson' || v === 'learnTeacher'; }
export function leave(){ cleanup(); LS.root = null; LS.view = null; }

/* يُستدعى من render() في auth.js */
export function show(view, app, navHtml){
  if(LS.root && LS.view === view && app.contains(LS.root)) return;   // لا نعيد الرسم (حفاظًا على اللعبة)
  cleanup();
  LS.view = view;
  let html = '';
  if(view === 'learnPath') html = viewPath();
  else if(view === 'learnLesson') html = viewLessonShell();
  else html = viewTeacher();
  app.innerHTML = `<div id="lr-root">${html}</div>` + (navHtml || '');
  LS.root = document.getElementById('lr-root');
  LS.root.addEventListener('click', onClick);
  LS.root.addEventListener('input', onInput);
  if(view === 'learnLesson') renderStep();
}

function cleanup(){
  if(LS.sim){ cancelAnimationFrame(LS.sim.raf); LS.sim = null; }
  if(LS.game && LS.game.timer){ clearTimeout(LS.game.timer); }
}

/* ==================================================================
   صفحة المسار
   ================================================================== */
function statusOf(lessonId){
  const r = LS.progress[lessonId];
  if(!r) return 'new';
  if(r.completed) return 'done';
  return (r.maxStep || 0) > 0 ? 'progress' : 'new';
}
function viewPath(){
  const total = allLessons().length;
  const done = allLessons().filter(x => statusOf(x.lesson.id) === 'done').length;
  return `
  <div class="content-app lr">
    ${D.pageHead('مسار التعلم', 'تعلّمي الفيزياء بنفسك، خطوة بخطوة')}
    <div class="lr-hero">
      <div class="lr-hero-ic">${ic('book', 22)}</div>
      <div class="lr-hero-t"><b>${done} من ${total}</b> دروس مكتملة</div>
      <div class="lr-bar"><span style="width:${total ? Math.round(done / total * 100) : 0}%"></span></div>
    </div>
    ${UNITS.map(u => `
      <div class="lr-unit">
        <div class="lr-unit-h"><span class="lr-unit-ic">${ic('therm', 18)}</span><div><div class="lr-unit-t">${esc(u.title)}</div><div class="lr-unit-s">${esc(u.sub)}</div></div></div>
        ${u.lessons.map((l, i) => lessonCard(u, l, i)).join('')}
        <div class="lr-soon">دروس أخرى في هذه الوحدة تُضاف قريبًا</div>
      </div>`).join('')}
  </div>`;
}
function lessonCard(u, l, i){
  const r = LS.progress[l.id];
  const prev = i > 0 ? u.lessons[i - 1] : null;
  const locked = !!prev && statusOf(prev.id) !== 'done';        // الحل الوسط: يُفتح التالي بإكمال السابق
  const st = statusOf(l.id);
  const cta = locked ? 'مقفل' : st === 'done' ? 'راجعي الدرس' : st === 'progress' ? 'تابعي من حيث وقفتِ' : 'ابدئي الدرس';
  return `
  <div class="lr-lesson ${locked ? 'locked' : ''}">
    <div class="lr-lesson-top">
      <div class="lr-num">${esc(l.num)}</div>
      <div class="lr-lesson-mid">
        <div class="lr-lesson-t">${esc(l.title)}</div>
        <div class="lr-lesson-m">${l.minutes} دقيقة تقريبًا · لعبة · تقييم</div>
      </div>
      ${r && r.mastered ? `<span class="lr-medal" title="وسام الإتقان">${ic('medal', 22)}</span>` : (locked ? `<span class="lr-lock">${ic('lock', 18)}</span>` : '')}
    </div>
    ${r && r.completed ? `<div class="lr-chips"><span class="lr-chip ok">مكتمل</span><span class="lr-chip">أفضل نتيجة ${r.finalScore}%</span>${r.gameScore ? `<span class="lr-chip">اللعبة ${r.gameScore}/100</span>` : ''}</div>` : ''}
    ${st === 'progress' ? `<div class="lr-chips"><span class="lr-chip">قيد التقدم</span></div>` : ''}
    <button class="btn ${locked ? '' : 'btn-primary'} lr-go" data-l="open" data-id="${l.id}" ${locked ? 'disabled' : ''}>${cta}</button>
    ${locked ? '<div class="lr-lockmsg">أكملي الدرس السابق لفتح هذا الدرس</div>' : ''}
  </div>`;
}

/* ==================================================================
   قشرة الدرس + شريط الخطوات
   ================================================================== */
function viewLessonShell(){
  const lesson = findLesson(LS.lessonId);
  return `
  <div class="content-app lr">
    ${D.pageHead(esc(lesson.title), 'الدرس ' + esc(lesson.num) + ' · ' + esc(unitOfLesson(lesson.id).title))}
    <div class="lr-steps" id="lr-steps"></div>
    <div id="lr-body"></div>
  </div>`;
}
function renderStepsBar(){
  const lesson = findLesson(LS.lessonId), steps = stepsOf(lesson);
  const maxStep = (LS.progress[lesson.id] || {}).maxStep || 0;
  const el = document.getElementById('lr-steps');
  if(!el) return;
  el.innerHTML = steps.map((s, i) => {
    const cls = i === LS.stepIdx ? 'cur' : (i < maxStep || (LS.progress[lesson.id] || {}).completed ? 'done' : (i <= maxStep ? 'open' : 'lockd'));
    const can = i <= Math.max(maxStep, 0) || (LS.progress[lesson.id] || {}).completed;
    return `<button class="lr-step ${cls}" data-l="goto" data-i="${i}" ${can ? '' : 'disabled'}><span class="lr-step-dot">${cls === 'done' ? ic('check', 12) : (i + 1)}</span><span class="lr-step-l">${esc(s.label)}</span></button>`;
  }).join('');
  const cur = el.querySelector('.lr-step.cur');
  if(cur && cur.scrollIntoView) { try{ el.scrollLeft = cur.offsetLeft - el.clientWidth / 2 + cur.clientWidth / 2; }catch(_e){} }
}

function renderStep(){
  cleanup();
  const lesson = findLesson(LS.lessonId), steps = stepsOf(lesson);
  const step = steps[LS.stepIdx];
  renderStepsBar();
  const body = document.getElementById('lr-body');
  if(!body) return;
  if(step.id === 'intro') body.innerHTML = stepIntro(lesson);
  else if(step.id === 'explore'){ body.innerHTML = stepExplore(lesson); startSim(); }
  else if(step.id === 'game'){ body.innerHTML = stepGameIntro(); }
  else if(step.id === 'final'){ startFinal(lesson); }
  else if(step.id === 'share') body.innerHTML = stepShare(lesson);
  else { const seg = lesson.segments.find(s => s.id === step.id); startSegment(seg); }
  window.scrollTo({top: 0});
}
async function advance(){
  const lesson = findLesson(LS.lessonId), steps = stepsOf(lesson);
  const next = Math.min(LS.stepIdx + 1, steps.length - 1);
  const rec = LS.progress[lesson.id] || blankRec(lesson);
  if(next > (rec.maxStep || 0)) persist(lesson.id, {maxStep: next});
  LS.stepIdx = next;
  renderStep();
}

/* ---------- الخطوة 1: الهدف + توقّع ---------- */
function stepIntro(lesson){
  const h = lesson.hook;
  return `
  <div class="lr-panel">
    <h3 class="lr-h">أهداف الدرس</h3>
    <ul class="lr-list">${lesson.objectives.map(o => `<li>${esc(o)}</li>`).join('')}</ul>
    <div class="lr-chips" style="margin-top:12px;">${lesson.vocab.map(v => `<span class="lr-chip">${esc(v)}</span>`).join('')}</div>
  </div>
  <div class="lr-panel lr-hook">
    <div class="lr-badge">توقّعي أولًا</div>
    <p class="lr-q">${esc(h.q)}</p>
    <div class="lr-opts">
      ${h.options.map((o, i) => `<button class="lr-opt ${LS.hook === i ? 'sel' : ''}" data-l="hook" data-i="${i}">${esc(o)}</button>`).join('')}
    </div>
    <p class="lr-hint">لا توجد درجة على هذا السؤال؛ سنعود إليه بعد الجزء الأول.</p>
  </div>
  <button class="btn btn-primary lr-cta" data-l="next" ${LS.hook === null ? 'disabled' : ''}>ابدئي الاستكشاف</button>`;
}

/* ---------- الخطوة 2: استكشاف (محاكاة جزيئات) ---------- */
function stepExplore(lesson){
  const ex = lesson.explore;
  const ready = LS.simTouched.t && LS.simTouched.m;
  return `
  <div class="lr-panel">
    <h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
  </div>
  <div class="lr-sim">
    <canvas id="lr-cv" aria-label="محاكاة حركة جزيئات"></canvas>
    <div class="lr-sim-ctl">
      <label for="lr-T">درجة الحرارة: <b id="lr-Tval">300 K</b></label>
      <input type="range" id="lr-T" min="100" max="500" step="10" value="300">
      <div class="lr-mass">
        <span>الكتلة:</span>
        ${[1, 2, 4].map(m => `<button class="lr-mbtn ${m === 1 ? 'sel' : ''}" data-l="mass" data-m="${m}">${m} kg</button>`).join('')}
      </div>
    </div>
    <div class="lr-bars">
      <div class="lr-barrow"><span>متوسط الطاقة الحركية (درجة الحرارة)</span><div class="lr-bar big"><i id="lr-b1" style="width:50%"></i></div></div>
      <div class="lr-barrow"><span>الطاقة الحرارية الكلية <b id="lr-b2v">×1</b></span><div class="lr-bar big alt"><i id="lr-b2" style="width:25%"></i></div></div>
    </div>
  </div>
  <div class="lr-note ${ready ? 'show' : ''}" id="lr-take">${ready ? esc(ex.takeaway) : 'جرّبي المنزلق وأزرار الكتلة معًا لتظهر الخلاصة.'}</div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" ${ready ? '' : 'disabled'}>انتقلي إلى الشرح</button>`;
}
function startSim(){
  const cv = document.getElementById('lr-cv');
  if(!cv) return;
  const dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth || 320, H = 190;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const sim = LS.sim = {cv, ctx, W, H, T: 300, m: 1, parts: [], raf: 0, last: performance.now()};
  const mk = () => ({x: Math.random() * (W - 20) + 10, y: Math.random() * (H - 20) + 10, a: Math.random() * 6.283});
  for(let i = 0; i < 48; i++) sim.parts.push(mk());
  const frame = (now) => {
    const dt = Math.min(0.05, (now - sim.last) / 1000); sim.last = now;
    const n = 12 * sim.m;
    const speed = 70 * Math.sqrt(sim.T / 300);            // متوسط الطاقة الحركية ∝ T  ⇒  v ∝ √T
    const hue = 215 - (sim.T - 100) / 400 * 195;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(124,92,252,.07)'; ctx.fillRect(0, 0, W, H);
    for(let i = 0; i < n; i++){
      const p = sim.parts[i];
      p.x += Math.cos(p.a) * speed * dt; p.y += Math.sin(p.a) * speed * dt;
      if(p.x < 6){ p.x = 6; p.a = Math.PI - p.a; } if(p.x > W - 6){ p.x = W - 6; p.a = Math.PI - p.a; }
      if(p.y < 6){ p.y = 6; p.a = -p.a; } if(p.y > H - 6){ p.y = H - 6; p.a = -p.a; }
      ctx.beginPath(); ctx.fillStyle = `hsl(${hue},85%,55%)`; ctx.arc(p.x, p.y, 4, 0, 6.283); ctx.fill();
    }
    sim.raf = requestAnimationFrame(frame);
  };
  sim.raf = requestAnimationFrame(frame);
  updateBars();
}
function updateBars(){
  const s = LS.sim; if(!s) return;
  const b1 = document.getElementById('lr-b1'), b2 = document.getElementById('lr-b2'), v = document.getElementById('lr-b2v'), tv = document.getElementById('lr-Tval');
  if(tv) tv.textContent = s.T + ' K';
  if(b1) b1.style.width = Math.round((s.T - 100) / 400 * 100 * 0.9 + 10) + '%';
  if(b2) b2.style.width = Math.round((s.m * s.T) / (4 * 500) * 100) + '%';
  if(v){ const rel = (s.m * s.T) / 300; v.textContent = '×' + (Math.round(rel * 10) / 10).toString().replace('.', '٫'); }
}
function exploreProgress(){
  if(!(LS.simTouched.t && LS.simTouched.m)) return;
  const lesson = findLesson(LS.lessonId);
  const btn = document.getElementById('lr-explore-next'), note = document.getElementById('lr-take');
  if(btn) btn.disabled = false;
  if(note && !note.classList.contains('show')){ note.classList.add('show'); note.textContent = lesson.explore.takeaway; }
}

/* ---------- الخطوات 3-6: أجزاء الشرح + أسئلة التحقق ---------- */
function startSegment(seg){
  LS.seg = {id: seg.id, phase: 'read', ci: 0, correct: 0};
  renderSegment();
}
function renderSegment(){
  const lesson = findLesson(LS.lessonId);
  const seg = lesson.segments.find(s => s.id === LS.seg.id);
  const body = document.getElementById('lr-body');
  if(LS.seg.phase === 'read'){
    body.innerHTML = `
    <div class="lr-panel">
      <div class="lr-ref">${esc(seg.ref)}</div>
      <h3 class="lr-h">${esc(seg.title)}</h3>
      ${seg.cards.map(c => `<div class="lr-fact">${c}</div>`).join('')}
      ${seg.example ? `
      <div class="lr-example">
        <div class="lr-badge">${esc(seg.example.title)}</div>
        <p>${seg.example.text}</p>
        <div class="lr-calc">${seg.example.steps.map(s => `<div>${s}</div>`).join('')}</div>
        <p class="lr-hint">${seg.example.note}</p>
      </div>` : ''}
    </div>
    <button class="btn btn-primary lr-cta" data-l="seg-check">اختبري فهمك (${seg.checks.length} أسئلة)</button>`;
    return;
  }
  if(LS.seg.phase === 'check'){
    const q = seg.checks[LS.seg.ci];
    LS.q = newQState(q);
    body.innerHTML = `
    <div class="lr-panel">
      <div class="lr-badge">تحقق سريع ${LS.seg.ci + 1} / ${seg.checks.length}</div>
      <div id="lr-q"></div>
    </div>`;
    renderQuestion();
    return;
  }
  // phase: done
  const total = seg.checks.length;
  const reveal = (seg.id === 's1' && LS.hook !== null)
    ? `<div class="lr-note show"><b>عودة لتوقّعك:</b> ${LS.hook === findLesson(LS.lessonId).hook.best ? 'أصبتِ! ' : 'لا بأس. '}${esc(findLesson(LS.lessonId).hook.reveal)}</div>` : '';
  body.innerHTML = `
  <div class="lr-panel lr-result">
    <div class="lr-score">${LS.seg.correct} / ${total}</div>
    <div>إجابات صحيحة في أسئلة التحقق</div>
  </div>
  ${reveal}
  <button class="btn btn-primary lr-cta" data-l="seg-next">${LS.stepIdx >= stepsOf(lesson).length - 1 ? 'إنهاء' : 'الجزء التالي'}</button>`;
}

/* ==================================================================
   مكوّن السؤال (يخدم التحقق والتقييم الختامي)
   ================================================================== */
function newQState(q){
  const st = {q, answered: false, ok: null, pick: null, num: '', order: [], match: {}};
  if(q.type === 'order') st.pool = shuffle(q.items.map((t, i) => ({t, i})));
  if(q.type === 'match') st.rights = shuffle(q.pairs.map(p => p[1]));
  return st;
}
function qBody(st){
  const q = st.q, dis = st.answered ? 'disabled' : '';
  if(q.type === 'mcq'){
    return `<div class="lr-opts">${q.options.map((o, i) => {
      let cls = '';
      if(st.answered){ if(i === q.answer) cls = 'right'; else if(i === st.pick) cls = 'wrong'; }
      return `<button class="lr-opt ${cls}" data-l="pick" data-i="${i}" ${dis}>${esc(o)}</button>`;
    }).join('')}</div>`;
  }
  if(q.type === 'tf'){
    return `<div class="lr-opts two">${[[1, 'صح'], [0, 'خطأ']].map(([v, l]) => {
      const isRight = (v === 1) === q.answer;
      let cls = '';
      if(st.answered){ if(isRight) cls = 'right'; else if(st.pick === v) cls = 'wrong'; }
      return `<button class="lr-opt ${cls}" data-l="pick" data-i="${v}" ${dis}>${l}</button>`;
    }).join('')}</div>`;
  }
  if(q.type === 'num'){
    return `<div class="lr-numrow"><input type="text" inputmode="decimal" id="lr-num" class="lr-numinput" placeholder="الإجابة" value="${esc(st.num)}" ${dis} autocomplete="off"><span class="lr-uni">${esc(q.unit)}</span>
      <button class="btn btn-primary lr-check" data-l="submit" ${dis}>تحقق</button></div>`;
  }
  if(q.type === 'order'){
    const used = new Set(st.order);
    return `
    <div class="lr-order-ans">${st.order.length ? st.order.map((pi, k) => { const it = st.pool.find(x => x.i === pi);
        let cls = ''; if(st.answered) cls = (it.i === k) ? 'right' : 'wrong';
        return `<button class="lr-ostep ${cls}" data-l="oremove" data-i="${pi}" ${dis}><b>${k + 1}</b><span>${esc(it.t)}</span></button>`; }).join('') : '<div class="lr-hint">اضغطي على الخطوات بالترتيب الصحيح.</div>'}</div>
    <div class="lr-order-pool">${st.pool.filter(x => !used.has(x.i)).map(x => `<button class="lr-opt" data-l="oadd" data-i="${x.i}" ${dis}>${esc(x.t)}</button>`).join('')}</div>
    ${st.answered ? '' : `<button class="btn btn-primary lr-check" data-l="submit" ${st.order.length === q.items.length ? '' : 'disabled'}>تحقق</button>`}`;
  }
  if(q.type === 'match'){
    return `${q.pairs.map((p, i) => {
      const chosen = st.match[i];
      return `<div class="lr-mrow"><div class="lr-mleft">${esc(p[0])}</div><div class="lr-mopts">${st.rights.map(r => {
        let cls = chosen === r ? 'sel' : '';
        if(st.answered){ if(r === p[1]) cls = 'right'; else if(chosen === r) cls = 'wrong'; else cls = ''; }
        return `<button class="lr-mopt ${cls}" data-l="mpick" data-row="${i}" data-r="${esc(r)}" ${dis}>${esc(r)}</button>`; }).join('')}</div></div>`;
    }).join('')}
    ${st.answered ? '' : `<button class="btn btn-primary lr-check" data-l="submit" ${Object.keys(st.match).length === q.pairs.length ? '' : 'disabled'}>تحقق</button>`}`;
  }
  return '';
}
function renderQuestion(){
  const st = LS.q, q = st.q, host = document.getElementById('lr-q');
  if(!host) return;
  host.innerHTML = `
    ${q.badge ? `<div class="lr-qbadge">${esc(q.badge)}</div>` : ''}
    <p class="lr-q">${esc(q.q)}</p>
    ${qBody(st)}
    ${st.answered ? `<div class="lr-fb ${st.ok ? 'good' : 'bad'}"><b>${st.ok ? 'أحسنتِ!' : 'ليست هذه الإجابة.'}</b> ${q.type === 'num' && !st.ok ? 'الإجابة الصحيحة: ' + esc(String(q.answer)) + ' ' + esc(q.unit) + '. ' : ''}${q.why}</div>
      <button class="btn btn-primary lr-cta" data-l="qnext">${isLastQuestion() ? 'متابعة' : 'السؤال التالي'}</button>` : ''}`;
}
function evaluate(st){
  const q = st.q;
  if(q.type === 'mcq') return st.pick === q.answer;
  if(q.type === 'tf') return (st.pick === 1) === q.answer;
  if(q.type === 'num'){ const v = normNum(st.num); if(isNaN(v)) return false; const tol = q.tolAbs !== undefined ? q.tolAbs : Math.abs(q.answer) * (q.tol || 0); return Math.abs(v - q.answer) <= tol + 1e-9; }
  if(q.type === 'order') return st.order.every((pi, k) => pi === k);
  if(q.type === 'match') return q.pairs.every((p, i) => st.match[i] === p[1]);
  return false;
}
function isLastQuestion(){
  if(LS.fin) return LS.fin.idx >= LS.fin.list.length - 1;
  const lesson = findLesson(LS.lessonId); const seg = lesson.segments.find(s => s.id === LS.seg.id);
  return LS.seg.ci >= seg.checks.length - 1;
}
function submitAnswer(){
  const st = LS.q; if(st.answered) return;
  st.answered = true; st.ok = evaluate(st);
  if(LS.fin){ LS.fin.results.push({id: st.q.id, ok: st.ok}); if(st.ok) LS.fin.correct++; }
  else if(st.ok) LS.seg.correct++;
  renderQuestion();
}
async function questionNext(){
  if(LS.fin){
    if(LS.fin.idx < LS.fin.list.length - 1){ LS.fin.idx++; renderFinalQuestion(); }
    else await finishFinal();
    return;
  }
  const lesson = findLesson(LS.lessonId); const seg = lesson.segments.find(s => s.id === LS.seg.id);
  if(LS.seg.ci < seg.checks.length - 1){ LS.seg.ci++; renderSegment(); }
  else {
    // نحسب مرة واحدة لكل جزء: نعيد الحساب من الصفر عند اكتمال كل الأجزاء الأربعة
    LS.segTotals = LS.segTotals || {};
    LS.segTotals[seg.id] = LS.seg.correct;
    const sumC = Object.values(LS.segTotals).reduce((a, b) => a + b, 0);
    const totQ = lesson.segments.reduce((a, s) => a + s.checks.length, 0);
    if(Object.keys(LS.segTotals).length === lesson.segments.length) persist(lesson.id, {checkCorrect: sumC, checkTotal: totQ});
    LS.seg.phase = 'done'; renderSegment();
  }
}

/* ---------- التقييم الختامي ---------- */
function startFinal(lesson){
  LS.fin = {list: lesson.final, idx: 0, correct: 0, results: []};
  renderFinalQuestion();
}
function renderFinalQuestion(){
  const f = LS.fin, q = f.list[f.idx];
  LS.q = newQState(q);
  document.getElementById('lr-body').innerHTML = `
  <div class="lr-panel">
    <div class="lr-fprog"><span>السؤال ${f.idx + 1} / ${f.list.length}</span><div class="lr-bar"><span style="width:${Math.round(f.idx / f.list.length * 100)}%"></span></div></div>
    <div id="lr-q"></div>
  </div>`;
  renderQuestion();
}
async function finishFinal(){
  const lesson = findLesson(LS.lessonId), f = LS.fin;
  const total = f.list.length, score = Math.round(f.correct / total * 100);
  const prev = LS.progress[lesson.id] || blankRec(lesson);
  const best = Math.max(prev.finalScore || 0, score);
  const missed = f.results.filter(r => !r.ok).map(r => r.id);
  const steps = stepsOf(lesson);
  const maxStep = Math.max(prev.maxStep || 0, Math.min(LS.stepIdx + 1, steps.length - 1));
  f.done = {score, best, missed, mastered: best >= PASS_SCORE, passedNow: score >= PASS_SCORE};
  await persist(lesson.id, {
    finalScore: best, finalCorrect: f.correct, finalTotal: total, missed,
    attempts: (prev.attempts || 0) + 1, mastered: best >= PASS_SCORE,
    completed: true, completedAtMs: prev.completedAtMs || Date.now(), maxStep,
  });
  renderFinalResult();
}
function renderFinalResult(){
  const lesson = findLesson(LS.lessonId), f = LS.fin, d = f.done;
  const miss = lesson.final.filter(q => d.missed.includes(q.id));
  document.getElementById('lr-body').innerHTML = `
  <div class="lr-panel lr-result ${d.passedNow ? 'pass' : ''}">
    ${d.passedNow ? `<div class="lr-bigmedal">${ic('medal', 54)}</div><div class="lr-pass">وسام الإتقان</div>` : ''}
    <div class="lr-score">${d.score}%</div>
    <div>${f.correct} من ${f.list.length} إجابات صحيحة</div>
    <p class="lr-hint">${d.passedNow ? 'عمل رائع! أتقنتِ الدرس.' : `الإتقان يبدأ من ${PASS_SCORE}%. راجعي النقاط أدناه وأعيدي المحاولة؛ تُحتسب أفضل نتيجة.`}</p>
  </div>
  ${miss.length ? `<div class="lr-panel"><h3 class="lr-h">راجعي هذه النقاط</h3>${miss.map(q => `<div class="lr-review"><div class="lr-qbadge">${esc(q.badge || '')}</div><p class="lr-q">${esc(q.q)}</p><div class="lr-fb good">${q.why}</div></div>`).join('')}</div>` : ''}
  <div class="lr-two">
    <button class="btn lr-cta" data-l="retry">${ic('redo', 16)} أعيدي التقييم</button>
    <button class="btn btn-primary lr-cta" data-l="next">متابعة</button>
  </div>`;
}

/* ---------- الخطوة الأخيرة: شاركي بطريقتك ---------- */
function stepShare(lesson){
  return `
  <div class="lr-panel lr-share">
    <div class="lr-bigmedal">${ic('users', 40)}</div>
    <h3 class="lr-h">اشرحيها بطريقتك</h3>
    <p>من يشرح يفهم أعمق. اكتبي شرحًا قصيرًا لفكرة أعجبتك في هذا الدرس (درجة الحرارة أم الطاقة الحرارية؟ الحرارة النوعية؟)، وتعتمده المعلمة فيستفيد منه زميلاتك وتكسبين نقاط PeerUp.</p>
    <button class="btn btn-primary lr-cta" data-l="share">اكتبي شرحي</button>
  </div>
  <button class="btn lr-cta" data-l="finish">إنهاء الدرس والعودة للمسار</button>`;
}

/* ==================================================================
   لعبة «وجّهي الطاقة»
   ================================================================== */
const cOf = (b) => b.u === 'K' ? b.t - 273 : b.t;
const tLabel = (b) => b.u === 'K' ? b.t + ' K' : b.t + '°C';
const heatColor = (c) => `hsl(${clamp(215 - (c + 30) / 140 * 205, 8, 215)},80%,55%)`;
function gameAnswer(r){ const a = cOf(r.a), b = cOf(r.b); return a === b ? 'eq' : (a < b ? 'a' : 'b'); }

function stepGameIntro(){
  const r = (LS.progress[LS.lessonId] || {}).gameScore || 0;
  return `
  <div class="lg lg-intro">
    <div class="lg-title">${ic('bolt', 26)}<span>وجّهي الطاقة</span></div>
    <p>جسمان بدرجتي حرارة مختلفتين، وحزمة طاقة بينهما. <b>اسحبي الحزمة</b> إلى الجسم الذي ستنتقل إليه الحرارة، أو إلى منطقة «اتزان» إن لم تنتقل حرارة.</p>
    <ul class="lg-rules"><li>10 جولات، وكل جولة صحيحة 10 نقاط.</li><li>بعض الدرجات بالكلفن وبعضها بالسلسيوس: حوّلي قبل أن تقرري.</li><li>الكتلة لا تحدد الاتجاه، انتبهي!</li></ul>
    ${r ? `<div class="lr-chip">أفضل نتيجة لك: ${r}/100</div>` : ''}
    <button class="btn btn-primary lr-cta" data-l="game-start">ابدئي اللعبة</button>
  </div>`;
}
function bodySvg(kind, color){
  if(kind === 'beaker') return `<svg viewBox="0 0 80 80" class="lg-shape"><path d="M18 10h44l-4 54a8 8 0 0 1-8 7H30a8 8 0 0 1-8-7L18 10Z" fill="rgba(255,255,255,.06)" stroke="rgba(255,255,255,.55)" stroke-width="2.2"/><path d="M21 30h38l-2.6 34a6 6 0 0 1-6 5.4H29.6a6 6 0 0 1-6-5.4L21 30Z" fill="${color}" opacity=".85"/></svg>`;
  if(kind === 'lake') return `<svg viewBox="0 0 80 80" class="lg-shape"><rect x="6" y="30" width="68" height="40" rx="10" fill="${color}" opacity=".85"/><path d="M12 42c6-5 10 5 16 0s10 5 16 0 10 5 16 0" stroke="rgba(255,255,255,.7)" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M12 54c6-5 10 5 16 0s10 5 16 0 10 5 16 0" stroke="rgba(255,255,255,.5)" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`;
  return `<svg viewBox="0 0 80 80" class="lg-shape"><path d="M14 56 24 26h38l8 30H14Z" fill="${color}" opacity=".9" stroke="rgba(255,255,255,.55)" stroke-width="2"/><path d="M24 26h38l-6-10H30L24 26Z" fill="rgba(255,255,255,.28)"/></svg>`;
}
function bodyHtml(b, side){
  const c = cOf(b), color = heatColor(c);
  const dur = clamp(1.5 - (c + 30) / 105, 0.28, 1.6);
  const dots = Array.from({length: 6}, (_, i) => `<i style="--d:${(dur * (0.8 + (i % 3) * 0.15)).toFixed(2)}s;--x:${12 + i * 14}%;--y:${18 + (i * 29) % 60}%"></i>`).join('');
  return `
  <button class="lg-body" data-l="dest" data-to="${side}" style="--c:${color}">
    <div class="lg-dots">${dots}</div>
    ${bodySvg(b.kind, color)}
    <div class="lg-name">${esc(b.name)}</div>
    <div class="lg-temp">${esc(tLabel(b))}</div>
    <div class="lg-mass">${esc(b.mass)}</div>
  </button>`;
}
function startGame(){
  LS.game = {i: 0, score: 0, correct: 0, combo: 0, locked: false, timer: 0};
  renderRound();
}
function renderRound(){
  const g = LS.game, r = GAME_ROUNDS[g.i];
  g.locked = false;
  document.getElementById('lr-body').innerHTML = `
  <div class="lg">
    <div class="lg-top"><span>الجولة ${g.i + 1}/${GAME_ROUNDS.length}</span><span>${g.score} نقطة</span>${g.combo >= 2 ? `<span class="lg-combo">سلسلة ×${g.combo}</span>` : ''}</div>
    <div class="lg-stage" id="lg-stage">
      ${bodyHtml(r.a, 'a')}
      ${bodyHtml(r.b, 'b')}
      <div class="lg-slot"><div class="lg-packet" id="lg-packet" aria-label="حزمة طاقة">${ic('bolt', 30)}</div></div>
      <button class="lg-eq" data-l="dest" data-to="eq">اتزان حراري: لا تنتقل حرارة</button>
    </div>
    <div class="lg-msg" id="lg-msg">اسحبي حزمة الطاقة إلى الجسم الذي ستنتقل إليه الحرارة (أو اضغطي عليه).</div>
  </div>`;
  bindPacket();
}
function bindPacket(){
  const pk = document.getElementById('lg-packet'); if(!pk) return;
  let sx = 0, sy = 0, drag = false;
  pk.addEventListener('pointerdown', (e) => {
    if(LS.game.locked) return;
    drag = true; sx = e.clientX; sy = e.clientY; pk.classList.add('drag');
    try{ pk.setPointerCapture(e.pointerId); }catch(_e){}
    e.preventDefault();
  });
  pk.addEventListener('pointermove', (e) => { if(drag) pk.style.transform = `translate(${e.clientX - sx}px,${e.clientY - sy}px) scale(1.12)`; });
  const end = (e) => {
    if(!drag) return; drag = false; pk.classList.remove('drag');
    pk.style.visibility = 'hidden';
    const el = document.elementFromPoint(e.clientX, e.clientY);
    pk.style.visibility = '';
    const tgt = el && el.closest && el.closest('[data-to]');
    pk.style.transform = '';
    if(tgt) answerRound(tgt.dataset.to);
  };
  pk.addEventListener('pointerup', end);
  pk.addEventListener('pointercancel', () => { drag = false; pk.classList.remove('drag'); pk.style.transform = ''; });
}
function answerRound(dest){
  const g = LS.game; if(!g || g.locked) return;
  g.locked = true;
  const r = GAME_ROUNDS[g.i], right = gameAnswer(r), ok = dest === right;
  const stage = document.getElementById('lg-stage'), msg = document.getElementById('lg-msg');
  stage.querySelectorAll('[data-to]').forEach(el => { if(el.dataset.to === right) el.classList.add('right'); else if(el.dataset.to === dest) el.classList.add('wrong'); });
  const pk = document.getElementById('lg-packet'); if(pk) pk.classList.add(ok ? 'absorb' : 'back');
  if(ok){ g.correct++; g.combo++; g.score += 10; } else { g.combo = 0; }
  const last = g.i >= GAME_ROUNDS.length - 1;
  msg.className = 'lg-msg ' + (ok ? 'good' : 'bad');
  msg.innerHTML = `<b>${ok ? 'صحيح!' : 'ليست الوجهة الصحيحة.'}</b> ${r.why}
    <button class="btn btn-primary lr-cta" data-l="game-next">${last ? 'عرض النتيجة' : 'الجولة التالية'}</button>`;
}
async function gameNext(){
  const g = LS.game;
  if(g.i < GAME_ROUNDS.length - 1){ g.i++; renderRound(); return; }
  const prev = (LS.progress[LS.lessonId] || {}).gameScore || 0;
  await persist(LS.lessonId, {gameScore: Math.max(prev, g.score)});
  const stars = g.score >= 90 ? 3 : g.score >= 60 ? 2 : g.score >= 30 ? 1 : 0;
  document.getElementById('lr-body').innerHTML = `
  <div class="lg lg-intro">
    <div class="lg-title">${ic('bolt', 26)}<span>انتهت اللعبة</span></div>
    <div class="lg-stars">${[0, 1, 2].map(i => `<span class="${i < stars ? 'on' : ''}">${ic('star', 34)}</span>`).join('')}</div>
    <div class="lg-final">${g.score}<small>/100</small></div>
    <p>${g.correct} جولات صحيحة من ${GAME_ROUNDS.length}. ${g.score >= 80 ? 'توجيه ممتاز للطاقة!' : 'تذكري: الحرارة تتجه دائمًا من الأعلى درجة إلى الأقل، والكلفن = سلسيوس + 273.'}</p>
    <div class="lr-two"><button class="btn lr-cta" data-l="game-start">${ic('redo', 16)} العبي مجددًا</button><button class="btn btn-primary lr-cta" data-l="next">متابعة</button></div>
  </div>`;
}

/* ==================================================================
   لوحة المعلمة: تقدم الطالبات
   ================================================================== */
function viewTeacher(){
  const all = LS.all || [];
  const lessons = allLessons();
  return `
  <div class="content-app lr">
    ${D.pageHead('تقدم مسار التعلم', all.length + ' سجل تقدم')}
    ${lessons.map(({lesson}) => {
      const rows = all.filter(r => r.lessonId === lesson.id);
      const done = rows.filter(r => r.completed), mast = rows.filter(r => r.mastered);
      const avg = done.length ? Math.round(done.reduce((a, r) => a + (r.finalScore || 0), 0) / done.length) : 0;
      const attempted = done.filter(r => r.finalTotal);
      const missCount = {};
      attempted.forEach(r => (r.missed || []).forEach(id => { missCount[id] = (missCount[id] || 0) + 1; }));
      const hardest = Object.entries(missCount).sort((a, b) => b[1] - a[1]).slice(0, 3)
        .map(([id, n]) => ({q: lesson.final.find(x => x.id === id), n})).filter(x => x.q);
      return `
      <div class="lr-panel">
        <h3 class="lr-h">${esc(lesson.num)} · ${esc(lesson.title)}</h3>
        <div class="lr-stats">
          <div><b>${rows.length}</b><span>بدأن</span></div>
          <div><b>${done.length}</b><span>أكملن</span></div>
          <div><b>${mast.length}</b><span>أتقنّ</span></div>
          <div><b>${avg}%</b><span>متوسط أفضل نتيجة</span></div>
        </div>
        ${hardest.length ? `<div class="lr-sub">الأسئلة الأكثر خطأً (آخر محاولة)</div>${hardest.map(h => `<div class="lr-hard"><b>${h.n}</b><span>${esc(h.q.q)}</span></div>`).join('')}` : ''}
        ${rows.length ? `<div class="lr-sub">الطالبات</div>
        <div class="lr-table">${rows.slice().sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0)).map(r => `
          <div class="lr-trow"><span class="n">${esc(r.studentName || 'طالبة')}${r.section ? ' · شعبة ' + esc(r.section) : ''}</span>
          <span class="s">${r.completed ? r.finalScore + '%' : 'قيد التقدم'}</span><span class="m">${r.mastered ? ic('medal', 16) : ''}</span></div>`).join('')}</div>` : '<div class="lr-hint">لم تبدأ أي طالبة هذا الدرس بعد.</div>'}
      </div>`;
    }).join('')}
  </div>`;
}

/* ==================================================================
   معالجة الأحداث
   ================================================================== */
function onClick(e){
  const el = e.target.closest('[data-l]');
  if(!el || el.disabled) return;
  const a = el.dataset.l;
  if(a === 'open'){ D.openLesson(el.dataset.id); return; }
  if(a === 'goto'){ LS.stepIdx = Number(el.dataset.i); renderStep(); return; }
  if(a === 'next'){ advance(); return; }
  if(a === 'hook'){ LS.hook = Number(el.dataset.i); document.getElementById('lr-body').innerHTML = stepIntro(findLesson(LS.lessonId)); return; }
  if(a === 'mass'){
    const m = Number(el.dataset.m);
    if(LS.sim){ LS.sim.m = m; updateBars(); }
    LS.root.querySelectorAll('.lr-mbtn').forEach(b => b.classList.toggle('sel', b === el));
    if(m !== 1) LS.simTouched.m = true;
    exploreProgress(); return;
  }
  if(a === 'seg-check'){ LS.seg.phase = 'check'; LS.seg.ci = 0; renderSegment(); return; }
  if(a === 'seg-next'){ advance(); return; }
  if(a === 'pick'){ if(LS.q.answered) return; LS.q.pick = Number(el.dataset.i); submitAnswer(); return; }
  if(a === 'submit'){ if(LS.q.q.type === 'num'){ const inp = document.getElementById('lr-num'); LS.q.num = inp ? inp.value : ''; if(isNaN(normNum(LS.q.num))){ D.showToast('اكتبي رقمًا'); return; } } submitAnswer(); return; }
  if(a === 'oadd'){ LS.q.order.push(Number(el.dataset.i)); renderQuestion(); return; }
  if(a === 'oremove'){ const i = Number(el.dataset.i); LS.q.order = LS.q.order.filter(x => x !== i); renderQuestion(); return; }
  if(a === 'mpick'){ LS.q.match[Number(el.dataset.row)] = el.dataset.r; renderQuestion(); return; }
  if(a === 'qnext'){ questionNext(); return; }
  if(a === 'retry'){ startFinal(findLesson(LS.lessonId)); return; }
  if(a === 'share'){ D.openShare(); return; }
  if(a === 'finish'){ D.goPath(); return; }
  if(a === 'game-start'){ startGame(); return; }
  if(a === 'game-next'){ gameNext(); return; }
  if(a === 'dest'){ answerRound(el.dataset.to); return; }
}
function onInput(e){
  if(e.target.id === 'lr-T' && LS.sim){
    LS.sim.T = Number(e.target.value); updateBars();
    if(LS.sim.T !== 300) LS.simTouched.t = true;
    exploreProgress();
  }
  if(e.target.id === 'lr-num' && LS.q) LS.q.num = e.target.value;
}

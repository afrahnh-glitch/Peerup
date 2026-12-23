/* ==================================================================
   مسار التعلم الذاتي — طبقة فوق PeerUp (وحدات ← دروس ← مسار الدرس).
   وحدة مستقلة: لا تستورد شيئًا من Firebase بنفسها؛ يمرّر auth.js الدوال
   والاعتماديات عبر initLearn(). واجهتها داخل #lr-root وتُدار محليًا
   (لا تعتمد على إعادة رسم PeerUp العامة) حتى لا تُقطع اللعبة أو المحاكاة.
   مسار الدرس: الهدف ← استكشاف ← 4 أجزاء شرح مع أسئلة تحقق ← لعبة ← تقييم ← شاركي.
   ================================================================== */
import { UNITS, GAME_ROUNDS, PASS_SCORE } from './learn-content.js';
import { ART, LESSON_ART, BOSS_ART } from './learn-art.js';
import { FX_SECONDS, FX_MCQ, FX_EXTRA, FX_DROP, FX_FIG } from './learn-final-data.js';
const art = (n) => ART[n] || '';
const artOf = (id) => art(LESSON_ART[id] || 'sparkles');
const bossArt = (u) => art(BOSS_ART[u.id] || 'dragon-face');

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
  saveWarned: false, loaded: false, loadedUid: null,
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
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5Z"/>',
  snow: '<path d="M2 12h20M12 2v20"/><path d="m20 16-4-4 4-4M4 8l4 4-4 4M16 4l-4 4-4-4M8 20l4-4 4 4"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  flask: '<path d="M10 2v6L4.5 18a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 8V2"/><path d="M8.5 2h7M7 15h10"/>',
  trophy: '<path d="M6 4h12v5a6 6 0 0 1-12 0V4Z"/><path d="M6 6H3v2a3 3 0 0 0 3 3M18 6h3v2a3 3 0 0 1-3 3M12 15v4M8 21h8"/>',
};
const ic = (n, s = 18) => `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[n] || ''}</svg>`;
const optHtml = (o) => /[\u0600-\u06FF]/.test(o) ? esc(o) : `<bdi dir="ltr">${esc(o)}</bdi>`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = (arr) => { const a = arr.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const normNum = (s) => {
  const map = {'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9','٫':'.','٬':'','،':'',',':''};
  const t = String(s || '').replace(/[٠-٩٫٬،,]/g, (c) => map[c]).replace(/\s+/g, '').replace('−', '-');
  if(!/^-?\d*\.?\d+(e[+-]?\d+)?$/i.test(t)) return NaN;
  return Number(t);
};

/* ---------- حركة (GSAP محلية إن وُجدت، وإلا تنسدل بسلاسة بالـ CSS فقط) ---------- */
const G = () => (typeof window !== 'undefined' && window.gsap) || null;
const reduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
function animIn(scope, sel, opts){
  const g = G(); if(!g || reduced() || !scope) return;
  try{
  const items = Array.prototype.slice.call(scope.querySelectorAll(sel || '.lr-banner,.lr-fact,.lr-panel,.lr-example,.lr-sim,.lr-note,.lr-cta,.lr-lesson,.lr-unit-h,.lg'), 0, 14);
  if(!items.length) return;
  g.fromTo(items, {y: 16, opacity: 0}, Object.assign({y: 0, opacity: 1, duration: .42, ease: 'power2.out', stagger: .05, clearProps: 'transform,opacity'}, opts || {}));
  }catch(_e){ /* الحركة تحسين فقط */ }
}
function popEl(el){ const g = G(); if(g && el && !reduced()) try{ g.fromTo(el, {scale: .92, opacity: 0}, {scale: 1, opacity: 1, duration: .38, ease: 'back.out(2)', clearProps: 'transform,opacity'}); }catch(_e){} }
function shakeEl(el){ const g = G(); if(g && el && !reduced()) try{ g.fromTo(el, {x: 0}, {x: 0, keyframes: {x: [-9, 9, -6, 6, 0]}, duration: .4, ease: 'power1.inOut', clearProps: 'transform'}); }catch(_e){} }
function pulseEl(el){ const g = G(); if(g && el && !reduced()) try{ g.fromTo(el, {scale: 1}, {scale: 1.04, yoyo: true, repeat: 1, duration: .16, ease: 'power1.out', clearProps: 'transform'}); }catch(_e){} }
function countTo(el, to, suffix){
  if(!el) return; const g = G();
  if(!g || reduced()){ el.textContent = to + (suffix || ''); return; }
  try{ const o = {v: 0};
  g.to(o, {v: to, duration: .9, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v) + (suffix || ''); }}); }catch(_e){ el.textContent = to + (suffix || ''); }
}
function confetti(){
  if(reduced()) return;
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:99';
  const W = cv.width = window.innerWidth, H = cv.height = window.innerHeight;
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d'), cols = ['#7C5CFC', '#ffb347', '#3ddc97', '#ff6b4a', '#4aa3ff', '#ec4899'];
  const ps = Array.from({length: 70}, () => ({x: W / 2 + (Math.random() - .5) * 80, y: H * .55, vx: (Math.random() - .5) * 11, vy: -Math.random() * 13 - 4, s: 5 + Math.random() * 5, c: cols[(Math.random() * cols.length) | 0], r: Math.random() * 6}));
  const t0 = performance.now();
  (function f(t){
    const k = t - t0; ctx.clearRect(0, 0, W, H);
    ps.forEach(p => { p.vy += .35; p.x += p.vx; p.y += p.vy; p.r += .2; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, 1 - k / 2200); ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s / 1.6); ctx.restore(); });
    if(k < 2200) requestAnimationFrame(f); else cv.remove();
  })(t0);
}

/* ألوان كل خطوة */
const ACC = {
  intro: ['#7C5CFC', '#4aa3ff', 'book'], explore: ['#14b8a6', '#4aa3ff', 'flask'],
  s1: ['#ff6b4a', '#ffb347', 'flame'], s2: ['#f59e0b', '#ef4444', 'therm'], s3: ['#22c55e', '#14b8a6', 'cog'], s4: ['#ec4899', '#7C5CFC', 'shuffle'],
  game: ['#ff8a3d', '#ff5c6c', 'bolt'], final: ['#7C5CFC', '#ec4899', 'target'], share: ['#4aa3ff', '#7C5CFC', 'users'],
};
function setAccent(id){
  const a = ACC[id] || ACC.intro;
  if(LS.root){ LS.root.style.setProperty('--a1', a[0]); LS.root.style.setProperty('--a2', a[1]); }
  return a;
}
function banner(id, title, sub){
  const a = ACC[id] || ACC.intro;
  return `<div class="lr-banner"><span class="lr-banner-ic">${ic(a[2], 26)}</span><div><small>${esc(sub || '')}</small><b>${esc(title)}</b></div><i class="lr-orb o1"></i><i class="lr-orb o2"></i></div>`;
}

/* ---------- منحنى التسخين (الشكل 6-10): يُرسم SVG ويُحرَّك ---------- */
const CV = {x0: 38, x1: 332, y0: 176, y1: 12, Emax: 3300, Tmin: 230, Tmax: 500};
const cx = (E) => CV.x0 + (E / CV.Emax) * (CV.x1 - CV.x0);
const cy = (T) => CV.y0 - ((T - CV.Tmin) / (CV.Tmax - CV.Tmin)) * (CV.y0 - CV.y1);
function curveT(E){
  if(E <= 61.7) return 243 + 30 * E / 61.7;
  if(E <= 395.7) return 273;
  if(E <= 813.7) return 273 + 100 * (E - 395.7) / 418;
  if(E <= 3073) return 373;
  return 373 + (E - 3073) / 2.02;
}
function curveState(E){
  if(E < 61.7) return 'جليد يسخن';
  if(E <= 395.7) return E < 61.8 ? 'جليد' : 'ينصهر: جليد + ماء';
  if(E < 813.7) return 'ماء يسخن';
  if(E <= 3073) return E < 813.8 ? 'ماء' : 'يغلي: ماء + بخار';
  return 'بخار يسخن';
}
function curveSvg(interactive){
  const pts = [[0, 243], [61.7, 273], [395.7, 273], [813.7, 373], [3073, 373], [3300, 485]];
  const d = pts.map((p, i) => (i ? 'L' : 'M') + cx(p[0]).toFixed(1) + ' ' + cy(p[1]).toFixed(1)).join(' ');
  const zone = (a, b, c) => `<rect x="${cx(a).toFixed(1)}" y="${CV.y1}" width="${(cx(b) - cx(a)).toFixed(1)}" height="${CV.y0 - CV.y1}" fill="${c}"/>`;
  const lab = (E, T, t, fill) => `<text x="${cx(E).toFixed(1)}" y="${cy(T).toFixed(1)}" font-size="9" text-anchor="middle" fill="${fill || 'currentColor'}" font-weight="700">${t}</text>`;
  return `<svg class="lr-curve" viewBox="0 0 340 214" role="img" aria-label="منحنى التسخين: الطاقة المضافة ودرجة الحرارة">
    ${zone(0, 61.7, 'rgba(74,163,255,.16)')}${zone(61.7, 395.7, 'rgba(20,184,166,.16)')}${zone(395.7, 813.7, 'rgba(124,92,252,.12)')}${zone(813.7, 3073, 'rgba(255,179,71,.2)')}${zone(3073, 3300, 'rgba(255,92,108,.14)')}
    <line x1="${CV.x0}" y1="${CV.y0}" x2="${CV.x1}" y2="${CV.y0}" stroke="currentColor" opacity=".45"/><line x1="${CV.x0}" y1="${CV.y1}" x2="${CV.x0}" y2="${CV.y0}" stroke="currentColor" opacity=".45"/>
    <line x1="${CV.x0}" y1="${cy(273).toFixed(1)}" x2="${CV.x1}" y2="${cy(273).toFixed(1)}" stroke="currentColor" opacity=".18" stroke-dasharray="3 3"/>
    <line x1="${CV.x0}" y1="${cy(373).toFixed(1)}" x2="${CV.x1}" y2="${cy(373).toFixed(1)}" stroke="currentColor" opacity=".18" stroke-dasharray="3 3"/>
    <text x="${CV.x0 - 4}" y="${cy(273) + 3}" font-size="8" text-anchor="end" fill="currentColor" opacity=".7">273</text>
    <text x="${CV.x0 - 4}" y="${cy(373) + 3}" font-size="8" text-anchor="end" fill="currentColor" opacity=".7">373</text>
    <path id="lr-curve-path" d="${d}" fill="none" stroke="url(#lrg)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="0"/>
    <defs><linearGradient id="lrg" x1="0" x2="1"><stop offset="0" stop-color="#4aa3ff"/><stop offset=".5" stop-color="#7C5CFC"/><stop offset="1" stop-color="#ff6b4a"/></linearGradient></defs>
    ${lab(30, 262, 'جليد', '#2b7de0')}${lab(228, 285, 'جليد + ماء', '#0f9d8e')}${lab(605, 340, 'ماء', '#6b4ce0')}${lab(1943, 385, 'ماء + بخار', '#c97d00')}${lab(3190, 440, 'بخار', '#e0394b')}
    <text x="${(CV.x0 + CV.x1) / 2}" y="206" font-size="9" text-anchor="middle" fill="currentColor" opacity=".7">الطاقة المضافة إلى 1 g (J)</text>
    <text x="9" y="${(CV.y0 + CV.y1) / 2}" font-size="9" text-anchor="middle" fill="currentColor" opacity=".7" transform="rotate(-90 9 ${(CV.y0 + CV.y1) / 2})">درجة الحرارة (K)</text>
    ${interactive ? `<circle id="lr-dot" r="6" cx="${cx(0)}" cy="${cy(243)}" fill="#fff" stroke="#ff6b4a" stroke-width="3"/>` : ''}
  </svg>`;
}
function drawCurve(){
  const p = document.getElementById('lr-curve-path'), g = G();
  if(p && g && !reduced()) try{ g.fromTo(p, {strokeDashoffset: 1}, {strokeDashoffset: 0, duration: 1.3, ease: 'power2.inOut'}); }catch(_e){}
}
function moveDot(E){
  const d = document.getElementById('lr-dot'); if(!d) return;
  const T = curveT(E);
  d.setAttribute('cx', cx(E).toFixed(1)); d.setAttribute('cy', cy(T).toFixed(1));
  const r1 = document.getElementById('lr-cT'), r2 = document.getElementById('lr-cS'), r3 = document.getElementById('lr-cE');
  if(r1) r1.textContent = Math.round(T) + ' K';
  if(r2){ r2.textContent = curveState(E); r2.classList.toggle('flat', (E > 61.7 && E < 395.7) || (E > 813.7 && E < 3073)); }
  if(r3) r3.textContent = Math.round(E) + ' J';
}

function allLessons(){ const out = []; UNITS.forEach(u => u.lessons.forEach(l => out.push({unit: u, lesson: l}))); return out; }
const bossId = (u) => 'b' + u.id.slice(1);
function bossOf(u){
  if(!u.boss || !u.bank) return null;
  if(!u.__boss) u.__boss = {id: bossId(u), boss: true, num: 'إتقان', title: 'محطة الإتقان · ' + u.title, bossName: u.title, minutes: 15, objectives: [], vocab: [], segments: [], final: u.bank.slice()};
  return u.__boss;
}
function findLesson(id){
  const f = allLessons().find(x => x.lesson.id === id); if(f) return f.lesson;
  const u = UNITS.find(x => bossId(x) === id); return u ? bossOf(u) : null;
}
function unitOfLesson(id){
  const f = allLessons().find(x => x.lesson.id === id); if(f) return f.unit;
  return UNITS.find(x => bossId(x) === id) || null;
}

function stepsOf(lesson){
  if(lesson.boss) return [{id: 'intro', label: 'التحدي'}, {id: 'final', label: 'الاختبار'}, {id: 'bossend', label: 'النتيجة'}];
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
  await ensureLoaded();
  const lesson = findLesson(lessonId);
  const rec = Object.assign({}, LS.progress[lessonId] || blankRec(lesson), patch, {updatedAtMs: Date.now()});
  await saveRec(rec);
}

/* ---------- حفظ آمن للتقدم ----------
   1) لا كتابة قبل تحميل التقدم المحفوظ (كان يُكتب سجل فارغ فوق السجل الحقيقي).
   2) دمج مع المحفوظ مع الاحتفاظ بأفضل نتيجة وأبعد خطوة.
   3) إذا فشل الحفظ (انقطاع) يُحفظ في طابور على الجهاز ويُعاد تلقائيًا عند عودة الاتصال. */
function mergeBest(prev, next){
  if(!prev || prev.studentUid !== next.studentUid) return next;
  const r = Object.assign({}, prev, next);
  r.createdAtMs = prev.createdAtMs || next.createdAtMs;
  r.attempts = Math.max(prev.attempts || 0, next.attempts || 0);
  r.maxStep = Math.max(prev.maxStep || 0, next.maxStep || 0);
  r.gameScore = Math.max(prev.gameScore || 0, next.gameScore || 0);
  if(next.lessonId !== 'diag' && (prev.finalScore || 0) > (next.finalScore || 0)){
    r.finalScore = prev.finalScore; r.finalCorrect = prev.finalCorrect; r.finalTotal = prev.finalTotal; r.missed = prev.missed || [];
  }
  if((prev.checkTotal || 0) > (next.checkTotal || 0)){ r.checkCorrect = prev.checkCorrect; r.checkTotal = prev.checkTotal; }
  r.mastered = !!(prev.mastered || next.mastered);
  r.completed = !!(prev.completed || next.completed);
  r.completedAtMs = prev.completedAtMs || next.completedAtMs || 0;
  return r;
}
const qKey = (uid) => 'pu_lp_queue_' + uid;
function readQueue(uid){ try{ return JSON.parse(localStorage.getItem(qKey(uid)) || '{}') || {}; }catch(_e){ return {}; } }
function writeQueue(uid, q){ try{ if(Object.keys(q).length) localStorage.setItem(qKey(uid), JSON.stringify(q)); else localStorage.removeItem(qKey(uid)); }catch(_e){} }
async function saveRec(rec){
  const merged = mergeBest(LS.progress[rec.lessonId], rec);
  LS.progress[rec.lessonId] = merged;
  if(LS.guest || !merged.studentUid) return true;
  const id = merged.studentUid + '_' + merged.lessonId;
  if(!LS.loaded){ const q = readQueue(merged.studentUid); q[id] = merged; writeQueue(merged.studentUid, q); warnSave(); return false; }
  try{
    await D.fs.setDoc(D.fs.doc(D.db, 'learnProgress', id), merged);
    const q = readQueue(merged.studentUid); if(q[id]){ delete q[id]; writeQueue(merged.studentUid, q); }
    return true;
  }catch(err){
    const q = readQueue(merged.studentUid); q[id] = merged; writeQueue(merged.studentUid, q);
    warnSave();
    return false;
  }
}
function warnSave(){
  if(!LS.saveWarned){ LS.saveWarned = true; D.showToast('تعذّر حفظ تقدمك الآن. أكملي، وسيُحفظ تلقائيًا عند عودة الاتصال.'); }
}
let flushing = false;
async function flushQueue(){
  const p = D.getState().profile;
  if(flushing || LS.guest || !p || !p.uid || !LS.loaded) return;
  const q = readQueue(p.uid), ids = Object.keys(q);
  if(!ids.length) return;
  flushing = true;
  try{
    for(const id of ids){
      const rec = q[id];
      if(!rec || rec.studentUid !== p.uid) continue;
      const merged = mergeBest(LS.progress[rec.lessonId], rec);
      try{
        await D.fs.setDoc(D.fs.doc(D.db, 'learnProgress', id), merged);
        LS.progress[rec.lessonId] = merged;
        const cur = readQueue(p.uid); delete cur[id]; writeQueue(p.uid, cur);
      }catch(_e){ break; }
    }
  }finally{ flushing = false; LS.saveWarned = false; }
}
if(typeof window !== 'undefined') window.addEventListener('online', () => { flushQueue(); });

export function setGuest(on){ LS.guest = !!on; LS.progress = {}; LS.loaded = false; LS.loadedUid = null; loadingProgress = null; }
// يُستدعى عند تسجيل الخروج: لا يبقى تقدم طالبة سابقة على جهاز مشترك
export function resetForUser(){
  LS.progress = {}; LS.loaded = false; LS.loadedUid = null; LS.all = null; LS.saveWarned = false;
  loadingProgress = null;
}
let loadingProgress = null;
async function ensureLoaded(){
  if(LS.guest) return;
  const p = D.getState().profile;
  if(!p || !p.uid) return;
  if(LS.loaded && LS.loadedUid === p.uid) return;
  await loadProgress();
}
export function loadProgress(){
  if(LS.guest){ LS.progress = LS.progress || {}; return Promise.resolve(); }
  const p = D.getState().profile;
  if(!p || !p.uid) return Promise.resolve();
  const uid = p.uid;
  if(loadingProgress && loadingProgress.uid === uid) return loadingProgress.promise;
  if(LS.loadedUid && LS.loadedUid !== uid){ LS.progress = {}; LS.loaded = false; }
  const promise = (async () => {
    for(let i = 0; i < 3; i++){
      try{
        const snap = await D.fs.getDocs(D.fs.query(D.fs.collection(D.db, 'learnProgress'), D.fs.where('studentUid', '==', uid)));
        const local = LS.loadedUid === uid ? LS.progress : {};
        const fresh = {};
        snap.docs.forEach(d => { const r = d.data(); fresh[r.lessonId] = r; });
        // ما حُفظ محليًا ولم يصل للخادم بعد يُدمج مع المحفوظ
        Object.keys(local).forEach(k => { fresh[k] = mergeBest(fresh[k], local[k]); });
        LS.progress = fresh; LS.loaded = true; LS.loadedUid = uid;
        flushQueue();
        return;
      }catch(err){
        if(err && err.code === 'permission-denied') break;
        await new Promise(r => setTimeout(r, 700 * (i + 1)));
      }
    }
    /* نكمل بدون تقدم محفوظ؛ الحفظ يُؤجَّل في الطابور ولا يُكتب فوق شيء */
  })().finally(() => { if(loadingProgress && loadingProgress.promise === promise) loadingProgress = null; });
  loadingProgress = {uid, promise};
  return promise;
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
  else {
    setAccent('intro'); if(view === 'learnPath') themeFollow(true); depthFollow(true); animIn(LS.root, '.mp-hero,.mp-wh,.mp-st,.mp-soon,.lr-hero,.lr-unit-h,.lr-lesson,.lr-panel,.lr-soon');
    const b = LS.root.querySelector('.lr-hero .lr-bar>span'), gs = G();
    if(b && gs && !reduced()){ try{ const w = b.style.width; gs.fromTo(b, {width: '0%'}, {width: w, duration: .9, ease: 'power2.out', delay: .2}); }catch(_e){} }
  }
}

let TC = null;
function themeFollow(on){
  const m = document.querySelector('meta[name="theme-color"]');
  if(TC){ window.removeEventListener('scroll', TC.fn); if(TC.m && TC.orig) TC.m.setAttribute('content', TC.orig); TC = null; }
  if(!on || !m) return;
  const orig = m.getAttribute('content'); let raf = 0, cur = '';
  const fn = () => { if(raf) return; raf = requestAnimationFrame(() => {
    raf = 0; const ws = LS.root ? LS.root.querySelectorAll('.mp-world') : []; let c = orig;
    ws.forEach(w => { const r = w.getBoundingClientRect(); if(r.top <= 70 && r.bottom > 70) c = w.dataset.w1 || orig; });
    if(c !== cur){ cur = c; m.setAttribute('content', c); }
  }); };
  TC = {fn, m, orig}; window.addEventListener('scroll', fn, {passive: true}); fn();
}
function cleanup(){
  themeFollow(false); depthFollow(false);
  if(LS.fxTimer){ clearInterval(LS.fxTimer); LS.fxTimer = 0; }
  if(LS.sim){ cancelAnimationFrame(LS.sim.raf); LS.sim = null; }
  if(LS.game && LS.game.timer){ clearTimeout(LS.game.timer); }
  if(LS.game && LS.game.raf){ cancelAnimationFrame(LS.game.raf); }
  LS.esim = null; LS.csim = null;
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
const starsOf = (r) => (!r || !r.completed) ? 0 : (r.finalScore >= 95 ? 3 : r.finalScore >= 80 ? 2 : 1);
const starsHtml = (n) => `<span class="mp-stars" aria-label="${n} من 3 نجوم">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}" style="--d:${i * 90}ms">${art('star')}</i>`).join('')}</span>`;
function unitState(u){
  const ls = u.lessons, doneN = ls.filter(l => statusOf(l.id) === 'done').length;
  return {doneN, total: ls.length, bossOpen: doneN === ls.length, boss: LS.progress[bossId(u)] || null};
}
const MP_ROW = 150, MP_XR = 84, MP_XL = 16;
function mpNode(kind, label, state, stars, id, u){
  const face = state === 'locked' ? art('locked') : (kind === 'boss' ? bossArt(u) : artOf(id));
  const badge = kind === 'boss' ? '' : `<em class="mp-nb">${state === 'done' ? ic('check', 11) : esc(label)}</em>`;
  return `<div class="mp-node ${kind} ${state}">${face}${badge}</div>${kind === 'boss' ? '' : starsHtml(stars)}`;
}
const DECOR = ['ringed-planet', 'sparkles', 'comet', 'satellite', 'rocket', 'sparkles'];
function decorHtml(wi, H){
  const out = []; const n = Math.max(3, Math.round(H / 330));
  for(let i = 0; i < n; i++){
    const y = Math.round((i + .5) / n * H - 20), right = (i + wi) % 2 === 0, depth = [.18, .32, .5][i % 3], sz = [54, 34, 44][i % 3];
    out.push(`<i class="mp-dc" data-d="${depth}" style="top:${y}px;${right ? 'right' : 'left'}:${12 + (i % 3) * 14}px;width:${sz}px;height:${sz}px">${art(DECOR[(i + wi) % DECOR.length])}</i>`);
  }
  return out.join('');
}
/* مشهد ثلاثي الأبعاد: ميلان المحطات حسب بعدها عن منتصف الشاشة + حركة طبقات الخلفية */
let DF = null;
function depthFollow(on){
  if(DF){ window.removeEventListener('scroll', DF.fn); window.removeEventListener('resize', DF.fn); DF = null; }
  if(!on || reduced() || !LS.root) return;
  let raf = 0;
  // نقرأ كل الأبعاد أولًا ثم نكتب الأنماط دفعة واحدة (بدل قراءة/كتابة متناوبة
  // تُجبر المتصفح على إعادة التخطيط مع كل بطاقة)، ونحفظ قائمة العناصر مرة واحدة.
  let stations = null, decors = null, lastY = -1;
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 && /iPad|iPhone|Android/i.test(navigator.userAgent || '');
  const fn = () => { if(raf) return; raf = requestAnimationFrame(() => {
    raf = 0; if(!LS.root) return;
    if(window.scrollY === lastY && stations) return;
    lastY = window.scrollY;
    if(!stations || !stations.length || !stations[0].isConnected){
      stations = [...LS.root.querySelectorAll('.mp-st')];
      decors = [...LS.root.querySelectorAll('.mp-decor')].map(box => ({box, items: [...box.querySelectorAll('.mp-dc')]}));
    }
    const vh = window.innerHeight, mid = vh * .5;
    const stRects = stations.map(el => el.getBoundingClientRect());
    const dcRects = decors.map(d => d.box.getBoundingClientRect());
    stations.forEach((el, k) => {
      const r = stRects[k];
      if(r.bottom < -200 || r.top > vh + 200) return;
      const d = Math.max(-1.3, Math.min(1.3, ((r.top + r.height / 2) - mid) / vh * 2));
      if(!lowEnd) el.style.setProperty('--rx', (d * 17).toFixed(2) + 'deg');
      el.style.setProperty('--sc', (1 - Math.abs(d) * .07).toFixed(3));
      el.style.setProperty('--lift', ((1 - Math.min(1, Math.abs(d))) * 1).toFixed(3));
    });
    decors.forEach((d, k) => {
      const r = dcRects[k], off = (r.top + r.height / 2) - mid;
      if(r.bottom < -300 || r.top > vh + 300) return;
      d.items.forEach(i => i.style.transform = `translateY(${(-off * Number(i.dataset.d) * .35).toFixed(1)}px) rotate(${(off * .03).toFixed(1)}deg)`);
    });
  }); };
  DF = {fn}; window.addEventListener('scroll', fn, {passive: true}); window.addEventListener('resize', fn); fn();
}
function mpWorld(u, wi){
  const st = unitState(u), items = [];
  u.lessons.forEach((l, i) => {
    const r = LS.progress[l.id], prev = i > 0 ? u.lessons[i - 1] : null;
    const locked = !LS.progress.diag && !!prev && statusOf(prev.id) !== 'done', s = statusOf(l.id);
    items.push({kind: 'lesson', l, r, locked, state: locked ? 'locked' : s === 'done' ? 'done' : 'current'});
  });
  const br = st.boss;
  items.push({kind: 'boss', l: bossOf(u), r: br, locked: !st.bossOpen, state: !st.bossOpen ? 'locked' : (br && br.mastered ? 'done' : 'current')});
  const H = items.length * MP_ROW;
  const pts = items.map((_, i) => ({x: i % 2 === 0 ? MP_XR : MP_XL, y: i * MP_ROW + 58}));
  const seg = (i) => { const a = pts[i], b = pts[i + 1]; return `M${a.x} ${a.y}C${a.x} ${a.y + 70} ${b.x} ${b.y - 70} ${b.x} ${b.y}`; };
  let base = '', prog = '';
  for(let i = 0; i < pts.length - 1; i++){ base += seg(i); if(items[i].state === 'done') prog += seg(i); }
  const rows = items.map((it, i) => {
    const side = i % 2 === 0 ? 'r' : 'l', l = it.l, r = it.r;
    let card;
    if(it.kind === 'boss'){
      const stat = it.state === 'locked' ? 'أكملي دروس هذا الفصل لتفتحي محطة الإتقان' : (r && r.mastered ? 'أتقنتِ الفصل! أفضل نتيجة ' + r.finalScore + '%' : (r && r.completed ? 'أفضل نتيجة ' + r.finalScore + '% — الإتقان من 80%' : 'اختبار الفصل كاملًا · الإتقان من 80%'));
      card = `<div class="mp-card boss"><div class="mp-ct"><span class="mp-tag">محطة الإتقان</span>${esc(l.bossName)}</div><div class="mp-cm">${stat}</div>
        <button class="btn ${it.locked ? '' : 'btn-primary'} mp-go" data-l="open" data-id="${l.id}" ${it.locked ? 'disabled' : ''}>${it.locked ? 'مقفل' : (r && r.completed ? 'أعيدي المحاولة' : 'ابدئي محطة الإتقان')}</button></div>`;
    } else {
      const s = statusOf(l.id);
      const rec = diagRec() && diagRec().rec === l.id;
      const cta = it.locked ? 'مقفل' : s === 'done' ? 'راجعي المحطة' : s === 'progress' ? 'تابعي' : 'ابدئي المحطة';
      card = `<div class="mp-card${rec ? ' rec' : ''}"><div class="mp-ct">${rec ? '<span class="mp-tag">ابدئي من هنا</span>' : ''}${esc(l.title)}</div><div class="mp-cm">${l.minutes} دقيقة · لعبة · تقييم${r && r.completed ? ' · ' + r.finalScore + '%' : ''}</div>
        <button class="btn ${it.locked ? '' : 'btn-primary'} mp-go" data-l="open" data-id="${l.id}" ${it.locked ? 'disabled' : ''}>${cta}</button></div>`;
    }
    const stars = it.kind === 'boss' ? 0 : starsOf(r);
    return `<div class="mp-st ${side} ${it.state}${it.kind === 'boss' ? ' boss-row' : ''}" style="height:${MP_ROW}px"><div class="mp-nodebox">${mpNode(it.kind, it.kind === 'boss' ? '' : l.num, it.state, stars, l.id, u)}</div>${card}</div>`;
  }).join('');
  return `
  <section class="mp-world" data-w1="${u.theme[0]}" style="--w1:${u.theme[0]};--w2:${u.theme[1]}">
    <div class="mp-wh"><span class="mp-wic">${ic('therm', 22)}</span><div><div class="mp-wt">${esc(u.title)}</div><div class="mp-ws">${esc(u.sub)}</div></div><span class="mp-wchip">${st.doneN}/${st.total}</span></div>
    <div class="mp-track" style="height:${H}px">
      <div class="mp-decor" aria-hidden="true">${decorHtml(wi, H)}</div>
      <svg class="mp-path" viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="mp-base" d="${base}"/><path class="mp-prog" d="${prog}"/></svg>
      ${rows}
    </div>
  </section>`;
}
function viewPath(){
  const total = allLessons().length;
  const done = allLessons().filter(x => statusOf(x.lesson.id) === 'done').length;
  const stars = allLessons().reduce((a, x) => a + starsOf(LS.progress[x.lesson.id]), 0);
  const bosses = UNITS.filter(u => (LS.progress[bossId(u)] || {}).mastered).length;
  const pct = total ? Math.round(done / total * 100) : 0, C = 2 * Math.PI * 26;
  return `
  <div class="content-app lr mp v2">
    ${D.pageHead('مسار التعلم', 'مختبر الفيزياء: محطات وإتقان لكل فصل')}
    <div class="mp-hero">
      <svg class="mp-ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" class="bg"/><circle cx="32" cy="32" r="26" class="fg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct / 100)).toFixed(1)}"/></svg>
      <div class="mp-ringv"><b>${pct}%</b></div>
      <div class="mp-hero-t"><b>${done} من ${total} محطات</b><span>${stars} نجمة · ${bosses} فصل متقَن</span></div>
    </div>
    ${diagCardHtml()}
    ${UNITS.map((u, i) => mpWorld(u, i)).join('')}
    ${fxCardHtml()}
    <div class="mp-soon">${ic('lock', 16)}<span>عوالم جديدة قادمة قريبًا</span></div>
  </div>`;
}

/* ==================================================================
   الاختبار التشخيصي + المسار المخصص (يُحفظ في learnProgress باسم {uid}_diag)
   ================================================================== */
const DIAG_PER = 3;
const unitOfQ = (qid) => { const u = UNITS.find(x => (x.bank || []).some(q => q.id === qid)); return u ? u.id : null; };
function diagRec(){
  const r = LS.progress.diag; if(!r || !r.completed) return null;
  const miss = new Set(r.missed || []);
  const per = UNITS.map(u => {
    return {u, miss: (r.missed || []).filter(id => unitOfQ(id) === u.id).length};
  });
  const rows = per.map(p => {
    const t = DIAG_PER, c = t - p.miss, lvl = c >= 3 ? 'strong' : c === 2 ? 'mid' : 'weak';
    return {u: p.u, c, t, lvl};
  });
  const order = rows.slice().sort((a, b) => a.c - b.c);
  const weakest = order[0];
  const first = weakest.u.lessons[0];
  return {rows, order, rec: weakest.c >= 3 ? null : first.id, weakest, miss};
}
const LVL = {strong: 'قوية', mid: 'تحتاج مراجعة', weak: 'أولوية'};
function diagCardHtml(){
  const d = diagRec();
  if(!d){
    return `<div class="mp-diag"><div class="mp-dg-ic">${ic('target', 26)}</div><div class="mp-dg-t"><b>اختبار تشخيصي قصير</b><span>${UNITS.length * DIAG_PER} سؤالًا من الفصول كلها لنعرف أين نبدأ</span></div>
      <button class="btn btn-primary mp-go" data-l="diag-start">ابدئي الاختبار</button></div>`;
  }
  return `<div class="mp-diag done"><div class="mp-dg-t"><b>خطتك المخصصة</b><span>${d.rec ? 'نقترح البدء بـ «' + esc(findLesson(d.rec).title) + '»' : 'أداؤك قوي في كل الفصول'}</span></div>
    <div class="mp-dg-rows">${d.rows.map(r => `<div class="mp-dg-r ${r.lvl}" style="--w1:${r.u.theme[0]}"><i></i><span>${esc(r.u.title)}</span><em>${LVL[r.lvl]} · ${r.c}/${r.t}</em></div>`).join('')}</div>
    <button class="btn mp-go" data-l="diag-start">${ic('redo', 14)} أعيدي الاختبار</button></div>`;
}
function diagStart(){
  const list = [];
  UNITS.forEach(u => shuffle(u.bank || []).slice(0, DIAG_PER).forEach(q => list.push(q)));
  LS.dg = true; setAccent('final');
  LS.root.innerHTML = `<div class="content-app lr">${D.pageHead('الاختبار التشخيصي', 'يحدد لك نقطة البداية، بلا درجات')}<div id="lr-body"></div></div>`;
  LS.fin = {list, idx: 0, correct: 0, results: []};
  renderFinalQuestion();
}
async function diagFinish(){
  const f = LS.fin, p = (D.getState().profile) || {};
  const missed = f.results.filter(r => !r.ok).map(r => r.id);
  const prev = LS.progress.diag;
  const rec = {
    studentUid: p.uid, studentName: String(p.displayName || '').slice(0, 60), section: String(p.section || ''),
    unitId: 'diag', lessonId: 'diag', maxStep: 0, checkCorrect: 0, checkTotal: 0, gameScore: 0,
    finalScore: Math.round(f.correct / f.list.length * 100), finalCorrect: f.correct, finalTotal: f.list.length, missed,
    attempts: ((prev && prev.attempts) || 0) + 1, mastered: false, completed: true, completedAtMs: Date.now(),
    createdAtMs: (prev && prev.createdAtMs) || Date.now(), updatedAtMs: Date.now(),
  };
  await ensureLoaded();
  await saveRec(rec);
  LS.dg = false; LS.fin = null;
  const d = diagRec();
  document.getElementById('lr-body').innerHTML = `
  ${banner('final', 'نتيجتك التشخيصية', rec.finalCorrect + ' من ' + rec.finalTotal)}
  <div class="lr-panel"><h3 class="lr-h">مستواك في كل فصل</h3>
    <div class="mp-dg-rows">${d.rows.map(r => `<div class="mp-dg-r ${r.lvl}" style="--w1:${r.u.theme[0]}"><i></i><span>${esc(r.u.title)}</span><em>${LVL[r.lvl]} · ${r.c}/${r.t}</em></div>`).join('')}</div>
    <p class="lr-hint">${d.rec ? 'نقطة البداية المقترحة: <b>' + esc(findLesson(d.rec).title) + '</b>. وبعد الاختبار تُفتح لك كل المحطات لتتنقلي بينها بحرية.' : 'أداؤك قوي في كل الفصول. جرّبي محطات الإتقان مباشرة.'}</p>
    <p class="lr-hint">ترتيب المراجعة المقترح: ${d.order.filter(r => r.c < 3).map(r => esc(r.u.title)).join(' ← ') || '—'}</p></div>
  <div class="lr-two"><button class="btn lr-cta" data-l="diag-start">${ic('redo', 16)} أعيدي الاختبار</button>
  ${d.rec ? `<button class="btn btn-primary lr-cta" data-l="open" data-id="${d.rec}">ابدئي من هنا</button>` : ''}</div>
  <button class="btn lr-cta" data-l="diag-map">العودة للخريطة</button>`;
  animIn(document.getElementById('lr-body'), '.lr-banner,.lr-panel,.lr-two');
}
/* ==================================================================
   تدربي على الاختبار النهائي — محاكاة بنية الاختبار (32 اختيار + 12 صح/خطأ + مقاليان)
   تُفتح بعد إكمال كل المحطات ومحطات الإتقان. الأسئلة من بنك الاختبارات التحصيلية فقط.
   السجل يُحفظ في learnProgress باسم {uid}_final (نفس مخطط الحقول المسموح به في القواعد).
   ================================================================== */
const FX_NOSHUF = /جميع|كل ما|كلا|الإجابتان|لا شيء|لا شئ|ليس|معًا|معا/;
const FX_LRI = (s) => '⁦' + s + '⁩';
const fxKey = () => 'peerup_fx_' + (((D.getState().profile) || {}).uid || 'guest');
function fxProgress(){
  let done = 0, total = 0;
  UNITS.forEach(u => {
    u.lessons.forEach(l => { total++; if(statusOf(l.id) === 'done') done++; });
    if(u.boss && u.bank){ total++; if((LS.progress[bossId(u)] || {}).completed) done++; }
  });
  return {done, total, open: total > 0 && done >= total};
}
function fxCardHtml(){
  const p = fxProgress(), r = LS.progress.final;
  if(!p.open){
    return `<div class="fx-card lock"><div class="fx-ic">${ic('lock', 26)}</div><div class="fx-ct"><b>تدربي على الاختبار النهائي</b>
      <span>يُفتح بعد إكمال كل المحطات ومحطات الإتقان · ${p.done} من ${p.total}</span><div class="lr-bar"><span style="width:${Math.round(p.done / p.total * 100)}%"></span></div></div></div>`;
  }
  return `<div class="fx-card"><div class="fx-ic">${ic('target', 26)}</div><div class="fx-ct"><b>تدربي على الاختبار النهائي</b>
    <span>65 بندًا بنفس بنية الاختبار · ساعتان${r && r.completed ? ' · أفضل نتيجة ' + r.finalScore + '%' : ''}</span></div>
    <button class="btn btn-primary mp-go" data-l="fx-intro">ادخلي</button></div>`;
}
function fxDraft(){
  try{ const d = JSON.parse(localStorage.getItem(fxKey()) || 'null'); return d && Array.isArray(d.list) && d.start ? d : null; }catch(_e){ return null; }
}
function fxSave(){ const f = LS.fx; if(!f || f.done) return; try{ localStorage.setItem(fxKey(), JSON.stringify({start: f.start, list: f.list, ans: f.ans, idx: f.idx})); }catch(_e){} }
function fxClock(s){ const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); }

/* ---------- بناء المحاولة: ≈80% من بنود الاختبار نفسه + بنود إضافية من البنك، بترتيب جديد ---------- */
function fxMcqItem(q, ch){
  let idx = q.options.map((_, i) => i);
  if(!q.options.some(o => FX_NOSHUF.test(o))) idx = shuffle(idx);
  return {kind: 'mcq', id: q.id, ch, q: q.q, options: idx.map(i => q.options[i]), answer: idx.indexOf(q.answer), why: q.why};
}
function fxBuild(){
  const all = UNITS.flatMap(u => (u.bank || []).map(q => ({q, ch: Number(u.id.slice(1))})));
  const byId = new Map(all.map(x => [x.q.id, x]));
  const exIds = new Set(FX_MCQ), FLAG = new Set(['g6', 'r10', 'w15']);
  let extra = all.filter(x => !x.q.fig && !x.q.rawOptions && !x.q.letters && (x.q.type || 'mcq') === 'mcq' && !exIds.has(x.q.id) && !FLAG.has(x.q.id));
  const mcq = [];
  for(let ch = 1; ch <= UNITS.length; ch++){
    shuffle(FX_MCQ.filter(id => byId.has(id) && byId.get(id).ch === ch)).slice(FX_DROP).forEach(id => mcq.push(fxMcqItem(byId.get(id).q, ch)));
  }
  // بنود إضافية: واحد من كل فصل إن وُجد، ثم الباقي من أي فصل
  const add = [];
  for(let ch = 1; ch <= UNITS.length && add.length < FX_EXTRA; ch++){ const p = shuffle(extra.filter(x => x.ch === ch))[0]; if(p){ add.push(p); extra = extra.filter(x => x !== p); } }
  shuffle(extra).slice(0, FX_EXTRA - add.length).forEach(p => add.push(p));
  add.forEach(x => mcq.push(fxMcqItem(x.q, x.ch)));
  const K = [295, 300, 305, 310, 315, 320, 325, 330, 335][Math.floor(Math.random() * 9)];
  const C = [15, 20, 25, 30, 35, 40, 45, 50, 60][Math.floor(Math.random() * 9)];
  const essay = [
    {kind: 'num', id: 'xkep', ch: 1, q: 'يكون للكوكب أكبر سرعة عند النقطة رقم:', fig: FX_FIG.kepler, answer: 1, unit: '', hint: 'اكتبي رقم النقطة فقط.',
      why: 'النقطة 1 هي الأقرب إلى الشمس، وحسب قانون كبلر الثاني تكون سرعة الكوكب أكبر ما يمكن عندها.'},
    {kind: 'self', id: 'xfld', ch: 1, q: 'تمثل المتجهات في الشكل:', fig: FX_FIG.field, ph: 'اكتبي ماذا تمثل المتجهات',
      model: 'مجال الجاذبية الأرضي: متجهات شدة مجال الجاذبية، وتتجه جميعها نحو مركز الأرض، وتقل شدتها كلما ابتعدنا عنها.'},
    {kind: 'self', id: 'xcal', ch: 6, q: 'تمثل الصورة جهاز ……… ويُستخدم في ………', fig: FX_FIG.cal, ph: 'اكتبي اسم الجهاز واستخدامه',
      model: 'المسعر الحراري: يُستخدم لقياس كمية الحرارة المنتقلة وإيجاد الحرارة النوعية لمادة.'},
    {kind: 'self', id: 'xeng', ch: 6, q: 'تمثل الصورة جهاز:', fig: FX_FIG.engine, ph: 'اكتبي اسم الجهاز',
      model: 'المحرك الحراري (الآلة الحرارية): يحوّل جزءًا من الحرارة الممتصة من المستودع الساخن إلى شغل، ويطرد الباقي إلى المستودع البارد.'},
    {kind: 'num', id: 'xk', ch: 6, q: 'درجة الحرارة ' + FX_LRI(K + ' K') + ' تعادل بمقياس سلسيوس:', answer: K - 273, unit: '°C', why: 'T(°C) = T(K) − 273 ⇒ ' + FX_LRI(K + ' − 273 = ' + (K - 273) + ' °C')},
    {kind: 'num', id: 'xc', ch: 6, q: 'حوّلي درجة الحرارة ' + FX_LRI(C + ' °C') + ' إلى مقياس كلفن.', answer: C + 273, unit: 'K', why: 'T(K) = T(°C) + 273 ⇒ ' + FX_LRI(C + ' + 273 = ' + (C + 273) + ' K')},
    {kind: 'self', id: 'xinb', ch: 1, q: 'ما اسم الجهاز الموضح في الصورة، وفيم يُستخدم؟', fig: FX_FIG.inertia, ph: 'اكتبي اسم الجهاز واستخدامه',
      model: 'ميزان القصور الذاتي: يُستخدم لقياس الكتلة القصورية للجسم من زمن اهتزازه، دون الاعتماد على الجاذبية.'},
  ];
  return [...shuffle(mcq), ...essay];
}
function fxScore(it, a){
  a = a || {};
  if(it.kind === 'mcq') return a.pick === it.answer;
  if(it.kind === 'tf') return a.pick !== undefined && (a.pick === 1) === it.answer;
  if(it.kind === 'num'){ const v = normNum(a.num); return !isNaN(v) && Math.abs(v - it.answer) <= 0.5; }
  if(it.kind === 'self') return a.self === 1;
  return false;
}
const fxDone = (a) => !!a && (a.pick !== undefined || (a.num !== undefined && String(a.num).trim() !== '') || a.self !== undefined);

/* ---------- الصفحات ---------- */
function fxIntro(){
  if(!fxProgress().open){ D.showToast('يُفتح بعد إكمال كل المحطات ومحطات الإتقان.'); return; }
  const dr = fxDraft(), r = LS.progress.final;
  setAccent('final');
  const left = dr ? Math.max(0, FX_SECONDS - Math.floor((Date.now() - dr.start) / 1000)) : 0;
  LS.root.innerHTML = `<div class="content-app lr">${D.pageHead('تدربي على الاختبار النهائي', 'محاكاة قريبة من اختبار الفصل')}
    <div class="lr-panel"><h3 class="lr-h">قبل أن تبدئي</h3>
      <ul class="lr-list">
        <li>65 بندًا: 58 اختيارًا من متعدد، و7 أسئلة مقالية.</li>
        <li>بنود قريبة جدًا من الاختبار النهائي، وبترتيب مختلف في كل محاولة.</li>
        <li>الزمن ساعتان، وتنتهي المحاولة تلقائيًا. إن خرجتِ يستمر الوقت.</li>
        <li>لا يظهر الصواب إلا بعد إنهاء الاختبار.</li>
        <li>يظهر اسمك علامةً مائية على الأسئلة، ولا يجوز تصويرها أو مشاركتها.</li>
      </ul>
      ${r && r.completed ? `<div class="lr-chip ok">أفضل نتيجة: ${r.finalScore}%</div>` : ''}
    </div>
    ${dr ? `<div class="lr-panel fx-draft"><b>لديك محاولة غير مكتملة</b><span>${left > 0 ? 'المتبقي ' + fxClock(left) : 'انتهى وقتها'}</span>
      <button class="btn btn-primary lr-cta" data-l="fx-resume">${left > 0 ? 'تابعي المحاولة' : 'اعرضي النتيجة'}</button></div>` : ''}
    <button class="btn ${dr ? '' : 'btn-primary'} lr-cta" data-l="fx-start">${dr ? 'ابدئي محاولة جديدة' : 'ابدئي الاختبار'}</button>
    <button class="btn lr-cta" data-l="fx-exit">العودة للخريطة</button></div>`;
  animIn(LS.root, '.lr-panel');
}
function fxStart(){
  LS.fx = {list: fxBuild(), ans: {}, idx: 0, start: Date.now(), conf: false, done: false};
  fxSave(); fxShell();
}
function fxResume(){
  const d = fxDraft(); if(!d){ fxStart(); return; }
  LS.fx = {list: d.list, ans: d.ans || {}, idx: Math.min(d.idx || 0, d.list.length - 1), start: d.start, conf: false, done: false};
  if(Date.now() - d.start >= FX_SECONDS * 1000){ fxFinish(); return; }
  fxShell();
}
function fxWatermark(){
  const p = (D.getState().profile) || {};
  const label = String(p.displayName || 'PeerUp') + ' · ' + String(p.uid || '').slice(-4);
  const x = label.replace(/[&<>"']/g, '');
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='230' height='150'><text x='115' y='78' text-anchor='middle' transform='rotate(-24 115 75)' font-family='Tajawal,Arial,sans-serif' font-size='15' font-weight='700' fill='#7a6bb8' fill-opacity='.16'>${x}</text></svg>`;
  return `<div class="fx-wm" aria-hidden="true" style="background-image:url(&quot;data:image/svg+xml,${encodeURIComponent(svg)}&quot;)"></div>`;
}
function fxShell(){
  setAccent('final');
  LS.root.innerHTML = `<div class="content-app lr fx">
    ${fxWatermark()}
    <div class="fx-bar"><span class="fx-time" id="fx-time">${fxClock(FX_SECONDS)}</span><span id="fx-pos"></span><button class="fx-exit" data-l="fx-exit">خروج مؤقت</button></div>
    <div id="fx-main"></div></div>`;
  fxRenderQ();
  if(LS.fxTimer) clearInterval(LS.fxTimer);
  LS.fxTimer = setInterval(fxTick, 1000); fxTick();
}
function fxTick(){
  const f = LS.fx, el = document.getElementById('fx-time');
  if(!f || f.done || !el){ clearInterval(LS.fxTimer); LS.fxTimer = 0; return; }
  const left = Math.max(0, FX_SECONDS - Math.floor((Date.now() - f.start) / 1000));
  el.textContent = fxClock(left); el.classList.toggle('warn', left <= 600);
  if(left <= 0){ clearInterval(LS.fxTimer); LS.fxTimer = 0; D.showToast('انتهى الوقت. جارٍ احتساب نتيجتك.'); fxFinish(); }
}
function fxRenderQ(){
  const f = LS.fx, host = document.getElementById('fx-main'); if(!host) return;
  const n = f.list.length, it = f.list[f.idx], a = f.ans[f.idx] || {};
  const answered = f.list.filter((_, i) => fxDone(f.ans[i])).length;
  const pos = document.getElementById('fx-pos'); if(pos) pos.textContent = 'س ' + (f.idx + 1) + ' / ' + n + ' · أجبتِ ' + answered;
  if(f.conf){
    const rest = n - answered;
    host.innerHTML = `<div class="lr-panel"><h3 class="lr-h">إنهاء الاختبار؟</h3>
      <p class="lr-hint">${rest ? 'بقي ' + rest + ' بندًا بلا إجابة. ' : ''}بعد الإنهاء تظهر النتيجة والإجابات الصحيحة، ولا يمكن التعديل.</p></div>
      <div class="lr-two"><button class="btn lr-cta" data-l="fx-cancel">رجوع للأسئلة</button><button class="btn btn-primary lr-cta" data-l="fx-confirm">أنهي الاختبار</button></div>`;
    return;
  }
  const part = it.kind === 'mcq' ? 'اختيار من متعدد' : it.kind === 'tf' ? 'صح أو خطأ' : 'مقالي';
  let body = '';
  if(it.kind === 'mcq'){
    body = `<div class="lr-opts">${it.options.map((o, i) => `<button class="lr-opt ${a.pick === i ? 'sel' : ''}" data-l="fx-pick" data-i="${i}">${optHtml(o)}</button>`).join('')}</div>`;
  } else if(it.kind === 'tf'){
    body = `<div class="lr-opts two">${[[1, 'صح'], [0, 'خطأ']].map(([v, l]) => `<button class="lr-opt ${a.pick === v ? 'sel' : ''}" data-l="fx-pick" data-i="${v}">${l}</button>`).join('')}</div>`;
  } else if(it.kind === 'num'){
    body = `<div class="lr-numrow"><input type="text" inputmode="decimal" id="fx-num" class="lr-numinput" placeholder="الناتج" value="${esc(a.num || '')}" autocomplete="off"><span class="lr-uni">${esc(it.unit)}</span></div>
      <p class="lr-hint">${esc(it.hint || 'اكتبي الناتج النهائي فقط.')}</p>`;
  } else {
    body = `<textarea id="fx-txt" class="fx-txt" rows="3" placeholder="${esc(it.ph || 'اكتبي إجابتك')}">${esc(a.txt || '')}</textarea>
      ${a.shown ? `<div class="lr-fb good"><b>الإجابة النموذجية:</b> ${esc(it.model)}</div>
        <p class="lr-hint">قارني إجابتك بالنموذج وقيّمي نفسك بصدق:</p>
        <div class="lr-opts two"><button class="lr-opt ${a.self === 1 ? 'sel' : ''}" data-l="fx-self" data-v="1">إجابتي صحيحة</button><button class="lr-opt ${a.self === 0 ? 'sel' : ''}" data-l="fx-self" data-v="0">تحتاج مراجعة</button></div>`
      : `<button class="btn lr-cta" data-l="fx-reveal">اعرضي الإجابة النموذجية وقيّمي نفسك</button>`}`;
  }
  const last = f.idx === n - 1;
  host.innerHTML = `<div class="lr-panel">
      <div class="lr-fprog"><span>${part} · الفصل ${it.ch}</span><div class="lr-bar"><span style="width:${Math.round((f.idx + 1) / n * 100)}%"></span></div></div>
      <p class="lr-q">${esc(it.q)}</p>
      ${it.fig ? `<div class="lr-qfigwrap fx-fig">${it.fig}</div>` : ''}
      ${body}
    </div>
    <div class="lr-two"><button class="btn lr-cta" data-l="fx-prev" ${f.idx === 0 ? 'disabled' : ''}>السابق</button>
      ${last ? `<button class="btn btn-primary lr-cta" data-l="fx-finish">إنهاء الاختبار</button>` : `<button class="btn btn-primary lr-cta" data-l="fx-next">التالي</button>`}</div>
    <details class="fx-map"><summary>خريطة الأسئلة</summary>
      <div class="fx-grid">${f.list.map((_, i) => `<button class="fx-chip ${fxDone(f.ans[i]) ? 'on' : ''} ${i === f.idx ? 'cur' : ''}" data-l="fx-go" data-i="${i}">${i + 1}</button>`).join('')}</div>
      <button class="btn lr-cta" data-l="fx-finish">إنهاء الاختبار</button></details>`;
}
function fxSetAns(patch){ const f = LS.fx; if(!f || f.done) return; f.ans[f.idx] = Object.assign({}, f.ans[f.idx] || {}, patch); fxSave(); }
const fxCorrectText = (it) => it.kind === 'mcq' ? it.options[it.answer] : it.kind === 'tf' ? (it.answer ? 'صح' : 'خطأ') : it.kind === 'num' ? it.answer + ' ' + it.unit : it.model;
function fxYourText(it, a){
  a = a || {};
  if(it.kind === 'mcq') return a.pick === undefined ? 'لم تجيبي' : it.options[a.pick];
  if(it.kind === 'tf') return a.pick === undefined ? 'لم تجيبي' : (a.pick === 1 ? 'صح' : 'خطأ');
  if(it.kind === 'num') return String(a.num || '').trim() ? a.num + ' ' + it.unit : 'لم تجيبي';
  return a.self === 1 ? 'قيّمتِها صحيحة' : a.self === 0 ? 'قيّمتِها تحتاج مراجعة' : 'لم تقيّميها';
}
async function fxFinish(){
  const f = LS.fx; if(!f || f.done) return;
  f.done = true; clearInterval(LS.fxTimer); LS.fxTimer = 0;
  try{ localStorage.removeItem(fxKey()); }catch(_e){}
  const res = f.list.map((it, i) => ({it, a: f.ans[i], ok: fxScore(it, f.ans[i])}));
  const total = res.length, correct = res.filter(r => r.ok).length, score = Math.round(correct / total * 100);
  const missed = res.filter(r => !r.ok).map(r => r.it.id).slice(0, 30);
  const p = (D.getState().profile) || {}, prev = LS.progress.final || null;
  const better = !prev || score >= (prev.finalScore || 0);
  const rec = {
    studentUid: p.uid, studentName: String(p.displayName || '').slice(0, 60), section: String(p.section || ''),
    unitId: 'final', lessonId: 'final', maxStep: 0, checkCorrect: 0, checkTotal: 0, gameScore: 0,
    finalScore: better ? score : prev.finalScore, finalCorrect: better ? correct : prev.finalCorrect, finalTotal: better ? total : prev.finalTotal,
    missed: better ? missed : (prev.missed || []),
    attempts: ((prev && prev.attempts) || 0) + 1, mastered: false, completed: true, completedAtMs: Date.now(),
    createdAtMs: (prev && prev.createdAtMs) || Date.now(), updatedAtMs: Date.now(),
  };
  await ensureLoaded();
  await saveRec(rec);
  const used = Math.min(FX_SECONDS, Math.floor((Date.now() - f.start) / 1000));
  const rows = UNITS.map((u, i) => {
    const rs = res.filter(r => r.it.ch === i + 1), c = rs.filter(r => r.ok).length, t = rs.length;
    const pc = t ? c / t : 1, lvl = pc >= .8 ? 'strong' : pc >= .6 ? 'mid' : 'weak';
    return {u, c, t, lvl};
  }).filter(r => r.t);
  const wrong = res.filter(r => !r.ok);
  setAccent('final');
  LS.root.innerHTML = `<div class="content-app lr">${D.pageHead('نتيجة التدريب', 'تدربي على الاختبار النهائي')}
    <div class="lr-panel lr-result ${score >= 80 ? 'pass' : ''}">
      ${score >= 80 ? `<div class="lr-bigmedal">${ic('medal', 54)}</div>` : ''}
      <div class="lr-score" id="fx-sc">0%</div>
      <div>${correct} من ${total} بندًا صحيحًا · الزمن ${fxClock(used)}</div>
      ${prev && !better ? `<p class="lr-hint">أفضل نتيجة لك ${prev.finalScore}%.</p>` : ''}
    </div>
    <div class="lr-panel"><h3 class="lr-h">مستواك في كل فصل</h3>
      <div class="mp-dg-rows">${rows.map(r => `<div class="mp-dg-r ${r.lvl}" style="--w1:${r.u.theme[0]}"><i></i><span>${esc(r.u.title)}</span><em>${LVL[r.lvl]} · ${r.c}/${r.t}</em></div>`).join('')}</div>
      <p class="lr-hint">${rows.filter(r => r.lvl !== 'strong').length ? 'راجعي أولًا: ' + rows.filter(r => r.lvl !== 'strong').sort((x, y) => x.c / x.t - y.c / y.t).map(r => esc(r.u.title)).join(' ← ') : 'أداؤك قوي في كل الفصول.'}</p></div>
    ${wrong.length ? `<div class="lr-panel"><h3 class="lr-h">راجعي هذه البنود (${wrong.length})</h3>${wrong.map(r => `<div class="lr-review">
      <div class="lr-qbadge">الفصل ${r.it.ch}</div><p class="lr-q">${esc(r.it.q)}</p>
      <p class="fx-yours">إجابتك: <b>${r.it.kind === 'mcq' ? optHtml(fxYourText(r.it, r.a)) : esc(fxYourText(r.it, r.a))}</b></p>
      <div class="lr-fb good"><b>الصواب: ${r.it.kind === 'mcq' ? optHtml(fxCorrectText(r.it)) : esc(fxCorrectText(r.it))}</b>${r.it.why ? '<br>' + r.it.why : ''}</div></div>`).join('')}</div>` : '<div class="lr-panel"><p class="lr-hint">لا أخطاء. ممتاز!</p></div>'}
    <div class="lr-two"><button class="btn lr-cta" data-l="fx-start">${ic('redo', 16)} محاولة جديدة</button><button class="btn btn-primary lr-cta" data-l="fx-exit">العودة للخريطة</button></div></div>`;
  animIn(LS.root, '.lr-panel,.lr-two');
  countTo(document.getElementById('fx-sc'), score, '%');
  if(score >= 80) setTimeout(confetti, 250);
  window.scrollTo(0, 0);
}
function fxExit(){ clearInterval(LS.fxTimer); LS.fxTimer = 0; LS.root = null; LS.view = null; D.goPath(); }

/* ---------- محطة الإتقان (نهاية الفصل) ---------- */
function bossIntro(lesson){
  const rec = LS.progress[lesson.id];
  return `
  ${banner('final', 'محطة الإتقان', 'اختبار الفصل')}
  <div class="lr-panel mp-bossp">
    <div class="mp-bossic">${bossArt(UNITS.find(x => bossId(x) === lesson.id) || UNITS[0])}</div>
    <h3 class="lr-h">${esc(lesson.bossName)}</h3>
    <ul class="lr-list">
      <li>${lesson.final.length} سؤالًا من الاختبار التحصيلي للفصل، بترتيب جديد في كل محاولة.</li>
      <li>تُتقنين الفصل بنسبة ${PASS_SCORE}% فأكثر.</li>
      <li>لا يوجد وقت محدد، وتُحتسب أفضل نتيجة لك.</li>
    </ul>
    ${rec && rec.completed ? `<div class="lr-chip">أفضل نتيجة: ${rec.finalScore}%</div>` : ''}
  </div>
  <button class="btn btn-primary lr-cta" data-l="next">ابدئي</button>`;
}
function bossEnd(lesson){
  const rec = LS.progress[lesson.id] || {};
  const win = !!rec.mastered;
  return `
  ${banner('final', win ? 'أتقنتِ الفصل!' : 'قريبة من الإتقان', 'النتيجة')}
  <div class="lr-panel lr-result ${win ? 'pass' : ''}">
    <div class="lr-bigmedal">${win ? art('trophy') : ic('redo', 54)}</div>
    <div class="lr-score">${rec.finalScore || 0}%</div>
    <p class="lr-hint">${win ? 'أتقنتِ الفصل كاملًا. هذا وسام الفصل.' : 'الإتقان من ' + PASS_SCORE + '%. راجعي دروس هذا الفصل وأعيدي المحاولة.'}</p>
  </div>
  <div class="lr-two"><button class="btn lr-cta" data-l="retry">${ic('redo', 16)} حاولي مجددًا</button><button class="btn btn-primary lr-cta" data-l="finish">العودة للخريطة</button></div>`;
}

/* ---------- بطاقة «محطتك التالية» للشاشة الرئيسية ---------- */
export function progressLoaded(){ return LS.loaded; }
export function homeCardHtml(){
  let next = null, unit = null;
  for(const u of UNITS){
    for(let i = 0; i < u.lessons.length; i++){
      const l = u.lessons[i], prev = i > 0 ? u.lessons[i - 1] : null;
      if(statusOf(l.id) !== 'done' && !(prev && statusOf(prev.id) !== 'done')){ next = l; unit = u; break; }
    }
    if(next) break;
  }
  const C = 2 * Math.PI * 17;
  if(!next){
    const u = UNITS.find(x => !(LS.progress[bossId(x)] || {}).mastered);
    return `<button class="lab-resume" data-action="nav-learn"><span class="lab-ring lab-art">${u ? bossArt(u) : art('trophy')}</span>
      <span class="lab-rt"><small>${u ? 'محطة الإتقان تنتظرك' : 'أتممتِ كل المحطات'}</small><b>${u ? esc(u.title) : 'مسار التعلم'}</b></span><span class="chev">←</span></button>`;
  }
  const r = LS.progress[next.id], n = stepsOf(next).length - 1;
  const pct = r ? Math.round(clamp((r.maxStep || 0) / n, 0, 1) * 100) : 0;
  return `<button class="lab-resume" data-action="nav-learn-resume" data-id="${next.id}">
    <span class="lab-ring"><span class="lab-face">${artOf(next.id)}</span><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" class="bg"/><circle cx="20" cy="20" r="17" class="fg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct / 100)).toFixed(1)}"/></svg></span>
    <span class="lab-rt"><small>محطتك التالية · ${esc(unit.title)} · ${pct}%</small><b>${esc(next.title)}</b></span><span class="chev">←</span></button>`;
}

/* ==================================================================
   قشرة الدرس + شريط الخطوات
   ================================================================== */
function viewLessonShell(){
  const lesson = findLesson(LS.lessonId);
  return `
  <div class="content-app lr">
    ${D.pageHead(esc(lesson.title), (lesson.boss ? 'اختبار الفصل' : 'الدرس ' + esc(lesson.num)) + ' · ' + esc(unitOfLesson(lesson.id).title))}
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
  setAccent(step.id);
  if(step.id === 'intro') body.innerHTML = lesson.boss ? bossIntro(lesson) : stepIntro(lesson);
  else if(step.id === 'bossend') body.innerHTML = bossEnd(lesson);
  else if(step.id === 'explore'){ body.innerHTML = stepExplore(lesson); const k = lesson.explore.kind; if(k === 'curve') startCurve(); else if(k === 'energy') startEnergy(); else if(k === 'conserve') startConserve(); else if(k === 'kepler') startKepler(); else if(k === 'gravity') startGravity(); else if(k === 'rotation') startRotation(); else if(k === 'torque') startTorque(); else if(k === 'stability') startStability(); else if(k === 'impulse') startImpulse(); else if(k === 'recoil') startRecoil(); else if(k === 'work') startWork(); else if(k === 'machine') startMachine(); else startSim(); }
  else if(step.id === 'game'){ body.innerHTML = stepGameIntro(); }
  else if(step.id === 'final'){ startFinal(lesson); }
  else if(step.id === 'share') body.innerHTML = stepShare(lesson);
  else { const seg = lesson.segments.find(s => s.id === step.id); startSegment(seg); }
  if(step.id !== 'final' && !(LS.seg && LS.seg.phase === 'check')) animIn(body);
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
  ${banner('intro', lesson.title, 'الدرس ' + lesson.num)}
  <div class="lr-panel">
    <h3 class="lr-h">أهداف الدرس</h3>
    <ul class="lr-list">${lesson.objectives.map(o => `<li>${esc(o)}</li>`).join('')}</ul>
    <div class="lr-chips" style="margin-top:12px;">${lesson.vocab.map(v => `<span class="lr-chip">${esc(v)}</span>`).join('')}</div>
  </div>
  <div class="lr-panel lr-hook">
    <div class="lr-badge">توقّعي أولًا</div>
    <p class="lr-q">${esc(h.q)}</p>
    ${h.fig ? `<div class="lr-qfigwrap">${h.fig}</div>` : ''}
    <div class="lr-opts">
      ${h.options.map((o, i) => `<button class="lr-opt ${h.raw ? 'lr-gopt ' : ''}${LS.hook === i ? 'sel' : ''}" data-l="hook" data-i="${i}">${h.raw ? o : optHtml(o)}</button>`).join('')}
    </div>
    <p class="lr-hint">لا توجد درجة على هذا السؤال؛ سنعود إليه بعد الجزء الأول.</p>
  </div>
  <button class="btn btn-primary lr-cta" data-l="next" ${LS.hook === null ? 'disabled' : ''}>ابدئي الاستكشاف</button>`;
}

/* ---------- الخطوة 2: استكشاف (محاكاة جزيئات) ---------- */
function stepExplore(lesson){
  const ex = lesson.explore;
  if(ex.kind === 'energy') return exploreEnergyHtml(ex);
  if(ex.kind === 'conserve') return exploreConserveHtml(ex);
  if(ex.kind === 'kepler') return exploreKeplerHtml(ex);
  if(ex.kind === 'gravity') return exploreGravityHtml(ex);
  if(ex.kind === 'rotation') return exploreRotationHtml(ex);
  if(ex.kind === 'torque') return exploreTorqueHtml(ex);
  if(ex.kind === 'stability') return exploreStabilityHtml(ex);
  if(ex.kind === 'impulse') return exploreImpulseHtml(ex);
  if(ex.kind === 'work') return exploreWorkHtml(ex);
  if(ex.kind === 'machine') return exploreMachineHtml(ex);
  if(ex.kind === 'recoil') return exploreRecoilHtml(ex);
  const ready = LS.simTouched.t && LS.simTouched.m;
  if(ex.kind === 'curve'){
    LS.simTouched.m = true;
    return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
  <div class="lr-panel"><h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
  <div class="lr-sim">
    ${curveSvg(true)}
    <div class="lr-readout"><div><small>الطاقة</small><b id="lr-cE">0 J</b></div><div><small>درجة الحرارة</small><b id="lr-cT">243 K</b></div><div class="wide"><small>الحالة</small><b id="lr-cS">جليد يسخن</b></div></div>
    <div class="lr-sim-ctl"><label for="lr-E">الطاقة المضافة</label><input type="range" id="lr-E" min="0" max="3300" step="5" value="0"></div>
  </div>
  <div class="lr-note" id="lr-take"></div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" disabled>انتقلي إلى الشرح</button>`;
  }
  return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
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
function startCurve(){
  drawCurve(); moveDot(0);
  LS.curveMax = 0;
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
    const sIdx = lesson.segments.indexOf(seg) + 1;
    body.innerHTML = `
    ${banner(seg.id, seg.title, 'الجزء ' + sIdx + ' من ' + lesson.segments.length)}
    <div class="lr-panel">
      <div class="lr-ref">${esc(seg.ref)}</div>
      ${seg.figure === 'curve' ? `<div class="lr-figure">${curveSvg(false)}</div>` : ''}
      ${seg.cards.map(c => `<div class="lr-fact">${c}</div>`).join('')}
      ${seg.table ? `<div class="lr-tablewrap"><div class="lr-sub">${esc(seg.table.title)}</div><table class="lr-table2"><thead><tr>${seg.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${seg.table.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      ${seg.example ? `
      <div class="lr-example">
        <div class="lr-badge">${esc(seg.example.title)}</div>
        <p>${seg.example.text}</p>
        <div class="lr-calc">${seg.example.steps.map(s => `<div>${s}</div>`).join('')}</div>
        <p class="lr-hint">${seg.example.note}</p>
      </div>` : ''}
    </div>
    <button class="btn btn-primary lr-cta" data-l="seg-check">اختبري فهمك (${seg.checks.length} أسئلة)</button>`;
    if(seg.figure === 'curve') drawCurve();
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
    animIn(body, '.lr-panel');
    return;
  }
  // phase: done
  const total = seg.checks.length;
  const reveal = (seg.id === 's1' && LS.hook !== null)
    ? `<div class="lr-note show"><b>عودة لتوقّعك:</b> ${LS.hook === findLesson(LS.lessonId).hook.best ? 'أصبتِ! ' : 'لا بأس. '}${findLesson(LS.lessonId).hook.reveal}</div>` : '';
  body.innerHTML = `
  <div class="lr-panel lr-result">
    <div class="lr-score" id="lr-sc">${LS.seg.correct} / ${total}</div>
    <div>إجابات صحيحة في أسئلة التحقق</div>
  </div>
  ${reveal}
  <button class="btn btn-primary lr-cta" data-l="seg-next">${LS.stepIdx >= stepsOf(lesson).length - 1 ? 'إنهاء' : 'الجزء التالي'}</button>`;
  animIn(body, '.lr-panel,.lr-note,.lr-cta');
  if(LS.seg.correct === total) pulseEl(document.getElementById('lr-sc'));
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
      const LET = ['أ', 'ب', 'ج', 'د'];
      return `<button class="lr-opt ${q.rawOptions ? 'lr-gopt' : ''} ${cls}" data-l="pick" data-i="${i}" ${dis}>${q.letters ? `<b class="lr-let">${LET[i]}</b>` : ''}${q.rawOptions ? o : optHtml(o)}</button>`;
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
    ${q.fig ? `<div class="lr-qfigwrap">${q.fig}</div>` : ''}
    ${qBody(st)}
    ${st.answered ? `<div class="lr-fb ${st.ok ? 'good' : 'bad'}"><b>${st.ok ? 'أحسنتِ!' : 'ليست هذه الإجابة.'}</b> ${q.type === 'num' && !st.ok ? 'الإجابة الصحيحة: ' + esc(String(q.answer)) + ' ' + esc(q.unit) + '. ' : ''}${q.why}</div>
      <button class="btn btn-primary lr-cta" data-l="qnext">${isLastQuestion() ? 'متابعة' : 'السؤال التالي'}</button>` : ''}`;
  if(!st.shown){ st.shown = true; const g = G(); if(g && !reduced()) try{ g.fromTo(host.querySelectorAll('.lr-opt,.lr-mopt,.lr-numrow'), {y: 10, opacity: 0}, {y: 0, opacity: 1, duration: .3, stagger: .04, ease: 'power2.out', clearProps: 'transform,opacity'}); }catch(_e){} }
  if(st.answered && !st.fbShown){
    st.fbShown = true;
    popEl(host.querySelector('.lr-fb'));
    if(st.ok) pulseEl(host.querySelector('.lr-opt.right,.lr-ostep.right,.lr-mopt.right'));
    else shakeEl(host.querySelector('.lr-opt.wrong,.lr-ostep.wrong,.lr-mopt.wrong,.lr-numrow'));
  }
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
    else if(LS.dg) await diagFinish();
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
  setAccent('final');
  LS.fin = {list: lesson.boss ? shuffle(lesson.final) : lesson.final, idx: 0, correct: 0, results: []};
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
  ${banner('final', d.passedNow ? 'نتيجة رائعة' : 'نتيجة التقييم', 'الخطوة ' + (LS.stepIdx + 1))}
  <div class="lr-panel lr-result ${d.passedNow ? 'pass' : ''}">
    ${d.passedNow ? `<div class="lr-bigmedal">${ic('medal', 54)}</div><div class="lr-pass">وسام الإتقان</div>` : ''}
    <div class="lr-score" id="lr-sc">0%</div>
    <div>${f.correct} من ${f.list.length} إجابات صحيحة</div>
    <p class="lr-hint">${d.passedNow ? 'عمل رائع! أتقنتِ الدرس.' : `الإتقان يبدأ من ${PASS_SCORE}%. راجعي النقاط أدناه وأعيدي المحاولة؛ تُحتسب أفضل نتيجة.`}</p>
  </div>
  ${miss.length ? `<div class="lr-panel"><h3 class="lr-h">راجعي هذه النقاط</h3>${miss.map(q => `<div class="lr-review"><div class="lr-qbadge">${esc(q.badge || '')}</div><p class="lr-q">${esc(q.q)}</p><div class="lr-fb good">${q.why}</div></div>`).join('')}</div>` : ''}
  <div class="lr-two">
    <button class="btn lr-cta" data-l="retry">${ic('redo', 16)} أعيدي التقييم</button>
    <button class="btn btn-primary lr-cta" data-l="next">متابعة</button>
  </div>`;
  animIn(document.getElementById('lr-body'), '.lr-banner,.lr-panel,.lr-two');
  countTo(document.getElementById('lr-sc'), d.score, '%');
  if(d.passedNow) setTimeout(confetti, 250);
}

/* ---------- الخطوة الأخيرة: شاركي بطريقتك ---------- */
function stepShare(lesson){
  return `
  ${banner('share', 'اشرحيها بطريقتك', 'الخطوة الأخيرة')}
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

function gameOf(){ return findLesson(LS.lessonId).game || {type: 'direct', title: 'وجّهي الطاقة'}; }
function stepGameIntro(){
  if(gameOf().type === 'catch') return catchIntro();
  if(gameOf().type === 'balance') return balanceIntro();
  if(gameOf().type === 'slide') return slideIntro();
  const r = (LS.progress[LS.lessonId] || {}).gameScore || 0;
  if(gameOf().type === 'melt'){
    return `
  <div class="lg lm lg-intro">
    <div class="lg-title">${ic('flame', 26)}<span>${esc(gameOf().title)}</span></div>
    <p>مصهر مختبر يعمل بدقة! لديكِ مادة وكتلتها وحرارتها الكامنة. احسبي <b>Q = m H</b> ثم اضبطي منزلق الطاقة على القيمة التي تنهي الانصهار (أو التبخر) تمامًا، ثم شغّلي المصهر.</p>
    <ul class="lg-rules"><li>10 جولات، لكل جولة حتى 10 نقاط.</li><li>خطأ حتى 3% = 10 نقاط، وحتى 10% = 5 نقاط.</li><li>إن نقصت الطاقة لم تنتهِ العملية، وإن زادت ارتفعت الحرارة بعد التحول.</li></ul>
    ${r ? `<div class="lr-chip">أفضل نتيجة لك: ${r}/100</div>` : ''}
    <button class="btn btn-primary lr-cta" data-l="game-start">ابدئي التشغيل</button>
  </div>`;
  }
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
  if(gameOf().type === 'catch'){ startCatch(); return; }
  if(gameOf().type === 'balance'){ startBalance(); return; }
  if(gameOf().type === 'slide'){ startSlide(); return; }
  if(gameOf().type === 'melt'){ LS.game = {type: 'melt', i: 0, score: 0, correct: 0, locked: false, timer: 0}; renderMelt(); return; }
  LS.game = {i: 0, score: 0, correct: 0, combo: 0, locked: false, timer: 0};
  renderRound();
}

/* ---------- لعبة «اضبطي المصهر» (الدرس 6-2): هوية الفرن الحراري ---------- */
const SUP = {'-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹'};
function sci(v){
  const e = Math.floor(Math.log10(v)), m = v / Math.pow(10, e);
  return String(Number(m.toFixed(2))) + '×10' + String(e).split('').map(c => SUP[c]).join('');
}
const kJ = (j) => (j / 1000).toFixed(j >= 1e5 ? 0 : 1).replace(/\.0$/, '');
function meltRound(){ return gameOf().rounds[LS.game.i]; }
function crucibleSvg(r){
  const c = r.proc === 'fuse' ? ['#9fd8ff', '#ff9d4d'] : ['#4aa3ff', 'rgba(255,255,255,.6)'];
  return `<svg class="lm-svg" viewBox="0 0 200 170" aria-hidden="true">
    <defs><clipPath id="lm-clip"><path d="M40 34h120l-12 84a16 16 0 0 1-16 14H68a16 16 0 0 1-16-14L40 34Z"/></clipPath>
      <linearGradient id="lm-fl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff5c1a"/><stop offset="1" stop-color="#ffd166"/></linearGradient></defs>
    <path class="lm-flame" d="M70 168c-8-10 2-18-2-28 10 4 12 12 12 16 4-8 4-14 2-22 12 8 14 22 8 34Z" fill="url(#lm-fl)"/>
    <path class="lm-flame f2" d="M112 168c-6-9 2-15-1-24 8 3 10 10 9 14 3-6 3-10 2-16 9 7 10 18 5 26Z" fill="url(#lm-fl)"/>
    <g clip-path="url(#lm-clip)"><rect x="30" y="34" width="140" height="100" fill="rgba(255,255,255,.06)"/>
      <rect id="lm-liq" x="30" y="132" width="140" height="0" fill="${c[1]}"/><rect id="lm-sol" x="30" y="40" width="140" height="92" fill="${c[0]}"/></g>
    <path d="M40 34h120l-12 84a16 16 0 0 1-16 14H68a16 16 0 0 1-16-14L40 34Z" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="3"/>
    <text id="lm-temp" x="100" y="22" text-anchor="middle" font-size="13" font-weight="800" fill="#ffd166" style="direction:ltr;unicode-bidi:plaintext">${r.proc === 'fuse' ? '273 K' : '373 K'}</text></svg>`;
}
function renderMelt(){
  const g = LS.game, r = meltRound(), target = r.mass * r.H, max = target * 2, step = target / 100;
  g.target = target; g.step = step; g.Q = 0; g.locked = false; g.ran = false;
  const procName = r.proc === 'fuse' ? 'انصهار' : 'تبخر', Hn = r.proc === 'fuse' ? 'H<sub>f</sub>' : 'H<sub>v</sub>';
  document.getElementById('lr-body').innerHTML = `
  <div class="lg lm">
    <div class="lg-top"><span>الجولة <bdi dir="ltr">${g.i + 1}/${gameOf().rounds.length}</bdi></span><span>${g.score} نقطة</span></div>
    ${crucibleSvg(r)}
    <div class="lm-info"><b>${esc(r.mat)}</b> · الكتلة <b>${String(r.mass).replace('.', '٫')} kg</b> · ${procName} عند درجة ثابتة<br><bdi dir="ltr">${Hn} = <b>${sci(r.H)} J/kg</b></bdi></div>
    <div class="lm-q">كم كيلوجول تلزم لإنهاء ${procName} المادة كلها بالضبط؟</div>
    <div class="lm-read"><b id="lm-val">0</b><small>kJ</small></div>
    <div class="lm-ctl"><button class="lm-step" data-l="m-fine" data-d="-1" aria-label="أنقصي">−</button>
      <input type="range" id="lr-M" min="0" max="${max}" step="${step}" value="0"><button class="lm-step" data-l="m-fine" data-d="1" aria-label="زيدي">+</button></div>
    <button class="btn btn-primary lr-cta" data-l="m-run">شغّلي المصهر</button>
    <div class="lg-msg" id="lg-msg"></div>
  </div>`;
  animIn(document.getElementById('lr-body'), '.lm-info,.lm-q,.lm-read,.lm-ctl,.lr-cta');
}
function setMeltQ(q){
  const g = LS.game; if(!g || g.locked) return;
  g.Q = Math.max(0, Math.min(g.target * 2, q));
  const inp = document.getElementById('lr-M'); if(inp) inp.value = g.Q;
  const v = document.getElementById('lm-val'); if(v) v.textContent = kJ(g.Q);
}
function runMelt(){
  const g = LS.game; if(!g || g.locked) return;
  g.locked = true;
  const r = meltRound(), p = Math.min(1, g.Q / g.target), over = g.Q > g.target;
  const sol = document.getElementById('lm-sol'), liq = document.getElementById('lm-liq'), tmp = document.getElementById('lm-temp');
  const paint = (k) => {
    const tot = 92 * 0.95, hl = tot * k, hs = tot - hl;
    liq.setAttribute('y', 132 - hl); liq.setAttribute('height', hl);
    sol.setAttribute('y', 132 - hl - hs); sol.setAttribute('height', hs);
  };
  const done = () => {
    if(over && tmp){ tmp.textContent = 'الحرارة ترتفع ↑'; tmp.setAttribute('fill', '#ff5c6c'); }
    const err = Math.abs(g.Q - g.target) / g.target;
    const pts = err <= .03 ? 10 : err <= .1 ? 5 : 0;
    g.score += pts; if(pts) g.correct++;
    const calc = `Q = m H = ${String(r.mass).replace('.', '٫')} × ${sci(r.H)} = <b dir="ltr">${sci(g.target)} J</b> ≈ ${kJ(g.target)} kJ`;
    const msg = document.getElementById('lg-msg');
    const head = pts === 10 ? 'ضبط دقيق!' : pts === 5 ? 'قريب جدًا.' : (over ? 'زادت الطاقة كثيرًا.' : 'لم تكتمل العملية.');
    const note = pts === 10 ? '' : (over ? 'تحوّلت المادة كلها وارتفعت الحرارة بعد ذلك.' : 'بقي جزء من المادة دون تحوّل (' + Math.round((1 - p) * 100) + '%).');
    msg.className = 'lg-msg ' + (pts ? 'good' : 'bad');
    msg.innerHTML = `<b>${head}</b> ${note}<br>${calc}<br>+${pts} نقطة
      <button class="btn btn-primary lr-cta" data-l="m-next">${g.i >= gameOf().rounds.length - 1 ? 'عرض النتيجة' : 'الجولة التالية'}</button>`;
    popEl(msg);
  };
  const gs = G();
  let animated = false;
  if(gs && !reduced()){ try{ const o = {k: 0}; gs.to(o, {k: p, duration: 1.4, ease: 'power1.inOut', onUpdate: () => paint(o.k), onComplete: done}); animated = true; }catch(_e){} }
  if(!animated){ paint(p); done(); }
}
async function meltNext(){
  const g = LS.game;
  if(g.i < gameOf().rounds.length - 1){ g.i++; renderMelt(); return; }
  const prev = (LS.progress[LS.lessonId] || {}).gameScore || 0;
  await persist(LS.lessonId, {gameScore: Math.max(prev, g.score)});
  const stars = g.score >= 90 ? 3 : g.score >= 60 ? 2 : g.score >= 30 ? 1 : 0;
  document.getElementById('lr-body').innerHTML = `
  <div class="lg lm lg-intro">
    <div class="lg-title">${ic('flame', 26)}<span>انتهى التشغيل</span></div>
    <div class="lg-stars">${[0, 1, 2].map(i => `<span class="${i < stars ? 'on' : ''}">${ic('star', 34)}</span>`).join('')}</div>
    <div class="lg-final"><span id="lg-fs">0</span><small>/100</small></div>
    <p>${g.correct} جولات دقيقة من ${gameOf().rounds.length}. تذكري: Q = m H، والتبخر يحتاج طاقة أكبر بكثير من الانصهار.</p>
    <div class="lr-two"><button class="btn lr-cta" data-l="game-start">${ic('redo', 16)} العبي مجددًا</button><button class="btn btn-primary lr-cta" data-l="next">متابعة</button></div>
  </div>`;
  countTo(document.getElementById('lg-fs'), g.score, '');
  if(g.score >= 80) setTimeout(confetti, 200);
}
function renderRound(){
  const g = LS.game, r = GAME_ROUNDS[g.i];
  g.locked = false;
  document.getElementById('lr-body').innerHTML = `
  <div class="lg">
    <div class="lg-top"><span>الجولة <bdi dir="ltr">${g.i + 1}/${GAME_ROUNDS.length}</bdi></span><span>${g.score} نقطة</span>${g.combo >= 2 ? `<span class="lg-combo">سلسلة ×${g.combo}</span>` : ''}</div>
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
/* ==================================================================
   لوحة المعلمة: خريطة حرارية + بطاقات الشعب + أكثر الأسئلة خطأً + طالبات يحتجن دعمًا
   ================================================================== */
const SEC_LABEL = {'1': 'ثاني ١', '2': 'ثاني ٢', '3': 'ثاني ٣', '': 'بدون شعبة'};
function tCols(){
  const cols = [];
  UNITS.forEach(u => {
    u.lessons.forEach(l => cols.push({id: l.id, short: l.num, title: l.num + ' · ' + l.title, theme: u.theme[0], unit: u}));
    const bs = bossOf(u); if(bs) cols.push({id: bs.id, short: 'إتقان', title: 'محطة الإتقان · ' + u.title, theme: u.theme[1], boss: true, unit: u});
  });
  cols.unshift({id: 'diag', short: 'تشخيص', title: 'الاختبار التشخيصي', theme: '#64748b', diag: true});
  cols.push({id: 'final', short: 'نهائي', title: 'التدريب على الاختبار النهائي', theme: '#0F7B5F'});
  return cols;
}
function qLookup(id){ for(const u of UNITS){ const q = (u.bank || []).find(x => x.id === id); if(q) return {q, unit: u}; } return null; }
const plain = (t) => String(t || '').replace(/<[^>]+>/g, '');
function cellClass(r){
  if(!r) return 'none';
  if(!r.completed) return 'prog';
  const sc = r.finalScore || 0;
  return sc >= 80 ? 'a' : sc >= 70 ? 'b' : sc >= 50 ? 'c' : 'd';
}
function tFilter(){
  const f = LS.tsec || 'all';
  return (LS.all || []).filter(r => f === 'all' || String(r.section || '') === (f === 'none' ? '' : f));
}
function viewTeacher(){
  const all = LS.all || [], rows = tFilter(), cols = tCols();
  const f = LS.tsec || 'all';
  // طالبات (فريدة بالـ uid)
  const stu = new Map();
  rows.forEach(r => { if(!stu.has(r.studentUid)) stu.set(r.studentUid, {uid: r.studentUid, name: r.studentName || 'طالبة', section: String(r.section || ''), by: {}}); stu.get(r.studentUid).by[r.lessonId] = r; });
  const list = [...stu.values()].sort((x, y) => x.name.localeCompare(y.name, 'ar'));
  // بطاقات الشعب
  const secs = ['1', '2', '3', ''];
  const lessonIds = new Set(allLessons().map(x => x.lesson.id));
  const secCard = (sec) => {
    const rs = all.filter(r => String(r.section || '') === sec);
    const ss = new Set(rs.map(r => r.studentUid));
    const lrs = rs.filter(r => lessonIds.has(r.lessonId));
    const done = lrs.filter(r => r.completed), mast = lrs.filter(r => r.mastered);
    const avg = done.length ? Math.round(done.reduce((a, r) => a + (r.finalScore || 0), 0) / done.length) : 0;
    const per = {};
    done.forEach(r => { (per[r.lessonId] = per[r.lessonId] || []).push(r.finalScore || 0); });
    const weak = Object.entries(per).map(([id, a]) => [id, a.reduce((x, y) => x + y, 0) / a.length]).sort((x, y) => x[1] - y[1])[0];
    const wl = weak && findLesson(weak[0]);
    const on = f === (sec === '' ? 'none' : sec);
    return `<button class="tsc ${on ? 'on' : ''}" data-l="tsec" data-v="${sec === '' ? 'none' : sec}">
      <b>${SEC_LABEL[sec]}</b>
      <div class="tsc-n"><i>${ss.size}</i><span>طالبة بدأت</span></div>
      <div class="tsc-r"><span>محطات مكتملة</span><em>${done.length}</em></div>
      <div class="tsc-r"><span>أتقنّ</span><em>${mast.length}</em></div>
      <div class="tsc-r"><span>متوسط النتيجة</span><em>${avg}%</em></div>
      ${wl ? `<div class="tsc-w">الأضعف: ${esc(wl.num)} (${Math.round(weak[1])}%)</div>` : ''}
    </button>`;
  };
  // أكثر الأسئلة خطأً
  const miss = {};
  rows.forEach(r => { if(r.lessonId === 'diag' || r.completed || r.finalTotal) (r.missed || []).forEach(id => { miss[id] = (miss[id] || 0) + 1; }); });
  const hard = Object.entries(miss).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([id, n]) => ({n, ...qLookup(id)})).filter(h => h.q);
  // طالبات يحتجن دعمًا
  const need = list.map(s => {
    const rs = Object.values(s.by).filter(r => r.lessonId !== 'diag' && r.lessonId !== 'final');
    const dn = rs.filter(r => r.completed);
    const low = dn.filter(r => (r.finalScore || 0) < 60).length;
    const stuck = rs.filter(r => (r.attempts || 0) >= 2 && !r.mastered).length;
    const avg = dn.length ? Math.round(dn.reduce((a, r) => a + (r.finalScore || 0), 0) / dn.length) : null;
    const reasons = [];
    if(low) reasons.push(low + ' محطة بأقل من ٦٠٪');
    if(stuck) reasons.push(stuck + ' محطة أعادتها دون إتقان');
    return {s, reasons, avg};
  }).filter(x => x.reasons.length).sort((x, y) => y.reasons.length - x.reasons.length).slice(0, 8);
  const sel = LS.tcell && stu.get(LS.tcell.uid) ? LS.tcell : null;
  return `
  <div class="content-app lr">
    ${D.pageHead('لوحة تقدم مسار التعلم', stu.size + ' طالبة · ' + rows.length + ' سجل')}
    <div class="tchips">
      ${[['all', 'الكل'], ['1', 'ثاني ١'], ['2', 'ثاني ٢'], ['3', 'ثاني ٣'], ['none', 'بدون شعبة']].map(([v, t]) => `<button class="tchip ${f === v ? 'on' : ''}" data-l="tsec" data-v="${v}">${t}</button>`).join('')}
    </div>
    <div class="lr-panel"><h3 class="lr-h">الخريطة الحرارية</h3>
      <div class="tleg"><i class="a"></i>٨٠٪+ <i class="b"></i>٧٠–٧٩ <i class="c"></i>٥٠–٦٩ <i class="d"></i>أقل من ٥٠ <i class="prog"></i>قيد التقدم <i class="none"></i>لم تبدأ</div>
      ${list.length ? `<div class="thm"><table>
        <thead><tr><th class="tn"></th>${cols.map(c => `<th title="${esc(c.title)}" style="--c:${c.theme}"><span>${esc(c.short)}</span></th>`).join('')}</tr></thead>
        <tbody>${list.map(s => `<tr><th class="tn">${esc(s.name)}</th>${cols.map(c => { const r = s.by[c.id]; return `<td><button class="tc ${cellClass(r)}${sel && sel.uid === s.uid && sel.lid === c.id ? ' sel' : ''}" data-l="tcell" data-u="${esc(s.uid)}" data-c="${esc(c.id)}">${r && r.completed ? (r.finalScore || 0) : ''}</button></td>`; }).join('')}</tr>`).join('')}</tbody>
      </table></div>` : '<div class="lr-empty">لا توجد سجلات بعد لهذه الشعبة.</div>'}
      ${sel ? tDetail(sel, stu.get(sel.uid), cols) : '<div class="lr-hint">اضغطي على أي خانة لرؤية التفاصيل والأسئلة التي أخطأت فيها.</div>'}
    </div>
    <div class="lr-sub" style="margin:14px 2px 6px">الشعب</div>
    <div class="tscs">${secs.map(secCard).join('')}</div>
    <div class="lr-panel" style="margin-top:12px"><h3 class="lr-h">أكثر الأسئلة خطأً${f === 'all' ? '' : ' · ' + (SEC_LABEL[f === 'none' ? '' : f])}</h3>
      ${hard.length ? hard.map(h => `<div class="lr-hard"><b>${h.n}</b><span>${esc(plain(h.q.q)).slice(0, 140)}<small> · ${esc(h.unit.title)}</small></span></div>`).join('') : '<div class="lr-empty">لا بيانات كافية بعد.</div>'}
    </div>
    <div class="lr-panel"><h3 class="lr-h">طالبات يحتجن دعمًا</h3>
      ${need.length ? need.map(x => `<div class="tneed"><b>${esc(x.s.name)}</b><span>${x.reasons.join(' · ')}</span>${x.avg !== null ? `<em>${x.avg}%</em>` : ''}</div>`).join('') : '<div class="lr-empty">لا توجد طالبات بحاجة لمتابعة حسب البيانات الحالية.</div>'}
    </div>
  </div>`;
}
function tDetail(sel, s, cols){
  const c = cols.find(x => x.id === sel.lid), r = s.by[sel.lid];
  const miss = ((r && r.missed) || []).map(id => qLookup(id)).filter(Boolean);
  return `<div class="tdet"><b>${esc(s.name)}</b> · ${esc(c ? c.title : '')}
    ${r ? `<div class="tdet-g"><span>النتيجة <em>${r.completed ? (r.finalScore || 0) + '%' : '—'}</em></span><span>المحاولات <em>${r.attempts || 0}</em></span><span>اللعبة <em>${r.gameScore || 0}</em></span><span>${r.mastered ? 'أتقنت' : 'لم تتقن'}</span></div>
    ${miss.length ? `<div class="lr-sub">أسئلة أخطأت فيها</div>${miss.map(m => `<div class="lr-hard"><b>✕</b><span>${esc(plain(m.q.q)).slice(0, 160)}</span></div>`).join('')}` : (r.completed ? '<div class="lr-hint">لا أخطاء في آخر محاولة.</div>' : '')}` : '<div class="lr-hint">لم تبدأ هذه المحطة بعد.</div>'}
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
  if(a === 'tsec'){ LS.tsec = el.dataset.v; LS.tcell = null; LS.root.innerHTML = viewTeacher(); return; }
  if(a === 'tcell'){ LS.tcell = {uid: el.dataset.u, lid: el.dataset.c}; const sc = LS.root.querySelector('.thm'); const x = sc ? sc.scrollLeft : 0; LS.root.innerHTML = viewTeacher(); const n = LS.root.querySelector('.thm'); if(n) n.scrollLeft = x; return; }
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
  if(a === 'share'){ D.openShare(findLesson(LS.lessonId).shareHint); return; }
  if(a === 'finish'){ D.goPath(); return; }
  if(a === 'fx-intro'){ fxIntro(); return; }
  if(a === 'fx-start'){ fxStart(); return; }
  if(a === 'fx-resume'){ fxResume(); return; }
  if(a === 'fx-exit'){ fxExit(); return; }
  if(a === 'fx-pick'){ fxSetAns({pick: Number(el.dataset.i)}); fxRenderQ(); return; }
  if(a === 'fx-prev'){ if(LS.fx.idx > 0){ LS.fx.idx--; fxSave(); fxRenderQ(); window.scrollTo(0, 0); } return; }
  if(a === 'fx-next'){ if(LS.fx.idx < LS.fx.list.length - 1){ LS.fx.idx++; fxSave(); fxRenderQ(); window.scrollTo(0, 0); } return; }
  if(a === 'fx-go'){ LS.fx.idx = Number(el.dataset.i); fxSave(); fxRenderQ(); window.scrollTo(0, 0); return; }
  if(a === 'fx-reveal'){ fxSetAns({shown: true}); fxRenderQ(); return; }
  if(a === 'fx-self'){ fxSetAns({self: Number(el.dataset.v)}); fxRenderQ(); return; }
  if(a === 'fx-finish'){ LS.fx.conf = true; fxRenderQ(); window.scrollTo(0, 0); return; }
  if(a === 'fx-cancel'){ LS.fx.conf = false; fxRenderQ(); return; }
  if(a === 'fx-confirm'){ fxFinish(); return; }
  if(a === 'diag-start'){ diagStart(); return; }
  if(a === 'diag-map'){ LS.dg = false; LS.root = null; LS.view = null; D.goPath(); return; }
  if(a === 'game-start'){ startGame(); return; }
  if(a === 'game-next'){ gameNext(); return; }
  if(a === 'm-run'){ runMelt(); return; }
  if(a === 'm-next'){ meltNext(); return; }
  if(a === 'm-fine'){ const g = LS.game; setMeltQ(g.Q + Number(el.dataset.d) * g.step); return; }
  if(a === 'c-tap'){ tapCatch(); return; }
  if(a === 'c-next'){ catchNext(); return; }
  if(a === 'b-check'){ checkBalance(); return; }
  if(a === 'b-next'){ balanceNext(); return; }
  if(a === 's-check'){ checkSlide(); return; }
  if(a === 's-next'){ slideNext(); return; }
  if(a === 's-fine'){ const g = LS.game; setSlide(g.x + Number(el.dataset.d) * gameOf().rounds[g.i].step); return; }
  if(a === 'b-fine'){ const g = LS.game; setBalance(g.x + Number(el.dataset.d) * g.step); return; }
  if(a === 'dest'){ answerRound(el.dataset.to); return; }
}
function onInput(e){
  if(e.target.id === 'lr-E'){
    const E = Number(e.target.value); moveDot(E);
    LS.curveMax = Math.max(LS.curveMax || 0, E);
    if(LS.curveMax >= 3073){ LS.simTouched.t = true; exploreProgress(); }
    return;
  }
  if(e.target.id === 'lr-T' && LS.sim){
    LS.sim.T = Number(e.target.value); updateBars();
    if(LS.sim.T !== 300) LS.simTouched.t = true;
    exploreProgress();
  }
  if(e.target.id === 'lr-ev' || e.target.id === 'lr-eh' || e.target.id === 'lr-em'){ energyInput(e.target.id, Number(e.target.value)); return; }
  if(e.target.id === 'lr-cp'){ conserveInput(Number(e.target.value)); return; }
  if(e.target.id === 'lr-ke'){ keplerInput(Number(e.target.value)); return; }
  if(e.target.id === 'lr-gm1' || e.target.id === 'lr-gm2' || e.target.id === 'lr-gr'){ gravityInput(e.target.id, Number(e.target.value)); return; }
  if(e.target.id === 'lr-S'){ setSlide(Number(e.target.value)); return; }
  if(e.target.id === 'lr-rw' || e.target.id === 'lr-rr'){ rotationInput(e.target.id, Number(e.target.value)); return; }
  if(e.target.id === 'lr-tf' || e.target.id === 'lr-tr' || e.target.id === 'lr-ta'){ torqueInput(e.target.id, Number(e.target.value)); return; }
  if(e.target.id === 'lr-wf' || e.target.id === 'lr-wa'){ workInput(e.target.id, Number(e.target.value)); return; }
  if(e.target.id === 'lr-mi' || e.target.id === 'lr-me'){ machineInput(e.target.id, Number(e.target.value)); return; }
  if(e.target.id === 'lr-ip' || e.target.id === 'lr-it'){ impulseInput(e.target.id, Number(e.target.value)); return; }
  if(e.target.id === 'lr-cm' || e.target.id === 'lr-cv'){ recoilInput(e.target.id, Number(e.target.value)); return; }
  if(e.target.id === 'lr-sw' || e.target.id === 'lr-st'){ stabilityInput(e.target.id, Number(e.target.value)); return; }
  if(e.target.id === 'lr-B'){ setBalance(Number(e.target.value)); return; }
  if(e.target.id === 'lr-M'){ setMeltQ(Number(e.target.value)); return; }
  if(e.target.id === 'lr-num' && LS.q) LS.q.num = e.target.value;
  if(e.target.id === 'fx-num') fxSetAns({num: e.target.value});
  if(e.target.id === 'fx-txt') fxSetAns({txt: e.target.value});
}


/* ==================================================================
   الفصل 5 — استكشافان ولعبتان
   ================================================================== */

/* ---------- استكشاف 5-1: الطاقة الحركية وطاقة الوضع ---------- */
function exploreEnergyHtml(ex){
  const ready = LS.simTouched.t && LS.simTouched.m;
  return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
  <div class="lr-panel"><h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
  <div class="lr-sim">
    <svg class="lr-escene" viewBox="0 0 300 150" aria-hidden="true">
      <line x1="8" y1="138" x2="292" y2="138" stroke="currentColor" stroke-width="2" opacity=".5"/>
      <line x1="62" y1="138" x2="62" y2="18" stroke="currentColor" stroke-width="1" stroke-dasharray="3 5" opacity=".35"/>
      <circle id="lr-eball" cx="62" cy="126" r="8" fill="#ff8a3d" stroke="#c2410c" stroke-width="1.6"/>
      <text x="62" y="12" font-size="9" text-anchor="middle" fill="currentColor" opacity=".65">الارتفاع h</text>
      <g id="lr-ecart"><rect id="lr-ecr" x="190" y="112" width="34" height="18" rx="4" fill="#4a6cf7"/><circle cx="198" cy="132" r="5" fill="#1e2a78"/><circle cx="216" cy="132" r="5" fill="#1e2a78"/>
        <g id="lr-espd" stroke="#4a6cf7" stroke-width="2.4" stroke-linecap="round"></g></g>
      <text x="232" y="12" font-size="9" text-anchor="middle" fill="currentColor" opacity=".65">السرعة v</text>
    </svg>
    <div class="lr-readout"><div><small>الطاقة الحركية KE</small><b id="lr-eke">0 J</b></div><div><small>طاقة الوضع PE</small><b id="lr-epe">0 J</b></div></div>
    <div class="lr-bars">
      <div class="lr-barrow"><span>KE</span><div class="lr-bar big"><i id="lr-eb1" style="width:0%"></i></div></div>
      <div class="lr-barrow"><span>PE</span><div class="lr-bar big alt"><i id="lr-eb2" style="width:0%"></i></div></div>
    </div>
    <div class="lr-sim-ctl">
      <label for="lr-ev">السرعة: <b id="lr-evv">0 m/s</b></label><input type="range" id="lr-ev" min="0" max="20" step="1" value="0">
      <label for="lr-eh">الارتفاع: <b id="lr-ehv">0 m</b></label><input type="range" id="lr-eh" min="0" max="10" step="1" value="0">
      <label for="lr-em">الكتلة: <b id="lr-emv">2 kg</b></label><input type="range" id="lr-em" min="1" max="10" step="1" value="2">
    </div>
  </div>
  <div class="lr-note ${ready ? 'show' : ''}" id="lr-take">${ready ? esc(ex.takeaway) : 'حرّكي منزلقي السرعة والارتفاع لتظهر الخلاصة.'}</div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" ${ready ? '' : 'disabled'}>انتقلي إلى الشرح</button>`;
}
function startEnergy(){ LS.esim = {m: 2, v: 0, h: 0}; updateEnergy(); }
function updateEnergy(){
  const s = LS.esim; if(!s) return;
  const KE = 0.5 * s.m * s.v * s.v, PE = s.m * 10 * s.h, $ = (i) => document.getElementById(i);
  const fmt = (x) => String(Math.round(x * 10) / 10).replace('.', '٫');
  if($('lr-eke')) $('lr-eke').innerHTML = '<bdi dir="ltr">' + fmt(KE) + ' J</bdi>';
  if($('lr-epe')) $('lr-epe').innerHTML = '<bdi dir="ltr">' + fmt(PE) + ' J</bdi>';
  if($('lr-eb1')) $('lr-eb1').style.width = Math.min(100, KE / 1000 * 100) + '%';
  if($('lr-eb2')) $('lr-eb2').style.width = Math.min(100, PE / 1000 * 100) + '%';
  if($('lr-evv')) $('lr-evv').innerHTML = '<bdi dir="ltr">' + s.v + ' m/s</bdi>';
  if($('lr-ehv')) $('lr-ehv').innerHTML = '<bdi dir="ltr">' + s.h + ' m</bdi>';
  if($('lr-emv')) $('lr-emv').innerHTML = '<bdi dir="ltr">' + s.m + ' kg</bdi>';
  const r = 5 + s.m * 0.9, b = $('lr-eball');
  if(b){ b.setAttribute('r', r.toFixed(1)); b.setAttribute('cy', (138 - r - s.h * 10.5).toFixed(1)); }
  const cr = $('lr-ecr');
  if(cr){ const w = 24 + s.m * 2.6; cr.setAttribute('width', w); cr.setAttribute('x', 232 - w); }
  const sp = $('lr-espd');
  if(sp){ const n = Math.min(4, Math.ceil(s.v / 5)); let h = ''; for(let i = 0; i < n; i++) h += `<line x1="${Math.max(150, 184 - s.v * 1.7)}" y1="${110 + i * 6}" x2="184" y2="${110 + i * 6}"/>`; sp.innerHTML = h; }
}
function energyInput(id, val){
  const s = LS.esim; if(!s) return;
  if(id === 'lr-ev'){ s.v = val; if(val > 0) LS.simTouched.t = true; }
  if(id === 'lr-eh'){ s.h = val; if(val > 0) LS.simTouched.m = true; }
  if(id === 'lr-em') s.m = val;
  updateEnergy(); exploreProgress();
}

/* ---------- استكشاف 5-2: حفظ الطاقة الميكانيكية ---------- */
const BOWL = (() => { let d = ''; for(let i = 0; i <= 40; i++){ const p = -1 + i / 20; d += (i ? 'L' : 'M') + (150 + 128 * p).toFixed(1) + ' ' + (132 - 104 * p * p).toFixed(1); } return d; })();
function exploreConserveHtml(ex){
  LS.simTouched.m = true;
  const ready = LS.simTouched.t;
  return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
  <div class="lr-panel"><h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
  <div class="lr-sim">
    <svg class="lr-escene" viewBox="0 0 300 150" aria-hidden="true">
      <path d="${BOWL}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".6"/>
      <circle id="lr-cball" cx="150" cy="124" r="8" fill="#ff8a3d" stroke="#c2410c" stroke-width="1.6"/>
    </svg>
    <div class="lr-readout"><div><small>KE</small><b id="lr-cke">0 J</b></div><div><small>PE</small><b id="lr-cpe">20 J</b></div><div class="wide"><small>E = KE + PE</small><b>20 J</b></div></div>
    <div class="lr-bars">
      <div class="lr-barrow"><span>KE</span><div class="lr-bar big"><i id="lr-cb1" style="width:0%"></i></div></div>
      <div class="lr-barrow"><span>PE</span><div class="lr-bar big alt"><i id="lr-cb2" style="width:100%"></i></div></div>
      <div class="lr-barrow"><span>E</span><div class="lr-bar big tot"><i style="width:100%"></i></div></div>
    </div>
    <div class="lr-sim-ctl"><label for="lr-cp">موضع الكرة</label><input type="range" id="lr-cp" min="-100" max="100" step="1" value="-100"></div>
  </div>
  <div class="lr-note ${ready ? 'show' : ''}" id="lr-take">${ready ? esc(ex.takeaway) : 'حرّكي الكرة حتى أدنى نقطة وإلى الطرف الآخر لتظهر الخلاصة.'}</div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" ${ready ? '' : 'disabled'}>انتقلي إلى الشرح</button>`;
}
function startConserve(){ LS.csim = {seenLow: false}; conserveInput(-100); const i = document.getElementById('lr-cp'); if(i) i.value = -100; }
function conserveInput(v){
  const p = v / 100, PE = 20 * p * p, KE = 20 - PE, $ = (i) => document.getElementById(i);
  const b = $('lr-cball'); if(b){ b.setAttribute('cx', (150 + 128 * p).toFixed(1)); b.setAttribute('cy', (132 - 104 * p * p - 8).toFixed(1)); }
  if($('lr-cke')) $('lr-cke').innerHTML = '<bdi dir="ltr">' + KE.toFixed(1).replace('.0', '').replace('.', '٫') + ' J</bdi>';
  if($('lr-cpe')) $('lr-cpe').innerHTML = '<bdi dir="ltr">' + PE.toFixed(1).replace('.0', '').replace('.', '٫') + ' J</bdi>';
  if($('lr-cb1')) $('lr-cb1').style.width = KE / 20 * 100 + '%';
  if($('lr-cb2')) $('lr-cb2').style.width = PE / 20 * 100 + '%';
  if(LS.csim){ if(Math.abs(p) < .12) LS.csim.seenLow = true; if(LS.csim.seenLow && p >= .85){ LS.simTouched.t = true; exploreProgress(); } }
}

/* ---------- لعبة «التقطي اللحظة» (5-1) ---------- */
function catchIntro(){
  const r = (LS.progress[LS.lessonId] || {}).gameScore || 0;
  return `
  <div class="lg lc lg-intro">
    <div class="lg-title">${ic('target', 26)}<span>${esc(gameOf().title)}</span></div>
    <p>جسم يتحرك ذهابًا وإيابًا: كرة مقذوفة، وبندول، وكرة في وعاء. اقرئي المطلوب ثم <b>اضغطي الزر في اللحظة المناسبة</b>. بعد الضغط تتجمد الحركة وتظهر أعمدة KE وPE.</p>
    <ul class="lg-rules"><li>10 جولات، لكل جولة حتى 10 نقاط.</li><li>طاقة الحركة عظمى عند أدنى نقطة، وطاقة الوضع عظمى عند أعلى نقطة.</li><li>الحركة تتكرر، فراقبي الإيقاع ثم اضغطي.</li></ul>
    ${r ? `<div class="lr-chip">أفضل نتيجة لك: ${r}/100</div>` : ''}
    <button class="btn btn-primary lr-cta" data-l="game-start">ابدئي اللعبة</button>
  </div>`;
}
const CATCH_PERIOD = {toss: 2.2, pendulum: 2.8, ramp: 2.6};
function catchH(m, u){
  if(m === 'toss') return 4 * u * (1 - u);
  if(m === 'pendulum'){ const t0 = 0.96, th = t0 * Math.cos(2 * Math.PI * u); return (1 - Math.cos(th)) / (1 - Math.cos(t0)); }
  const s = Math.cos(2 * Math.PI * u); return s * s;
}
function catchPos(m, u){
  const h = catchH(m, u);
  if(m === 'toss') return {x: 150, y: 166 - 140 * h, h};
  if(m === 'pendulum'){ const th = 0.96 * Math.cos(2 * Math.PI * u); return {x: 150 + 150 * Math.sin(th), y: 18 + 150 * Math.cos(th), h}; }
  const s = Math.cos(2 * Math.PI * u); return {x: 150 + 118 * s, y: 168 - 128 * s * s, h};
}
function catchScene(m){
  if(m === 'toss') return `<line x1="150" y1="20" x2="150" y2="168" stroke="currentColor" stroke-dasharray="3 6" opacity=".3"/><line x1="40" y1="174" x2="260" y2="174" stroke="currentColor" stroke-width="2.4" opacity=".6"/><text x="262" y="170" font-size="9" fill="currentColor" opacity=".6" text-anchor="end">الأرض</text>`;
  if(m === 'pendulum') return `<line x1="120" y1="14" x2="180" y2="14" stroke="currentColor" stroke-width="4"/><line id="lc-str" x1="150" y1="18" x2="150" y2="160" stroke="currentColor" stroke-width="1.6" opacity=".6"/>`;
  let d = ''; for(let i = 0; i <= 40; i++){ const s = -1 + i / 20; d += (i ? 'L' : 'M') + (150 + 118 * s).toFixed(1) + ' ' + (176 - 128 * s * s).toFixed(1); }
  return `<path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".6"/>`;
}
function startCatch(){ LS.game = {type: 'catch', i: 0, score: 0, correct: 0, locked: false, raf: 0}; renderCatch(); }
function renderCatch(){
  const g = LS.game, G_ = gameOf(), r = G_.rounds[g.i];
  g.locked = false; g.u0 = Math.random(); g.u = g.u0; g.t0 = performance.now(); g.period = CATCH_PERIOD[r.m] * 1000;
  document.getElementById('lr-body').innerHTML = `
  <div class="lg lc">
    <div class="lg-top"><span>الجولة <bdi dir="ltr">${g.i + 1}/${G_.rounds.length}</bdi></span><span>${g.score} نقطة</span></div>
    <div class="lc-goal">${G_.goals[r.g]}</div>
    <svg class="lc-svg" viewBox="0 0 300 190" aria-hidden="true">${catchScene(r.m)}<circle id="lc-ball" cx="150" cy="150" r="9" fill="#ffd166" stroke="#ff8a3d" stroke-width="2.4"/></svg>
    <div class="lc-bars" id="lc-bars" hidden>
      <div><small>KE</small><div class="lr-bar big"><i id="lc-k" style="width:0%"></i></div></div>
      <div><small>PE</small><div class="lr-bar big alt"><i id="lc-p" style="width:0%"></i></div></div>
    </div>
    <button class="lc-tap" id="lc-tap" data-l="c-tap">الآن!</button>
    <div class="lg-msg" id="lg-msg"></div>
  </div>`;
  const ball = document.getElementById('lc-ball'), str = document.getElementById('lc-str');
  const draw = (u) => { const p = catchPos(r.m, u); ball.setAttribute('cx', p.x.toFixed(1)); ball.setAttribute('cy', p.y.toFixed(1)); if(str){ str.setAttribute('x2', p.x.toFixed(1)); str.setAttribute('y2', (p.y).toFixed(1)); } return p; };
  g.draw = draw;
  const frame = (now) => {
    if(g.locked) return;
    g.u = (g.u0 + (now - g.t0) / g.period) % 1;
    draw(g.u);
    g.raf = requestAnimationFrame(frame);
  };
  g.raf = requestAnimationFrame(frame);
}
function tapCatch(){
  const g = LS.game; if(!g || g.locked) return;
  g.locked = true; cancelAnimationFrame(g.raf);
  const r = gameOf().rounds[g.i], h = catchH(r.m, g.u), ke = 1 - h;
  const metric = (r.g === 'maxPE' || r.g === 'zeroKE') ? h : ke;
  const pts = metric >= .95 ? 10 : metric >= .85 ? 7 : metric >= .7 ? 4 : 0;
  g.score += pts; if(pts >= 7) g.correct++;
  const bars = document.getElementById('lc-bars'); bars.hidden = false;
  document.getElementById('lc-k').style.width = Math.round(ke * 100) + '%';
  document.getElementById('lc-p').style.width = Math.round(h * 100) + '%';
  document.getElementById('lc-tap').style.display = 'none';
  const head = pts === 10 ? 'لحظة مثالية!' : pts >= 7 ? 'قريب جدًا.' : pts ? 'قريب نوعًا ما.' : 'فاتتك اللحظة.';
  const why = (r.g === 'maxPE' || r.g === 'zeroKE') ? 'عند أعلى نقطة تتوقف الكرة لحظيًا: طاقتها الحركية صفر وطاقة وضعها أكبر ما يمكن.' : 'عند أدنى نقطة تبلغ السرعة أقصاها: طاقتها الحركية عظمى وطاقة وضعها صفر.';
  const msg = document.getElementById('lg-msg');
  msg.className = 'lg-msg ' + (pts >= 7 ? 'good' : 'bad');
  msg.innerHTML = `<b>${head}</b> ${why}<br>+${pts} نقطة
    <button class="btn btn-primary lr-cta" data-l="c-next">${g.i >= gameOf().rounds.length - 1 ? 'عرض النتيجة' : 'الجولة التالية'}</button>`;
  popEl(msg);
}
function catchNext(){
  const g = LS.game;
  if(g.i < gameOf().rounds.length - 1){ g.i++; renderCatch(); return; }
  gameEnd('target', 'انتهت اللعبة', g, 'لحظات دقيقة', 'تذكري: الطاقة الحركية عظمى عند أدنى نقطة، وطاقة الوضع عظمى عند أعلى نقطة، ومجموعهما ثابت.');
}

/* ---------- لعبة «ميزان الطاقة» (5-2) ---------- */
function balanceIntro(){
  const r = (LS.progress[LS.lessonId] || {}).gameScore || 0;
  return `
  <div class="lg lb lg-intro">
    <div class="lg-title">${ic('shuffle', 26)}<span>${esc(gameOf().title)}</span></div>
    <p>في النظام المعزول تتوازن الطاقة قبل الحدث وبعده. اقرئي الموقف ثم <b>اضبطي الطاقة المجهولة</b> بالمنزلق حتى يتوازن الميزان، وبعدها اضغطي «وازني».</p>
    <ul class="lg-rules"><li>10 جولات، لكل جولة حتى 10 نقاط.</li><li>القيمة الدقيقة = 10 نقاط، والقريبة = 5.</li><li>في الاصطدام عديم المرونة تظهر «طاقة أخرى» (حرارة وصوت).</li></ul>
    ${r ? `<div class="lr-chip">أفضل نتيجة لك: ${r}/100</div>` : ''}
    <button class="btn btn-primary lr-cta" data-l="game-start">ابدئي اللعبة</button>
  </div>`;
}
function startBalance(){ LS.game = {type: 'balance', i: 0, score: 0, correct: 0, locked: false, x: 0}; renderBalance(); }
const balStep = (r) => r.ans >= 1000 ? 50 : 1;
function renderBalance(){
  const g = LS.game, rs = gameOf().rounds, r = rs[g.i];
  g.x = 0; g.locked = false; g.step = balStep(r);
  document.getElementById('lr-body').innerHTML = `
  <div class="lg lb">
    <div class="lg-top"><span>الجولة <bdi dir="ltr">${g.i + 1}/${rs.length}</bdi></span><span>${g.score} نقطة</span></div>
    <div class="lb-text">${esc(r.t)}</div>
    <svg class="lb-svg" viewBox="0 0 300 130" aria-hidden="true">
      <path d="M150 62 126 124h48Z" fill="rgba(255,255,255,.22)"/>
      <g id="lb-beam" style="transform-origin:150px 62px;transform-box:view-box;transition:transform .3s ease-out">
        <rect x="30" y="58" width="240" height="8" rx="4" fill="#ffd166"/>
        <line x1="40" y1="66" x2="40" y2="92" stroke="#ffd166" stroke-width="2"/><line x1="260" y1="66" x2="260" y2="92" stroke="#ffd166" stroke-width="2"/>
        <path d="M14 92h52a26 20 0 0 1-52 0Z" fill="#ff8a3d"/><path d="M234 92h52a26 20 0 0 1-52 0Z" fill="#4aa3ff"/>
      </g><circle cx="150" cy="62" r="6" fill="#fff"/></svg>
    <div class="lb-pans"><div class="lb-pan a"><small>قبل</small><b id="lb-before">—</b></div><div class="lb-pan b"><small>بعد</small><b id="lb-after">—</b></div></div>
    <div class="lm-q">${esc(r.k)} = <bdi dir="ltr"><b id="lb-x" class="lb-x">0</b> ${r.unit}</bdi></div>
    <div class="lm-ctl"><button class="lm-step" data-l="b-fine" data-d="-1" aria-label="أنقصي">−</button>
      <input type="range" id="lr-B" min="0" max="${r.ans * 2}" step="${g.step}" value="0"><button class="lm-step" data-l="b-fine" data-d="1" aria-label="زيدي">+</button></div>
    <button class="btn btn-primary lr-cta" id="lb-go" data-l="b-check">وازني</button>
    <div class="lg-msg" id="lg-msg"></div>
  </div>`;
  setBalance(0);
}
function setBalance(x){
  const g = LS.game; if(!g || g.locked) return;
  const r = gameOf().rounds[g.i];
  g.x = clamp(x, 0, r.ans * 2);
  const inp = document.getElementById('lr-B'); if(inp) inp.value = g.x;
  const L = r.uSide === 'L';
  const unk = r.known + g.x;
  const before = L ? unk : r.fixed, after = L ? r.fixed : unk;
  const fmt = (n) => String(n).replace('.', '٫') + ' ' + r.unit;
  const bEl = document.getElementById('lb-before'), aEl = document.getElementById('lb-after'), xEl = document.getElementById('lb-x');
  if(xEl) xEl.textContent = String(g.x);
  if(bEl) bEl.textContent = L && r.known ? r.known + ' + ' + g.x : fmt(before);
  if(aEl) aEl.textContent = !L && r.known ? r.known + ' + ' + g.x : fmt(after);
  const beam = document.getElementById('lb-beam');
  if(beam){ const ang = clamp((before - after) / Math.max(before, after, 1) * 45, -16, 16); beam.style.transform = `rotate(${ang.toFixed(1)}deg)`; }
}
function checkBalance(){
  const g = LS.game; if(!g || g.locked) return;
  g.locked = true;
  const r = gameOf().rounds[g.i], diff = Math.abs(g.x - r.ans);
  const pts = diff <= g.step * 0.5 + r.ans * 0.02 ? 10 : diff <= Math.max(r.ans * 0.1, g.step * 2) ? 5 : 0;
  g.score += pts; if(pts === 10) g.correct++;
  const L = r.uSide === 'L';
  const calc = L ? `قبل = بعد ⇒ ${r.known} + ؟ = ${r.fixed} ⇒ ؟ = <b dir="ltr">${r.ans} ${r.unit}</b>` : `قبل = بعد ⇒ ${r.fixed} = ${r.known ? r.known + ' + ' : ''}؟ ⇒ ؟ = <b dir="ltr">${r.ans} ${r.unit}</b>`;
  const head = pts === 10 ? 'اتزن الميزان!' : pts === 5 ? 'قريب جدًا.' : 'لم يتزن الميزان.';
  const msg = document.getElementById('lg-msg');
  msg.className = 'lg-msg ' + (pts ? 'good' : 'bad');
  msg.innerHTML = `<b>${head}</b><br>${calc}<br>+${pts} نقطة
    <button class="btn btn-primary lr-cta" data-l="b-next">${g.i >= gameOf().rounds.length - 1 ? 'عرض النتيجة' : 'الجولة التالية'}</button>`;
  document.getElementById('lb-go').hidden = true;
  const beam = document.getElementById('lb-beam');
  if(pts === 10 && beam) beam.style.transform = 'rotate(0deg)';
  popEl(msg);
}
function balanceNext(){
  const g = LS.game;
  if(g.i < gameOf().rounds.length - 1){ g.i++; renderBalance(); return; }
  gameEnd('shuffle', 'انتهى الميزان', g, 'جولات متزنة', 'تذكري: في النظام المعزول الطاقة قبل = الطاقة بعد، وفي الاصطدام عديم المرونة تتحول الطاقة المفقودة إلى حرارية وصوتية.');
}

/* ---------- استكشاف «مدار كبلر» (1-1) ---------- */
function exploreKeplerHtml(ex){
  const ready = LS.simTouched.t && LS.simTouched.m;
  return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
  <div class="lr-panel"><h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
  <div class="lr-sim">
    <svg class="lr-escene lk-scene" viewBox="0 0 300 250" aria-hidden="true">
      <ellipse id="lk-orb" cx="150" cy="125" rx="120" ry="80" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="4 5" opacity=".55"/>
      <path id="lk-w1" fill="#4a6cf7" opacity=".5"/><path id="lk-w2" fill="#22d3ee" opacity=".45"/>
      <circle id="lk-sun" cx="150" cy="125" r="11" fill="#ffc83d" stroke="#f59e0b" stroke-width="2"/>
      <circle id="lk-pl" cx="270" cy="125" r="7" fill="#5b8def" stroke="#1e3a8a" stroke-width="1.6"/>
    </svg>
    <div class="lr-readout"><div><small>البعد عن الشمس r</small><b id="lk-r">—</b></div><div><small>السرعة النسبية</small><b id="lk-v">—</b></div></div>
    <div class="lr-sim-ctl"><label for="lr-ke">استطالة المدار</label><input type="range" id="lr-ke" min="0" max="75" step="1" value="30"></div>
  </div>
  <div class="lr-note ${ready ? 'show' : ''}" id="lr-take">${ready ? esc(ex.takeaway) : 'اجعلي المدار أكثر استطالة وراقبي الكوكب لبضع ثوانٍ لتظهر الخلاصة.'}</div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" ${ready ? '' : 'disabled'}>انتقلي إلى الشرح</button>`;
}
function startKepler(){
  LS.sim = {kind: 'kepler', e: .3, M: 0, last: 0, raf: 0, t0: 0};
  const loop = (ts) => {
    const s = LS.sim; if(!s || s.kind !== 'kepler') return;
    if(!s.last) s.last = ts; const dt = Math.min(.05, (ts - s.last) / 1000); s.last = ts;
    // الحركة الوسطى ثابتة، والحركة الفعلية تتغير بحل معادلة كبلر
    s.M += dt * 1.1; keplerDraw();
    s.t0 += dt; if(s.t0 > 5 && s.e >= .3){ LS.simTouched.m = true; exploreProgress(); }
    s.raf = requestAnimationFrame(loop);
  };
  keplerDraw(); LS.sim.raf = requestAnimationFrame(loop);
}
function keplerInput(v){
  const s = LS.sim; if(!s) return; s.e = v / 100;
  if(s.e >= .4){ LS.simTouched.t = true; exploreProgress(); }
}
function keplerPos(e, M){
  let E = M; for(let i = 0; i < 6; i++) E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return E;
}
function keplerDraw(){
  const s = LS.sim, $ = (i) => document.getElementById(i); if(!s || !$('lk-pl')) return;
  const a = 120, e = s.e, b = a * Math.sqrt(1 - e * e), c = a * e, cx = 150, cy = 125;
  const sx = cx + c, P = (E) => [cx + a * Math.cos(E), cy + b * Math.sin(E)];
  const E = keplerPos(e, s.M), [px, py] = P(E);
  $('lk-orb').setAttribute('cx', cx); $('lk-orb').setAttribute('rx', a); $('lk-orb').setAttribute('ry', b);
  $('lk-sun').setAttribute('cx', sx); $('lk-sun').setAttribute('cy', cy);
  $('lk-pl').setAttribute('cx', px.toFixed(1)); $('lk-pl').setAttribute('cy', py.toFixed(1));
  const wedge = (M0) => { let d = 'M' + sx.toFixed(1) + ' ' + cy; for(let i = 0; i <= 8; i++){ const [x, y] = P(keplerPos(e, M0 - .55 * (i / 8))); d += 'L' + x.toFixed(1) + ' ' + y.toFixed(1); } return d + 'Z'; };
  $('lk-w1').setAttribute('d', wedge(s.M)); $('lk-w2').setAttribute('d', wedge(s.M + Math.PI));
  const r = a * (1 - e * Math.cos(E)), rel = r / a, v = Math.sqrt(Math.max(.01, 2 / rel - 1));
  $('lk-r').innerHTML = '<bdi dir="ltr">' + rel.toFixed(2) + ' a</bdi>';
  $('lk-v').innerHTML = '<bdi dir="ltr">×' + v.toFixed(2) + '</bdi>';
}

/* ---------- استكشاف «قوة الجاذبية» (1-2) ---------- */
function exploreGravityHtml(ex){
  const ready = LS.simTouched.t && LS.simTouched.m;
  return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
  <div class="lr-panel"><h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
  <div class="lr-sim">
    <svg class="lr-escene" viewBox="0 0 300 120" aria-hidden="true">
      <line id="lg-l" x1="40" y1="60" x2="160" y2="60" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 4" opacity=".5"/>
      <circle id="lg-a" cx="40" cy="60" r="14" fill="#7c5cfc" stroke="#4c1d95" stroke-width="1.6"/>
      <circle id="lg-b" cx="160" cy="60" r="14" fill="#22d3ee" stroke="#0e7490" stroke-width="1.6"/>
      <path id="lg-fa" d="" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round" fill="none"/><path id="lg-fb" d="" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round" fill="none"/>
    </svg>
    <div class="lr-readout"><div><small>m₁</small><b id="lg-m1v">—</b></div><div><small>m₂</small><b id="lg-m2v">—</b></div><div><small>r</small><b id="lg-rv">—</b></div><div class="wide"><small>القوة F = m₁m₂ / r² (بوحدات نسبية)</small><b id="lg-f">—</b></div></div>
    <div class="lr-bars"><div class="lr-barrow"><span>F</span><div class="lr-bar big alt"><i id="lg-fbar" style="width:10%"></i></div></div></div>
    <div class="lr-sim-ctl"><label for="lr-gm1">m₁</label><input type="range" id="lr-gm1" min="1" max="5" step="1" value="1"></div>
    <div class="lr-sim-ctl"><label for="lr-gm2">m₂</label><input type="range" id="lr-gm2" min="1" max="5" step="1" value="1"></div>
    <div class="lr-sim-ctl"><label for="lr-gr">المسافة r</label><input type="range" id="lr-gr" min="1" max="6" step="1" value="3"></div>
  </div>
  <div class="lr-note ${ready ? 'show' : ''}" id="lr-take">${ready ? esc(ex.takeaway) : 'غيّري المسافة وإحدى الكتلتين على الأقل لتظهر الخلاصة.'}</div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" ${ready ? '' : 'disabled'}>انتقلي إلى الشرح</button>`;
}
function startGravity(){ LS.esim = {m1: 1, m2: 1, r: 3}; gravityDraw(); }
function gravityInput(id, v){
  const s = LS.esim; if(!s) return;
  if(id === 'lr-gm1'){ s.m1 = v; LS.simTouched.m = true; } else if(id === 'lr-gm2'){ s.m2 = v; LS.simTouched.m = true; } else { s.r = v; LS.simTouched.t = true; }
  gravityDraw(); exploreProgress();
}
function gravityDraw(){
  const s = LS.esim, $ = (i) => document.getElementById(i); if(!s || !$('lg-a')) return;
  const F = s.m1 * s.m2 / (s.r * s.r), xa = 30, xb = 30 + s.r * 44, ra = 8 + s.m1 * 3, rb = 8 + s.m2 * 3;
  $('lg-a').setAttribute('cx', xa); $('lg-a').setAttribute('r', ra); $('lg-b').setAttribute('cx', xb); $('lg-b').setAttribute('r', rb);
  $('lg-l').setAttribute('x1', xa); $('lg-l').setAttribute('x2', xb);
  const L = 8 + Math.min(1, F / 25) * 40;
  $('lg-fa').setAttribute('d', `M${xa + ra + 3} 60h${L}m-6 -5l6 5l-6 5`); $('lg-fb').setAttribute('d', `M${xb - rb - 3} 60h${-L}m6 -5l-6 5l6 5`);
  const t = (n) => String(Math.round(n * 100) / 100).replace('.', '٫');
  $('lg-m1v').innerHTML = '<bdi dir="ltr">' + s.m1 + '</bdi>'; $('lg-m2v').innerHTML = '<bdi dir="ltr">' + s.m2 + '</bdi>'; $('lg-rv').innerHTML = '<bdi dir="ltr">' + s.r + '</bdi>';
  $('lg-f').innerHTML = '<bdi dir="ltr">' + t(F) + '</bdi>';
  $('lg-fbar').style.width = Math.min(100, F / 25 * 100) + '%';
}


/* ---------- استكشاف «السرعة الزاوية والخطية» (2-1) ---------- */
function exploreRotationHtml(ex){
  const ready = LS.simTouched.t && LS.simTouched.m;
  return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
  <div class="lr-panel"><h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
  <div class="lr-sim">
    <svg class="lr-escene" viewBox="0 0 300 200" aria-hidden="true">
      <circle cx="150" cy="100" r="86" fill="rgba(124,92,252,.10)" stroke="currentColor" stroke-width="1.6" opacity=".8"/>
      <g id="lw-rot" style="transform-origin:150px 100px;transform-box:view-box">
        <line x1="150" y1="100" x2="236" y2="100" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 4" opacity=".5"/>
        <circle id="lw-a" cx="190" cy="100" r="7" fill="#f59e0b" stroke="#b45309" stroke-width="1.6"/>
        <circle cx="236" cy="100" r="7" fill="#22d3ee" stroke="#0e7490" stroke-width="1.6"/>
      </g>
      <circle cx="150" cy="100" r="3" fill="currentColor"/>
    </svg>
    <div class="lr-readout"><div><small>ω</small><b id="lw-w">—</b></div><div><small>r (النقطة البرتقالية)</small><b id="lw-r">—</b></div><div><small>v للنقطة البرتقالية</small><b id="lw-va">—</b></div><div><small>v لنقطة الحافة (1 m)</small><b id="lw-vb">—</b></div></div>
    <div class="lr-sim-ctl"><label for="lr-rw">السرعة الزاوية ω</label><input type="range" id="lr-rw" min="0" max="6" step="1" value="2"></div>
    <div class="lr-sim-ctl"><label for="lr-rr">بُعد النقطة البرتقالية r</label><input type="range" id="lr-rr" min="2" max="10" step="1" value="5"></div>
  </div>
  <div class="lr-note ${ready ? 'show' : ''}" id="lr-take">${ready ? esc(ex.takeaway) : 'غيّري السرعة الزاوية وبُعد النقطة لتظهر الخلاصة.'}</div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" ${ready ? '' : 'disabled'}>انتقلي إلى الشرح</button>`;
}
function startRotation(){
  LS.sim = {kind: 'rotation', w: 2, r: .5, ang: 0, last: 0, raf: 0};
  const loop = (ts) => {
    const s = LS.sim; if(!s || s.kind !== 'rotation') return;
    if(!s.last) s.last = ts; const dt = Math.min(.05, (ts - s.last) / 1000); s.last = ts;
    s.ang += s.w * dt * 57.3 * .5; rotationDraw(); s.raf = requestAnimationFrame(loop);
  };
  rotationDraw(); LS.sim.raf = requestAnimationFrame(loop);
}
function rotationInput(id, v){
  const s = LS.sim; if(!s) return;
  if(id === 'lr-rw'){ s.w = v; if(v >= 4) LS.simTouched.t = true; } else { s.r = v / 10; LS.simTouched.m = true; }
  exploreProgress();
}
function rotationDraw(){
  const s = LS.sim, $ = (i) => document.getElementById(i); if(!s || !$('lw-rot')) return;
  $('lw-rot').style.transform = `rotate(${(s.ang % 360).toFixed(1)}deg)`;
  $('lw-a').setAttribute('cx', (150 + 86 * s.r).toFixed(1));
  const t = (n) => String(Math.round(n * 10) / 10).replace('.', '٫');
  $('lw-w').innerHTML = '<bdi dir="ltr">' + s.w + ' rad/s</bdi>'; $('lw-r').innerHTML = '<bdi dir="ltr">' + t(s.r) + ' m</bdi>';
  $('lw-va').innerHTML = '<bdi dir="ltr">' + t(s.w * s.r) + ' m/s</bdi>'; $('lw-vb').innerHTML = '<bdi dir="ltr">' + t(s.w * 1) + ' m/s</bdi>';
}

/* ---------- استكشاف «العزم» (2-2) ---------- */
function exploreTorqueHtml(ex){
  const ready = LS.simTouched.t && LS.simTouched.m;
  return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
  <div class="lr-panel"><h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
  <div class="lr-sim">
    <svg class="lr-escene" viewBox="0 0 300 170" aria-hidden="true">
      <rect x="40" y="110" width="230" height="10" rx="5" fill="#94a3b8"/>
      <circle cx="40" cy="115" r="9" fill="#475569"/><circle cx="40" cy="115" r="3" fill="#fff"/>
      <path id="lt-f" d="" stroke="#f59e0b" stroke-width="4" stroke-linecap="round" fill="none"/>
      <circle id="lt-p" cx="150" cy="115" r="4.5" fill="#ef4444"/>
      <path id="lt-ang" d="" stroke="#7c5cfc" stroke-width="2" fill="none"/>
    </svg>
    <div class="lr-readout"><div><small>F</small><b id="lt-fv">—</b></div><div><small>r</small><b id="lt-rv">—</b></div><div><small>θ</small><b id="lt-av">—</b></div><div class="wide"><small>العزم τ = F r sin θ</small><b id="lt-t">—</b></div></div>
    <div class="lr-bars"><div class="lr-barrow"><span>τ</span><div class="lr-bar big alt"><i id="lt-bar" style="width:10%"></i></div></div></div>
    <div class="lr-sim-ctl"><label for="lr-tf">القوة F</label><input type="range" id="lr-tf" min="10" max="100" step="10" value="50"></div>
    <div class="lr-sim-ctl"><label for="lr-tr">بُعد نقطة التأثير r</label><input type="range" id="lr-tr" min="2" max="10" step="1" value="5"></div>
    <div class="lr-sim-ctl"><label for="lr-ta">زاوية القوة θ</label><input type="range" id="lr-ta" min="0" max="90" step="15" value="90"></div>
  </div>
  <div class="lr-note ${ready ? 'show' : ''}" id="lr-take">${ready ? esc(ex.takeaway) : 'غيّري بُعد نقطة التأثير وزاوية القوة لتظهر الخلاصة.'}</div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" ${ready ? '' : 'disabled'}>انتقلي إلى الشرح</button>`;
}
function startTorque(){ LS.esim = {F: 50, r: .5, a: 90}; torqueDraw(); }
function torqueInput(id, v){
  const s = LS.esim; if(!s) return;
  if(id === 'lr-tf') s.F = v; else if(id === 'lr-tr'){ s.r = v / 10; LS.simTouched.m = true; } else { s.a = v; LS.simTouched.t = true; }
  torqueDraw(); exploreProgress();
}
function torqueDraw(){
  const s = LS.esim, $ = (i) => document.getElementById(i); if(!s || !$('lt-f')) return;
  const x = 40 + s.r * 230, y = 115, a = s.a * Math.PI / 180, L = 14 + s.F * .8;
  const ex = x + L * Math.cos(a), ey = y - L * Math.sin(a), hx = (d) => d * Math.cos(a), hy = (d) => d * Math.sin(a);
  $('lt-p').setAttribute('cx', x); $('lt-p').setAttribute('cy', y);
  const c = (ang, d) => `${(ex - d * Math.cos(ang)).toFixed(1)} ${(ey + d * Math.sin(ang)).toFixed(1)}`;
  $('lt-f').setAttribute('d', `M${x} ${y}L${ex.toFixed(1)} ${ey.toFixed(1)}M${c(a - .45, 9)}L${ex.toFixed(1)} ${ey.toFixed(1)}L${c(a + .45, 9)}`);
  $('lt-ang').setAttribute('d', s.a > 0 ? `M${x + 24} ${y}A24 24 0 0 0 ${(x + 24 * Math.cos(a)).toFixed(1)} ${(y - 24 * Math.sin(a)).toFixed(1)}` : '');
  const tau = s.F * s.r * Math.sin(a), t = (n) => String(Math.round(n * 10) / 10).replace('.', '٫');
  $('lt-fv').innerHTML = '<bdi dir="ltr">' + s.F + ' N</bdi>'; $('lt-rv').innerHTML = '<bdi dir="ltr">' + t(s.r) + ' m</bdi>'; $('lt-av').innerHTML = '<bdi dir="ltr">' + s.a + '°</bdi>';
  $('lt-t').innerHTML = '<bdi dir="ltr">' + t(tau) + ' N.m</bdi>'; $('lt-bar').style.width = Math.min(100, tau / 100 * 100) + '%';
}

/* ---------- استكشاف «الشغل» و«الآلة» (فصل 4) ---------- */
function exploreWorkHtml(ex){
  const ready = LS.simTouched.t && LS.simTouched.m;
  return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
  <div class="lr-panel"><h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
  <div class="lr-sim">
    <svg class="lr-escene" viewBox="0 0 300 150" aria-hidden="true">
      <line x1="20" y1="120" x2="280" y2="120" stroke="currentColor" stroke-width="1.5" opacity=".5"/>
      <rect id="lw-box" x="110" y="90" width="44" height="30" rx="5" fill="#f59e0b"/>
      <path id="lw-f" d="" stroke="#ef4444" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path id="lw-fx" d="" stroke="#22c55e" stroke-width="3" stroke-dasharray="4 3" fill="none"/>
    </svg>
    <div class="lr-readout"><div><small>القوة F</small><b id="lw-fv">—</b></div><div><small>الزاوية θ</small><b id="lw-av">—</b></div><div class="wide"><small>الشغل W = F d cos θ  (d = 2 m)</small><b id="lw-w">—</b></div></div>
    <div class="lr-bars"><div class="lr-barrow"><span>W</span><div class="lr-bar big alt"><i id="lw-bar" style="width:10%"></i></div></div></div>
    <div class="lr-sim-ctl"><label for="lr-wf">القوة F</label><input type="range" id="lr-wf" min="10" max="50" step="10" value="30"></div>
    <div class="lr-sim-ctl"><label for="lr-wa">زاوية القوة عن الإزاحة θ</label><input type="range" id="lr-wa" min="0" max="90" step="15" value="0"></div>
  </div>
  <div class="lr-note ${ready ? 'show' : ''}" id="lr-take">${ready ? esc(ex.takeaway) : 'غيّري القوة ثم الزاوية لتظهر الخلاصة.'}</div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" ${ready ? '' : 'disabled'}>انتقلي إلى الشرح</button>`;
}
function startWork(){ LS.esim = {F: 30, a: 0}; workDraw(); }
function workInput(id, v){
  const s = LS.esim; if(!s) return;
  if(id === 'lr-wf'){ s.F = v; LS.simTouched.t = true; } else { s.a = v; LS.simTouched.m = true; }
  workDraw(); exploreProgress();
}
function workDraw(){
  const s = LS.esim, $ = (i) => document.getElementById(i); if(!s || !$('lw-f')) return;
  const a = s.a * Math.PI / 180, L = 20 + s.F * 1.4, x0 = 132, y0 = 90, ex = x0 + L * Math.cos(a), ey = y0 - L * Math.sin(a);
  $('lw-f').setAttribute('d', `M${x0} ${y0}L${ex.toFixed(1)} ${ey.toFixed(1)}`);
  $('lw-fx').setAttribute('d', `M${x0} ${y0}L${ex.toFixed(1)} ${y0}`);
  const W = s.F * 2 * Math.cos(a), t = (n) => String(Math.round(n * 10) / 10).replace('.', '٫');
  $('lw-fv').innerHTML = '<bdi dir="ltr">' + s.F + ' N</bdi>'; $('lw-av').innerHTML = '<bdi dir="ltr">' + s.a + '°</bdi>';
  $('lw-w').innerHTML = '<bdi dir="ltr">' + t(W) + ' J</bdi>'; $('lw-bar').style.width = Math.max(1, W / 100 * 100) + '%';
}
function exploreMachineHtml(ex){
  const ready = LS.simTouched.t && LS.simTouched.m;
  return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
  <div class="lr-panel"><h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
  <div class="lr-sim">
    <svg class="lr-escene" viewBox="0 0 300 150" aria-hidden="true">
      <polygon points="40,125 260,125 260,60" fill="#cbd5e1"/><rect id="lm-box" x="150" y="80" width="34" height="24" rx="4" fill="#7c5cfc" transform="rotate(-15 167 92)"/>
    </svg>
    <div class="lr-readout"><div><small>الشغل المبذول W<sub>i</sub></small><b id="lm-wi">—</b></div><div><small>الشغل الناتج W<sub>o</sub></small><b id="lm-wo">—</b></div><div class="wide"><small>الفائدة الميكانيكية MA = IMA × الكفاءة</small><b id="lm-ma">—</b></div></div>
    <div class="lr-bars"><div class="lr-barrow"><span>W<sub>o</sub></span><div class="lr-bar big alt"><i id="lm-bar" style="width:10%"></i></div></div></div>
    <div class="lr-sim-ctl"><label for="lr-mi">الفائدة المثالية IMA</label><input type="range" id="lr-mi" min="2" max="10" step="2" value="4"></div>
    <div class="lr-sim-ctl"><label for="lr-me">الكفاءة (قلّة الاحتكاك)</label><input type="range" id="lr-me" min="50" max="100" step="10" value="100"></div>
  </div>
  <div class="lr-note ${ready ? 'show' : ''}" id="lr-take">${ready ? esc(ex.takeaway) : 'غيّري الفائدة المثالية ثم الكفاءة لتظهر الخلاصة.'}</div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" ${ready ? '' : 'disabled'}>انتقلي إلى الشرح</button>`;
}
function startMachine(){ LS.esim = {ima: 4, eff: 100}; machineDraw(); }
function machineInput(id, v){
  const s = LS.esim; if(!s) return;
  if(id === 'lr-mi'){ s.ima = v; LS.simTouched.t = true; } else { s.eff = v; LS.simTouched.m = true; }
  machineDraw(); exploreProgress();
}
function machineDraw(){
  const s = LS.esim, $ = (i) => document.getElementById(i); if(!s || !$('lm-wi')) return;
  const Wi = 100, Wo = Wi * s.eff / 100, ma = s.ima * s.eff / 100, t = (n) => String(Math.round(n * 10) / 10).replace('.', '٫');
  $('lm-wi').innerHTML = '<bdi dir="ltr">' + Wi + ' J</bdi>'; $('lm-wo').innerHTML = '<bdi dir="ltr">' + t(Wo) + ' J</bdi>'; $('lm-ma').innerHTML = '<bdi dir="ltr">' + t(ma) + '</bdi>';
  $('lm-bar').style.width = Wo + '%';
}

/* ---------- استكشاف «الدفع» و«الارتداد» (فصل 3) ---------- */
function exploreImpulseHtml(ex){
  const ready = LS.simTouched.t && LS.simTouched.m;
  return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
  <div class="lr-panel"><h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
  <div class="lr-sim">
    <svg class="lr-escene" viewBox="0 0 300 150" aria-hidden="true">
      <line x1="20" y1="120" x2="280" y2="120" stroke="currentColor" stroke-width="1.5" opacity=".5"/>
      <rect id="li-car" x="40" y="86" width="70" height="30" rx="8" fill="#7c5cfc"/><circle cx="58" cy="118" r="7" fill="#334155"/><circle cx="94" cy="118" r="7" fill="#334155"/>
      <rect id="li-wall" x="226" y="50" width="26" height="70" rx="4" fill="#64748b"/>
      <path id="li-f" d="" stroke="#ef4444" stroke-width="5" stroke-linecap="round" fill="none"/>
    </svg>
    <div class="lr-readout"><div><small>التغير في الزخم</small><b id="li-p">—</b></div><div><small>زمن التلامس Δt</small><b id="li-t">—</b></div><div class="wide"><small>القوة المتوسطة F = Δp ÷ Δt</small><b id="li-fv">—</b></div></div>
    <div class="lr-bars"><div class="lr-barrow"><span>F</span><div class="lr-bar big alt"><i id="li-bar" style="width:10%"></i></div></div></div>
    <div class="lr-sim-ctl"><label for="lr-ip">التغير في الزخم Δp</label><input type="range" id="lr-ip" min="500" max="2000" step="500" value="1000"></div>
    <div class="lr-sim-ctl"><label for="lr-it">زمن التلامس Δt</label><input type="range" id="lr-it" min="1" max="10" step="1" value="1"></div>
  </div>
  <div class="lr-note ${ready ? 'show' : ''}" id="lr-take">${ready ? esc(ex.takeaway) : 'غيّري الزمن والتغير في الزخم لتظهر الخلاصة.'}</div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" ${ready ? '' : 'disabled'}>انتقلي إلى الشرح</button>`;
}
function startImpulse(){ LS.esim = {p: 1000, t: .1}; impulseDraw(); }
function impulseInput(id, v){
  const s = LS.esim; if(!s) return;
  if(id === 'lr-ip'){ s.p = v; LS.simTouched.t = true; } else { s.t = v / 10; LS.simTouched.m = true; }
  impulseDraw(); exploreProgress();
}
function impulseDraw(){
  const s = LS.esim, $ = (i) => document.getElementById(i); if(!s || !$('li-f')) return;
  const F = s.p / s.t, L = Math.min(110, 12 + F / 100);
  $('li-f').setAttribute('d', `M226 85L${226 - L} 85M${226 - L + 10} 76L${226 - L} 85L${226 - L + 10} 94`);
  $('li-p').innerHTML = '<bdi dir="ltr">' + s.p + ' kg.m/s</bdi>'; $('li-t').innerHTML = '<bdi dir="ltr">' + String(s.t).replace('.', '٫') + ' s</bdi>';
  $('li-fv').innerHTML = '<bdi dir="ltr">' + Math.round(F) + ' N</bdi>'; $('li-bar').style.width = Math.min(100, F / 20000 * 100) + '%';
}
function exploreRecoilHtml(ex){
  const ready = LS.simTouched.t && LS.simTouched.m;
  return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
  <div class="lr-panel"><h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
  <div class="lr-sim">
    <svg class="lr-escene" viewBox="0 0 300 130" aria-hidden="true">
      <rect x="10" y="100" width="280" height="8" rx="4" fill="#bae6fd"/>
      <g id="lc-a"><circle cx="110" cy="52" r="12" fill="#7c5cfc"/><rect x="100" y="64" width="20" height="30" rx="6" fill="#7c5cfc"/></g>
      <g id="lc-b"><circle cx="190" cy="48" r="16" fill="#f59e0b"/><rect x="176" y="64" width="28" height="30" rx="7" fill="#f59e0b"/></g>
      <path id="lc-fa" d="" stroke="#ef4444" stroke-width="4" stroke-linecap="round" fill="none"/><path id="lc-fb" d="" stroke="#22c55e" stroke-width="4" stroke-linecap="round" fill="none"/>
    </svg>
    <div class="lr-readout"><div><small>سرعة الأول (60 kg)</small><b id="lc-v1">—</b></div><div><small>سرعة الثاني</small><b id="lc-v2">—</b></div><div class="wide"><small>مجموع الزخمين</small><b id="lc-sum">—</b></div></div>
    <div class="lr-sim-ctl"><label for="lr-cm">كتلة المتزلج الثاني</label><input type="range" id="lr-cm" min="30" max="120" step="30" value="90"></div>
    <div class="lr-sim-ctl"><label for="lr-cv">قوة التدافع (سرعة الأول)</label><input type="range" id="lr-cv" min="1" max="5" step="1" value="3"></div>
  </div>
  <div class="lr-note ${ready ? 'show' : ''}" id="lr-take">${ready ? esc(ex.takeaway) : 'غيّري الكتلة ثم قوة التدافع لتظهر الخلاصة.'}</div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" ${ready ? '' : 'disabled'}>انتقلي إلى الشرح</button>`;
}
function startRecoil(){ LS.esim = {m: 90, v: 3}; recoilDraw(); }
function recoilInput(id, v){
  const s = LS.esim; if(!s) return;
  if(id === 'lr-cm'){ s.m = v; LS.simTouched.m = true; } else { s.v = v; LS.simTouched.t = true; }
  recoilDraw(); exploreProgress();
}
function recoilDraw(){
  const s = LS.esim, $ = (i) => document.getElementById(i); if(!s || !$('lc-a')) return;
  const v2 = 60 * s.v / s.m, d1 = s.v * 14, d2 = v2 * 14, t = (n) => String(Math.round(n * 100) / 100).replace('.', '٫');
  $('lc-a').style.transform = `translateX(${-d1}px)`; $('lc-b').style.transform = `translateX(${d2}px)`;
  $('lc-a').style.transition = $('lc-b').style.transition = 'transform .4s cubic-bezier(.34,1.56,.64,1)';
  $('lc-fa').setAttribute('d', `M${108 - d1} 112L${108 - d1 - 14 - s.v * 6} 112`); $('lc-fb').setAttribute('d', `M${192 + d2} 112L${192 + d2 + 14 + v2 * 6} 112`);
  $('lc-v1').innerHTML = '<bdi dir="ltr">' + s.v + ' m/s ←</bdi>'; $('lc-v2').innerHTML = '<bdi dir="ltr">' + t(v2) + ' m/s →</bdi>';
  $('lc-sum').innerHTML = '<bdi dir="ltr">' + (60 * s.v) + ' − ' + Math.round(s.m * v2) + ' = 0</bdi>';
}

/* ---------- استكشاف «الاستقرار» (2-3) ---------- */
function exploreStabilityHtml(ex){
  const ready = LS.simTouched.t && LS.simTouched.m;
  return `
  ${banner('explore', 'استكشاف', 'الخطوة 2')}
  <div class="lr-panel"><h3 class="lr-h">${esc(ex.title)}</h3>
    <ol class="lr-list num">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
  <div class="lr-sim">
    <svg class="lr-escene" viewBox="0 0 300 210" aria-hidden="true">
      <rect x="0" y="176" width="300" height="34" fill="rgba(34,197,94,.25)"/><line x1="0" y1="176" x2="300" y2="176" stroke="currentColor" stroke-width="1.5" opacity=".6"/>
      <g id="ls-box" style="transition:transform .35s cubic-bezier(.34,1.56,.64,1)">
        <rect id="ls-r" x="150" y="76" width="70" height="100" rx="3" fill="#a78bfa" stroke="#5b21b6" stroke-width="2"/>
        <circle id="ls-cm" cx="185" cy="126" r="5.5" fill="#fff" stroke="#ef4444" stroke-width="2.4"/>
      </g>
      <line id="ls-v" x1="185" y1="126" x2="185" y2="176" stroke="#ef4444" stroke-width="1.6" stroke-dasharray="4 4"/>
      <circle id="ls-pv" cx="220" cy="176" r="4" fill="#0ea5e9"/>
    </svg>
    <div class="lr-readout"><div><small>عرض القاعدة</small><b id="ls-wv">—</b></div><div><small>زاوية الانقلاب</small><b id="ls-tv">—</b></div><div class="wide"><small>الحالة</small><b id="ls-state">—</b></div></div>
    <div class="lr-sim-ctl"><label for="lr-sw">عرض القاعدة</label><input type="range" id="lr-sw" min="30" max="110" step="20" value="70"></div>
    <div class="lr-sim-ctl"><label for="lr-st">ميل الصندوق</label><input type="range" id="lr-st" min="0" max="70" step="1" value="0"></div>
  </div>
  <div class="lr-note ${ready ? 'show' : ''}" id="lr-take">${ready ? esc(ex.takeaway) : 'أمِلي الصندوق حتى ينقلب، ثم غيّري عرض القاعدة وكرّري.'}</div>
  <button class="btn btn-primary lr-cta" id="lr-explore-next" data-l="next" ${ready ? '' : 'disabled'}>انتقلي إلى الشرح</button>`;
}
function startStability(){ LS.esim = {w: 70, tilt: 0, tipped: false}; stabilityDraw(); }
function stabilityInput(id, v){
  const s = LS.esim; if(!s) return;
  if(id === 'lr-sw'){ s.w = v; LS.simTouched.m = true; } else { s.tilt = v; }
  stabilityDraw(); exploreProgress();
}
function stabilityDraw(){
  const s = LS.esim, $ = (i) => document.getElementById(i); if(!s || !$('ls-r')) return;
  const h = 100, px = 190, w = s.w, tipAng = Math.atan(w / h) * 180 / Math.PI, tipped = s.tilt >= tipAng;
  $('ls-pv').setAttribute('cx', px); $('ls-r').setAttribute('x', px - w); $('ls-r').setAttribute('width', w); $('ls-r').setAttribute('y', 176 - h);
  const cmx = px - w / 2, cmy = 176 - h / 2;
  $('ls-cm').setAttribute('cx', cmx); $('ls-cm').setAttribute('cy', cmy);
  const box = $('ls-box'); box.style.transformOrigin = px + 'px 176px'; box.style.transformBox = 'view-box';
  box.style.transform = `rotate(${tipped ? 90 : s.tilt}deg)`;
  const a = s.tilt * Math.PI / 180, cx2 = px + (-w / 2) * Math.cos(a) - (-h / 2) * Math.sin(a), cy2 = 176 + (-w / 2) * Math.sin(a) + (-h / 2) * Math.cos(a);
  $('ls-v').setAttribute('x1', tipped ? cmx : cx2.toFixed(1)); $('ls-v').setAttribute('y1', tipped ? cmy : cy2.toFixed(1)); $('ls-v').setAttribute('x2', tipped ? cmx : cx2.toFixed(1)); $('ls-v').setAttribute('y2', 176);
  $('ls-v').style.opacity = tipped ? 0 : 1;
  $('ls-wv').innerHTML = '<bdi dir="ltr">' + w + '</bdi>'; $('ls-tv').innerHTML = '<bdi dir="ltr">' + Math.round(tipAng) + '°</bdi>';
  $('ls-state').textContent = tipped ? 'ينقلب! مركز الكتلة خرج عن القاعدة' : s.tilt === 0 ? 'مستقر' : 'يعود إلى وضعه (مركز الكتلة فوق القاعدة)';
  if(tipped){ s.tipped = true; LS.simTouched.t = true; }
}

/* ---------- لعبة «المنزلق» العامة (1-1 «مدار على المقاس» و1-2 «قوة على المقاس») ---------- */
function slideIntro(){
  const g = gameOf(), r = (LS.progress[LS.lessonId] || {}).gameScore || 0;
  return `
  <div class="lg lb lg-intro ls-${g.theme}">
    <div class="lg-title">${ic('target', 26)}<span>${esc(g.title)}</span></div>
    <p>${g.intro}</p>
    <ul class="lg-rules">${g.rules.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    ${r ? `<div class="lr-chip">أفضل نتيجة لك: ${r}/100</div>` : ''}
    <button class="btn btn-primary lr-cta" data-l="game-start">ابدئي اللعبة</button>
  </div>`;
}
function startSlide(){ LS.game = {type: 'slide', theme: gameOf().theme, i: 0, score: 0, correct: 0, locked: false, x: 0}; renderSlide(); }
const fmtN = (n) => String(Math.round(n * 100) / 100).replace('.', '٫');
function renderSlide(){
  const g = LS.game, gm = gameOf(), r = gm.rounds[g.i];
  g.x = r.min; g.locked = false;
  document.getElementById('lr-body').innerHTML = `
  <div class="lg lb ls-${gm.theme}">
    <div class="lg-top"><span>الجولة <bdi dir="ltr">${g.i + 1}/${gm.rounds.length}</bdi></span><span>${g.score} نقطة</span></div>
    <div class="lb-text">${esc(r.t)}</div>
    <svg class="ls-ring" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" class="bg"/><circle id="ls-arc" cx="60" cy="60" r="50" class="fg" stroke-dasharray="314.2" stroke-dashoffset="314.2"/></svg>
    <div class="lm-q">${esc(r.k)} = <bdi dir="ltr"><b id="ls-x" class="lb-x">${fmtN(r.min)}</b> ${esc(r.unit)}</bdi></div>
    <div class="lm-ctl"><button class="lm-step" data-l="s-fine" data-d="-1" aria-label="أنقصي">−</button>
      <input type="range" id="lr-S" min="${r.min}" max="${r.max}" step="${r.step}" value="${r.min}"><button class="lm-step" data-l="s-fine" data-d="1" aria-label="زيدي">+</button></div>
    <button class="btn btn-primary lr-cta" id="ls-go" data-l="s-check">${gm.btn || (gm.theme === 'kep' ? 'ثبّتي المدار' : 'ثبّتي القوة')}</button>
    <div class="lg-msg" id="lg-msg"></div>
  </div>`;
  setSlide(r.min);
}
function setSlide(x){
  const g = LS.game; if(!g || g.locked) return;
  const r = gameOf().rounds[g.i];
  g.x = clamp(x, r.min, r.max);
  const inp = document.getElementById('lr-S'); if(inp) inp.value = g.x;
  const xe = document.getElementById('ls-x'); if(xe) xe.textContent = fmtN(g.x);
  const arc = document.getElementById('ls-arc'); if(arc) arc.style.strokeDashoffset = (314.2 * (1 - (g.x - r.min) / (r.max - r.min))).toFixed(1);
}
function checkSlide(){
  const g = LS.game; if(!g || g.locked) return;
  g.locked = true;
  const r = gameOf().rounds[g.i], diff = Math.abs(g.x - r.ans);
  const pts = diff <= r.step * 0.5 + r.ans * 0.02 ? 10 : diff <= Math.max(r.ans * 0.1, r.step * 2) ? 5 : 0;
  g.score += pts; if(pts === 10) g.correct++;
  const head = pts === 10 ? 'إصابة دقيقة!' : pts === 5 ? 'قريب جدًا.' : 'ابتعدتِ عن القيمة.';
  const msg = document.getElementById('lg-msg');
  msg.className = 'lg-msg ' + (pts ? 'good' : 'bad');
  msg.innerHTML = `<b>${head}</b><br>${r.calc}<br>الجواب: <b dir="ltr">${fmtN(r.ans)} ${esc(r.unit)}</b> · +${pts} نقطة
    <button class="btn btn-primary lr-cta" data-l="s-next">${g.i >= gameOf().rounds.length - 1 ? 'عرض النتيجة' : 'الجولة التالية'}</button>`;
  document.getElementById('ls-go').hidden = true;
  popEl(msg);
}
function slideNext(){
  const g = LS.game;
  if(g.i < gameOf().rounds.length - 1){ g.i++; renderSlide(); return; }
  const kep = gameOf().theme === 'kep';
  gameEnd('target', 'انتهت اللعبة', g, 'جولات دقيقة', gameOf().tip || (kep ? 'تذكري: T² ∝ r³، فإذا زاد البُعد كثيرًا زاد الزمن الدوري أكثر.' : 'تذكري: F تتناسب مع m₁m₂ وعكسيًا مع r²، وg = F ÷ m.'));
}

/* ---------- شاشة نهاية لعبة (للألعاب الجديدة) ---------- */
async function gameEnd(icon, title, g, label, tip){
  const prev = (LS.progress[LS.lessonId] || {}).gameScore || 0;
  await persist(LS.lessonId, {gameScore: Math.max(prev, g.score)});
  const stars = g.score >= 90 ? 3 : g.score >= 60 ? 2 : g.score >= 30 ? 1 : 0;
  document.getElementById('lr-body').innerHTML = `
  <div class="lg lg-intro ${g.type === 'catch' ? 'lc' : 'lb'}${g.theme ? ' ls-' + g.theme : ''}">
    <div class="lg-title">${ic(icon, 26)}<span>${esc(title)}</span></div>
    <div class="lg-stars">${[0, 1, 2].map(i => `<span class="${i < stars ? 'on' : ''}">${ic('star', 34)}</span>`).join('')}</div>
    <div class="lg-final"><span id="lg-fs">0</span><small>/100</small></div>
    <p>${g.correct} ${label} من ${gameOf().rounds.length}. ${esc(tip)}</p>
    <div class="lr-two"><button class="btn lr-cta" data-l="game-start">${ic('redo', 16)} العبي مجددًا</button><button class="btn btn-primary lr-cta" data-l="next">متابعة</button></div>
  </div>`;
  countTo(document.getElementById('lg-fs'), g.score, '');
  if(g.score >= 80) setTimeout(confetti, 200);
}

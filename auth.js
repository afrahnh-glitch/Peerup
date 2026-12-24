import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile, sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, serverTimestamp, collection, getDocs, query, where,
  writeBatch, updateDoc, deleteField
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import {
  getStorage, ref, uploadBytes, getDownloadURL, deleteObject
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-storage.js";
import { firebaseConfig } from "./firebase-config.js";
import {
  fetchSubjects, fetchLessons, fetchLesson, seedInitialContent, addLesson,
  createPost, fetchPostsForLesson, createQuestion, fetchQuestionsWithAnswers,
  createAnswer, fetchAnswersForQuestion,
  fetchPendingPosts, approvePost, rejectPost, deletePost,
  attachLikeInfo, likePost, computeStudentPoints, fetchLeaderboard,
  fetchChallenge, setChallenge, challengeKeyOf, challengeAlsoKeysOf, challengeHistoryList, mergeIntoCurrentChallenge, fetchChallengeAnswers, computeTeacherStats, SECTIONS, setSection, computeWeeklyHighlights,
  attachBookmarkInfo, addBookmark, removeBookmark, fetchBookmarkedPosts,
  fetchAllApprovedPosts, fetchAllChallengeAnswers, isChallengePost, deletePostRelated, deletePostDoc, invalidateActivityCache,
  setAvatar, attachAvatarInfo, fetchAvatarsFor,
  submitLandingComment, fetchLandingComments, deleteLandingComment,
  fetchWinnerAnnouncement, setWinnerAnnouncement,
} from "./content.js";
import * as Learn from "./learn.js";
import { ART } from './learn-art.js';
import {
  MindMapEditor, mmSerialize, mmThumbSvg, mmNodeCount, mmSetDefaultTitle, mmEsc, mmNodesLabel,
} from "./mindmap.js";

/* ==================================================================
   نظام أيقونات موحّد: SVG بسيط بنفس سماكة الخط لكل أيقونات الواجهة
   (التنقل، الأزرار، الشارات)، بدل الإيموجي المتفرّقة. تستخدم currentColor
   فتتبع لون النص تلقائيًا بالوضعين الفاتح والداكن بدون أي نسخة إضافية.
   الإيموجي التعبيرية (التوست، الاحتفالات، الحالات الفارغة) بقيت كما هي —
   هذي صوت المنصة، مو عناصر واجهة تحتاج توحيد.
   ================================================================== */
const ICONS = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9a1 1 0 0 0 1 1H9a1 1 0 0 0 1-1v-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v4a1 1 0 0 0 1 1h2.5a1 1 0 0 0 1-1v-9"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9.2a2.7 2.7 0 1 1 3.9 2.4c-.9.5-1.2 1-1.2 2"/><circle cx="12" cy="16.9" r=".2" fill="currentColor"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 5H5.3a2 2 0 0 0 0 4H7"/><path d="M16 5h2.7a2 2 0 0 1 0 4H17"/><path d="M12 13v3"/><path d="M9 20h6"/><path d="M10 16.5h4v2a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-2Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  lightbulb: '<path d="M9.5 18h5"/><path d="M10.3 21h3.4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2.2h5.2c0-1 .4-1.7 1-2.2A6 6 0 0 0 12 3Z"/>',
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1-2h7l1 2h2A1.5 1.5 0 0 1 20 8.5v10A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-10Z"/><circle cx="12" cy="13" r="3.4"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/><path d="M9 21h6"/>',
  map: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="8.3" r="1.9"/><circle cx="7.6" cy="15" r="1.9"/><circle cx="16.4" cy="15" r="1.9"/><path d="M12 10.2 8.4 13.4M12 10.2l3.6 3.2"/>',
  check: '<path d="M4 12.5 9.5 18 20 6.5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><path d="M6.5 7l1 13a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1l1-13"/>',
  bookmark: '<path d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4-6.5 4V5a1 1 0 0 1 1-1Z"/>',
  search: '<circle cx="11" cy="11" r="6.3"/><path d="M20 20l-4.3-4.3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.3M12 19.2v2.3M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.3M19.2 12h2.3M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>',
  moon: '<path d="M20 14.3A8.4 8.4 0 1 1 9.7 4a6.9 6.9 0 0 0 10.3 10.3Z"/>',
  stats: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  inbox: '<path d="M4 13 6.2 5.6A1 1 0 0 1 7.2 5h9.6a1 1 0 0 1 1 .6L20 13"/><path d="M4 13h4.8l1 2.4h4.4l1-2.4H20v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5Z"/>',
  refresh: '<path d="M4 11a8 8 0 0 1 14-5.2M20 13a8 8 0 0 1-14 5.2"/><path d="M18 3v4.5h-4.5M6 21v-4.5h4.5"/>',
  edit: '<path d="M4 20h4.2L19 9.2a2 2 0 0 0 0-2.8l-1.4-1.4a2 2 0 0 0-2.8 0L4 15.8V20Z"/><path d="M13.5 6.5l4 4"/>',
  save: '<path d="M5 4h11l3 3v13H5V4Z"/><path d="M8 4v5h7V4"/><path d="M8 14h8v6H8v-6Z"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8L12 3.5Z"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1"/><path d="M16 5.6a3.2 3.2 0 0 1 0 5.8"/><path d="M18 14.3a5 5 0 0 1 3 4.7v1"/>',
  flame: '<path d="M12 3c.5 3-1.5 4.5-3 6.5A6.5 6.5 0 0 0 7.5 14 4.5 4.5 0 0 0 12 20a4.5 4.5 0 0 0 4.5-4.5c0-2-1-3-2-4.2-.3 1.2-.9 1.9-1.7 2.2C13.4 10.5 13.3 6.5 12 3Z"/>',
  rocket: '<path d="M12 3c3.5 1.8 5.5 5.2 5.5 9v3.5h-11V12c0-3.8 2-7.2 5.5-9Z"/><circle cx="12" cy="10" r="1.7"/><path d="M6.5 13.5 4 16.5v2.5l3.5-1.5M17.5 13.5l2.5 3v2.5l-3.5-1.5"/><path d="M10.5 18.5 12 21l1.5-2.5"/>',
  chat: '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4.5 3.5V16H6a2 2 0 0 1-2-2V6Z"/>',
  teacher: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5 2.5 9Z"/><path d="M6.5 11.3V16c0 1.4 2.5 2.7 5.5 2.7s5.5-1.3 5.5-2.7v-4.7"/><path d="M21.5 9v5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  checkcircle: '<circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.8 2.8L16.3 9.5"/>',
};
function icon(name, size = 20){
  const d = ICONS[name];
  if(!d) return '';
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}

/* ==================================================================
   نظام الصور الشخصية (Avatar): 6 شخصيات جاهزة مدمجة بالمشروع (SVG، بدون
   أي خدمة خارجية)، أو رابط صورة مرفوعة من الجهاز، أو حرف افتراضي.
   avatarHtml() هي نقطة الاستخدام الموحّدة بكل مكان يظهر فيه ملف طالبة.
   ================================================================== */
const AVATAR_IDS = ['avatar-01', 'avatar-02', 'avatar-03', 'avatar-04', 'avatar-05', 'avatar-06'];

// روابط الوسائط المسموحة فقط: ملفات Firebase Storage، أو ملفات محلية مؤقتة
// (معاينة قبل الرفع)، أو صور/صوت مضمّنة قديمة. أي رابط آخر يُتجاهل تمامًا،
// ثم يُعقَّم كنص قبل إدراجه في الصفحة (حماية من حقن الكود XSS).
const SAFE_MEDIA_RE = /^(https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/|blob:|data:(image\/(png|jpe?g|webp|gif)|audio\/[a-z0-9.+-]+)[;,])/i;
function safeMediaUrl(u){
  const v = typeof u === 'string' ? u.trim() : '';
  return SAFE_MEDIA_RE.test(v) ? mmEsc(v) : '';
}

// profile-like: أي كائن فيه (avatarUrl أو avatarId) و(displayName أو studentName)
function avatarHtml(obj, size = 44){
  const name = obj.displayName || obj.studentName || '?';
  const url = obj.avatarUrl || obj.authorAvatarUrl;
  const aid = obj.avatarId || obj.authorAvatarId;
  const style = `width:${size}px; height:${size}px; border-radius:50%; flex-shrink:0; object-fit:cover; display:block;`;
  const safeUrl = safeMediaUrl(url);
  if(safeUrl) return `<img src="${safeUrl}" class="avatar-img" alt="" style="${style}">`;
  if(aid && AVATAR_IDS.includes(aid)) return `<img src="images/${aid}.webp" class="avatar-img" alt="" loading="lazy" decoding="async" width="${size}" height="${size}" style="${style}">`;
  const fs = Math.round(size * 0.42);
  return `<div class="avatar-fallback" style="${style} display:flex; align-items:center; justify-content:center; font-size:${fs}px;">${mmEsc(String(name)[0]||'?')}</div>`;
}

// الأسئلة فيها طبقتين (السؤال + إجاباته المتداخلة)، فنجمع كل المعرّفات
// من الطبقتين سوا ونطلبها بدُفعة واحدة بدل استدعاء منفصل لكل طبقة.
async function attachAvatarsToQuestions(questions){
  if(!questions.length) return questions;
  const allUids = [];
  questions.forEach(q => { allUids.push(q.studentUid); (q.answers||[]).forEach(a => allUids.push(a.studentUid)); });
  const map = await fetchAvatarsFor(db, allUids).catch(() => ({}));
  const pick = (uid) => ({authorAvatarId: (map[uid]||{}).avatarId || null, authorAvatarUrl: (map[uid]||{}).avatarUrl || null});
  return questions.map(q => ({
    ...q, ...pick(q.studentUid),
    answers: (q.answers || []).map(a => ({...a, ...pick(a.studentUid)})),
  }));
}

const POST_TYPES = {
  quick:   {emoji: '📝', label: 'شرح سريع'},
  image:   {emoji: '🖼️', label: 'صورة / خريطة مفاهيم'},
  example: {emoji: '💡', label: 'مثال من عندي'},
};

/* ---------- Firebase init ---------- */
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

/* ---------- state ---------- */
// تحية تتغيّر حسب وقت الجهاز: ٥ص–١١:٥٩ص صباح الخير، وإلا مساء الخير
function greetingWord(){
  const h = new Date().getHours();
  return (h >= 5 && h < 12) ? 'صباح الخير' : 'مساء الخير';
}
function effectiveTheme(){
  const stored = document.documentElement.getAttribute('data-theme');
  if(stored) return stored;
  return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
}
function applyTheme(theme){
  document.documentElement.setAttribute('data-theme', theme);
  try{ localStorage.setItem('peerup-theme', theme); }catch(_e){ /* تخزين محلي غير متاح، نكمل بدونه */ }
}
function toggleTheme(){
  applyTheme(effectiveTheme() === 'dark' ? 'light' : 'dark');
  setState({});
}

const state = {
  view: 'loading',      // loading | landing | authForm | studentHome | subjectLessons | lessonDetail | teacherHome
  role: null,            // 'student' | 'teacher'  (chosen on the landing screen)
  mode: 'login',         // 'login' | 'signup'
  loading: false,
  error: '',
  success: '',
  profile: null,         // {uid, role, displayName, email, points}
  guest: false,          // وضع الزائرة: تصفّح بلا حفظ
  subjects: [],
  lessons: [],
  currentLesson: null,
  posts: [],
  questions: [],
  allQuestions: [],
  shareLessonId: '',
  uploadingImage: false,
  expandedQuestions: new Set(),
  pendingPosts: [],
  myStats: null,
  challenge: null,
  teacherStats: null,
  leaderboard: [],
  savedPosts: [],
  avatarModalOpen: false,
  avatarUploading: false,
  allStudents: [],
  viewedStudent: null,
  viewedStats: null,
  landingComments: [],
  showLandingComments: false,
  winner: null,
  winnerDraft: null,
  winnerCandidates: [],
  history: [],           // in-app back stack once inside student/teacher screens
};

function setState(patch){ Object.assign(state, patch); render(); }

/* ---------- خريطة ذهنية: محرر حقيقي بملء الشاشة (mindmap.js) ----------
   الخريطة تُحفظ كبيانات منظّمة (عقد + علاقات + إحداثيات) داخل مستند المشاركة
   نفسه في Firestore — بدون صور، بدون Storage، بدون اشتراك مدفوع. */
let mapDoc = null;   // الخريطة الجاري بناؤها؛ تبقى بالذاكرة أثناء كتابة المشاركة
let mmOpen = null;   // المحرر المفتوح حاليًا (إن وُجد)
let attachMode = null;   // null | 'voice' | 'map' | 'photo' — المرفق المختار حاليًا بنموذج المشاركة

/* ---------- صورة حقيقية (Firebase Storage، يحتاج خطة Blaze) ----------
   نضغط الصورة بالمتصفح قبل الرفع (أقصى بُعد 1280px، JPEG) حتى ما يكبر
   حجم التخزين والنقل بدون داعٍ — خطة Blaze تُحاسَب على الاستخدام. ---------- */
let photoBlob = null;      // الصورة المضغوطة الجاهزة للرفع
let photoPreviewUrl = null; // رابط معاينة محلي (object URL)
function compressImage(file, maxDim = 1280, quality = 0.82){
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let {width, height} = img;
      if(width > maxDim || height > maxDim){
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale); height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('compress failed')), 'image/jpeg', quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('load failed')); };
    img.src = url;
  });
}
async function handlePhotoSelect(file){
  if(!file || !file.type.startsWith('image/')){ showToast('اختاري ملف صورة فقط.'); return; }
  try{
    const blob = await compressImage(file);
    if(photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    photoBlob = blob;
    photoPreviewUrl = URL.createObjectURL(blob);
  }catch(err){
    showToast('تعذّر تجهيز الصورة، جربي صورة ثانية.');
    return;
  }
  renderPhotoHost();
}
function discardPhoto(){
  if(photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
  photoBlob = null; photoPreviewUrl = null;
  renderPhotoHost();
}
// الصورة تُستخدم بصفحتين: مشاركة الشرح وتحدي الأسبوع
function renderPhotoHost(){
  if(state.view === 'challengeShare') renderChallengeAttach();
  else renderAttachArea();
}

/* ---------- اختيار الشعبة (1 / 2 / 3) ---------- */
async function handleSetSection(section){
  if(!SECTIONS.includes(section) || (state.profile && state.profile.section === section)) return;
  const prev = state.profile.section || null;
  setState({profile: {...state.profile, section}});
  try{
    await setSection(db, state.profile.uid, section);
    try{ localStorage.removeItem('pu_weekly'); }catch(_e){}
    const weekly = await cachedWeeklyHighlights().catch(() => state.weekly);
    setState({weekly});
    showToast('تم حفظ شعبتك');
  }catch(err){
    setState({profile: {...state.profile, section: prev}});
    showToast('صار خطأ أثناء الحفظ، حاولي مرة أخرى.');
  }
}

/* ---------- حفظ اختيار الصورة الشخصية (Avatar جاهز أو افتراضي) ---------- */
async function handleSetAvatar({avatarId, avatarUrl}){
  try{
    await setAvatar(db, state.profile.uid, {avatarId, avatarUrl});
    setState({
      profile: {...state.profile, avatarId, avatarUrl},
      avatarModalOpen: false,
    });
    showToast('✨ تم تحديث صورتك الشخصية');
  }catch(err){
    showToast('صار خطأ أثناء الحفظ، حاولي مرة أخرى.');
  }
}
/* ---------- رفع صورة شخصية من الجهاز (نفس أسلوب ضغط صور الشروحات) ---------- */
async function handleAvatarUpload(file){
  if(!file || !file.type.startsWith('image/')){ showToast('اختاري ملف صورة فقط.'); return; }
  setState({avatarUploading: true});
  try{
    const blob = await compressImage(file, 480, 0.85);
    const path = `avatars/${state.profile.uid}/${Date.now()}.jpg`;
    const fileRef = ref(storage, path);
    await uploadBytes(fileRef, blob, {contentType: 'image/jpeg'});
    const url = await getDownloadURL(fileRef);
    await setAvatar(db, state.profile.uid, {avatarId: null, avatarUrl: url});
    setState({
      profile: {...state.profile, avatarId: null, avatarUrl: url},
      avatarModalOpen: false, avatarUploading: false,
    });
    showToast('✨ تم تحديث صورتك الشخصية');
  }catch(err){
    setState({avatarUploading: false});
    showToast('تعذّر رفع الصورة. تأكدي من تفعيل Storage بمشروعك، أو جربي صورة أصغر.');
  }
}
let challengeMode = null; // null | 'text' | 'voice' | 'map' — طريقة الرد على تحدي اليوم

/* ---------- تسجيل صوتي: يُخزَّن كـ Base64 داخل نفس مستند المشاركة
   (بدون Firebase Storage)، بسقف مدة قصير يضمن بقاء الحجم صغيرًا جدًا. ---------- */
const VOICE_MAX_SECONDS = 60;
// التسجيل يُرفع لـ Firebase Storage ويُحفظ رابطه فقط بمستند Firestore (مستند Firestore حده 1MB)
const VOICE_MAX_BYTES = 2.5 * 1024 * 1024; // الحد داخل Storage (قواعد Storage 3MB)
let voiceNote = null;        // {dataUrl, duration} بعد انتهاء التسجيل
let mediaRecorder = null;
let mediaStream = null;
let recordChunks = [];
let recordStartMs = 0;
let recordTimer = null;

function fmtSec(s){ return '0:' + String(s).padStart(2, '0'); }
// يرفع التسجيل الصوتي لـ Storage ويرجّع {dataUrl: رابط, duration} (بدون الـblob)
async function uploadVoiceNote(voice){
  if(!voice) return null;
  if(!voice.blob) return {dataUrl: voice.dataUrl, duration: voice.duration};
  const type = voice.blob.type || 'audio/mp4';
  const ext = type.includes('webm') ? 'webm' : type.includes('ogg') ? 'ogg' : 'm4a';
  const fileRef = ref(storage, `voice/${state.profile.uid}/${Date.now()}.${ext}`);
  await uploadBytes(fileRef, voice.blob, {contentType: type.split(';')[0]});
  const url = await getDownloadURL(fileRef);
  return {dataUrl: url, duration: voice.duration};
}
function blobToDataUrl(blob){
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}
function renderVoiceArea(){
  const box = document.getElementById('voiceArea');
  if(!box) return;
  if(mediaRecorder && mediaRecorder.state === 'recording'){
    const elapsed = Math.floor((Date.now() - recordStartMs) / 1000);
    box.innerHTML = `
      <div class="voice-recording">
        <span class="voice-dot"></span> جارِ التسجيل… ${fmtSec(elapsed)} / ${fmtSec(VOICE_MAX_SECONDS)}
      </div>
      <button type="button" class="btn btn-coral" data-action="stop-voice">⏹️ إيقاف التسجيل</button>`;
  } else if(voiceNote){
    box.innerHTML = `
      <audio controls src="${safeMediaUrl(voiceNote.dataUrl)}" style="width:100%;"></audio>
      <div class="voice-actions">
        <button type="button" class="pill-btn" data-action="redo-voice">${icon('refresh',16)} إعادة التسجيل</button>
        <button type="button" class="pill-btn" data-action="discard-voice">${icon('trash',16)} حذف</button>
      </div>`;
  } else {
    box.innerHTML = `
      <button type="button" class="btn btn-primary" data-action="start-voice">${icon('mic',17)} ابدئي التسجيل</button>
      <div class="hint" style="text-align:center; margin-top:6px;">دقيقة واحدة كحد أقصى</div>`;
  }
}
async function startRecording(){
  if(!navigator.mediaDevices || !window.MediaRecorder){
    showToast('التسجيل الصوتي غير مدعوم على هذا المتصفح.');
    return;
  }
  try{
    mediaStream = await navigator.mediaDevices.getUserMedia({audio: true});
  }catch(err){
    showToast('ما قدرنا نوصل للميكروفون. تأكدي من إذن الوصول بإعدادات المتصفح.');
    return;
  }
  recordChunks = [];
  let mime = '';
  ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].forEach((m) => {
    if(!mime && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) mime = m;
  });
  try{
    mediaRecorder = new MediaRecorder(mediaStream, mime ? {mimeType: mime, audioBitsPerSecond: 24000} : {audioBitsPerSecond: 24000});
  }catch(err){
    showToast('التسجيل الصوتي غير مدعوم على هذا المتصفح.');
    mediaStream.getTracks().forEach(t => t.stop());
    mediaStream = null;
    return;
  }
  mediaRecorder.ondataavailable = (e) => { if(e.data && e.data.size) recordChunks.push(e.data); };
  mediaRecorder.onstop = async () => {
    const blob = new Blob(recordChunks, {type: mediaRecorder.mimeType || 'audio/webm'});
    const duration = Math.min(VOICE_MAX_SECONDS, Math.round((Date.now() - recordStartMs) / 1000));
    const dataUrl = await blobToDataUrl(blob);
    voiceNote = {dataUrl, duration, blob};
    if(mediaStream){ mediaStream.getTracks().forEach(t => t.stop()); mediaStream = null; }
    mediaRecorder = null;
    renderVoiceArea();
  };
  recordStartMs = Date.now();
  mediaRecorder.start();
  renderVoiceArea();
  recordTimer = setInterval(() => {
    const elapsed = Math.floor((Date.now() - recordStartMs) / 1000);
    if(elapsed >= VOICE_MAX_SECONDS) stopRecording();
    else renderVoiceArea();
  }, 500);
}
function stopRecording(){
  clearInterval(recordTimer); recordTimer = null;
  if(mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
}
function discardVoice(){
  voiceNote = null;
  renderVoiceArea();
}

function renderAttachArea(){
  const box = document.getElementById('attachArea');
  if(!box) return;
  box.innerHTML = `
    <div class="attach-toggle three">
      <button type="button" class="attach-opt ${attachMode==='photo'?'selected':''}" data-action="pick-attach" data-mode="photo">${icon('camera',17)} صورة</button>
      <button type="button" class="attach-opt ${attachMode==='voice'?'selected':''}" data-action="pick-attach" data-mode="voice">${icon('mic',17)} صوت</button>
      <button type="button" class="attach-opt ${attachMode==='map'?'selected':''}" data-action="pick-attach" data-mode="map">${icon('map',17)} خريطة</button>
    </div>
    ${attachMode==='photo' ? '<div id="photoArea" class="attach-body"></div>' : ''}
    ${attachMode==='voice' ? '<div id="voiceArea" class="attach-body"></div>' : ''}
    ${attachMode==='map' ? '<div id="mapPreview" class="attach-body mm-preview"></div>' : ''}`;
  if(attachMode === 'photo') renderPhotoArea();
  if(attachMode === 'voice') renderVoiceArea();
  if(attachMode === 'map') renderMapPreview();
}
function renderPhotoArea(){
  const box = document.getElementById('photoArea');
  if(!box) return;
  if(photoPreviewUrl){
    box.innerHTML = `
      <img src="${safeMediaUrl(photoPreviewUrl)}" class="photo-preview" alt="معاينة الصورة">
      <div class="voice-actions">
        <label class="pill-btn" for="photoInput">${icon('refresh',16)} استبدال الصورة</label>
        <button type="button" class="pill-btn" data-action="discard-photo">${icon('trash',16)} حذف</button>
      </div>
      <input type="file" id="photoInput" accept="image/*" style="display:none;">`;
  } else {
    box.innerHTML = `
      <label class="btn btn-primary" for="photoInput" style="display:flex; cursor:pointer;">${icon('camera',17)} اختاري أو صوّري صورة</label>
      <div class="hint" style="text-align:center; margin-top:6px;">تُضغط تلقائيًا قبل الرفع</div>
      <input type="file" id="photoInput" accept="image/*" style="display:none;">`;
  }
}

function currentPostLessonTitle(){
  const sel = document.getElementById('postLesson');
  return lessonTitleById((sel && sel.value) || state.shareLessonId);
}
function renderMapPreview(){
  const box = document.getElementById('mapPreview');
  if(!box) return;
  if(mapDoc && mmNodeCount(mapDoc) > 1){
    const data = mmSerialize(mapDoc);
    box.innerHTML = `
      <div class="mm-preview-card" data-action="open-mindmap">
        ${mmThumbSvg(data)}
        <div class="mm-preview-cap">${icon('map',15)} ${mmNodesLabel(data.nodes.length)} — اضغطي للتعديل</div>
      </div>
      <div class="mm-preview-actions">
        <button type="button" class="btn btn-primary" data-action="open-mindmap">${icon('edit',17)} تعديل الخريطة</button>
        <button type="button" class="pill-btn" data-action="clear-mindmap">${icon('trash',16)} مسح الخريطة</button>
      </div>`;
  } else {
    box.innerHTML = `
      <div class="mm-empty">
        <div class="mm-empty-planet">🪐</div>
        <div>ابني خريطة للدرس: فكرة رئيسية في المنتصف، فروع، وفروع فرعية مرتبطة بها.</div>
      </div>
      <button type="button" class="btn btn-primary" data-action="open-mindmap">${icon('map',17)} افتحي محرر الخريطة</button>`;
  }
}
function openMapEditor(){
  if(mmOpen) return;
  mmOpen = new MindMapEditor({
    doc: mapDoc,
    defaultTitle: currentPostLessonTitle(),
    title: 'خريطتي الذهنية',
    onChange: (d) => { mapDoc = d; },
    onClose: (d) => {
      mapDoc = (d && mmNodeCount(d) > 1) ? d : null;
      mmOpen = null;
      renderMapPreview();
    },
  });
}
function openMapViewer(postId){
  if(mmOpen) return;
  const post = (state.posts || []).find(p => p.id === postId)
            || (state.pendingPosts || []).find(p => p.id === postId);
  if(!post || !post.mindMap) return;
  mmOpen = new MindMapEditor({
    readOnly: true, data: post.mindMap, title: 'خريطة ' + (post.studentName || ''),
    onClose: () => { mmOpen = null; },
  });
}
// معاينة الخريطة داخل بطاقة المشاركة (للطالبات وللمعلمة قبل الاعتماد)
function mindMapBlock(p){
  const mm = p.mindMap;
  if(mm && Array.isArray(mm.nodes) && mm.nodes.length > 1){
    const svg = mmThumbSvg(mm);
    if(svg){
      return `
      <div class="mm-preview-card" data-action="view-mindmap" data-id="${p.id}">
        ${svg}
        <div class="mm-preview-cap">${icon('map',15)} خريطة ذهنية · ${mmNodesLabel(Math.min(mm.nodes.length, 40))} — اضغطي للعرض الكامل</div>
      </div>`;
    }
  }
  return p.shapesData && p.shapesData.length ? renderShapesMap(p.shapesData) : '';
}

/* مشاركات قديمة أُنشئت بمحرر الأشكال السابق: تبقى قابلة للعرض فقط */
const LEGACY_W = 300, LEGACY_H = 260;
function renderShapesMap(shapes){
  if(!shapes || !shapes.length) return '';
  const items = shapes.map(s => `
    <div class="map-shape map-shape-${s.type === 'circle' ? 'circle' : 'rect'}" style="left:${(Number(s.x)/LEGACY_W*100)}%; top:${(Number(s.y)/LEGACY_H*100)}%; background:${/^#[0-9a-fA-F]{3,8}$/.test(s.color) ? s.color : '#1E2E5C'};">
      <div class="shape-text">${mmEsc(s.text || '')}</div>
    </div>`).join('');
  return `<div class="map-canvas map-canvas-view">${items}</div>`;
}

function showToast(msg){
  const old = document.querySelector('.toast');
  if(old) old.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.querySelector('.shell').appendChild(t);
  setTimeout(() => t.remove(), 2400);
}

function comingSoon(){
  showToast('🚧 هذي الميزة بتُبنى بمرحلة قادمة');
}

/* ---------- Arabic error messages ---------- */
function mapAuthError(err){
  const code = err && err.code ? err.code : '';
  const map = {
    'auth/email-already-in-use': 'هذا البريد الإلكتروني مستخدم بالفعل. جرّبي تسجيل الدخول بدلًا من إنشاء حساب.',
    'auth/invalid-email': 'صيغة البريد الإلكتروني غير صحيحة.',
    'auth/weak-password': 'كلمة المرور ضعيفة، يجب أن تكون 6 أحرف على الأقل.',
    'auth/wrong-password': 'كلمة المرور غير صحيحة.',
    'auth/invalid-credential': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    'auth/user-not-found': 'لا يوجد حساب بهذا البريد الإلكتروني.',
    'auth/too-many-requests': 'محاولات كثيرة متتالية، حاولي مرة أخرى بعد قليل.',
    'permission-denied': 'رمز المعلمات غير صحيح. تأكدي من الرمز وحاولي مرة أخرى.',
  };
  return map[code] || 'صار خطأ غير متوقع، حاولي مرة أخرى.';
}

/* ---------- auth actions ---------- */
async function handleSignup({role, displayName, email, password, teacherCode}){
  setState({loading:true, error:'', success:''});
  let cred;
  try{
    cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, {displayName});

    // البريد لا يُحفظ في ملف المستخدمة (ملفات users يقرؤها الجميع لعرض الأسماء)،
    // فهو محفوظ أصلًا في Firebase Authentication.
    const payload = {
      uid: cred.user.uid,
      role,
      displayName: String(displayName || '').trim().slice(0, 60),
      points: 0,
      createdAt: serverTimestamp(),
    };
    if(role === 'teacher'){
      // رمز التفعيل يُكتب في مستند خاص teacherClaims/{uid} لا يقرؤه أحد، وفي
      // نفس الدفعة يُنشأ ملف المعلمة؛ القواعد ترفض الدفعة كاملة إذا كان الرمز خاطئًا.
      const batch = writeBatch(db);
      batch.set(doc(db, 'teacherClaims', cred.user.uid), {code: String(teacherCode || '').trim()});
      batch.set(doc(db, 'users', cred.user.uid), payload);
      await batch.commit();
    }else{
      await setDoc(doc(db, 'users', cred.user.uid), payload);
    }

    setState({loading:false, success: role==='teacher' ? 'تم تفعيل حساب المعلمة بنجاح ✅' : 'تم إنشاء حسابك بنجاح 🎉'});
    await loadProfileAndGo(cred.user.uid);
  }catch(err){
    // لو فشل إنشاء ملف Firestore (مثلًا رمز معلمات خاطئ) نحذف حساب الدخول
    // اللي انشأ توًا حتى تقدر الطالبة تعيد المحاولة بنفس البريد.
    if(cred && cred.user){
      try{ await cred.user.delete(); }catch(_e){ await signOut(auth); }
    }
    setState({loading:false, error: mapAuthError(err)});
  }
}

async function handleLogin({email, password}){
  setState({loading:true, error:'', success:''});
  try{
    const cred = await signInWithEmailAndPassword(auth, email, password);
    await loadProfileAndGo(cred.user.uid);
  }catch(err){
    setState({loading:false, error: mapAuthError(err)});
  }
}

// قراءة مع إعادة محاولة تلقائية عند انقطاع مؤقت (بدل عرض «خطأ» فورًا)
async function withRetry(fn, tries = 3){
  let last;
  for(let i = 0; i < tries; i++){
    try{ return await fn(); }
    catch(err){
      last = err;
      if(err && (err.code === 'permission-denied' || err.code === 'not-found')) break;
      await new Promise(r => setTimeout(r, 600 * (i + 1)));
    }
  }
  throw last;
}

// تنظيف الحقول الحساسة القديمة من ملف المستخدمة نفسها (البريد ورمز المعلمة)
function cleanupOwnProfile(uid, profile){
  if(!profile || !('email' in profile || 'activationCode' in profile)) return;
  updateDoc(doc(db, 'users', uid), {email: deleteField(), activationCode: deleteField()}).catch(() => {});
}
// المعلمة تنظّف ملفات الطالبات القديمة مرة واحدة على كل جهاز (في الخلفية)
async function cleanupAllProfilesOnce(){
  try{ if(localStorage.getItem('pu_cleanup_v1')) return; }catch(_e){}
  try{
    const snap = await getDocs(collection(db, 'users'));
    const dirty = snap.docs.filter(d => { const v = d.data(); return 'email' in v || 'activationCode' in v; });
    let failed = 0;
    for(const d of dirty){
      await updateDoc(doc(db, 'users', d.id), {email: deleteField(), activationCode: deleteField()}).catch(() => { failed++; });
    }
    // لا نعلّم التنظيف كمنتهٍ إلا إذا نجح كله (مثلًا بعد نشر القواعد الجديدة)
    if(!failed){ try{ localStorage.setItem('pu_cleanup_v1', '1'); }catch(_e){} }
  }catch(_e){}
}

// تحميل الملف مرة واحدة فقط حتى لو طُلب من أكثر من مكان بنفس الوقت
// (تسجيل الدخول + مستمع حالة الدخول كانا يحمّلانه مرتين).
let profileLoad = null;
function loadProfileAndGo(uid){
  if(profileLoad && profileLoad.uid === uid) return profileLoad.promise;
  const promise = doLoadProfile(uid).finally(() => { if(profileLoad && profileLoad.promise === promise) profileLoad = null; });
  profileLoad = {uid, promise};
  return promise;
}
async function doLoadProfile(uid){
  setState({view:'loading', loadError: false});
  let snap;
  try{
    snap = await withRetry(() => getDoc(doc(db, 'users', uid)));
  }catch(err){
    // انقطاع الشبكة: رسالة واضحة بزر إعادة، بدل شاشة «صار خطأ»
    setState({loading:false, view:'loadError', retryUid: uid});
    return;
  }
  if(!snap.exists()){
    setState({loading:false, error:'تعذّر إيجاد ملف الحساب. حاولي تسجيل الدخول مرة أخرى.', view:'landing'});
    await signOut(auth);
    return;
  }
  const profile = snap.data();
  cleanupOwnProfile(uid, profile);
  const isTeacher = profile.role === 'teacher';
  // الضروري لرسم الصفحة الرئيسية فقط؛ الإحصاءات الثقيلة تُحمَّل بعد الرسم
  const [subjects, challenge, winner, pendingPosts] = await Promise.all([
    withRetry(() => fetchSubjects(db)).catch(() => []),
    fetchChallenge(db).catch(() => null),
    fetchWinnerAnnouncement(db).catch(() => null),
    isTeacher ? fetchPendingPosts(db).catch(() => []) : Promise.resolve([]),
  ]);
  let lessons = [];
  if(subjects.length){
    lessons = await withRetry(() => fetchLessons(db, subjects[0].id)).catch(() => []);
  }
  setState({
    loading:false, profile, subjects, lessons, pendingPosts, myStats: null, challenge, winner, weekly: null, history:[],
    view: isTeacher ? 'teacherHome' : 'studentHome',
  });
  if(isTeacher){ cleanupAllProfilesOnce(); return; }
  loadHomeStats(uid);
}
// نقاط الطالبة ونجمة الأسبوع: تُحمَّل في الخلفية، ولا يُعاد رسم الصفحة إلا
// إذا كانت الطالبة ما زالت في الرئيسية (حتى لا يُمسح ما تكتبه في صفحة أخرى).
// نجمة الأسبوع تحتاج قراءة نشاط كل الطالبات، فتُحفظ على الجهاز 10 دقائق
// بدل حسابها من جديد مع كل دخول.
const WEEKLY_TTL = 10 * 60 * 1000;
async function cachedWeeklyHighlights(){
  try{
    const c = JSON.parse(localStorage.getItem('pu_weekly') || 'null');
    if(c && Date.now() - c.ts < WEEKLY_TTL && c.data) return c.data;
  }catch(_e){}
  const data = await computeWeeklyHighlights(db);
  try{ localStorage.setItem('pu_weekly', JSON.stringify({ts: Date.now(), data})); }catch(_e){}
  return data;
}
async function loadHomeStats(uid){
  const [myStats, weekly] = await Promise.all([
    computeStudentPoints(db, uid).catch(() => null),
    cachedWeeklyHighlights().catch(() => null),
  ]);
  if(!state.profile || state.profile.uid !== uid) return;
  if(state.view === 'studentHome') setState({myStats, weekly});
  else { state.myStats = myStats; state.weekly = weekly; }
}

async function handleLogout(){
  try{ Learn.resetForUser(); }catch(_e){}
  profileLoad = null;
  await signOut(auth);
  setState({view:'landing', role:null, mode:'login', profile:null, error:'', success:'', history:[], leaderboard:null, myStats:null, questionsLoaded:false, allQuestions:[], weekly:null});
}

/* ---------- in-app navigation (after login) ---------- */
function navigate(view, extra={}){
  state.history.push(state.view);
  setState({view, ...extra});
}
// صفحة البداية عامة (أي زائر، قبل تسجيل الدخول)، فنجيب التعليقات العامة
// معها مباشرة بدل ما ننتظر أي حالة تسجيل دخول.
async function openLanding(){
  const [landingComments, winner] = await Promise.all([
    fetchLandingComments(db, 12).catch(() => []),
    fetchWinnerAnnouncement(db).catch(() => null),
  ]);
  setState({view: 'landing', landingComments, winner});
}
function goBack(){
  const prev = state.history.pop();
  if(prev) setState({view: prev});
  else setState({view: state.profile?.role === 'teacher' ? 'teacherHome' : 'studentHome'});
}
/* ---------- مسار التعلم (learn.js) ---------- */
Learn.initLearn({
  db, esc: mmEsc, pageHead, showToast, getState: () => state,
  fs: { doc, setDoc, collection, getDocs, query, where },
  openLesson: (id) => { Learn.openLessonById(id); navigate('learnLesson'); },
  goPath: () => { state.history = []; setState({view: 'learnPath'}); },
  openShare: (hint) => {
    if(state.guest){ showToast('سجّلي الدخول لتشاركي شرحك.'); return; }
    let re = /حرار/; try{ re = new RegExp(hint || 'حرار'); }catch(_e){}
    const l = (state.lessons || []).find(x => re.test(x.title || '')) || (state.lessons || [])[0];
    state.shareLessonId = l ? l.id : '';
    mapDoc = null; attachMode = null; voiceNote = null;
    if(photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    photoBlob = null; photoPreviewUrl = null;
    navigate('sharePost');
  },
});
async function openLearnPath(){
  await Learn.loadProgress();
  navigate('learnPath');
}
async function openLearnTeacher(){
  await Learn.loadAllProgress();
  navigate('learnTeacher');
}
async function openSubjectLessons(){
  if(!state.subjects.length){ showToast('المحتوى لسه ما تهيّأ من المعلمة.'); return; }
  const lessons = await fetchLessons(db, state.subjects[0].id).catch(() => []);
  searchPool = null; // تحديث نتائج البحث بأحدث الشروحات المعتمدة بكل زيارة جديدة
  navigate('subjectLessons', {lessons});
}
async function openLesson(lessonId){
  const [lesson, rawPosts, questions] = await Promise.all([
    fetchLesson(db, lessonId).catch(() => null),
    fetchPostsForLesson(db, lessonId, state.profile.uid).catch(() => []),
    fetchQuestionsWithAnswers(db, lessonId).catch(() => []),
  ]);
  let posts = await attachLikeInfo(db, rawPosts, state.profile.uid).catch(() => rawPosts);
  posts = await attachBookmarkInfo(db, posts, state.profile.uid).catch(() => posts);
  posts = await attachAvatarInfo(db, posts).catch(() => posts);
  const questionsWithAvatars = await attachAvatarsToQuestions(questions).catch(() => questions);
  navigate('lessonDetail', {currentLesson: lesson, posts, questions: questionsWithAvatars});
}
async function handleLikePost(postId){
  try{
    await likePost(db, postId, state.profile.uid);
    const updated = (state.posts || []).map(p =>
      p.id === postId ? {...p, likedByMe: true, likesCount: (p.likesCount||0) + 1} : p);
    setState({posts: updated});
    showToast('💡 شكرًا! أفدتِ صاحبة الشرح بنقطتين');
  }catch(err){
    showToast('يبدو إنك سبق ووصلتِها بـ«أفادني».');
  }
}
// حذف الطالبة لمشاركتها نهائيًا: التفاعلات والحفظات، ثم صورتها وتسجيلها من Storage، ثم المشاركة نفسها.
async function storageDeleteByUrl(url){
  if(!url || !/^https?:/.test(url)) return;
  try{ await deleteObject(ref(storage, url)); }
  catch(err){ if(!(err && err.code === 'storage/object-not-found')) throw err; }
}
async function handleDeleteMyPost(postId){
  const all = [...(state.posts || []), ...(state.savedPosts || []), ...(searchPool || [])];
  const post = all.find(p => p.id === postId);
  if(!post || post.studentUid !== state.profile.uid) return;
  if(!window.confirm('حذف مشاركتك نهائيًا؟ ستُحذف من المنصة بالكامل (مع الصورة أو التسجيل وإعجابات الطالبات) ولا يمكن التراجع، وستنقص نقاطك المرتبطة بها.')) return;
  setState({loading:true});
  try{
    await deletePostRelated(db, postId);
    await storageDeleteByUrl(post.imageUrl);
    await storageDeleteByUrl(post.voiceNote && post.voiceNote.dataUrl);
    await deletePostDoc(db, postId);
    const drop = (list) => (list || []).filter(p => p.id !== postId);
    if(searchPool) searchPool = searchPool.filter(p => p.id !== postId);
    invalidateActivityCache();
    const myStats = await computeStudentPoints(db, state.profile.uid).catch(() => state.myStats);
    setState({loading:false, posts: drop(state.posts), savedPosts: drop(state.savedPosts), myStats, leaderboard: null, searchTick: Date.now()});
    showToast('تم حذف مشاركتك نهائيًا');
  }catch(err){
    setState({loading:false});
    showToast('تعذّر الحذف الكامل. تأكدي من الاتصال، وأن قواعد Firebase الجديدة منشورة.');
  }
}
async function handleToggleBookmark(postId){
  const uid = state.profile.uid;
  const inLesson = (state.posts || []).find(p => p.id === postId);
  const inSaved = (state.savedPosts || []).find(p => p.id === postId);
  const current = inLesson ? !!inLesson.bookmarked : (inSaved ? true : false);
  try{
    if(current){
      await removeBookmark(db, postId, uid);
      showToast('تم إلغاء الحفظ');
    } else {
      await addBookmark(db, postId, uid);
      showToast('🔖 تم الحفظ، تقدرين ترجعين لها من «إنجازي»');
    }
    const flip = (list) => (list || []).map(p => p.id === postId ? {...p, bookmarked: !current} : p);
    if(current && state.view === 'savedPosts'){
      // إلغاء حفظ وإحنا بصفحة المحفوظات: تختفي من القائمة فورًا
      setState({savedPosts: (state.savedPosts || []).filter(p => p.id !== postId)});
    } else {
      setState({posts: flip(state.posts), savedPosts: flip(state.savedPosts)});
    }
  }catch(err){
    showToast('صار خطأ، حاولي مرة أخرى.');
  }
}
async function openChallengeAnswers(replace = false){
  setState({loading:true});
  const [cur, all] = await Promise.all([
    fetchChallengeAnswers(db, state.challenge).catch(() => []),
    fetchAllChallengeAnswers(db).catch(() => []),
  ]);
  const curIds = new Set(cur.map(p => p.id));
  let prev = all.filter(p => !curIds.has(p.id));
  let both = [...cur, ...prev];
  both = await attachLikeInfo(db, both, state.profile.uid).catch(() => both);
  both = await attachBookmarkInfo(db, both, state.profile.uid).catch(() => both);
  both = await attachAvatarInfo(db, both).catch(() => both);
  const byId = new Map(both.map(p => [p.id, p]));
  const posts = cur.map(p => byId.get(p.id) || p);
  prev = prev.map(p => byId.get(p.id) || p);
  setState({loading:false});
  if(replace){ setState({view: 'challengeAnswers', posts, prevChallengePosts: prev}); return; }
  navigate('challengeAnswers', {posts, prevChallengePosts: prev});
}
async function openSavedPosts(){
  setState({loading:true});
  let savedPosts = await fetchBookmarkedPosts(db, state.profile.uid).catch(() => []);
  savedPosts = await attachAvatarInfo(db, savedPosts).catch(() => savedPosts);
  setState({loading:false});
  navigate('savedPosts', {savedPosts});
}
async function refreshHomeStats(){
  const myStats = await computeStudentPoints(db, state.profile.uid).catch(() => state.myStats);
  setState({myStats});
}
async function openAchievements(){
  // لو عندنا نتائج جاهزة (من تسجيل الدخول أو زيارة سابقة) نفتح الصفحة فورًا
  // ونحدّثها بالخلفية، بدل ما نخلّي الطالبة تنتظر.
  const cachedBoard = state.leaderboard || null;
  const refresh = async () => {
    const [myStats, leaderboard] = await Promise.all([
      computeStudentPoints(db, state.profile.uid).catch(() => state.myStats || null),
      fetchLeaderboard(db, 5).catch(() => cachedBoard || []),
    ]);
    return {myStats, leaderboard};
  };
  if(state.myStats && cachedBoard){
    navigate('achievements', {myStats: state.myStats, leaderboard: cachedBoard});
    refresh().then(r => { if(state.view === 'achievements') setState(r); else state.leaderboard = r.leaderboard; });
    return;
  }
  setState({loading:true});
  const r = await refresh();
  setState({loading:false});
  navigate('achievements', r);
}
async function openStudentsList(){
  setState({loading:true});
  const allStudents = await fetchLeaderboard(db, 999).catch(() => []);
  setState({loading:false});
  navigate('studentsList', {allStudents});
}
async function openStudentProfile(uid){
  setState({loading:true});
  const [snap, stats] = await Promise.all([
    getDoc(doc(db, 'users', uid)),
    computeStudentPoints(db, uid).catch(() => null),
  ]);
  setState({loading:false});
  if(!snap.exists()){ showToast('تعذّر إيجاد ملف هذي الطالبة.'); return; }
  const profile = {uid, ...snap.data()};
  navigate('studentProfile', {viewedStudent: profile, viewedStats: stats});
}
async function openQuestionsList(){
  const load = async () => {
    const qs = await fetchQuestionsWithAnswers(db).catch(() => null);
    if(!qs) return null;
    return attachAvatarsToQuestions(qs).catch(() => qs);
  };
  // لو زارت الصفحة قبل: نفتحها فورًا بالنسخة المحفوظة ونحدّثها بالخلفية.
  if(state.questionsLoaded){
    navigate('questionsList', {allQuestions: state.allQuestions});
    load().then(qs => { if(qs){ if(state.view === 'questionsList') setState({allQuestions: qs}); else state.allQuestions = qs; } });
    return;
  }
  setState({loading:true});
  const qs = await load();
  setState({loading:false});
  navigate('questionsList', {allQuestions: qs || [], questionsLoaded: !!qs});
}
function lessonTitleById(id){
  const l = (state.lessons || []).find(x => x.id === id);
  return l ? l.title : '';
}
async function handleSubmitPost(){
  const lessonId = document.getElementById('postLesson').value;
  const title = document.getElementById('postTitle').value.trim();
  const content = document.getElementById('postContent').value.trim();
  if(!title){ showToast('اكتبي عنوان قبل الإرسال'); return; }
  if(!content){ showToast('اكتبي شرحك قبل الإرسال'); return; }
  const mindMap = (attachMode === 'map' && mapDoc && mmNodeCount(mapDoc) > 1) ? mmSerialize(mapDoc) : null;
  if(mindMap && JSON.stringify(mindMap).length > 60000){ showToast('الخريطة كبيرة جدًا، قلّلي عدد العقد.'); return; }
  const voice = (attachMode === 'voice' && voiceNote) ? voiceNote : null;
  if(voice && voice.blob && voice.blob.size > VOICE_MAX_BYTES){ showToast('التسجيل كبير، سجّلي مقطع أقصر.'); return; }
  if(attachMode === 'voice' && mediaRecorder && mediaRecorder.state === 'recording'){ showToast('أوقفي التسجيل قبل الإرسال.'); return; }
  if(attachMode === 'photo' && !photoBlob){ showToast('اختاري صورة قبل الإرسال.'); return; }
  setState({loading:true});
  try{
    let imageUrl = null;
    if(attachMode === 'photo' && photoBlob){
      const path = `posts/${state.profile.uid}/${Date.now()}.jpg`;
      const fileRef = ref(storage, path);
      await uploadBytes(fileRef, photoBlob, {contentType: 'image/jpeg'});
      imageUrl = await getDownloadURL(fileRef);
    }
    const voiceUploaded = await uploadVoiceNote(voice);
    const lesson = (state.lessons || []).find(l => l.id === lessonId);
    await createPost(db, {
      lessonId,
      subjectId: lesson ? lesson.subjectId : (state.subjects[0] && state.subjects[0].id),
      studentUid: state.profile.uid,
      studentName: state.profile.displayName,
      title,
      content,
      mindMap,
      voiceNote: voiceUploaded,
      imageUrl,
    });
    mapDoc = null;
    voiceNote = null;
    if(photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    photoBlob = null; photoPreviewUrl = null;
    attachMode = null;
    clearDrafts(['postTitle', 'postContent']);
    setState({loading:false});
    navigate('shareSuccess');
  }catch(err){
    setState({loading:false});
    if(attachMode === 'photo'){
      showToast('تعذّر رفع الصورة. تأكدي من تفعيل Storage بمشروعك، أو حاولي بصورة أصغر.');
    } else {
      showToast('صار خطأ أثناء الإرسال، حاولي مرة أخرى.');
    }
  }
}
async function handleSubmitQuestion(){
  const lessonId = document.getElementById('questionLesson').value;
  const text = document.getElementById('questionText').value.trim();
  if(!text){ showToast('اكتبي سؤالك قبل الإرسال'); return; }
  setState({loading:true});
  try{
    const lesson = (state.lessons || []).find(l => l.id === lessonId);
    await createQuestion(db, {
      lessonId,
      subjectId: lesson ? lesson.subjectId : (state.subjects[0] && state.subjects[0].id),
      studentUid: state.profile.uid,
      studentName: state.profile.displayName,
      text,
    });
    clearDrafts(['questionText']);
    setState({loading:false});
    showToast('تم إرسال سؤالك 🎉');
    await openQuestionsList();
  }catch(err){
    setState({loading:false});
    showToast('صار خطأ أثناء الإرسال، حاولي مرة أخرى.');
  }
}
async function handleSubmitAnswer(questionId, text){
  try{
    await createAnswer(db, {
      questionId, studentUid: state.profile.uid, studentName: state.profile.displayName, text,
    });
    showToast('تم إرسال إجابتك ✨');
    let freshAnswers = await fetchAnswersForQuestion(db, questionId).catch(() => []);
    const avMap = await fetchAvatarsFor(db, freshAnswers.map(a => a.studentUid)).catch(() => ({}));
    freshAnswers = freshAnswers.map(a => ({...a, authorAvatarId: (avMap[a.studentUid]||{}).avatarId || null, authorAvatarUrl: (avMap[a.studentUid]||{}).avatarUrl || null}));
    const updateList = (list) => (list || []).map(q => q.id === questionId ? {...q, answers: freshAnswers} : q);
    setState({
      questions: updateList(state.questions),
      allQuestions: updateList(state.allQuestions),
    });
  }catch(err){
    showToast('صار خطأ أثناء إرسال الإجابة.');
  }
}
async function runSeed(){
  setState({loading:true});
  try{
    const res = await seedInitialContent(db);
    const subjects = await fetchSubjects(db).catch(() => []);
    const lessons = subjects.length ? await fetchLessons(db, subjects[0].id).catch(() => []) : [];
    setState({loading:false, subjects, lessons});
    showToast(`✅ تم إنشاء ${res.subjects} مادة و${res.lessons} دروس`);
  }catch(err){
    setState({loading:false});
    showToast('صار خطأ أثناء التهيئة. تأكدي إنك مسجّلة كمعلمة.');
  }
}
async function handleAddLesson(title){
  if(!state.subjects.length){ showToast('هيّئي المحتوى الأساسي أول شي.'); return; }
  setState({loading:true});
  try{
    const subjectId = state.subjects[0].id;
    const newLesson = await addLesson(db, subjectId, title, state.lessons);
    setState({loading:false, lessons:[...state.lessons, newLesson]});
    showToast(`✅ تمت إضافة درس «${title}»`);
  }catch(err){
    setState({loading:false});
    showToast('صار خطأ أثناء إضافة الدرس. تأكدي إنك مسجّلة كمعلمة.');
  }
}
/* ---------- تعليقات الزوار بصفحة البداية (بدون تسجيل دخول) ---------- */
async function handleSubmitLandingComment(){
  const name = document.getElementById('commenterName').value.trim();
  const text = document.getElementById('commenterText').value.trim();
  if(!name || !text){ showToast('اكتبي اسمك ورأيك قبل الإرسال'); return; }
  // حدّ بسيط من طرف المتصفح (مرة كل 30 ثانية) يمنع الضغط المتكرر بالخطأ أو
  // سبام بسيط. هذا مو حماية حقيقية على مستوى الخادم (تحتاج Cloud Functions)،
  // بس أبسط رادع ممكن بدون بنية تحتية جديدة.
  let last = 0;
  try{ last = Number(localStorage.getItem('peerup-last-comment') || 0); }catch(_e){ /* تجاهل */ }
  if(Date.now() - last < 30000){
    showToast('تم إرسال تعليق قبل قليل، جربي بعد شوي.');
    return;
  }
  setState({loading: true});
  try{
    await submitLandingComment(db, {name, text});
    try{ localStorage.setItem('peerup-last-comment', String(Date.now())); }catch(_e){ /* تجاهل */ }
    const landingComments = await fetchLandingComments(db, 12).catch(() => state.landingComments);
    document.getElementById('commenterName').value = '';
    document.getElementById('commenterText').value = '';
    setState({loading: false, landingComments});
    showToast('شكرًا على رأيك! 💜');
  }catch(err){
    setState({loading: false});
    showToast('صار خطأ أثناء الإرسال، حاولي مرة أخرى.');
  }
}

async function handleSetChallenge(text, lessonId, asNew = false){
  const hadOne = !!(state.challenge && state.challenge.text);
  if(hadOne && asNew && !window.confirm('بيبدأ تحدٍّ جديد بقائمة إجابات جديدة، وينتقل التحدي الحالي بإجاباته إلى «التحديات السابقة». متأكدة؟')) return;
  setState({loading:true});
  try{
    await setChallenge(db, text, lessonId, {asNew});
    const fresh = await fetchChallenge(db).catch(() => null);
    setState({loading:false, challenge: fresh || {text, lessonId: lessonId || null}});
    showToast(hadOne && !asNew ? 'تم حفظ التعديل — نفس التحدي وإجاباته باقية' : 'تحدي الأسبوع صار منشور للطالبات');
  }catch(err){
    setState({loading:false});
    showToast('صار خطأ أثناء نشر التحدي. تأكدي إنك مسجّلة كمعلمة.');
  }
}
async function handleMergeChallenge(oldKey){
  if(!oldKey) return;
  if(!window.confirm('تعتبرين هذه الإجابات تابعة للتحدي الحالي؟ بتظهر تحت التحدي الحالي بنصه الحالي.')) return;
  setState({loading:true});
  try{
    await mergeIntoCurrentChallenge(db, oldKey);
    const fresh = await fetchChallenge(db).catch(() => null);
    setState({loading:false, challenge: fresh || state.challenge});
    showToast('تم الدمج — الإجابات صارت تحت التحدي الحالي');
    openChallengeAnswers(true);
  }catch(err){
    setState({loading:false});
    showToast('صار خطأ أثناء الدمج. تأكدي إنك مسجّلة كمعلمة.');
  }
}
async function openTeacherStats(){
  setState({loading:true});
  const teacherStats = await computeTeacherStats(db).catch(() => null);
  setState({loading:false});
  navigate('teacherStats', {teacherStats});
}
async function openTeacherReview(){
  let pendingPosts = await fetchPendingPosts(db).catch(() => []);
  pendingPosts = await attachAvatarInfo(db, pendingPosts).catch(() => pendingPosts);
  navigate('teacherReview', {pendingPosts});
}
async function openTeacherComments(){
  const landingComments = await fetchLandingComments(db, 100).catch(() => []);
  navigate('teacherComments', {landingComments});
}
async function openWinnerAdmin(){
  setState({loading: true});
  const [raw, answers] = await Promise.all([
    fetchWinnerAnnouncement(db, {includeHidden: true}).catch(() => null),
    state.challenge ? fetchChallengeAnswers(db, state.challenge).catch(() => []) : Promise.resolve([]),
  ]);
  const seen = new Set();
  const winnerCandidates = [];
  answers.forEach(p => { if(!seen.has(p.studentUid)){ seen.add(p.studentUid); winnerCandidates.push({uid: p.studentUid, name: p.studentName || ''}); } });
  setState({loading: false});
  navigate('winnerAdmin', {
    winnerDraft: raw || {name: '', note: '', challenge: (state.challenge && state.challenge.text) || '', active: false},
    winnerCandidates,
  });
}
async function handleSaveWinner(active){
  const name = document.getElementById('winnerName').value.trim();
  const note = document.getElementById('winnerNote').value.trim();
  const challenge = document.getElementById('winnerChallenge').value.trim();
  if(active && !name){ showToast('اكتبي اسم الفائزة كما تريدين ظهوره'); return; }
  setState({loading: true});
  try{
    await setWinnerAnnouncement(db, {name, note, challenge, active});
    const winner = active ? {name, note, challenge, active: true} : null;
    setState({loading: false, winner, winnerDraft: {name, note, challenge, active}});
    showToast(active ? 'تم نشر الإعلان' : 'تم إخفاء الإعلان');
  }catch(err){
    setState({loading: false});
    showToast('تعذّر الحفظ. تأكدي من نشر قواعد Firestore الجديدة.');
  }
}
async function handleDeleteLandingComment(id){
  try{
    await deleteLandingComment(db, id);
    setState({landingComments: (state.landingComments || []).filter(c => c.id !== id)});
    showToast('تم إخفاء التعليق');
  }catch(err){
    showToast('صار خطأ أثناء الحذف، تأكدي إنك مسجّلة كمعلمة.');
  }
}
async function handleApprovePost(id){
  try{
    await approvePost(db, id);
    setState({pendingPosts: state.pendingPosts.filter(p => p.id !== id)});
    showToast('✅ تم اعتماد المشاركة');
  }catch(err){
    showToast('صار خطأ أثناء الاعتماد.');
  }
}
async function handleRejectPost(id){
  try{
    await rejectPost(db, id);
    setState({pendingPosts: state.pendingPosts.filter(p => p.id !== id)});
    showToast('تم رفض المشاركة');
  }catch(err){
    showToast('صار خطأ أثناء الرفض.');
  }
}
async function handleDeletePost(id){
  try{
    await deletePost(db, id);
    setState({pendingPosts: state.pendingPosts.filter(p => p.id !== id)});
    showToast('🗑️ تم حذف المشاركة نهائيًا');
  }catch(err){
    showToast('صار خطأ أثناء الحذف.');
  }
}

/* ---------- keep session on reload ---------- */
onAuthStateChanged(auth, async (user) => {
  if(state.guest) return;
  if(user && state.view === 'loading' && !state.profile){
    await loadProfileAndGo(user.uid);
  } else if(!user && state.view !== 'landing' && state.view !== 'roleChoice' && state.view !== 'authForm'){
    openLanding();
  } else if(state.view === 'loading' && !user){
    openLanding();
  }
});

/* ---------- shared UI pieces ---------- */
function brandHeader(sub){
  return `
  <div class="brand-center">
    <img src="images/logo.png" class="brand-mark brand-mark-light" alt="PeerUp">
    <img src="images/logo-white.png" class="brand-mark brand-mark-dark" alt="PeerUp">
    <div class="bname">PeerUp</div>
    <div class="tag">نرتقي معًا</div>
    <div class="dev-credit">منصة تعليمية من تطوير<br>المعلمة أفراح الحربي</div>
    ${sub ? `<div class="slogan">${sub}</div>` : ''}
  </div>`;
}
function pageHead(title, sub){
  return `
  <div class="page-head">
    <button class="back-btn" data-action="back">←</button>
    <div style="flex:1;"><h2>${title}</h2>${sub?`<div class="p-sub">${sub}</div>`:''}</div>
  </div>`;
}
function studentNav(){
  const active = v => state.view === v ? 'active' : '';
  return `
  <div class="bottomnav">
    <button class="navitem ${active('studentHome')}" data-action="nav-student-home"><span class="ic-wrap">${icon('home')}</span>الرئيسية</button>
    <button class="navitem ${active('subjectLessons')||active('lessonDetail')}" data-action="nav-lessons"><span class="ic-wrap">${icon('book')}</span>الدروس</button>
    <button class="navitem" data-action="nav-share"><span class="nav-raised">${icon('plus', 22)}</span>إضافة</button>
    <button class="navitem ${active('questionsList')}" data-action="nav-questions-list"><span class="ic-wrap">${icon('help')}</span>الأسئلة</button>
    <button class="navitem ${active('achievements')}" data-action="nav-achievements"><span class="ic-wrap">${icon('trophy')}</span>إنجازي</button>
  </div>`;
}
function guestNav(){
  const active = v => state.view === v ? 'active' : '';
  return `
  <div class="bottomnav">
    <button class="navitem ${active('guestHome')}" data-action="guest-home"><span class="ic-wrap">${icon('home')}</span>الرئيسية</button>
    <button class="navitem ${active('learnPath')}" data-action="guest-path"><span class="ic-wrap">${icon('book')}</span>المسار</button>
    <button class="navitem ${active('guestPosts')}" data-action="guest-posts"><span class="ic-wrap">${icon('help')}</span>الشروحات</button>
    <button class="navitem ${active('challengeAnswers')}" data-action="guest-challenge"><span class="ic-wrap">${icon('trophy')}</span>التحدي</button>
    <button class="navitem" data-action="guest-exit"><span class="ic-wrap">${icon('plus', 20)}</span>دخول</button>
  </div>`;
}
const navFor = () => state.guest ? guestNav() : studentNav();
function guestBar(on){
  let el = document.getElementById('guest-bar');
  document.body.classList.toggle('guest-on', !!on);
  if(!on){ if(el) el.remove(); return; }
  if(!el){ el = document.createElement('div'); el.id = 'guest-bar'; document.body.appendChild(el); }
  el.innerHTML = `<span>تتصفحين كزائرة — لن يُحفظ تقدمك</span><button data-action="guest-exit">سجّلي الدخول</button>`;
}
function enterGuest(){
  Learn.setGuest(true); guestBar(true);
  setState({guest: true, profile: {uid: 'guest', role: 'student', displayName: 'زائرة', guest: true}, history: [], view: 'guestHome'});
}
function exitGuest(){
  Learn.setGuest(false); guestBar(false);
  setState({guest: false, profile: null, history: []});
  openLanding();
}
async function openGuestPosts(){
  setState({loading: true});
  let posts = await fetchAllApprovedPosts(db).catch(() => null);
  const failed = posts === null; posts = (posts || []).filter(p => !isChallengePost(p)).sort((x, y) => (y.createdAtMs || 0) - (x.createdAtMs || 0)).slice(0, 30);
  setState({loading: false, guestPosts: posts, guestFailed: failed, view: 'guestPosts'});
}
async function openGuestChallenge(){
  setState({loading: true});
  const ch = await fetchChallenge(db).catch(() => null);
  const [cur, all] = await Promise.all([
    ch ? fetchChallengeAnswers(db, ch).catch(() => []) : Promise.resolve([]),
    fetchAllChallengeAnswers(db).catch(() => []),
  ]);
  const curIds = new Set(cur.map(p => p.id));
  setState({loading: false, challenge: ch, posts: cur, prevChallengePosts: all.filter(p => !curIds.has(p.id)), view: 'challengeAnswers'});
}
function viewGuestHome(){
  return `
  <div class="content-app v2">
    <div class="guest-hero"><h2>أهلًا بكِ زائرةً في PeerUp</h2><p>جرّبي مسار التعلم وتصفّحي شروحات زميلاتك. لن يُحفظ شيء حتى تسجّلي الدخول.</p></div>
    ${Learn.homeCardHtml()}
    <button class="qa-card qa-wide" data-action="guest-path">
      <div class="qa-badge" style="background:var(--primary-soft); color:var(--primary);">${icon('rocket', 22)}</div>
      <div class="qa-title">ابدئي مسار التعلم<div class="qa-sub">دروس وألعاب واختبارات بلا حساب</div></div>
      <span class="chev">←</span>
    </button>
    <button class="qa-card qa-wide" data-action="guest-posts">
      <div class="qa-badge" style="background:var(--skyblue-soft); color:var(--on-skyblue-soft);">${icon('book', 22)}</div>
      <div class="qa-title">شروحات الطالبات<div class="qa-sub">اقرئي ما شاركته زميلاتك</div></div>
      <span class="chev">←</span>
    </button>
    <button class="qa-card qa-wide" data-action="guest-challenge">
      <div class="qa-badge" style="background:var(--primary-soft); color:var(--primary);">${icon('trophy', 22)}</div>
      <div class="qa-title">تحدي الأسبوع<div class="qa-sub">إجابات الطالبات المعتمدة</div></div>
      <span class="chev">←</span>
    </button>
    <button class="btn btn-primary" style="margin-top:14px;" data-action="guest-exit">سجّلي الدخول لحفظ تقدمك</button>
  </div>`;
}
function viewGuestPosts(){
  const posts = state.guestPosts || [];
  return `
  <div class="content-app">
    ${pageHead('شروحات الطالبات', 'للقراءة فقط — سجّلي الدخول للمشاركة والتفاعل')}
    ${state.guestFailed ? `<div class="empty-state"><span class="emoji">${icon('inbox',30)}</span>تعذّر تحميل الشروحات الآن. جرّبي لاحقًا أو سجّلي الدخول.</div>` : (posts.length ? posts.map(postCard).join('') : `<div class="empty-state"><span class="emoji">${icon('inbox',30)}</span>لا توجد شروحات معتمدة بعد.</div>`)}
  </div>`;
}
function teacherNav(){
  const active = v => state.view === v ? 'active' : '';
  return `
  <div class="bottomnav">
    <button class="navitem ${active('teacherHome')}" data-action="nav-teacher-home"><span class="ic-wrap">${icon('home')}</span>الرئيسية</button>
    <button class="navitem ${active('teacherReview')}" data-action="nav-teacher-review"><span class="ic-wrap">${icon('inbox')}</span>المراجعة</button>
    <button class="navitem" data-action="coming-soon"><span class="ic-wrap">${icon('help')}</span>الأسئلة</button>
    <button class="navitem ${active('teacherStats')}" data-action="nav-teacher-stats"><span class="ic-wrap">${icon('stats')}</span>الإحصائيات</button>
  </div>`;
}

/* ---------- auth views ---------- */
function winnerCardHtml(){
  const w = state.winner;
  if(!w || !w.name) return '';
  return `
    <div class="winner-card">
      <img src="images/stars.svg" class="winner-stars" alt="" aria-hidden="true">
      <div class="winner-tag">${icon('star',16)}<span>فائزة تحدي الأسبوع</span></div>
      <div class="winner-name">${mmEsc(w.name)}</div>
      ${w.challenge ? `<div class="winner-challenge">${mmEsc(w.challenge)}</div>` : ''}
      ${w.note ? `<div class="winner-note">${mmEsc(w.note)}</div>` : ''}
    </div>`;
}
/* ===== صفحة الهبوط: Bold Editorial (كل الأنماط تحت .hm فقط) ===== */
const hmImg = (src, alt, cls = '') => `<img class="hm-shot ${cls}" src="${src}" alt="${alt}" loading="lazy" decoding="async">`;
const hmArt = (id, label) => `<figure class="hm-artslot" data-art="${id}" aria-hidden="true"><img src="images/art/${id}.webp" alt="" loading="lazy" decoding="async" onerror="this.parentNode.classList.add('empty');this.remove()"></figure>`;
function viewLanding(){
  const comments = state.landingComments || [];
  const winner = winnerCardHtml();
  return `
  <div class="hm" dir="rtl">
  <div class="hm-prog" aria-hidden="true"><i></i></div>
  <i class="hm-spark" aria-hidden="true"></i>
  <header class="landing-topbar" dir="rtl">
    <div class="landing-topbar-brand"><img src="images/logo-white.png" alt="PeerUp"><span>PeerUp</span></div>
    <button class="landing-topbar-btn" data-action="nav-role-choice">تسجيل الدخول</button>
  </header>

  <!-- المشهد ١: الصدمة -->
  <section class="hm-sc s1" id="landing-top">
    <p class="hm-eyebrow hm-by rv"><b>أ. أفراح الحربي</b><span>الثانوية الثانية في عنيزة</span></p>
    <div class="hm-qs rv">
      <svg viewBox="0 0 40 30" width="40" height="30" aria-hidden="true" fill="#FFB703"><path d="M0 30V17C0 7 5 1 15 0l1.5 4C11 5.5 9 9 9 13h7v17zM22 30V17C22 7 27 1 37 0l1.5 4C33 5.5 31 9 31 13h7v17z"/></svg>
      <span>الفيزياء صعبة؟</span>
    </div>
    <h1 class="hm-h1">
      <span class="ln a rv">مو لازم تتعلمين</span>
      <span class="ln c rv"><span class="w">لحالك</span><b class="hm-dot"></b></span>
    </h1>
    <div class="hm-cta rv"><button class="hm-btn hm-primary" data-action="nav-role-choice">${icon('rocket', 18)} ابدئي الآن</button></div>
    <div class="hm-scroll" aria-hidden="true"><span>اسحبي للأسفل</span><i></i></div>
  </section>

  <!-- المشهد ٢: التحوّل -->
  <section class="hm-sc s2" data-p data-sx=".22">
    <p class="hm-lead rv">المعرفة ما تنحفظ…</p>
    <div class="hm-travel" aria-label="المعرفة تنتقل">
      <span class="echo e3" aria-hidden="true">تنتقل!</span>
      <span class="echo e2" aria-hidden="true">تنتقل!</span>
      <span class="echo e1" aria-hidden="true">تنتقل!</span>
      <span class="main">تنتقل!</span>
    </div>
    <p class="hm-lead2 rv">المعرفة <b>من طالبة إلى طالبة</b>.</p>
  </section>

  <!-- المشهد ٣: الأفعال -->
  <section class="hm-sc hm-act a1" data-p data-sx=".82"><div class="hm-wordwrap"><span class="hm-word">اسألي.</span></div><p class="rv">اطرحي سؤالك وتجدين من تجيب من زميلاتك.</p></section>
  <section class="hm-sc hm-act a2" data-p data-sx=".18"><div class="hm-wordwrap"><span class="hm-word">اكتشفي.</span></div><p class="rv">دروس بمحطات ومحطات إتقان تقودك خطوة بخطوة.</p></section>
  <section class="hm-sc hm-act a3" data-p data-sx=".8"><div class="hm-wordwrap"><span class="hm-word">جرّبي.</span></div><p class="rv">ألعاب واختبارات وتحدٍّ أسبوعي ينتظرك.</p></section>

  <!-- المشهد ٤: الفضول -->
  <section class="hm-sc s4" data-p data-sx=".7">
    <div class="hm-q" aria-hidden="true">؟</div>
    <h2 class="hm-h2 rv">كل فكرة<br>تبدأ بسؤال.</h2>
    ${hmArt('newton')}
  </section>

  <!-- المشهد ٥: المنصة الحقيقية -->
  <section class="hm-sc s5" id="hm-discover" data-sx=".5">
    <h2 class="hm-h2 rv">هنا تبدأ<br>رحلتك.</h2>
    <div class="hm-collage">
      <figure class="cf c1 rv">${hmImg('images/landing-path.webp', 'واجهة مسار التعلم في PeerUp: اختبار تشخيصي ومحطات الفصل الأول')}<figcaption>مسار التعلم</figcaption></figure>
      <figure class="cf c2 rv">${hmImg('images/landing-lesson.webp', 'سؤال من الاختبار التشخيصي في PeerUp')}<figcaption>اختبار يحدد نقطة البداية</figcaption></figure>
    </div>
    <div class="hm-cta rv"><button class="hm-btn hm-guest" data-action="guest-enter">${icon('search', 18)} جرّبيها بنفسك كزائرة</button></div>
  </section>

  <!-- المشهد ٦: ماذا تفعلين -->
  <section class="hm-sc s6" data-sx=".15">
    <div class="vb v1 rv"><span class="vw">تعلّمي.</span><p>اكتسبي المعرفة واستكشفي الدروس.</p></div>
    <div class="vb v2 rv"><span class="vw">شاركي.</span><p>اشرحي فكرتك واستفيدي من شروحات الزميلات.</p></div>
    <div class="vb v3 rv"><span class="vw">اسألي.</span><p>اطرحي الأسئلة وناقشي الإجابات.</p></div>
    <div class="vb v4 rv"><span class="vw">ارتقي.</span><p>اختبري معرفتك وتابعي تقدمك.</p></div>
  </section>

  <!-- المشهد ٧: القصة -->
  <section class="hm-sc s7" data-sx=".75">
    <h2 class="hm-h2 rv">فكرة<br>تجمعنا.</h2>
    <p class="hm-p rv">PeerUp مساحة تعليمية تجمع بين الفيزياء والتعلم التشاركي والتقنية، لتمنح الطالبات فرصة التعلم والمشاركة وصناعة المحتوى التعليمي.</p>
    <ul class="hm-tags rv"><li>الفيزياء</li><li>التطوع</li><li>البرمجة</li><li>التعاون</li></ul>
    <button class="hm-btn hm-dark rv" data-action="nav-about-story">اكتشفي قصة PeerUp ←</button>
    ${hmArt('galileo')}
  </section>

  ${winner ? `<section class="hm-sc hm-win"><div class="rv">${winner}</div></section>` : ''}

  <!-- المشهد ٨: أصوات الطالبات -->
  <section class="hm-sc s8" data-sx=".5">
    <h2 class="hm-h2 rv">كل تجربة<br>تضيف لنا شيئًا.</h2>
    <form id="landingCommentForm" class="landing-comment-form rv">
      <label class="landing-field-label" for="commenterName">الاسم</label>
      <input type="text" id="commenterName" placeholder="اسمك" maxlength="40">
      <label class="landing-field-label" for="commenterText">الرأي أو التعليق</label>
      <textarea id="commenterText" placeholder="اكتبي رأيك في PeerUp..." maxlength="300"></textarea>
      <button type="submit" class="hm-btn hm-primary" ${state.loading ? 'disabled' : ''}>${state.loading ? 'جارِ الإرسال...' : 'إرسال التعليق'}</button>
    </form>
    ${comments.length ? (state.showLandingComments ? `
    <div class="landing-comments-rail">
      ${comments.map(c => `
        <div class="landing-comment-card">
          <div class="landing-comment-name">${mmEsc(c.name)}</div>
          <div class="landing-comment-text">${mmEsc(c.text)}</div>
        </div>`).join('')}
    </div>` : `
    <button type="button" class="hm-btn hm-dark" data-action="toggle-landing-comments">شاهدِي آراء المشاركات (${comments.length})</button>`) : ''}
  </section>

  <!-- المشهد ٩: الدعوة -->
  <section class="hm-sc s9">
    <div class="hm-bigfinal rv">نرتقي<br>معًا<b class="hm-dot"></b></div>
    <p class="hm-lead rv">مستعدة تبدأين رحلتك؟</p>
    <div class="hm-cta rv">
      <button class="hm-btn hm-primary" data-action="nav-role-choice">${icon('rocket', 18)} ابدئي رحلتك</button>
      <button class="hm-btn hm-ghost" data-action="guest-enter">${icon('search', 18)} تصفّحي كزائرة</button>
    </div>
    <div class="landing-footer">
      <div class="landing-footer-line1">من تطوير</div>
      <div class="landing-footer-line2">المعلمة أفراح الحربي</div>
      <div class="landing-footer-year">PeerUp 2026</div>
    </div>
  </section>
  </div>`;
}
/* تفاعل الهبوط: ظهور تدريجي + قيمة --p لكل مشهد (بدون سرقة التمرير) */
let hmRaf = 0, hmIO = null, hmOnScroll = null;
// تنظيف مستمعي الصفحة الرئيسية عند مغادرتها (كانت تتراكم مع كل زيارة)
let hmResize = null, hmRO = null;
function teardownLanding(){
  if(hmIO){ hmIO.disconnect(); hmIO = null; }
  if(hmOnScroll){ window.removeEventListener('scroll', hmOnScroll); hmOnScroll = null; }
  if(hmResize){ window.removeEventListener('resize', hmResize); hmResize = null; }
  if(hmRO){ hmRO.disconnect(); hmRO = null; }
  if(hmRaf){ cancelAnimationFrame(hmRaf); hmRaf = 0; }
}
function initLanding(){
  const root = document.querySelector('.hm'); if(!root) return;
  teardownLanding();
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js');
  const rvs = root.querySelectorAll('.rv'), ps = [...root.querySelectorAll('[data-p]')], bar = root.querySelector('.hm-prog i');
  if(reduce || !('IntersectionObserver' in window)){ root.classList.remove('js'); rvs.forEach(el => el.classList.add('in')); ps.forEach(el => el.style.setProperty('--p', .5)); return; }
  hmIO = new IntersectionObserver((es) => es.forEach(en => { if(en.isIntersecting){ en.target.classList.add('in'); hmIO.unobserve(en.target); } }), {rootMargin: '0px 0px -8% 0px', threshold: .08});
  rvs.forEach(el => hmIO.observe(el));
  /* الشرارة: تتبع منتصف الشاشة وتنساب أفقيًا بين مراسي المشاهد (مرساة أولى وأخيرة = نقطتا العنوان) */
  const spark = root.querySelector('.hm-spark'); let anchors = [], rootTop = 0;
  const measure = () => {
    const rr = root.getBoundingClientRect(), sy = window.scrollY, W = rr.width; rootTop = rr.top + sy;
    const pt = (el) => { const r = el.getBoundingClientRect(); return {x: r.left - rr.left + r.width / 2, y: r.top + sy - rootTop + r.height / 2}; };
    const a = [], d1 = root.querySelector('.s1 .hm-dot'), d9 = root.querySelector('.s9 .hm-dot');
    if(d1) a.push(pt(d1));
    root.querySelectorAll('[data-sx]').forEach(s => { const r = s.getBoundingClientRect(); a.push({x: parseFloat(s.dataset.sx) * W, y: r.top + sy - rootTop + r.height / 2}); });
    if(d9) a.push(pt(d9));
    anchors = a.sort((p, q) => p.y - q.y);
  };
  const place = (vh, st) => {
    if(!spark || !anchors.length) return;
    const first = anchors[0], last = anchors[anchors.length - 1];
    const c = Math.max(first.y, Math.min(last.y, st + vh * .5 - rootTop));
    let x = first.x;
    for(let i = 0; i < anchors.length - 1; i++){
      const p = anchors[i], q = anchors[i + 1];
      if(c >= p.y && c <= q.y){ const k = (c - p.y) / Math.max(1, q.y - p.y), e = k * k * (3 - 2 * k); x = p.x + (q.x - p.x) * e; break; }
      if(c > q.y) x = q.x;
    }
    const W = root.clientWidth; x = Math.max(20, Math.min(W - 20, x));
    spark.style.transform = `translate3d(${(x - 11).toFixed(1)}px,${(c - 11).toFixed(1)}px,0)`;
  };
  measure();
  hmResize = measure; window.addEventListener('resize', measure);
  if(window.ResizeObserver){ hmRO = new ResizeObserver(measure); hmRO.observe(root); }
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); upd(); });
  setTimeout(() => { measure(); upd(); }, 700);
  const upd = () => {
    hmRaf = 0;
    const vh = window.innerHeight || 800, st = window.scrollY, H = Math.max(1, document.documentElement.scrollHeight - vh);
    if(bar) bar.style.transform = `scaleX(${Math.min(1, st / H).toFixed(4)})`;
    ps.forEach(el => { const r = el.getBoundingClientRect(); if(r.bottom < -50 || r.top > vh + 50) return; el.style.setProperty('--p', Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height))).toFixed(4)); });
    place(vh, st);
  };
  hmOnScroll = () => { if(!hmRaf) hmRaf = requestAnimationFrame(upd); };
  window.addEventListener('scroll', hmOnScroll, {passive: true});
  upd();
}
function viewRoleChoice(){
  return `
  <div class="content">
    <button class="back-btn" data-action="back-to-landing-intro">←</button>
    ${brandHeader('من طالبة إلى طالبة… المعرفة تنتقل')}
    <div style="height:14px;"></div>
    <button class="role-card" data-action="choose-role" data-role="student">
      <div class="badge" style="background:var(--skyblue-soft)">👩🏻‍🎓</div>
      <div><div class="r-title">دخول طالبة</div><div class="r-sub">شاركي، اسألي، وارتقي مع زميلاتك</div></div>
    </button>
    <button class="role-card" data-action="choose-role" data-role="teacher">
      <div class="badge" style="background:var(--primary-soft)">👩🏻‍🏫</div>
      <div><div class="r-title">دخول معلمة</div><div class="r-sub">تحتاجين رمز تفعيل المعلمات</div></div>
    </button>
    <button class="guest-link" data-action="guest-enter">تصفّحي كزائرة بدون حساب</button>
  </div>`;
}
function viewAuthForm(){
  const isTeacher = state.role === 'teacher';
  const isSignup = state.mode === 'signup';
  return `
  <div class="content">
    <button class="back-btn" data-action="back-to-landing">←</button>
    ${brandHeader(isTeacher ? 'دخول المعلمة' : 'دخول الطالبة')}
    <div style="height:10px;"></div>
    <div class="tabs">
      <button class="tab ${state.mode==='login'?'active':''}" data-action="set-mode" data-mode="login">تسجيل الدخول</button>
      <button class="tab ${state.mode==='signup'?'active':''}" data-action="set-mode" data-mode="signup">إنشاء حساب</button>
    </div>

    ${state.error ? `<div class="alert error">${state.error}</div>` : ''}
    ${state.success ? `<div class="alert success">${state.success}</div>` : ''}

    <form id="authForm">
      ${isSignup ? `
      <div class="field">
        <label>الاسم</label>
        <input type="text" id="displayName" placeholder="مثال: لمار" required>
      </div>` : ''}
      <div class="field">
        <label>البريد الإلكتروني</label>
        <input type="email" id="email" placeholder="name@example.com" required>
      </div>
      <div class="field">
        <label>كلمة المرور</label>
        <input type="password" id="password" placeholder="6 أحرف على الأقل" minlength="6" required>
      </div>
      ${isTeacher && isSignup ? `
      <div class="field">
        <label>رمز تفعيل المعلمات</label>
        <input type="text" id="teacherCode" placeholder="اكتبي الرمز هنا" autocomplete="off" required>
        <div class="hint">رمز التفعيل من إدارة المدرسة. هذا ليس كلمة مرور حسابك.</div>
      </div>` : ''}
      <button type="submit" class="btn ${isTeacher?'btn-primary':'btn-coral'}" ${state.loading?'disabled':''}>
        ${state.loading ? 'جارِ التحميل...' : (isSignup ? 'إنشاء الحساب' : 'تسجيل الدخول')}
      </button>
      ${isSignup ? '' : '<button type="button" class="link-btn forgot-link" data-action="forgot-password">نسيتِ كلمة المرور؟</button>'}
    </form>
    ${isTeacher ? '' : '<button class="guest-link" data-action="guest-enter">أو تصفّحي كزائرة بدون حساب</button>'}
  </div>`;
}

function viewAboutStory(){
  return `
  <div class="content-app about-story">
    ${pageHead('قصة PeerUp')}
    <img src="images/stars.svg" class="about-stars" alt="" aria-hidden="true">
    <h2 class="about-title">من فكرة بسيطة… إلى رحلة معرفية</h2>
    <p class="about-p">بدأت PeerUp من فكرة بسيطة:<br>ماذا لو أصبحت معرفة الطالبة وسيلة لمساعدة طالبة أخرى؟</p>
    <p class="about-p">في PeerUp لا يقتصر التعلم على أن أفهم أنا،<br>بل يمتد إلى أن أشارك ما فهمته،<br>وأسأل عندما أحتاج المساعدة،<br>وأساعد غيري على الفهم.</p>

    <h3 class="about-h3" style="margin-top:4px;">رحلة PeerUp</h3>
    <div class="about-flow">
      ${['افهمي','شاركي','اسألي','ساعدي','ارتقي'].map((w,i,arr) => `
        <span class="about-flow-step">${w}</span>${i<arr.length-1 ? '<span class="about-flow-arrow">←</span>' : ''}`).join('')}
    </div>

    <h3 class="about-h3">لماذا PeerUp؟</h3>
    <p class="about-p">لأن التعلم لا يتوقف عند أن أفهم أنا…<br>بل يكتمل عندما أساعد غيري على الفهم.</p>

    <div class="about-closing">
      <p>كل طالبة تعرف شيئًا…<br>قد تكون سببًا في أن تعرفه طالبة أخرى.</p>
    </div>
  </div>`;
}

/* ---------- student views ---------- */
function weeklyCardsHtml(){
  const w = state.weekly;
  if(!w) return '';
  const me = state.profile || {};
  // يبدأ الأسبوع كل أحد. وفي بدايته قبل أي نشاط نعرض نجمة الأسبوع الماضي مع توضيح ذلك.
  const starIsPrev = !w.star && !!w.prevStar;
  const star = w.star || w.prevStar;
  const topIsPrev = !w.topSection && !!w.prevTopSection;
  const top = w.topSection || w.prevTopSection;
  return `
      <div class="weekly-row">
        <div class="weekly-card">
          <div class="weekly-tag">${icon('star',15)}<span>${starIsPrev ? 'نجمة الأسبوع الماضي' : 'نجمة الأسبوع'}</span></div>
          ${star ? `
          <div class="weekly-body">
            ${avatarHtml(star, 40)}
            <div class="weekly-name">${mmEsc(star.displayName)}${star.uid === me.uid ? ' (أنتِ)' : ''}</div>
          </div>
          <div class="weekly-sub">${star.weekPoints} نقطة تفاعل${starIsPrev ? ' الأسبوع الماضي' : ' منذ الأحد'}</div>` : `
          <div class="weekly-empty">أسبوع جديد بدأ يوم الأحد. كوني النجمة الأولى!</div>`}
        </div>
        <div class="weekly-card">
          <div class="weekly-tag">${icon('users',15)}<span>${topIsPrev ? 'الفصل الأكثر تفاعلًا الأسبوع الماضي' : 'الفصل الأكثر تفاعلًا'}</span></div>
          ${top ? `
          <div class="weekly-big">شعبة ${top.id}</div>
          <div class="weekly-sub">${Math.round(top.avg * 10) / 10} نقطة لكل طالبة</div>` : `
          <div class="weekly-empty">${me.section ? 'لسه ما بدأ التنافس بين الشعب.' : 'اختاري شعبتك من صفحة إنجازي'}</div>`}
        </div>
      </div>`;
}
let learnHomeUid = null;
const ATOM_SVG = `<svg class="lab-atom" viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.3"><ellipse cx="60" cy="60" rx="52" ry="19" class="o1"/><ellipse cx="60" cy="60" rx="52" ry="19" class="o2" transform="rotate(60 60 60)"/><ellipse cx="60" cy="60" rx="52" ry="19" class="o3" transform="rotate(120 60 60)"/></g><circle cx="60" cy="60" r="7" fill="#7ee0ff"/><circle cx="112" cy="60" r="4" fill="#ffd166"/></svg>`;
function viewStudentHome(){
  const p = state.profile || {};
  if(p.uid && learnHomeUid !== p.uid){ learnHomeUid = p.uid; Learn.loadProgress().then(() => { if(state.view === 'studentHome') render(); }).catch(() => {}); }
  const lessons = state.lessons || [];
  const subj = state.subjects[0];
  const s = state.myStats;
  return `
  <div class="content-home v2">
    <div class="hero hero-compact hero-lab">
      ${ATOM_SVG}
      <img src="images/stars.svg" class="hero-stars" alt="" aria-hidden="true">
      <div class="hero-top">
        <div class="brand-mini"><img src="images/logo-white.png" class="bm-mark" alt="PeerUp"><div class="bm-name">PeerUp</div></div>
        <div class="hero-end">
          <button class="theme-toggle" data-action="toggle-theme" aria-label="تبديل الوضع الداكن">${icon(effectiveTheme()==='dark'?'sun':'moon',17)}</button>
          <div class="hero-avatar">${avatarHtml(p, 36)}</div>
        </div>
      </div>
      <h1>${greetingWord()}، ${mmEsc(p.displayName || '')}</h1>
      <p class="sub">افهمي، ساعدي، ارتقي…</p>
      ${s ? `
      <div class="hero-stats">
        <div class="hero-stat"><span class="hs-ic">${icon('star',14)}</span><span class="hs-v">${s.points}</span><span class="hs-l">نقطة</span></div>
        <div class="hero-stat"><span class="hs-ic">${icon('lightbulb',14)}</span><span class="hs-v">${s.explanationsCount}</span><span class="hs-l">شرح</span></div>
        <div class="hero-stat"><span class="hs-ic">${icon('users',14)}</span><span class="hs-v">${s.helpedCount}</span><span class="hs-l">ساعدتِ</span></div>
      </div>` : ''}
    </div>
    <div style="padding:0 18px;">
      ${Learn.homeCardHtml()}
      ${state.challenge && state.challenge.text ? `
      <div class="challenge-card">
        <img src="images/rocket.svg" class="challenge-rocket" alt="" aria-hidden="true">
        <div class="challenge-tag">${icon('flame',15)}<span>تحدي الأسبوع</span></div>
        <button class="btn challenge-btn" data-action="nav-challenge-share">أشارك بالتحدي ←</button>
        <button class="challenge-answers-link" data-action="nav-challenge-answers">إجابات الطالبات</button>
      </div>` : ''}

      ${winnerCardHtml()}
      <div class="qa-grid">
        <button class="qa-card" data-action="nav-share">
          <div class="qa-badge" style="background:var(--primary-soft); color:var(--primary);">${icon('lightbulb', 22)}</div>
          <div class="qa-title">فهمتها<br>بطريقتي</div>
        </button>
        <button class="qa-card" data-action="nav-ask">
          <div class="qa-badge" style="background:var(--coral-soft); color:var(--coral);">${icon('help', 22)}</div>
          <div class="qa-title">أنقذوني<br>أحتاج مساعدة</div>
        </button>
      </div>
      <button class="qa-card qa-wide" data-action="nav-learn">
        <div class="qa-badge" style="background:var(--primary-soft); color:var(--primary);">${icon('rocket', 22)}</div>
        <div class="qa-title">خريطة الرحلة<div class="qa-sub">محطات وإتقان: شرح ولعبة وتقييم</div></div>
        <span class="chev">←</span>
      </button>
      <button class="qa-card qa-wide" data-action="nav-lessons">
        <div class="qa-badge" style="background:var(--skyblue-soft); color:var(--on-skyblue-soft);">${icon('book', 22)}</div>
        <div class="qa-title">أبي أفهم<div class="qa-sub">شوفي دروس ${subj ? subj.name : 'المادة'}</div></div>
        <span class="chev">←</span>
      </button>

      ${weeklyCardsHtml()}


      ${lessons.length ? '' : `
      <div class="empty-state" style="margin-top:24px;">
        <span class="emoji">${icon('inbox',30)}</span>
        المحتوى لسه ما تهيّأ. اطلبي من معلمتك تسجل دخولها وتضغط زر "تهيئة المحتوى" من لوحتها.
      </div>`}
      <button class="peerup-credit" data-action="nav-about-story">
        <div class="credit-name">PeerUp</div>
        <div class="credit-sub">من تطوير المعلمة أفراح الحربي</div>
      </button>
      <button class="link-btn" data-action="logout">تسجيل الخروج</button>
    </div>
  </div>`;
}

function viewSubjectLessons(){
  const subj = state.subjects[0];
  const lessons = state.lessons || [];
  return `
  <div class="content-app">
    ${pageHead('تعلّمي من زميلاتك', 'اختاري الدرس اللي تبين تشوفينه')}
    <div class="field search-wrap" style="margin-bottom:16px;">
      ${icon('search', 16)}
      <input type="search" id="lessonSearchInput" placeholder="ابحثي باسم الدرس أو عنوان الشرح أو نصه..." autocomplete="off">
    </div>
    <div id="searchResultsArea"></div>
    <div id="lessonListArea">
      ${subj ? `<div class="subject-tag">${subj.emoji} ${subj.name}</div>` : ''}
      ${lessons.length ? `
      <div class="lesson-list">
        ${lessons.map((l, i) => `
          <button class="lesson-row" data-action="nav-lesson" data-id="${l.id}">
            <div class="lesson-ic">${i + 1}</div>
            <div class="lesson-mid"><div class="lesson-title">${mmEsc(l.title)}</div></div>
            <span class="chev">←</span>
          </button>`).join('')}
      </div>` : `
      <div class="empty-state"><span class="emoji">${icon('inbox',30)}</span>ما فيه دروس بعد.</div>`}
    </div>
  </div>`;
}

/* ---------- بحث: نصي بسيط بعنوان/نص الشرح، بدون أي خدمة خارجية ----------
   نجيب كل الشروحات المعتمدة مرة وحدة ونخزّنها بالذاكرة، وكل بحث بعدها
   فلترة فورية محليًا — بدون طلب شبكة جديد بكل حرف تكتبه الطالبة. */
let searchPool = null;
let searchDebounce = null;
async function ensureSearchPool(){
  if(searchPool) return searchPool;
  searchPool = (await fetchAllApprovedPosts(db).catch(() => [])).filter(p => !isChallengePost(p));
  return searchPool;
}
async function renderSearchResults(term){
  const results = document.getElementById('searchResultsArea');
  const listArea = document.getElementById('lessonListArea');
  if(!results || !listArea) return;
  const q = term.trim();
  if(!q){
    results.innerHTML = '';
    listArea.style.display = '';
    return;
  }
  listArea.style.display = 'none';
  results.innerHTML = `<div class="empty-state">⏳ جارِ البحث...</div>`;
  const pool = await ensureSearchPool();
  const needle = q.toLowerCase();
  let matches = pool.filter(p =>
    (p.title || '').toLowerCase().includes(needle)
    || (p.content || '').toLowerCase().includes(needle)
    || lessonTitleById(p.lessonId).toLowerCase().includes(needle));
  matches = await attachLikeInfo(db, matches, state.profile.uid).catch(() => matches);
  matches = await attachBookmarkInfo(db, matches, state.profile.uid).catch(() => matches);
  matches = await attachAvatarInfo(db, matches).catch(() => matches);
  if(document.getElementById('lessonSearchInput') && document.getElementById('lessonSearchInput').value.trim() !== q) return; // تغيّر البحث أثناء الانتظار
  results.innerHTML = matches.length
    ? `<div class="section-title">${icon('search',15)} ${matches.length} نتيجة</div>` + matches.map(p => postCard({...p, _searchResult:true})).join('')
    : `<div class="empty-state"><span class="emoji">${icon('search',28)}</span>ما فيه نتائج لـ«${q}».</div>`;
}

function postCard(p){
  const isMine = state.profile && p.studentUid === state.profile.uid;
  const pending = p.status === 'pending';
  const t = POST_TYPES[p.type]; // النوع صار اختياريًا؛ موجود فقط بمشاركات قديمة قبل هذا التحديث
  return `
  <div class="post-card">
    <div class="p-head">
      ${avatarHtml(p, 38)}
      <div style="flex:1;">
        <div class="p-who">${mmEsc(p.studentName)}${isMine ? ' (أنتِ)' : ''}</div>
        ${(state.view==='savedPosts' || p._searchResult) ? `<div class="p-meta">${mmEsc(lessonTitleById(p.lessonId))}</div>` : (t ? `<div class="p-meta">${t.label}</div>` : '')}
      </div>
      ${pending ? `<span class="pending-tag">⏳ بانتظار الاعتماد</span>` : ''}
    </div>
    ${p.title ? `<div class="p-title">${mmEsc(p.title)}</div>` : ''}
    <div class="p-body">${mmEsc(p.content)}</div>
    ${safeMediaUrl(p.imageUrl) ? `<img src="${safeMediaUrl(p.imageUrl)}" class="post-image" alt="صورة الشرح" loading="lazy">` : ''}
    ${p.voiceNote && safeMediaUrl(p.voiceNote.dataUrl) ? `<audio controls src="${safeMediaUrl(p.voiceNote.dataUrl)}" class="post-audio"></audio>` : ''}
    ${mindMapBlock(p)}
    ${((!pending || isMine) && !state.guest) ? `
    <div style="margin-top:11px; display:flex; gap:8px; flex-wrap:wrap;">
      ${!pending ? `
      <button class="pill-btn ${p.likedByMe?'liked':''}" data-action="like-post" data-id="${p.id}" ${p.likedByMe||isMine?'disabled':''}>
        💡 أفادني <span>${p.likesCount||0}</span>
      </button>
      <button class="pill-btn ${p.bookmarked?'saved':''}" data-action="toggle-bookmark" data-id="${p.id}">
        ${icon('bookmark',14)} ${p.bookmarked ? 'محفوظ' : 'احتفظي فيها'}
      </button>` : ''}
      ${isMine ? `<button class="pill-btn danger" data-action="delete-my-post" data-id="${p.id}">${icon('trash',14)} حذف مشاركتي</button>` : ''}
    </div>` : ''}
  </div>`;
}

function questionCard(q){
  const expanded = state.expandedQuestions.has(q.id);
  const showLessonTag = state.view === 'questionsList';
  return `
  <div class="post-card">
    <div style="font-weight:700; color:var(--ink); margin-bottom:6px; font-size:14px;">${mmEsc(q.text)}</div>
    <div class="p-meta q-asker" style="margin-bottom:8px;">${avatarHtml(q,20)} سألتها ${mmEsc(q.studentName)}${showLessonTag ? ' · ' + mmEsc(lessonTitleById(q.lessonId)) : ''}</div>
    <button class="link-btn" style="margin:0; text-align:right;" data-action="toggle-question" data-id="${q.id}">
      ${q.answers.length ? `💬 ${q.answers.length} إجابة${q.answers.length>1?'ات':''} — ${expanded?'إخفاء':'عرض'}` : (expanded ? 'إخفاء نموذج الإجابة' : '✍️ كوني أول من تجاوب')}
    </button>
    ${expanded ? `
      ${q.answers.map(a => `<div class="answer-line">${avatarHtml(a,18)} <b>${mmEsc(a.studentName)}:</b> ${mmEsc(a.text)}</div>`).join('')}
      <form class="answer-form" data-answer-for="${q.id}">
        <input type="text" placeholder="اكتبي إجابتك..." required>
        <button type="submit">إرسال</button>
      </form>` : ''}
  </div>`;
}

function viewLessonDetail(){
  const l = state.currentLesson;
  const posts = state.posts || [];
  const questions = state.questions || [];
  return `
  <div class="content-app">
    ${pageHead(l ? l.title : 'الدرس', '🧲 الفيزياء')}
    <div class="section-title">💡 شروحات الطالبات</div>
    ${posts.length ? posts.map(postCard).join('') : `
      <div class="empty-state"><span class="emoji">💭</span>لسه ما فيه شروحات لهالدرس. كوني أول من تشارك فهمها!</div>`}
    <button class="btn btn-primary" style="margin-top:4px;" data-action="nav-share" data-lesson="${l?l.id:''}">${icon('lightbulb',17)} شاركي فهمك بهالدرس</button>

    <div class="section-title">🆘 الأسئلة المتعلقة بالدرس</div>
    ${questions.length ? questions.map(questionCard).join('') : `
      <div class="empty-state"><span class="emoji">🆘</span>ولا سؤال لهالدرس بعد.</div>`}
    <button class="btn btn-coral" style="margin-top:4px;" data-action="nav-ask" data-lesson="${l?l.id:''}">${icon('help',17)} اسألي عن هالدرس</button>
  </div>`;
}

function viewSharePost(){
  const lessons = state.lessons || [];
  const selected = state.shareLessonId || (lessons[0] && lessons[0].id) || '';
  return `
  <div class="content-app">
    ${pageHead('فهمتها بطريقتي 💡', 'شاركي زميلاتك طريقة فهمك')}
    <div class="field">
      <label>الدرس</label>
      <select id="postLesson">
        ${lessons.map(l => `<option value="${l.id}" ${l.id===selected?'selected':''}>${mmEsc(l.title)}</option>`).join('')}
      </select>
    </div>
    <div class="field">
      <label>العنوان</label>
      <input type="text" id="postTitle" placeholder="مثال: أسهل طريقة أفهم فيها الدرس">
    </div>
    <div class="field">
      <label>الشرح</label>
      <textarea id="postContent" placeholder="اكتبي شرحك هنا..."></textarea>
    </div>
    <div class="field">
      <label>إضافة مرفق (اختياري)</label>
      <div id="attachArea"></div>
      <div class="hint">يُرسل مع شرحك للمعلمة، ويظهر لزميلاتك بعد الاعتماد.</div>
    </div>
    <button class="btn btn-primary" data-action="submit-post" ${state.loading?'disabled':''}>${state.loading?(attachMode==='photo'?'جارِ رفع الصورة...':'جارِ الإرسال...'):'إرسال للمعلمة'}</button>
  </div>`;
}

function viewShareSuccess(){
  return `
  <div class="content">
    <div class="success-screen">
      <img src="images/rocket.svg" class="success-rocket" alt="">
      <h2>وصلت مشاركتك!</h2>
      <p>بعد اعتماد المعلمة ستظهر لزميلاتك.</p>
      <button class="btn btn-primary" data-action="nav-student-home">رجوع للرئيسية</button>
    </div>
  </div>`;
}

function viewChallengeShare(){
  const lessons = state.lessons || [];
  const chLesson = state.challenge && state.challenge.lessonId && lessons.some(l => l.id === state.challenge.lessonId) ? state.challenge.lessonId : '';
  const selected = chLesson || state.shareLessonId || (lessons[0] && lessons[0].id) || '';
  return `
  <div class="content-app">
    ${pageHead('تحدي الأسبوع', 'شاركي ردك بالطريقة اللي تناسبك')}
    ${state.challenge && state.challenge.text ? `<div class="challenge-banner">${mmEsc(state.challenge.text)}</div>` : ''}
    <div class="field">
      <label>الدرس المرتبط</label>
      ${chLesson ? `
      <div class="locked-lesson">${icon('book',16)}<span>${mmEsc((lessons.find(l => l.id === chLesson) || {}).title || '')}</span></div>
      <input type="hidden" id="challengeLesson" value="${chLesson}">` : `
      <select id="challengeLesson">
        ${lessons.map(l => `<option value="${l.id}" ${l.id===selected?'selected':''}>${mmEsc(l.title)}</option>`).join('')}
      </select>`}
    </div>
    <div class="field">
      <label>كيف تبين تجاوبين؟</label>
      <div id="challengeAttach"></div>
    </div>
    <button class="btn btn-coral" data-action="submit-challenge" ${state.loading?'disabled':''}>${state.loading?'جارِ الإرسال...':'إرسال للمعلمة'}</button>
    <button class="link-btn" data-action="nav-challenge-answers">شوفي إجابات الطالبات المعتمدة</button>
  </div>`;
}
function renderChallengeAttach(){
  const box = document.getElementById('challengeAttach');
  if(!box) return;
  box.innerHTML = `
    <div class="attach-toggle three">
      <button type="button" class="attach-opt ${challengeMode==='text'?'selected':''}" data-action="pick-challenge-mode" data-mode="text">${icon('edit',17)} نص</button>
      <button type="button" class="attach-opt ${challengeMode==='voice'?'selected':''}" data-action="pick-challenge-mode" data-mode="voice">${icon('mic',17)} صوت</button>
      <button type="button" class="attach-opt ${challengeMode==='photo'?'selected':''}" data-action="pick-challenge-mode" data-mode="photo">${icon('camera',17)} صورة</button>
      <button type="button" class="attach-opt ${challengeMode==='map'?'selected':''}" data-action="pick-challenge-mode" data-mode="map">${icon('map',17)} خريطة</button>
    </div>
    ${challengeMode==='text' ? '<textarea id="challengeText" class="challenge-textarea" placeholder="اكتبي إجابتك هنا..."></textarea>' : ''}
    ${challengeMode==='voice' ? '<div id="voiceArea" class="attach-body"></div>' : ''}
    ${challengeMode==='photo' ? '<div id="photoArea" class="attach-body"></div>' : ''}
    ${challengeMode==='map' ? '<div id="mapPreview" class="attach-body mm-preview"></div>' : ''}
    ${!challengeMode ? '<div class="hint" style="text-align:center;">اختاري طريقة الإجابة فوق.</div>' : ''}`;
  if(challengeMode === 'voice') renderVoiceArea();
  if(challengeMode === 'photo') renderPhotoArea();
  if(challengeMode === 'map') renderMapPreview();
}
async function handleSubmitChallenge(){
  const lessonId = document.getElementById('challengeLesson').value;
  if(!challengeMode){ showToast('اختاري طريقة الإجابة أول (نص، صوت، صورة، أو خريطة).'); return; }
  let content = '', mindMap = null, voice = null;
  if(challengeMode === 'text'){
    content = document.getElementById('challengeText').value.trim();
    if(!content){ showToast('اكتبي إجابتك قبل الإرسال'); return; }
  } else if(challengeMode === 'voice'){
    if(mediaRecorder && mediaRecorder.state === 'recording'){ showToast('أوقفي التسجيل قبل الإرسال.'); return; }
    if(!voiceNote){ showToast('سجّلي إجابتك الصوتية قبل الإرسال.'); return; }
    if(voiceNote.blob && voiceNote.blob.size > VOICE_MAX_BYTES){ showToast('التسجيل كبير، سجّلي مقطع أقصر.'); return; }
    voice = voiceNote;
    content = 'إجابة صوتية على تحدي الأسبوع';
  } else if(challengeMode === 'photo'){
    if(!photoBlob){ showToast('اختاري صورة قبل الإرسال.'); return; }
    content = 'إجابة بصورة على تحدي الأسبوع';
  } else if(challengeMode === 'map'){
    if(!mapDoc || mmNodeCount(mapDoc) < 2){ showToast('أضيفي خريطتك الذهنية قبل الإرسال.'); return; }
    mindMap = mmSerialize(mapDoc);
    if(JSON.stringify(mindMap).length > 60000){ showToast('الخريطة كبيرة جدًا، قلّلي عدد العقد.'); return; }
    content = 'إجابة بخريطة ذهنية على تحدي الأسبوع';
  }
  setState({loading:true});
  try{
    // نجيب التحدي الحالي لحظة الإرسال (مو النسخة اللي انحمّلت عند الدخول) عشان لو نشرت المعلمة تحدي جديد ما يضيع ارتباط الإجابة
    const freshChallenge = await fetchChallenge(db).catch(() => null);
    const voiceUploaded = await uploadVoiceNote(voice);
    let imageUrl = null;
    if(challengeMode === 'photo' && photoBlob){
      const fileRef = ref(storage, `posts/${state.profile.uid}/${Date.now()}.jpg`);
      await uploadBytes(fileRef, photoBlob, {contentType: 'image/jpeg'});
      imageUrl = await getDownloadURL(fileRef);
    }
    const lesson = (state.lessons || []).find(l => l.id === lessonId);
    await createPost(db, {
      lessonId,
      subjectId: lesson ? lesson.subjectId : (state.subjects[0] && state.subjects[0].id),
      studentUid: state.profile.uid,
      studentName: state.profile.displayName,
      title: 'تحدي الأسبوع',
      content,
      mindMap,
      voiceNote: voiceUploaded,
      imageUrl,
      challengeKey: challengeKeyOf(freshChallenge || state.challenge),
    });
    mapDoc = null; voiceNote = null; challengeMode = null;
    if(photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    photoBlob = null; photoPreviewUrl = null;
    clearDrafts(['challengeText']);
    setState({loading:false});
    navigate('shareSuccess');
  }catch(err){
    setState({loading:false});
    showToast('صار خطأ أثناء الإرسال، حاولي مرة أخرى.');
  }
}

function viewAskQuestion(){
  const lessons = state.lessons || [];
  const selected = state.shareLessonId || (lessons[0] && lessons[0].id) || '';
  return `
  <div class="content-app">
    ${pageHead('أنقذوني! 🆘', 'وين علقتي؟')}
    <div class="field">
      <label>الدرس</label>
      <select id="questionLesson">
        ${lessons.map(l => `<option value="${l.id}" ${l.id===selected?'selected':''}>${mmEsc(l.title)}</option>`).join('')}
      </select>
    </div>
    <div class="field">
      <label>سؤالك</label>
      <textarea id="questionText" placeholder="مثال: ما فهمت ليش..."></textarea>
    </div>
    <button class="btn btn-coral" data-action="submit-question" ${state.loading?'disabled':''}>${state.loading?'جارِ الإرسال...':'اسألي PeerUp'}</button>
  </div>`;
}

function viewQuestionsList(){
  const questions = state.allQuestions || [];
  return `
  <div class="content-app">
    <div class="page-head" style="padding-top:2px;">
      <div style="flex:1;"><h2>🆘 أسئلة الطالبات</h2></div>
      <button class="btn btn-coral" style="width:auto; padding:9px 14px;" data-action="nav-ask">+ اسألي</button>
    </div>
    ${questions.length ? questions.map(questionCard).join('') : `<div class="empty-state"><span class="emoji">🆘</span>ولا سؤال لسه.</div>`}
  </div>`;
}

function viewAchievements(){
  const s = state.myStats || {points:0, explanationsCount:0, answersCount:0, likesReceived:0, helpedCount:0};
  const board = state.leaderboard || [];
  const p = state.profile || {};
  return `
  <div class="content-app">
    <div class="dash-header">
      <div class="profile-avatar-wrap">
        ${avatarHtml(p, 84)}
        <button class="avatar-edit-btn" data-action="open-avatar-picker" aria-label="تغيير الصورة">${icon('camera',14)}</button>
      </div>
      <h2 style="margin:10px 0 0;">${mmEsc(p.displayName || '')}</h2>
      <button class="link-btn" style="margin:2px 0 0;" data-action="open-avatar-picker">تغيير الصورة</button>
      <div class="section-picker">
        <span class="section-picker-label">شعبتي</span>
        <div class="section-picker-opts" role="group" aria-label="اختيار الشعبة">
          ${SECTIONS.map(sec => `<button type="button" class="section-opt ${p.section === sec ? 'on' : ''}" data-action="set-section" data-section="${sec}" aria-pressed="${p.section === sec}">${sec}</button>`).join('')}
        </div>
      </div>
      <div class="points-big">${s.points} PeerPoints</div>
    </div>
    <div style="display:flex; gap:10px; margin:16px 0 22px;">
      <div class="stat-mini"><div class="num">${s.explanationsCount}</div><div class="lbl">💡 شروحات</div></div>
      <div class="stat-mini"><div class="num">${s.helpedCount}</div><div class="lbl">🤝 ساعدتِ طالبات</div></div>
      <div class="stat-mini"><div class="num">${s.likesReceived}</div><div class="lbl">⭐ أفادني</div></div>
    </div>
    <div class="section-title stars-title-row"><img src="images/stars.svg" class="title-stars" alt="">🔥 نجوم PeerUp</div>
    <div class="card" style="background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:4px 12px;">
      ${board.length ? board.map((st,i) => {
        const isMe = st.uid === p.uid;
        return `
        <button class="list-row" ${isMe ? 'style="cursor:default;" disabled' : `data-action="view-student-profile" data-uid="${st.uid}"`}>
          <div style="width:22px; text-align:center; font-weight:700; color:var(--ink-faint); flex-shrink:0;">${i+1}</div>
          ${avatarHtml(st, 30)}
          <div style="flex:1; font-weight:700; color:var(--ink);">${mmEsc(st.displayName)}${isMe ? ' (أنتِ)' : ''}</div>
          <div style="color:var(--primary); font-weight:700; font-size:12.5px;">${st.points} نقطة</div>
          ${!isMe ? '<span class="chev">←</span>' : ''}
        </button>`;
      }).join('') : `<div class="empty-state">ولا طالبة سجّلت نقاط لسه.</div>`}
    </div>
    <button class="role-card" data-action="nav-students-list" style="margin-top:4px;">
      <div class="badge" style="background:var(--primary-soft); color:var(--primary);">${icon('trophy',20)}</div>
      <div><div class="r-title">كل الطالبات</div><div class="r-sub">شوفي كل طالبة ونقاطها بالتفصيل</div></div>
      <span class="chev">←</span>
    </button>
    <button class="role-card" data-action="nav-saved-posts" style="margin-top:4px;">
      <div class="badge" style="background:var(--coral-soft); color:var(--coral);">${icon('bookmark',20)}</div>
      <div><div class="r-title">شروحات محفوظة</div><div class="r-sub">ارجعي للشروحات اللي احتفظتِ فيها</div></div>
      <span class="chev">←</span>
    </button>
    <button class="link-btn" data-action="logout">تسجيل الخروج</button>
  </div>
  ${state.avatarModalOpen ? avatarModalHtml() : ''}`;
}

function avatarModalHtml(){
  const p = state.profile || {};
  const current = p.avatarUrl ? 'custom' : (p.avatarId || null);
  return `
  <div class="avatar-modal-backdrop" data-action="close-avatar-picker">
    <div class="avatar-modal" data-action="noop">
      <div class="avatar-modal-head">
        <h3>اختاري شخصيتك في PeerUp</h3>
        <button class="avatar-modal-close" data-action="close-avatar-picker">${icon('close',16)}</button>
      </div>
      ${state.avatarUploading ? `
      <div class="empty-state" style="margin:10px 0;">جارِ رفع الصورة...</div>` : `
      <div class="avatar-grid">
        ${AVATAR_IDS.map(id => `
          <button class="avatar-opt ${current===id?'selected':''}" data-action="pick-avatar" data-id="${id}">
            <img src="images/${id}.svg" alt="">
            ${current===id ? `<span class="avatar-check">${icon('check',12)}</span>` : ''}
          </button>`).join('')}
      </div>
      <div class="avatar-modal-actions">
        <label class="pill-btn" for="avatarUploadInput">${icon('camera',15)} رفع صورة من الجهاز</label>
        <input type="file" id="avatarUploadInput" accept="image/*" style="display:none;">
        <button type="button" class="pill-btn" data-action="use-default-avatar">استخدام الصورة الافتراضية</button>
      </div>`}
    </div>
  </div>`;
}

function viewStudentsList(){
  const list = state.allStudents || [];
  return `
  <div class="content-app">
    ${pageHead('الطالبات', `${list.length} طالبة مسجّلة`)}
    ${list.length ? `
    <div class="card" style="background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:4px 12px;">
      ${list.map((st,i) => {
        const isMe = st.uid === state.profile.uid;
        return `
        <button class="list-row" ${isMe ? 'style="cursor:default;" disabled' : `data-action="view-student-profile" data-uid="${st.uid}"`}>
          <div style="width:20px; text-align:center; font-weight:700; color:var(--ink-faint); font-size:12px; flex-shrink:0;">${i+1}</div>
          ${avatarHtml(st, 34)}
          <div style="flex:1; font-weight:700; color:var(--ink); font-size:13.5px;">${mmEsc(st.displayName)}${isMe ? ' (أنتِ)' : ''}</div>
          <div style="color:var(--primary); font-weight:700; font-size:12px;">${st.points} نقطة</div>
          ${!isMe ? '<span class="chev">←</span>' : ''}
        </button>`;
      }).join('')}
    </div>` : `<div class="empty-state"><span class="emoji">👩🏻‍🎓</span>ما فيه طالبات مسجّلات بعد.</div>`}
  </div>`;
}

function viewStudentProfile(){
  const st = state.viewedStudent || {};
  const s = state.viewedStats || {points:0, explanationsCount:0, answersCount:0, likesReceived:0, helpedCount:0};
  return `
  <div class="content-app">
    ${pageHead(mmEsc(st.displayName || 'ملف طالبة'))}
    <div class="dash-header">
      ${avatarHtml(st, 84)}
      <h2 style="margin:10px 0 0;">${mmEsc(st.displayName || '')}</h2>
      <div class="points-big">${s.points} PeerPoints</div>
    </div>
    <div class="stats-grid">
      <div class="stat-tile"><div class="stat-num">${s.explanationsCount}</div><div class="stat-lbl">💡 شرح</div></div>
      <div class="stat-tile"><div class="stat-num">${s.answersCount}</div><div class="stat-lbl">🆘 إجابة</div></div>
      <div class="stat-tile"><div class="stat-num">${s.helpedCount}</div><div class="stat-lbl">🤝 ساعدت</div></div>
    </div>
  </div>`;
}

function viewChallengeAnswers(){
  const posts = state.posts || [];
  const prev = state.prevChallengePosts || [];
  const ch = state.challenge || {};
  const isT = !!(state.profile && state.profile.role === 'teacher');
  // كل مفتاح (ومفاتيحه المدمجة) يرجع لتحدٍّ واحد في السجل.
  const hist = challengeHistoryList(ch);
  const owner = new Map();
  hist.forEach(h => { owner.set(String(h.key), h); (h.alsoKeys || []).forEach(k => owner.set(String(k), h)); });
  const groups = new Map();
  prev.forEach(p => {
    const raw = p.challengeKey ? String(p.challengeKey) : 'old';
    const h = owner.get(raw);
    const k = h ? String(h.key) : raw;
    if(!groups.has(k)) groups.set(k, {h: h || null, posts: []});
    groups.get(k).posts.push(p);
  });
  hist.forEach(h => { if(!groups.has(String(h.key))) groups.set(String(h.key), {h, posts: []}); });
  const ordered = [...groups.entries()].sort((a, b) => (b[0] === 'old' ? -1 : Number(b[0])) - (a[0] === 'old' ? -1 : Number(a[0])));
  const dateOf = (ms) => new Date(Number(ms)).toLocaleDateString('ar-SA', {day:'numeric', month:'long', year:'numeric'});
  const pastCard = ([k, g]) => {
    const n = g.posts.length;
    const title = g.h && g.h.text ? mmEsc(g.h.text) : (k === 'old' ? 'تحديات أقدم' : 'تحدٍّ سابق');
    const meta = k === 'old' ? '' : 'بدأ ' + dateOf(k);
    return `
    <details class="past-ch">
      <summary><span class="pc-ic">${icon('flame',16)}</span><span class="pc-t"><b>${title}</b><small>${meta}${meta ? ' · ' : ''}${n ? 'الإجابات المعتمدة: ' + n : 'لا توجد إجابات معتمدة'}</small></span><span class="pc-chev">${icon('chevron-down',16)}</span></summary>
      <div class="pc-body">
        ${isT && k !== 'old' && ch.text ? `<button type="button" class="btn btn-outline pc-merge" data-action="merge-challenge" data-key="${mmEsc(k)}">${icon('refresh',15)} هذا نفس التحدي الحالي</button>` : ''}
        ${n ? g.posts.map(postCard).join('') : '<div class="hint">لا توجد إجابات معتمدة لهذا التحدي.</div>'}
      </div>
    </details>`;
  };
  return `
  <div class="content-app">
    ${pageHead('إجابات التحدي', 'منفصلة عن شروحات الدروس')}
    <div class="section-title">${icon('flame',18)}<span>تحدي الأسبوع الحالي</span></div>
    ${ch.text ? `<div class="challenge-banner">${mmEsc(ch.text)}</div>` : ''}
    ${posts.length ? posts.map(postCard).join('') : `
      <div class="empty-state"><span class="emoji">${icon('inbox',30)}</span>لسه ما فيه إجابات معتمدة لهذا التحدي.</div>`}
    ${ordered.length ? `
      <div class="section-title" style="margin-top:26px;">${icon('clock',18)}<span>التحديات السابقة</span></div>
      ${isT ? '<p class="hint">لو عدّلتِ نص التحدي وانفصلت إجاباته، افتحي المجموعة واضغطي «هذا نفس التحدي الحالي».</p>' : ''}
      ${ordered.map(pastCard).join('')}` : ''}
  </div>`;
}
function viewSavedPosts(){
  const posts = state.savedPosts || [];
  return `
  <div class="content-app">
    ${pageHead('🔖 شروحات محفوظة', 'الشروحات اللي احتفظتِ فيها عشان ترجعين لها بسهولة')}
    ${posts.length ? posts.map(postCard).join('') : `
      <div class="empty-state"><span class="emoji">🔖</span>ما حفظتِ أي شرح بعد. اضغطي «🔖 احتفظي فيها» تحت أي شرح يعجبك.</div>`}
  </div>`;
}

/* ---------- teacher views ---------- */
function viewTeacherHome(){
  const p = state.profile || {};
  const subjCount = state.subjects.length;
  const lessonCount = state.lessons.length;
  const pendingCount = (state.pendingPosts || []).length;
  return `
  <div class="content-app">
    <div class="dash-header">
      <button class="theme-toggle theme-toggle-abs" data-action="toggle-theme" aria-label="تبديل الوضع الداكن">${icon(effectiveTheme()==='dark'?'sun':'moon',17)}</button>
      <div class="dash-avatar">${mmEsc((p.displayName||'?')[0])}</div>
      <h2 style="margin:0;">${mmEsc(p.displayName || '')}</h2>
      <span class="role-chip teacher">${icon('teacher',14)}<span>معلمة</span></span>
    </div>
    <button class="role-card" data-action="nav-teacher-review" style="margin-top:4px;">
      <div class="badge" style="background:var(--coral-soft); color:var(--coral);">${icon('inbox',20)}</div>
      <div><div class="r-title">${pendingCount} مشاركة تنتظر المراجعة</div><div class="r-sub">اضغطي لاعتماد أو رفض المشاركات</div></div>
      <span class="chev">←</span>
    </button>
    <button class="role-card" data-action="nav-teacher-comments" style="margin-top:4px;">
      <div class="badge" style="background:var(--primary-soft); color:var(--primary);">${icon('chat',20)}</div>
      <div><div class="r-title">تعليقات الزوار</div><div class="r-sub">راجعي آراء الزوار وأخفي غير المناسب</div></div>
      <span class="chev">←</span>
    </button>
    <button class="role-card" data-action="nav-learn-teacher" style="margin-top:4px;">
      <div class="badge" style="background:var(--primary-soft); color:var(--primary);">${icon('book',20)}</div>
      <div><div class="r-title">تقدم مسار التعلم</div><div class="r-sub">من بدأت ومن أتقنت وأصعب الأسئلة</div></div>
      <span class="chev">←</span>
    </button>
    <button class="role-card" data-action="nav-winner-admin" style="margin-top:4px;">
      <div class="badge" style="background:var(--primary-soft); color:var(--primary);">${icon('star',20)}</div>
      <div><div class="r-title">إعلان الفائزة بالتحدي</div><div class="r-sub">${state.winner ? 'منشور الآن — اضغطي للتعديل أو الإخفاء' : 'انشري اسم الفائزة في الصفحة الرئيسية'}</div></div>
      <span class="chev">←</span>
    </button>
    <div class="section-title">${icon('flame',18)}<span>تحدي الأسبوع</span></div>
    <form id="challengeForm" class="challenge-edit-card">
      <label class="challenge-lesson-label" for="challengeLessonPick">الدرس المرتبط بالتحدي</label>
      <select id="challengeLessonPick">
        <option value="">بدون درس محدد</option>
        ${(state.lessons || []).map(l => `<option value="${l.id}" ${state.challenge && state.challenge.lessonId === l.id ? 'selected' : ''}>${mmEsc(l.title)}</option>`).join('')}
      </select>
      <textarea id="challengeInput" placeholder="مثال: اشرحي في 60 ثانية: لماذا لا يسقط برج بيزا؟">${state.challenge && state.challenge.text ? mmEsc(state.challenge.text) : ''}</textarea>
      <button type="submit" class="btn btn-primary" ${state.loading?'disabled':''}>${state.loading?'جارِ الحفظ...':(state.challenge && state.challenge.text ? icon('save',17)+' حفظ التعديل (نفس التحدي)' : icon('plus',17)+' نشر تحدي الأسبوع')}</button>
      ${state.challenge && state.challenge.text ? `
      <button type="button" class="btn btn-outline challenge-new-btn" data-action="publish-new-challenge" ${state.loading?'disabled':''}>${icon('plus',17)} نشر تحدٍّ جديد</button>
      <p class="hint challenge-hint">«حفظ التعديل» يصحّح النص وتبقى الإجابات معه. «نشر تحدٍّ جديد» يبدأ قائمة إجابات جديدة وينقل الحالي إلى التحديات السابقة.</p>` : ''}
      <button type="button" class="link-btn" data-action="nav-challenge-answers">${icon('flame',15)} إجابات التحدي والتحديات السابقة</button>
    </form>

    <div class="info-card">
      المواد الحالية: <b>${subjCount}</b> — الدروس: <b>${lessonCount}</b>
      ${subjCount===0 ? `
      <br><br>
      ما فيه محتوى بعد. اضغطي زر "تهيئة/تحديث الدروس الأساسية" تحت عشان تُنشئ
      مادة الفيزياء ودروسها في قاعدة البيانات.` : `
      <br><br>
      المحتوى الأساسي موجود. تقدرين تضغطين "تهيئة/تحديث الدروس الأساسية" في أي وقت
      لتحديث قائمة الدروس الافتراضية (هذا آمن ولا يحذف مشاركات الطالبات لاحقًا).`}
    </div>
    <button class="btn btn-primary" style="margin-top:14px;" data-action="seed-content" ${state.loading?'disabled':''}>${state.loading?'جارِ التهيئة...':icon('refresh',17)+' تهيئة / تحديث الدروس الأساسية'}</button>
    ${subjCount>0 ? `
    <div class="section-title">إضافة درس جديد لمادة ${state.subjects[0] ? state.subjects[0].name : ''}</div>
    <form id="addLessonForm">
      <div class="field">
        <input type="text" id="newLessonTitle" placeholder="مثال: قوانين نيوتن للحركة" required>
      </div>
      <button type="submit" class="btn btn-primary" ${state.loading?'disabled':''}>${state.loading?'جارِ الإضافة...':icon('plus',17)+' إضافة الدرس'}</button>
    </form>
    <div class="section-title">الدروس الحالية (${lessonCount})</div>
    <div class="card" style="background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:4px 12px;">
      ${state.lessons.map(l => `
        <div class="list-row" style="cursor:default;">
          <div><div class="r-title">${mmEsc(l.title)}</div></div>
        </div>`).join('')}
    </div>` : ''}
    <button class="link-btn" data-action="logout">تسجيل الخروج</button>
  </div>`;
}

function pendingPostCard(p){
  const t = POST_TYPES[p.type];
  return `
  <div class="post-card">
    <div class="p-head">
      ${avatarHtml(p, 38)}
      <div style="flex:1;">
        <div class="p-who">${mmEsc(p.studentName)}</div>
        <div class="p-meta">${t ? t.label + ' · ' : ''}${mmEsc(lessonTitleById(p.lessonId))}</div>
      </div>
    </div>
    ${p.title ? `<div class="p-title">${mmEsc(p.title)}</div>` : ''}
    <div class="p-body" style="margin-bottom:12px;">${mmEsc(p.content)}</div>
    ${safeMediaUrl(p.imageUrl) ? `<img src="${safeMediaUrl(p.imageUrl)}" class="post-image" alt="صورة الشرح" loading="lazy" style="margin-bottom:12px;">` : ''}
    ${p.voiceNote && safeMediaUrl(p.voiceNote.dataUrl) ? `<audio controls src="${safeMediaUrl(p.voiceNote.dataUrl)}" class="post-audio" style="margin-bottom:12px;"></audio>` : ''}
    ${mindMapBlock(p)}
    <div style="display:flex; gap:8px;">
      <button class="btn btn-primary" style="width:auto; flex:1;" data-action="approve-post" data-id="${p.id}">${icon('check',17)} اعتماد</button>
      <button class="btn" style="width:auto; flex:1; background:var(--surface); border:1.5px solid var(--border); color:var(--ink);" data-action="reject-post" data-id="${p.id}">${icon('close',17)} رفض</button>
      <button class="btn" style="width:auto; padding:0 14px; background:var(--danger-soft); color:var(--danger);" data-action="delete-post" data-id="${p.id}">${icon('trash',17)}</button>
    </div>
  </div>`;
}

function viewWinnerAdmin(){
  const d = state.winnerDraft || {name: '', note: '', challenge: '', active: false};
  const cands = state.winnerCandidates || [];
  return `
  <div class="content-app">
    <div class="page-head" style="padding-top:2px;">
      <div><h2>${icon('star',20)} إعلان الفائزة بالتحدي</h2><div class="p-sub">${d.active ? 'الإعلان منشور الآن' : 'الإعلان غير منشور'}</div></div>
    </div>
    ${cands.length ? `
    <div class="winner-cands-label">اختاري من الطالبات اللاتي أجبن على التحدي الحالي:</div>
    <div class="winner-cands">
      ${cands.map(c => `<button type="button" class="pill-btn" data-action="winner-pick" data-name="${mmEsc(c.name)}">${mmEsc(c.name || 'طالبة')}</button>`).join('')}
    </div>` : ''}
    <label class="challenge-lesson-label" for="winnerName">الاسم كما سيظهر للجميع</label>
    <input type="text" id="winnerName" maxlength="60" value="${mmEsc(d.name)}" placeholder="مثال: سارة (الاسم الأول فقط)">
    <label class="challenge-lesson-label" for="winnerChallenge" style="margin-top:12px;">التحدي (اختياري)</label>
    <input type="text" id="winnerChallenge" maxlength="200" value="${mmEsc(d.challenge)}" placeholder="نص التحدي">
    <label class="challenge-lesson-label" for="winnerNote" style="margin-top:12px;">كلمة تهنئة (اختياري)</label>
    <textarea id="winnerNote" maxlength="200" placeholder="مثال: شرح واضح وأمثلة من الحياة، بارك الله فيكِ">${mmEsc(d.note)}</textarea>
    <p class="p-sub" style="margin:8px 0 14px;">يظهر الإعلان في صفحة البداية العامة وفي الصفحة الرئيسية للطالبات، فاكتفي بالاسم الأول إن أردتِ الخصوصية.</p>
    <button class="btn btn-primary" data-action="winner-publish" ${state.loading ? 'disabled' : ''}>${icon('save',17)} نشر الإعلان</button>
    ${d.active ? `<button class="btn" style="margin-top:10px; background:var(--danger-soft); color:var(--danger);" data-action="winner-hide" ${state.loading ? 'disabled' : ''}>إخفاء الإعلان</button>` : ''}
  </div>`;
}

function viewTeacherComments(){
  const comments = state.landingComments || [];
  return `
  <div class="content-app">
    <div class="page-head" style="padding-top:2px;">
      <div><h2>${icon('chat',20)} تعليقات الزوار</h2><div class="p-sub">${comments.length} تعليق على صفحة البداية</div></div>
    </div>
    ${comments.length ? comments.map(c => `
      <div class="post-card">
        <div class="p-head">
          <div style="flex:1;"><div class="p-who">${mmEsc(c.name)}</div></div>
          <button class="btn" style="width:auto; padding:0 12px; background:var(--danger-soft); color:var(--danger);" data-action="delete-landing-comment" data-id="${c.id}">${icon('trash',16)}</button>
        </div>
        <div class="p-body">${mmEsc(c.text)}</div>
      </div>`).join('') : `
      <div class="empty-state"><span class="emoji">${icon('chat',30)}</span>ولا تعليق وصل بعد.</div>`}
  </div>`;
}

function viewTeacherReview(){
  const pending = state.pendingPosts || [];
  return `
  <div class="content-app">
    <div class="page-head" style="padding-top:2px;">
      <div><h2>${icon('inbox',20)} المراجعة</h2><div class="p-sub">${pending.length} مشاركة تنتظر الاعتماد</div></div>
    </div>
    ${pending.length ? pending.map(pendingPostCard).join('') : `
      <div class="empty-state"><span class="emoji">${icon('checkcircle',30)}</span>ما فيه شي بانتظار المراجعة حاليًا.</div>`}
  </div>`;
}

function viewTeacherStats(){
  const t = state.teacherStats;
  if(!t){
    return `
    <div class="content-app">
      <div class="page-head" style="padding-top:2px;"><div><h2>📊 الإحصائيات</h2></div></div>
      <div class="empty-state"><span class="emoji">📊</span>ما فيه بيانات كافية بعد.</div>
    </div>`;
  }
  const rows = [
    ['👩🏻‍🎓 الطالبات المشاركات', t.studentsCount],
    ['💡 عدد الشروحات المعتمدة', t.explanationsCount],
    ['🆘 عدد الأسئلة', t.questionsCount],
    ['💬 عدد الإجابات', t.answersCount],
    ['⭐ عدد التفاعلات («أفادني»)', t.interactionsCount],
  ];
  return `
  <div class="content-app">
    <div class="page-head" style="padding-top:2px;"><div><h2>📊 الإحصائيات</h2></div></div>
    <div class="stats-grid">
      ${rows.map(([label, val]) => `
        <div class="stat-tile"><div class="stat-num">${val}</div><div class="stat-lbl">${label}</div></div>`).join('')}
    </div>

    ${t.topLessonId ? `
    <div class="section-title">🏆 أكثر درس تفاعلًا</div>
    <div class="info-card" style="margin-top:0;">
      <b>${lessonTitleById(t.topLessonId)}</b> — ${t.topLessonScore} تفاعل (شروحات وأسئلة معًا)
    </div>` : ''}

    <div class="section-title">⚠️ مفاهيم تحتاج دعمًا</div>
    ${t.needsSupport.length ? `
    <div class="card" style="background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:4px 12px;">
      ${t.needsSupport.map(n => `
        <div class="quick-glance-row"><span>${lessonTitleById(n.lessonId)}</span><span class="qv">${n.count} سؤال</span></div>`).join('')}
    </div>
    <div class="hint" style="margin-top:8px;">الدروس اللي عليها أكثر أسئلة من الطالبات — مؤشر إنها تحتاج إعادة شرح بالحصة.</div>` : `
    <div class="empty-state"><span class="emoji">🎉</span>ما فيه مفاهيم بارزة تحتاج دعمًا إضافيًا حاليًا.</div>`}
  </div>`;
}

/* ---------- main render ---------- */
/* ---------- مسودات الكتابة ----------
   نص الشرح/السؤال/إجابة التحدي يُحفظ على الجهاز أثناء الكتابة، ويُعاد بعد أي
   إعادة رسم أو فشل في الإرسال، ويُمسح فقط بعد نجاح الإرسال. */
const DRAFT_IDS = ['postTitle', 'postContent', 'challengeText', 'questionText'];
const draftKey = (id) => 'pu_draft_' + ((state.profile && state.profile.uid) || 'anon') + '_' + id;
function restoreDrafts(){
  DRAFT_IDS.forEach(id => {
    const el = document.getElementById(id);
    if(!el || el.value) return;
    try{ const v = localStorage.getItem(draftKey(id)); if(v) el.value = v; }catch(_e){}
  });
}
function clearDrafts(ids = DRAFT_IDS){ ids.forEach(id => { try{ localStorage.removeItem(draftKey(id)); }catch(_e){} }); }
document.addEventListener('input', (e) => {
  const id = e.target && e.target.id;
  if(!id || !DRAFT_IDS.includes(id)) return;
  try{ localStorage.setItem(draftKey(id), e.target.value); }catch(_e){}
});
function render(){
  renderView();
  restoreDrafts();
}
function renderView(){
  const app = document.getElementById('app');
  if(state.view !== 'sharePost' && state.view !== 'challengeShare' && mediaStream){
    stopRecording();
    if(mediaStream){ mediaStream.getTracks().forEach(t => t.stop()); mediaStream = null; }
  }
  if(Learn.isLearnView(state.view)){ Learn.show(state.view, app, state.guest ? guestNav() : (state.profile && state.profile.role === 'teacher' ? teacherNav() : studentNav())); return; }
  Learn.leave();
  if(state.view === 'loading'){
    app.innerHTML = `<div class="content" style="text-align:center; padding-top:80px; color:var(--ink-soft); font-size:13px;">جارِ التحميل...</div>`;
    return;
  }
  if(state.view === 'loadError'){
    app.innerHTML = `<div class="content" style="text-align:center; padding-top:80px;">
      <div style="font-weight:800; font-size:18px; color:var(--ink); margin-bottom:8px;">الاتصال ضعيف</div>
      <div style="color:var(--ink-soft); font-size:14px; margin-bottom:18px;">ما قدرنا نحمّل حسابك. تحققي من الإنترنت وحاولي مرة ثانية.</div>
      <button class="btn btn-primary" data-action="retry-profile" style="max-width:260px; margin:0 auto;">حاولي مرة ثانية</button>
    </div>`;
    return;
  }
  { const sh = document.querySelector('.shell'); if(sh) sh.classList.toggle('hm-wide', state.view === 'landing'); }
  if(state.view === 'landing'){ app.innerHTML = viewLanding(); initLanding(); return; }
  teardownLanding();
  if(state.view === 'roleChoice'){ app.innerHTML = viewRoleChoice(); return; }
  if(state.view === 'authForm'){ app.innerHTML = viewAuthForm(); return; }
  if(state.guest && !['guestHome','guestPosts','challengeAnswers','aboutStory'].includes(state.view)){ state.view = 'guestHome'; }
  if(state.view === 'guestHome'){ app.innerHTML = viewGuestHome() + guestNav(); return; }
  if(state.view === 'guestPosts'){ app.innerHTML = viewGuestPosts() + guestNav(); return; }
  if(state.view === 'studentHome'){ app.innerHTML = viewStudentHome() + studentNav(); return; }
  if(state.view === 'subjectLessons'){ app.innerHTML = viewSubjectLessons() + studentNav(); return; }
  if(state.view === 'lessonDetail'){ app.innerHTML = viewLessonDetail() + studentNav(); return; }
  if(state.view === 'sharePost'){ app.innerHTML = viewSharePost() + studentNav(); renderAttachArea(); return; }
  if(state.view === 'challengeShare'){ app.innerHTML = viewChallengeShare() + studentNav(); renderChallengeAttach(); return; }
  if(state.view === 'shareSuccess'){ app.innerHTML = viewShareSuccess() + studentNav(); return; }
  if(state.view === 'askQuestion'){ app.innerHTML = viewAskQuestion() + studentNav(); return; }
  if(state.view === 'questionsList'){ app.innerHTML = viewQuestionsList() + studentNav(); return; }
  if(state.view === 'achievements'){ app.innerHTML = viewAchievements() + studentNav(); return; }
  if(state.view === 'challengeAnswers'){ app.innerHTML = viewChallengeAnswers() + navFor(); return; }
  if(state.view === 'savedPosts'){ app.innerHTML = viewSavedPosts() + studentNav(); return; }
  if(state.view === 'aboutStory'){ app.innerHTML = viewAboutStory() + (state.profile ? navFor() : ''); return; }
  if(state.view === 'studentsList'){ app.innerHTML = viewStudentsList() + studentNav(); return; }
  if(state.view === 'studentProfile'){ app.innerHTML = viewStudentProfile() + studentNav(); return; }
  if(state.view === 'teacherHome'){ app.innerHTML = viewTeacherHome() + teacherNav(); return; }
  if(state.view === 'teacherReview'){ app.innerHTML = viewTeacherReview() + teacherNav(); return; }
  if(state.view === 'teacherComments'){ app.innerHTML = viewTeacherComments() + teacherNav(); return; }
  if(state.view === 'winnerAdmin'){ app.innerHTML = viewWinnerAdmin() + teacherNav(); return; }
  if(state.view === 'teacherStats'){ app.innerHTML = viewTeacherStats() + teacherNav(); return; }
  app.innerHTML = viewLanding();
}

/* ---------- استجابة فورية للتنقل ----------
   الصفحات التي تنتظر الشبكة: شريط تحميل فوري أعلى الشاشة، وتجاهل الضغط
   المكرر حتى ينتهي الطلب، ورسالة واضحة إذا فشل التحميل بدل خطأ عام. */
let navBusy = false;
function navProgress(on){
  let b = document.getElementById('nav-progress');
  if(on && !b){ b = document.createElement('div'); b.id = 'nav-progress'; b.setAttribute('aria-hidden', 'true'); document.body.appendChild(b); }
  if(b) b.classList.toggle('on', !!on);
}
function guardNav(fn){
  return async function(...args){
    if(navBusy) return;
    navBusy = true;
    navProgress(true);
    try{ return await fn.apply(this, args); }
    catch(err){ showToast('تعذّر التحميل. تحققي من الاتصال وحاولي مرة ثانية.'); }
    finally{ navBusy = false; navProgress(false); }
  };
}
openLearnPath = guardNav(openLearnPath);
openLearnTeacher = guardNav(openLearnTeacher);
openSubjectLessons = guardNav(openSubjectLessons);
openLesson = guardNav(openLesson);
openChallengeAnswers = guardNav(openChallengeAnswers);
openSavedPosts = guardNav(openSavedPosts);
openAchievements = guardNav(openAchievements);
openStudentsList = guardNav(openStudentsList);
openStudentProfile = guardNav(openStudentProfile);
openQuestionsList = guardNav(openQuestionsList);
openTeacherStats = guardNav(openTeacherStats);
openTeacherReview = guardNav(openTeacherReview);
openTeacherComments = guardNav(openTeacherComments);
openWinnerAdmin = guardNav(openWinnerAdmin);
openGuestPosts = guardNav(openGuestPosts);
openGuestChallenge = guardNav(openGuestChallenge);

/* ---------- events ---------- */
document.addEventListener('change', (e) => {
  if(e.target.id === 'postLesson'){
    state.shareLessonId = e.target.value;
    if(mapDoc && mmSetDefaultTitle(mapDoc, lessonTitleById(e.target.value))) renderMapPreview();
  }
  if(e.target.id === 'photoInput' && e.target.files && e.target.files[0]){
    handlePhotoSelect(e.target.files[0]);
  }
  if(e.target.id === 'avatarUploadInput' && e.target.files && e.target.files[0]){
    handleAvatarUpload(e.target.files[0]);
  }
});

document.addEventListener('input', (e) => {
  if(e.target.id === 'lessonSearchInput'){
    const term = e.target.value;
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => renderSearchResults(term), 300);
  }
});

document.addEventListener('click', (e) => {
  const el = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
  if(!el) return;
  const action = el.dataset.action;
  if(action === 'retry-profile'){
    const u = auth.currentUser;
    if(u) loadProfileAndGo(u.uid); else openLanding();
    return;
  }
  if(action === 'choose-role'){
    setState({view:'authForm', role: el.dataset.role, mode:'login', error:'', success:''});
  } else if(action === 'back-to-landing'){
    // "رجوع" من نموذج الدخول يرجّع لخطوة اختيار الدور (الخطوة اللي قبلها
    // مباشرة الآن بعد إضافة صفحة التعريف — مو لصفحة التعريف الطويلة).
    setState({view:'roleChoice', error:'', success:''});
  } else if(action === 'back-to-landing-intro'){
    setState({view:'landing'});
  } else if(action === 'nav-role-choice'){
    setState({view:'roleChoice'});
  } else if(action === 'set-mode'){
    setState({mode: el.dataset.mode, error:'', success:''});
  } else if(action === 'install-app'){
    if(deferredInstallPrompt){
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.finally(() => {
        deferredInstallPrompt = null;
        const b = document.querySelector('.install-banner');
        if(b) b.remove();
      });
    }
  } else if(action === 'dismiss-install'){
    try{ localStorage.setItem('peerup-install-dismissed', 'true'); }catch(_e){ /* تجاهل */ }
    const b = document.querySelector('.install-banner');
    if(b) b.remove();
  } else if(action === 'noop'){
    /* امتصاص الضغطة داخل بطاقة المودال حتى لا تغلقه (مثل الضغط على العنوان) */
  } else if(action === 'set-section'){
    handleSetSection(el.dataset.section);
  } else if(action === 'open-avatar-picker'){
    setState({avatarModalOpen: true});
  } else if(action === 'close-avatar-picker'){
    setState({avatarModalOpen: false});
  } else if(action === 'pick-avatar'){
    handleSetAvatar({avatarId: el.dataset.id, avatarUrl: null});
  } else if(action === 'use-default-avatar'){
    handleSetAvatar({avatarId: null, avatarUrl: null});
  } else if(action === 'toggle-theme'){
    toggleTheme();
  } else if(action === 'logout'){
    handleLogout();
  } else if(action === 'back'){
    goBack();
  } else if(action === 'nav-student-home'){
    setState({view:'studentHome', history:[]});
    refreshHomeStats();
  } else if(action === 'nav-teacher-home'){
    setState({view:'teacherHome', history:[]});
  } else if(action === 'nav-teacher-review'){
    openTeacherReview();
  } else if(action === 'nav-teacher-comments'){
    openTeacherComments();
  } else if(action === 'delete-landing-comment'){
    handleDeleteLandingComment(el.dataset.id);
  } else if(action === 'nav-winner-admin'){
    openWinnerAdmin();
  } else if(action === 'winner-publish'){
    handleSaveWinner(true);
  } else if(action === 'winner-hide'){
    handleSaveWinner(false);
  } else if(action === 'winner-pick'){
    const inp = document.getElementById('winnerName'); if(inp) inp.value = el.dataset.name || '';
  } else if(action === 'nav-teacher-stats'){
    openTeacherStats();
  } else if(action === 'approve-post'){
    handleApprovePost(el.dataset.id);
  } else if(action === 'reject-post'){
    handleRejectPost(el.dataset.id);
  } else if(action === 'delete-post'){
    handleDeletePost(el.dataset.id);
  } else if(action === 'forgot-password'){
    const em = (document.getElementById('email')?.value || '').trim();
    if(!em){ showToast('اكتبي بريدك الإلكتروني أولًا ثم اضغطي «نسيتِ كلمة المرور؟»'); document.getElementById('email')?.focus(); return; }
    sendPasswordResetEmail(auth, em).then(() => {
      showToast('أرسلنا رابط إعادة تعيين كلمة المرور إلى بريدك. تفقدي الرسائل غير المرغوبة أيضًا.');
    }).catch((err) => {
      const c = err && err.code;
      if(c === 'auth/invalid-email') showToast('صيغة البريد غير صحيحة.');
      else if(c === 'auth/too-many-requests') showToast('محاولات كثيرة، حاولي بعد قليل.');
      else showToast('إن كان البريد مسجلًا فسيصلك رابط خلال دقائق.');
    });
  } else if(action === 'hm-start'){
    const j = document.getElementById('hm-discover'); if(j) j.scrollIntoView({behavior: 'smooth', block: 'start'});
  } else if(action === 'guest-enter'){
    enterGuest();
  } else if(action === 'guest-exit'){
    exitGuest();
  } else if(action === 'guest-home'){
    state.history = []; setState({view: 'guestHome'});
  } else if(action === 'guest-path'){
    openLearnPath();
  } else if(action === 'guest-posts'){
    openGuestPosts();
  } else if(action === 'guest-challenge'){
    openGuestChallenge();
  } else if(action === 'nav-learn'){
    openLearnPath();
  } else if(action === 'nav-learn-resume'){
    Learn.openLessonById(el.dataset.id); navigate('learnLesson');
  } else if(action === 'nav-learn-teacher'){
    openLearnTeacher();
  } else if(action === 'nav-lessons'){
    openSubjectLessons();
  } else if(action === 'nav-lesson'){
    openLesson(el.dataset.id);
  } else if(action === 'seed-content'){
    runSeed();
  } else if(action === 'nav-share'){
    state.shareLessonId = el.dataset.lesson || (state.lessons[0] && state.lessons[0].id) || '';
    mapDoc = null;
    attachMode = null;
    voiceNote = null;
    if(photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    photoBlob = null; photoPreviewUrl = null;
    if(mediaRecorder && mediaRecorder.state !== 'inactive') stopRecording();
    navigate('sharePost');
  } else if(action === 'nav-challenge-share'){
    state.shareLessonId = state.lessons[0] ? state.lessons[0].id : '';
    challengeMode = null;
    mapDoc = null;
    voiceNote = null;
    if(photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    photoBlob = null; photoPreviewUrl = null;
    if(mediaRecorder && mediaRecorder.state !== 'inactive') stopRecording();
    navigate('challengeShare');
  } else if(action === 'pick-attach'){
    const mode = el.dataset.mode;
    if(mediaRecorder && mediaRecorder.state !== 'inactive') stopRecording();
    attachMode = (attachMode === mode) ? null : mode;
    renderAttachArea();
  } else if(action === 'start-voice'){
    startRecording();
  } else if(action === 'stop-voice'){
    stopRecording();
  } else if(action === 'redo-voice'){
    voiceNote = null;
    renderVoiceArea();
  } else if(action === 'discard-voice'){
    discardVoice();
  } else if(action === 'discard-photo'){
    discardPhoto();
  } else if(action === 'open-mindmap'){
    openMapEditor();
  } else if(action === 'clear-mindmap'){
    mapDoc = null;
    renderMapPreview();
  } else if(action === 'view-mindmap'){
    openMapViewer(el.dataset.id);
  } else if(action === 'nav-ask'){
    state.shareLessonId = el.dataset.lesson || (state.lessons[0] && state.lessons[0].id) || '';
    navigate('askQuestion');
  } else if(action === 'nav-questions-list'){
    openQuestionsList();
  } else if(action === 'nav-achievements'){
    openAchievements();
  } else if(action === 'nav-saved-posts'){
    openSavedPosts();
  } else if(action === 'nav-about-story'){
    navigate('aboutStory');
  } else if(action === 'toggle-landing-comments'){
    setState({showLandingComments: true});
  } else if(action === 'nav-students-list'){
    openStudentsList();
  } else if(action === 'view-student-profile'){
    openStudentProfile(el.dataset.uid);
  } else if(action === 'like-post'){
    handleLikePost(el.dataset.id);
  } else if(action === 'toggle-bookmark'){
    handleToggleBookmark(el.dataset.id);
  } else if(action === 'submit-post'){
    handleSubmitPost();
  } else if(action === 'delete-my-post'){
    handleDeleteMyPost(el.dataset.id);
  } else if(action === 'nav-challenge-answers'){
    openChallengeAnswers();
  } else if(action === 'publish-new-challenge'){
    const t = (document.getElementById('challengeInput') || {}).value || '';
    if(!t.trim()){ showToast('اكتبي نص التحدي قبل النشر'); return; }
    handleSetChallenge(t.trim(), (document.getElementById('challengeLessonPick') || {}).value || '', true);
  } else if(action === 'merge-challenge'){
    handleMergeChallenge(el.dataset.key);
  } else if(action === 'pick-challenge-mode'){
    if(mediaRecorder && mediaRecorder.state !== 'inactive') stopRecording();
    challengeMode = (challengeMode === el.dataset.mode) ? null : el.dataset.mode;
    renderChallengeAttach();
  } else if(action === 'submit-challenge'){
    handleSubmitChallenge();
  } else if(action === 'submit-question'){
    handleSubmitQuestion();
  } else if(action === 'toggle-question'){
    const id = el.dataset.id;
    if(state.expandedQuestions.has(id)) state.expandedQuestions.delete(id);
    else state.expandedQuestions.add(id);
    render();
  } else if(action === 'coming-soon'){
    comingSoon();
  }
});

document.addEventListener('submit', (e) => {
  const answerFor = e.target.dataset && e.target.dataset.answerFor;
  if(answerFor){
    e.preventDefault();
    const input = e.target.querySelector('input');
    const text = input.value.trim();
    if(!text) return;
    handleSubmitAnswer(answerFor, text);
    return;
  }
  if(e.target.id === 'addLessonForm'){
    e.preventDefault();
    const input = document.getElementById('newLessonTitle');
    const title = input.value.trim();
    if(!title) return;
    handleAddLesson(title);
    return;
  }
  if(e.target.id === 'challengeForm'){
    e.preventDefault();
    const text = document.getElementById('challengeInput').value.trim();
    if(!text){ showToast('اكتبي نص التحدي قبل النشر'); return; }
    handleSetChallenge(text, document.getElementById('challengeLessonPick').value);
    return;
  }
  if(e.target.id === 'landingCommentForm'){
    e.preventDefault();
    handleSubmitLandingComment();
    return;
  }
  if(e.target.id !== 'authForm') return;
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  if(state.mode === 'signup'){
    const displayName = document.getElementById('displayName').value.trim();
    const teacherCode = state.role==='teacher' ? document.getElementById('teacherCode').value.trim() : undefined;
    handleSignup({role: state.role, displayName, email, password, teacherCode});
  } else {
    handleLogin({email, password});
  }
});

/* لمسة تفاعل: إضافة/إزالة class="pressed" أثناء الضغط الفعلي باللمس أو
   الفأرة، بدل الاعتماد على :active وحدها (غير موثوق دائمًا على iOS). */
const PRESS_SEL = '.btn, .role-card, .list-row, .pill-btn, .navitem, .qa-card, .lesson-row';
document.addEventListener('pointerdown', (e) => {
  const el = e.target && e.target.closest ? e.target.closest(PRESS_SEL) : null;
  if(el && !el.disabled) el.classList.add('pressed');
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(evt => {
  document.addEventListener(evt, (e) => {
    const el = e.target && e.target.closest ? e.target.closest(PRESS_SEL) : null;
    if(el) el.classList.remove('pressed');
  });
});

/* ---------- حالة الاتصال: شريط هادئ يظهر فقط لما ينقطع الإنترنت، حتى
   لا توهم الطالبة إن أي تغيير اتحفظ وهو فعليًا ما وصل لـFirebase. ---------- */
function updateOfflineBanner(){
  const existing = document.querySelector('.offline-banner');
  if(navigator.onLine){
    if(existing) existing.remove();
    return;
  }
  if(existing) return;
  const bar = document.createElement('div');
  bar.className = 'offline-banner';
  bar.textContent = 'لا يوجد اتصال بالإنترنت — أي تغيير الآن لن يُحفظ حتى يرجع الاتصال';
  document.querySelector('.shell').appendChild(bar);
}
window.addEventListener('online', updateOfflineBanner);
window.addEventListener('offline', updateOfflineBanner);

/* ---------- تثبيت PWA: تنبيه بسيط مرة وحدة، غير مزعج ---------- */
let deferredInstallPrompt = null;
function isStandaloneApp(){
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
}
function isIOSDevice(){
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
}
function maybeShowInstallBanner(){
  if(isStandaloneApp()) return;
  if(document.querySelector('.install-banner')) return;
  let dismissed = false;
  try{ dismissed = localStorage.getItem('peerup-install-dismissed') === 'true'; }catch(_e){ /* تجاهل */ }
  if(dismissed) return;
  const canPrompt = !!deferredInstallPrompt;
  const iosManual = !canPrompt && isIOSDevice();
  if(!canPrompt && !iosManual) return;
  const bar = document.createElement('div');
  bar.className = 'install-banner';
  bar.innerHTML = iosManual
    ? '<span>ثبّتي PeerUp على جهازك لتجربة أسرع: اضغطي زر المشاركة بأسفل الشاشة ثم «إضافة إلى الشاشة الرئيسية»</span><button type="button" class="pill-btn" data-action="dismiss-install">حسنًا</button>'
    : '<span>ثبّتي PeerUp على جهازك لتجربة أسرع</span><button type="button" class="pill-btn" data-action="install-app">تثبيت</button><button type="button" class="pill-btn" data-action="dismiss-install">إغلاق</button>';
  document.querySelector('.shell').appendChild(bar);
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  maybeShowInstallBanner();
});
window.addEventListener('appinstalled', () => {
  const b = document.querySelector('.install-banner');
  if(b) b.remove();
  try{ localStorage.setItem('peerup-install-dismissed', 'true'); }catch(_e){ /* تجاهل */ }
});

render();
updateOfflineBanner();
setTimeout(maybeShowInstallBanner, 4000);

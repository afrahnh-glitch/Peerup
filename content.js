import {
  collection, doc, getDocs, getDoc, setDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, serverTimestamp, documentId
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

export async function fetchSubjects(db){
  const snap = await getDocs(query(collection(db, 'subjects'), orderBy('order')));
  return snap.docs.map(d => ({id: d.id, ...d.data()}));
}

export async function fetchLessons(db, subjectId){
  const snap = await getDocs(query(collection(db, 'lessons'), orderBy('order')));
  return snap.docs
    .map(d => ({id: d.id, ...d.data()}))
    .filter(l => l.subjectId === subjectId);
}

export async function fetchLesson(db, lessonId){
  const snap = await getDoc(doc(db, 'lessons', lessonId));
  return snap.exists() ? {id: snap.id, ...snap.data()} : null;
}

export async function addLesson(db, subjectId, title, existingLessons){
  const nextOrder = existingLessons.length
    ? Math.max(...existingLessons.map(l => l.order || 0)) + 1
    : 1;
  const docRef = await addDoc(collection(db, 'lessons'), {
    subjectId, title, order: nextOrder,
  });
  return {id: docRef.id, subjectId, title, order: nextOrder};
}

// تُستخدم من لوحة المعلمة لتهيئة مادة الفيزياء ودروسها.
// آمنة للتكرار: تكتب فوق نفس المستندات بنفس القيم إن استُدعيت أكثر من مرة.
export async function seedInitialContent(db){
  const subjects = [
    {id: 'physics', name: 'الفيزياء', emoji: '🧲', order: 1},
  ];
  const lessons = [
    {id: 'planetary-motion',        subjectId: 'physics', title: 'حركة الكواكب والجاذبية',                         order: 1},
    {id: 'gravitation-law',         subjectId: 'physics', title: 'قانون الجذب الكوني',                              order: 2},
    {id: 'rotational-motion-desc',  subjectId: 'physics', title: 'وصف الحركة الدورانية',                           order: 3},
    {id: 'rotational-dynamics',     subjectId: 'physics', title: 'ديناميكا الحركة الدورانية',                      order: 4},
    {id: 'equilibrium',             subjectId: 'physics', title: 'الاتزان',                                        order: 5},
    {id: 'impulse-momentum',        subjectId: 'physics', title: 'الدفع والزخم',                                   order: 6},
    {id: 'momentum-conservation',   subjectId: 'physics', title: 'حفظ الزخم',                                      order: 7},
    {id: 'energy-work',             subjectId: 'physics', title: 'الطاقة والشغل',                                  order: 8},
    {id: 'machines',                subjectId: 'physics', title: 'الآلات',                                         order: 9},
    {id: 'energy-forms',            subjectId: 'physics', title: 'الأشكال المتعددة للطاقة',                        order: 10},
    {id: 'energy-conservation',     subjectId: 'physics', title: 'حفظ الطاقة',                                     order: 11},
    {id: 'temperature-heat',        subjectId: 'physics', title: 'درجة الحرارة والطاقة الحرارية',                  order: 12},
    {id: 'thermodynamics-laws',     subjectId: 'physics', title: 'تغيرات حالة المادة وقوانين الديناميكا الحرارية', order: 13},
  ];
  for(const s of subjects){ await setDoc(doc(db, 'subjects', s.id), s); }
  for(const l of lessons){ await setDoc(doc(db, 'lessons', l.id), l); }
  return {subjects: subjects.length, lessons: lessons.length};
}

/* ================= المرحلة 3: الشروحات (posts) ================= */

// تنشئ مشاركة بحالة "قيد المراجعة" دايمًا — ما تظهر لبقية الطالبات
// إلا بعد اعتماد المعلمة (يُبنى بالمرحلة 4).
// mindMap: خريطة ذهنية اختيارية بشكل منظّم {v, nodes:[{id,parentId,text,x,y,w,h}]}
// voiceNote: تسجيل صوتي قصير اختياري {dataUrl, duration}
// كلاهما يُخزَّن داخل نفس المستند (بدون Storage)، وهما بديلان لبعض —
// مشاركة واحدة تحمل أحدهما أو ولا شي، مو الاثنين معًا.
export async function createPost(db, {lessonId, subjectId, studentUid, studentName, type, title, content, mindMap, voiceNote, imageUrl, challengeKey}){
  const docRef = await addDoc(collection(db, 'posts'), {
    lessonId, subjectId, studentUid, studentName, type: type || null, title, content,
    mindMap: (mindMap && mindMap.nodes && mindMap.nodes.length > 1) ? mindMap : null,
    voiceNote: (voiceNote && voiceNote.dataUrl) ? voiceNote : null,
    imageUrl: imageUrl || null,
    challengeKey: challengeKey || null,
    status: 'pending', likes: 0,
    createdAt: serverTimestamp(), createdAtMs: Date.now(),
  });
  return docRef.id;
}

// تُرجع فقط المشاركات المسموح للطالبة الحالية تشوفها: المعتمدة للجميع،
// ومشاركاتها الشخصية ولو لسه قيد المراجعة. مقسّمة لطلبين منفصلين متوافقين
// مع قواعد Firestore (طلب واحد فيه فلترين يفشل إذا وجدت مشاركات "قيد
// المراجعة" لطالبات أخريات بنفس الدرس).
// مشاركة تحدٍّ (وليست شرحًا للدرس): تحمل وسم التحدي أو عنوان التحدي القديم.
const CHALLENGE_TITLES = ['تحدي الأسبوع', '🔥 تحدي اليوم'];
export function isChallengePost(p){ return !!(p && (p.challengeKey || CHALLENGE_TITLES.includes(p.title))); }

export async function fetchPostsForLesson(db, lessonId, uid){
  const approvedQ = query(collection(db, 'posts'),
    where('lessonId', '==', lessonId), where('status', '==', 'approved'));
  const mineQ = query(collection(db, 'posts'),
    where('lessonId', '==', lessonId), where('studentUid', '==', uid));
  const [approvedSnap, mineSnap] = await Promise.all([getDocs(approvedQ), getDocs(mineQ)]);
  const map = new Map();
  approvedSnap.docs.forEach(d => map.set(d.id, {id: d.id, ...d.data()}));
  mineSnap.docs.forEach(d => map.set(d.id, {id: d.id, ...d.data()}));
  return [...map.values()].filter(p => !isChallengePost(p)).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}

/* ================= المرحلة 3: الأسئلة والإجابات ================= */

export async function createQuestion(db, {lessonId, subjectId, studentUid, studentName, text}){
  const docRef = await addDoc(collection(db, 'questions'), {
    lessonId, subjectId, studentUid, studentName, text,
    createdAt: serverTimestamp(), createdAtMs: Date.now(),
  });
  return docRef.id;
}

export async function createAnswer(db, {questionId, studentUid, studentName, text}){
  const docRef = await addDoc(collection(db, 'answers'), {
    questionId, studentUid, studentName, text,
    createdAt: serverTimestamp(), createdAtMs: Date.now(),
  });
  return docRef.id;
}

export async function fetchAnswersForQuestion(db, questionId){
  const q = query(collection(db, 'answers'), where('questionId', '==', questionId));
  const snap = await getDocs(q);
  return snap.docs
    .map(d => ({id: d.id, ...d.data()}))
    .sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
}

// تُرجع الأسئلة (لدرس معيّن أو كل الدروس) مع إجاباتها مجمّعة مسبقًا.
export async function fetchQuestionsWithAnswers(db, lessonId){
  const base = collection(db, 'questions');
  const q = lessonId ? query(base, where('lessonId', '==', lessonId)) : query(base);
  let snap, answerDocs;
  if(lessonId){
    // لدرس واحد: نقرأ إجابات أسئلة هذا الدرس فقط (دفعات من 30)، بدل كل إجابات المنصة
    snap = await getDocs(q);
    const ids = snap.docs.map(d => d.id);
    const chunks = [];
    for(let i = 0; i < ids.length; i += 30) chunks.push(ids.slice(i, i + 30));
    const parts = await Promise.all(chunks.map(c => getDocs(query(collection(db, 'answers'), where('questionId', 'in', c)))));
    answerDocs = parts.flatMap(p => p.docs);
  }else{
    // كل الأسئلة: سؤال + كل الإجابات بطلبين متوازيين
    const [qs, answersSnap] = await Promise.all([getDocs(q), getDocs(collection(db, 'answers'))]);
    snap = qs; answerDocs = answersSnap.docs;
  }
  const byQuestion = {};
  answerDocs.forEach(d => {
    const a = {id: d.id, ...d.data()};
    (byQuestion[a.questionId] = byQuestion[a.questionId] || []).push(a);
  });
  const questions = snap.docs
    .map(d => ({id: d.id, ...d.data()}))
    .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  questions.forEach(question => {
    question.answers = (byQuestion[question.id] || []).sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
  });
  return questions;
}

export async function fetchPostsByStudent(db, uid){
  const q = query(collection(db, 'posts'), where('studentUid', '==', uid));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({id: d.id, ...d.data()}));
}

// للنقاط: المشاركات المعتمدة فقط. ضروري لأن قاعدة posts ما تسمح للطالبة تقرأ مشاركات
// غيرها غير المعتمدة، وأي استعلام يمسّها يُرفض بالكامل (القواعد ليست فلتر).
export async function fetchApprovedPostsByStudent(db, uid){
  const q = query(collection(db, 'posts'), where('studentUid', '==', uid), where('status', '==', 'approved'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({id: d.id, ...d.data()}));
}

export async function fetchAnswersByStudent(db, uid){
  const q = query(collection(db, 'answers'), where('studentUid', '==', uid));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({id: d.id, ...d.data()}));
}

/* ================= المرحلة 4: مراجعة المعلمة ================= */

// آمن للمعلمة: قاعدة الأمان تسمح لها بأي استعلام بفضل شرط isTeacher()
// المستقل عن بيانات المستند نفسه.
export async function fetchPendingPosts(db){
  const q = query(collection(db, 'posts'), where('status', '==', 'pending'));
  const snap = await getDocs(q);
  return snap.docs
    .map(d => ({id: d.id, ...d.data()}))
    .sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0)); // الأقدم أول (عدالة بالترتيب)
}

export async function approvePost(db, postId){
  await updateDoc(doc(db, 'posts', postId), {status: 'approved'});
}
export async function rejectPost(db, postId){
  await updateDoc(doc(db, 'posts', postId), {status: 'rejected'});
}
export async function deletePost(db, postId){
  await deleteDoc(doc(db, 'posts', postId));
}

/* ================= المرحلة 5: أفادني + PeerPoints ================= */

// نعتمد على مستند تفاعل ثابت المعرّف (postId_uid) بدل عدّاد قابل للتعديل،
// عشان تستحيل الطالبة تضغط "أفادني" أكثر من مرة على نفس المشاركة —
// حتى لو حاولت تتلاعب بالطلب مباشرة، قواعد Firestore ترفض إنشاء نفس المعرّف مرتين.
export async function hasLiked(db, postId, uid){
  const snap = await getDoc(doc(db, 'interactions', `${postId}_${uid}`));
  return snap.exists();
}
export async function getLikesCount(db, postId){
  const q = query(collection(db, 'interactions'), where('postId', '==', postId));
  const snap = await getDocs(q);
  return snap.size;
}
// بدل قراءة "أفادني" لكل مشاركة لحالها (كانت تعني N طلب شبكة لكل درس فيه
// N شرح، وهذا سبب بطء حقيقي لاحظته المعلمة) — نجيب كل تفاعلات مجموعة
// مشاركات معيّنة بطلب واحد فقط عبر عامل "in" (حده الأقصى 30 قيمة، يكفي
// بسهولة لدرس أو لشروحات طالبة وحدة)، ونحسب العدّاد والإعجاب الشخصي محليًا.
async function fetchLikeCountsAndMine(db, postIds, uid){
  if(!postIds.length) return {counts: {}, mine: new Set()};
  const ids = postIds.slice(0, 30);
  let docs = [];
  try{
    const snap = await getDocs(query(collection(db, 'interactions'), where('postId', 'in', ids)));
    docs = snap.docs;
  }catch(err){ /* تراجع آمن: تظهر المشاركات بدون عدّاد بدل ما تنكسر الصفحة */ }
  const counts = {}; const mine = new Set();
  docs.forEach(d => {
    const data = d.data();
    counts[data.postId] = (counts[data.postId] || 0) + 1;
    if(uid && data.studentUid === uid) mine.add(data.postId);
  });
  return {counts, mine};
}
export async function likePost(db, postId, uid){
  await setDoc(doc(db, 'interactions', `${postId}_${uid}`), {
    postId, studentUid: uid, createdAt: serverTimestamp(),
  });
}
export async function attachLikeInfo(db, posts, uid){
  if(!posts.length) return posts;
  const {counts, mine} = await fetchLikeCountsAndMine(db, posts.map(p => p.id), uid);
  return posts.map(p => ({...p, likedByMe: mine.has(p.id), likesCount: counts[p.id] || 0}));
}

// نحسب PeerPoints مباشرة من البيانات الحقيقية بدل تخزينها كرقم قابل للتعديل:
// شرح معتمد = 10، إجابة = 5، كل "أفادني" استلمتها على شرح معتمد = 2.
export async function computeStudentPoints(db, uid){
  const [myPosts, myAnswers, userSnap] = await Promise.all([
    fetchApprovedPostsByStudent(db, uid),
    fetchAnswersByStudent(db, uid),
    getDoc(doc(db, 'users', uid)).catch(() => null),
  ]);
  const spaceBonus = (userSnap && userSnap.exists() && userSnap.data().spaceWeekQuizCorrect) ? 5 : 0;
  const approvedPosts = myPosts.filter(p => p.status === 'approved');
  const {counts: likeCountsByPost} = await fetchLikeCountsAndMine(db, approvedPosts.map(p => p.id), null);
  const likesReceived = approvedPosts.reduce((s, p) => s + (likeCountsByPost[p.id] || 0), 0);

  const questionIds = [...new Set(myAnswers.map(a => a.questionId))];
  const questionSnaps = await Promise.all(questionIds.map(qid => getDoc(doc(db, 'questions', qid))));
  const helped = new Set();
  questionSnaps.forEach(snap => {
    if(snap.exists()){
      const q = snap.data();
      if(q.studentUid !== uid) helped.add(q.studentUid);
    }
  });

  return {
    points: approvedPosts.length * 10 + myAnswers.length * 5 + likesReceived * 2 + spaceBonus,
    explanationsCount: approvedPosts.length,
    answersCount: myAnswers.length,
    likesReceived,
    helpedCount: helped.size,
  };
}

// لوحة المتصدرين: كل الطالبات مع نقاطهن، الأعلى أول. (تراكمية حاليًا،
// وليست بحساب أسبوعي منفصل — تبسيط مقصود بهذي المرحلة.)
// لكل الشروحات المعتمدة (عبر كل الدروس) — تُستخدم للبحث بالعنوان/النص.
// فلتر مساواة واحد (status=='approved')، آمن لأي طالبة تطابق أول شرط بالقاعدة.
// كل إجابات التحديات المعتمدة (الحالي والسابقة) مجمّعة بمفتاح التحدي.
export async function fetchAllChallengeAnswers(db){
  const all = await fetchAllApprovedPosts(db);
  return all.filter(isChallengePost).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}
export async function fetchAllApprovedPosts(db){
  const q = query(collection(db, 'posts'), where('status', '==', 'approved'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({id: d.id, ...d.data()}));
}

/* ================= تعليقات صفحة البداية (بدون تسجيل دخول) =================
   القاعدة بالأمن تتحقق من الشكل (طول الاسم/النص وحقول محدّدة بالضبط)،
   هنا نضيف تحديدًا مطابقًا من طرف العميل + تعقيم أساسي قبل الإرسال
   أصلًا (التعقيم عند العرض يصير بـauth.js عبر mmEsc الموجودة). ================= */
export async function submitLandingComment(db, {name, text}){
  await addDoc(collection(db, 'landingComments'), {
    name: String(name).trim().slice(0, 40),
    text: String(text).trim().slice(0, 300),
    createdAt: serverTimestamp(), createdAtMs: Date.now(),
  });
}
export async function fetchLandingComments(db, limitN = 12){
  const snap = await getDocs(collection(db, 'landingComments'));
  return snap.docs
    .map(d => ({id: d.id, ...d.data()}))
    .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
    .slice(0, limitN);
}
export async function deleteLandingComment(db, id){
  await deleteDoc(doc(db, 'landingComments', id));
}

/* ================= أسبوع الفضاء: رحلة الاستكشاف (ميزة موسمية) =================
   أبسط تخزين ممكن: Boolean واحد لكل علامة على ملف الطالبة نفسه، بدل
   بناء نظام شارات/إنجازات جديد كامل. ================= */

// يُستدعى مرة لما تجاوب صح بالمحطة الأولى، ومرة ثانية لما تكمل الرحلة كاملة
export async function setSpaceProgress(db, uid, patch){
  await updateDoc(doc(db, 'users', uid), patch);
}

export async function shareSpaceFact(db, {uid, studentName, text}){
  await addDoc(collection(db, 'spaceFacts'), {
    studentUid: uid || null, studentName: String(studentName || 'زائرة').trim().slice(0, 40),
    text: String(text).trim().slice(0, 300),
    createdAt: serverTimestamp(), createdAtMs: Date.now(),
  });
}
export async function fetchRecentSpaceFacts(db, limitN = 6){
  const snap = await getDocs(collection(db, 'spaceFacts'));
  return snap.docs
    .map(d => ({id: d.id, ...d.data()}))
    .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
    .slice(0, limitN);
}

/* ================= إعلان الفائزة بالتحدي =================
   مستند واحد announcements/winner: القراءة لأي زائر (يظهر بصفحة البداية)،
   والكتابة للمعلمة فقط. المعلمة هي من تحدد النص المعروض (الاسم كما تحب أن يظهر). */
export async function fetchWinnerAnnouncement(db, {includeHidden = false} = {}){
  const snap = await getDoc(doc(db, 'announcements', 'winner'));
  if(!snap.exists()) return null;
  const d = snap.data();
  if(!includeHidden && (!d.active || !d.name)) return null;
  return {name: d.name || '', note: d.note || '', challenge: d.challenge || '',
          active: !!d.active, updatedAtMs: d.updatedAtMs || 0};
}
export async function setWinnerAnnouncement(db, {name, note, challenge, active}){
  await setDoc(doc(db, 'announcements', 'winner'), {
    name: String(name || '').trim().slice(0, 60),
    note: String(note || '').trim().slice(0, 200),
    challenge: String(challenge || '').trim().slice(0, 200),
    active: !!active,
    updatedAtMs: Date.now(),
  });
}

/* ================= صورة الملف الشخصي (Avatar) ================= */

// avatarId: اختيار جاهز من المجموعة المدمجة بالمشروع (أو null لإلغائه).
// avatarUrl: رابط صورة مرفوعة من الجهاز (أو null). الاثنان متعارضان —
// تحديد أحدهما يمسح الآخر تلقائيًا.
export async function setAvatar(db, uid, {avatarId, avatarUrl}){
  await updateDoc(doc(db, 'users', uid), {
    avatarId: avatarId || null,
    avatarUrl: avatarUrl || null,
  });
}

// يجيب avatarId/avatarUrl لمجموعة طالبات دفعة وحدة (حد أقصى 30، يكفي
// بسهولة لقائمة شروحات أو أسئلة بصفحة واحدة) — نفس أسلوب الدُفعات
// المستخدم للإعجابات والمحفوظات، لضمان صورة محدّثة دائمًا بدل نسخة قديمة.
export async function fetchAvatarsFor(db, uids){
  const unique = [...new Set(uids)].filter(Boolean).slice(0, 30);
  if(!unique.length) return {};
  let docs = [];
  try{
    const snap = await getDocs(query(collection(db, 'users'), where(documentId(), 'in', unique)));
    docs = snap.docs;
  }catch(err){ /* تراجع آمن: تظهر الحروف الافتراضية بدل ما تنكسر الصفحة */ }
  const map = {};
  docs.forEach(d => { const v = d.data(); map[d.id] = {avatarId: v.avatarId || null, avatarUrl: v.avatarUrl || null}; });
  return map;
}
// يُطبِّق الخريطة فوق أي قائمة عناصر فيها studentUid (مشاركات/أسئلة)
export async function attachAvatarInfo(db, items, uidField = 'studentUid'){
  if(!items.length) return items;
  const map = await fetchAvatarsFor(db, items.map(i => i[uidField]));
  return items.map(i => ({...i, authorAvatarId: (map[i[uidField]]||{}).avatarId || null, authorAvatarUrl: (map[i[uidField]]||{}).avatarUrl || null}));
}

/* ================= المحفوظات: حفظ شروحات للرجوع لها لاحقًا ================= */

export async function hasBookmarked(db, postId, uid){
  const snap = await getDoc(doc(db, 'bookmarks', `${postId}_${uid}`));
  return snap.exists();
}
export async function addBookmark(db, postId, uid){
  await setDoc(doc(db, 'bookmarks', `${postId}_${uid}`), {
    postId, studentUid: uid, createdAt: serverTimestamp(), createdAtMs: Date.now(),
  });
}
export async function removeBookmark(db, postId, uid){
  await deleteDoc(doc(db, 'bookmarks', `${postId}_${uid}`));
}
// نفس فكرة fetchLikeCountsAndMine: طلب واحد يجيب كل مشاركات الطالبة
// المحفوظة (محصور بـstudentUid فقط، بدون فهرس مركّب)، بدل قراءة منفصلة
// لكل مشاركة على حدة.
export async function attachBookmarkInfo(db, posts, uid){
  if(!posts.length) return posts;
  let docs = [];
  try{
    const snap = await getDocs(query(collection(db, 'bookmarks'), where('studentUid', '==', uid)));
    docs = snap.docs;
  }catch(err){ /* تراجع آمن */ }
  const mine = new Set(docs.map(d => d.data().postId));
  return posts.map(p => ({...p, bookmarked: mine.has(p.id)}));
}
// تُرجع الشروحات المحفوظة الحقيقية مرتّبة بالأحدث حفظًا أولًا، وتتجاهل
// بصمت أي بوكمارك يشير لمشاركة اتحذفت لاحقًا.
export async function fetchBookmarkedPosts(db, uid){
  const q = query(collection(db, 'bookmarks'), where('studentUid', '==', uid));
  const snap = await getDocs(q);
  const marks = snap.docs
    .map(d => d.data())
    .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  const posts = await Promise.all(marks.map(m => getDoc(doc(db, 'posts', m.postId))));
  return posts.filter(s => s.exists()).map(s => ({id: s.id, ...s.data(), bookmarked: true}));
}

/* ================= المرحلة 6: تحدي اليوم + إحصائيات المعلمة ================= */

// مستند واحد بمعرّف ثابت (current) — أي طالبة تقرأه، المعلمة فقط تكتبه.
export async function fetchChallenge(db){
  const snap = await getDoc(doc(db, 'challenge', 'current'));
  return snap.exists() ? snap.data() : null;
}
// الحفظ له حالتان:
//  - تعديل (الافتراضي): يتغيّر النص ويبقى نفس التحدي بنفس المفتاح، فتبقى إجاباته معه.
//  - تحدٍّ جديد (asNew): يُحفظ التحدي السابق بنصه في سجل history داخل نفس المستند،
//    ويبدأ التحدي الجديد بمفتاح جديد وقائمة إجابات نظيفة.
// السجل داخل challenge/current نفسه حتى لا نحتاج أي صلاحية جديدة في قواعد الأمان.
function challengeHistoryOf(ch){ return Array.isArray(ch && ch.history) ? ch.history.slice(0, 200) : []; }
export async function setChallenge(db, text, lessonId, {asNew = false} = {}){
  const ref = doc(db, 'challenge', 'current');
  const snap = await getDoc(ref);
  const cur = snap.exists() ? snap.data() : null;
  const curKey = challengeKeyOf(cur);
  const clean = {text: String(text).trim().slice(0, 200), lessonId: lessonId ? String(lessonId) : null};
  let history = challengeHistoryOf(cur);
  if(cur && curKey && !asNew){
    await setDoc(ref, {...clean, key: curKey, alsoKeys: challengeAlsoKeysOf(cur), history, updatedAt: serverTimestamp()});
    return;
  }
  if(cur && curKey && cur.text){
    history = [{key: curKey, alsoKeys: challengeAlsoKeysOf(cur), text: String(cur.text).slice(0, 200), endedAtMs: Date.now()}, ...history].slice(0, 200);
  }
  await setDoc(ref, {...clean, key: String(Date.now()), alsoKeys: [], history, updatedAt: serverTimestamp()});
}
// دمج مجموعة إجابات منفصلة (بمفتاح قديم) مع التحدي الحالي: تصبح هي مفتاحه الأساسي،
// ويبقى مفتاحه السابق ضمن alsoKeys حتى لا تضيع أي إجابة أُرسلت بعد التعديل.
export async function mergeIntoCurrentChallenge(db, oldKey){
  const ref = doc(db, 'challenge', 'current');
  const snap = await getDoc(ref);
  if(!snap.exists()) throw new Error('no-challenge');
  const cur = snap.data();
  const curKey = challengeKeyOf(cur);
  const keys = new Set([curKey, ...challengeAlsoKeysOf(cur)].filter(Boolean));
  keys.delete(String(oldKey));
  const history = challengeHistoryOf(cur).filter(h => String(h.key) !== String(oldKey));
  await setDoc(ref, {text: cur.text || '', lessonId: cur.lessonId || null, key: String(oldKey),
    alsoKeys: [...keys].slice(0, 9), history, updatedAt: serverTimestamp()});
}

// آمن للمعلمة فقط: قاعدة الأمان تسمح لها بقراءة كل المشاركات بفضل
// isTeacher()، وهو شرط مستقل عن بيانات المستند فيصح مع أي استعلام.
export async function fetchAllPosts(db){
  const snap = await getDocs(collection(db, 'posts'));
  return snap.docs.map(d => ({id: d.id, ...d.data()}));
}
export async function fetchInteractionsCount(db){
  const snap = await getDocs(collection(db, 'interactions'));
  return snap.size;
}

export async function computeTeacherStats(db){
  const [allPosts, allQuestions, interactionsCount] = await Promise.all([
    fetchAllPosts(db),
    fetchQuestionsWithAnswers(db),
    fetchInteractionsCount(db).catch(() => 0),
  ]);
  const approvedPosts = allPosts.filter(p => p.status === 'approved');
  const studentsCount = new Set(allPosts.map(p => p.studentUid)).size;
  const answersCount = allQuestions.reduce((s, q) => s + (q.answers ? q.answers.length : 0), 0);

  // أكثر درس تفاعلًا = مجموع شروحاته المعتمدة + أسئلته
  const engagement = {};
  approvedPosts.forEach(p => { engagement[p.lessonId] = (engagement[p.lessonId] || 0) + 1; });
  allQuestions.forEach(q => { engagement[q.lessonId] = (engagement[q.lessonId] || 0) + 1; });
  let topLessonId = null, topLessonScore = 0;
  Object.entries(engagement).forEach(([lid, v]) => { if(v > topLessonScore){ topLessonScore = v; topLessonId = lid; } });

  // المفاهيم التي تحتاج دعمًا = الدروس اللي عليها أكثر أسئلة من الطالبات
  const byQuestions = {};
  allQuestions.forEach(q => { byQuestions[q.lessonId] = (byQuestions[q.lessonId] || 0) + 1; });
  const needsSupport = Object.entries(byQuestions)
    .sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([lessonId, count]) => ({lessonId, count}));

  return {
    studentsCount,
    explanationsCount: approvedPosts.length,
    questionsCount: allQuestions.length,
    answersCount,
    interactionsCount,
    topLessonId, topLessonScore,
    needsSupport,
  };
}

// ===== تحميل جماعي سريع =====
// بدل ما نحسب نقاط كل طالبة باستعلامات منفصلة (كان يبطّئ "إنجازي" كلما زاد عدد
// الطالبات)، نجيب 5 مجموعات مرة وحدة ونحسب كل شي بالذاكرة، مع كاش 60 ثانية.
let _activityCache = null;
export function invalidateActivityCache(){ _activityCache = null; }
async function fetchActivityData(db){
  if(_activityCache && Date.now() - _activityCache.ts < 60000) return _activityCache.data;
  const [usersSnap, approved, answersSnap, interSnap, questionsSnap] = await Promise.all([
    getDocs(query(collection(db, 'users'), where('role', '==', 'student'))),
    fetchAllApprovedPosts(db),
    getDocs(collection(db, 'answers')),
    getDocs(collection(db, 'interactions')),
    getDocs(collection(db, 'questions')),
  ]);
  const students = usersSnap.docs.map(d => {
    const u = d.data();
    return {uid: d.id, displayName: u.displayName, avatarId: u.avatarId || null, avatarUrl: u.avatarUrl || null,
      section: u.section || null, spaceBonus: u.spaceWeekQuizCorrect ? 5 : 0};
  });
  const answers = answersSnap.docs.map(d => { const a = d.data(); return {studentUid: a.studentUid, questionId: a.questionId, ms: a.createdAtMs || 0}; });
  const interactions = interSnap.docs.map(d => { const x = d.data(); return {postId: x.postId, ms: (x.createdAt && x.createdAt.toMillis) ? x.createdAt.toMillis() : 0}; });
  const questionAuthor = {};
  questionsSnap.docs.forEach(d => { questionAuthor[d.id] = d.data().studentUid; });
  const data = {students, approved, answers, interactions, questionAuthor};
  _activityCache = {ts: Date.now(), data};
  return data;
}

export async function fetchLeaderboard(db, limitN){
  const {students, approved, answers, interactions, questionAuthor} = await fetchActivityData(db);
  const authorOf = {};
  const stats = {};
  students.forEach(s => { stats[s.uid] = {...s, points: 0, explanationsCount: 0, answersCount: 0, likesReceived: 0, _helped: new Set()}; });
  approved.forEach(p => { authorOf[p.id] = p.studentUid; if(stats[p.studentUid]) stats[p.studentUid].explanationsCount++; });
  interactions.forEach(x => { const a = authorOf[x.postId]; if(a && stats[a]) stats[a].likesReceived++; });
  answers.forEach(a => {
    const st = stats[a.studentUid]; if(!st) return;
    st.answersCount++;
    const qa = questionAuthor[a.questionId];
    if(qa && qa !== a.studentUid) st._helped.add(qa);
  });
  const out = Object.values(stats).map(st => {
    const {_helped, spaceBonus, section, ...rest} = st;
    return {...rest, helpedCount: _helped.size,
      points: st.explanationsCount * 10 + st.answersCount * 5 + st.likesReceived * 2 + spaceBonus};
  });
  return out.sort((a, b) => b.points - a.points).slice(0, limitN || 5);
}


/* ================= الشعبة + نجمة الأسبوع + الفصل الأكثر تفاعلًا ================= */
export const SECTIONS = ['1', '2', '3'];

export async function setSection(db, uid, section){
  if(!SECTIONS.includes(section)) throw new Error('bad section');
  await updateDoc(doc(db, 'users', uid), {section});
}

// "الأسبوع" = من الأحد 12:00 منتصف الليل بتوقيت الرياض (UTC+3 ثابت، بلا توقيت صيفي)
// إلى الآن. الدالة ترجع بداية الأسبوع الذي يقع فيه now بالمللي ثانية.
const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
export function weekStartMs(now = new Date()){
  const local = now.getTime() + RIYADH_OFFSET_MS;          // "ساعة الحائط" بالرياض
  const midnight = Math.floor(local / DAY_MS) * DAY_MS;     // منتصف ليل اليوم الحالي
  const dow = new Date(midnight).getUTCDay();               // 0 = الأحد
  return midnight - dow * DAY_MS - RIYADH_OFFSET_MS;
}

// نقاط الأسبوع (من الأحد) بنفس معادلة النقاط الكلية (شرح معتمد 10، إجابة 5، أفادني 2)
// بدون مكافأة الفضاء. شرح الأسبوع يُحسب بتاريخ إرساله. كل القراءات مسموحة
// لأي طالبة مسجّلة (مشاركات معتمدة فقط، إجابات، تفاعلات، ملفات الطالبات).
export async function computeWeeklyHighlights(db){
  const startMs = weekStartMs();
  const prevStartMs = startMs - 7 * DAY_MS;
  const {students: all, approved, answers, interactions} = await fetchActivityData(db);
  const authorOf = {};
  approved.forEach(p => { authorOf[p.id] = p.studentUid; });

  // يحسب نشاط الطالبات داخل نافذة زمنية [from, to):
  // مشاركة معتمدة 10، إجابة على سؤال 5، "أفادني" وصلت لمشاركتها 2.
  const scoreWindow = (from, to) => {
    const students = {};
    all.forEach(u => { students[u.uid] = {uid: u.uid, displayName: u.displayName, avatarId: u.avatarId,
      avatarUrl: u.avatarUrl, section: u.section, weekPoints: 0, actions: 0}; });
    const inWin = ms => ms >= from && ms < to;
    approved.forEach(p => {
      if(inWin(p.createdAtMs || 0) && students[p.studentUid]){ students[p.studentUid].weekPoints += 10; students[p.studentUid].actions += 1; }
    });
    answers.forEach(a => {
      if(inWin(a.ms) && students[a.studentUid]){ students[a.studentUid].weekPoints += 5; students[a.studentUid].actions += 1; }
    });
    interactions.forEach(x => {
      const author = authorOf[x.postId];
      if(inWin(x.ms) && author && students[author]){ students[author].weekPoints += 2; students[author].actions += 1; }
    });
    const list = Object.values(students);
    // الأكثر تفاعلًا = أعلى نقاط نشاط، وعند التعادل الأكثر عددًا للمشاركات، ثم الاسم
    const ranked = list.filter(s => s.weekPoints > 0)
      .sort((a, b) => b.weekPoints - a.weekPoints || b.actions - a.actions
        || String(a.displayName).localeCompare(String(b.displayName), 'ar'));
    const star = ranked[0] || null;
    // الفصل الأكثر تفاعلًا = أعلى متوسط نقاط للطالبة الواحدة (عدل بين الشعب بأحجام مختلفة)
    const sections = SECTIONS.map(id => {
      const members = list.filter(s => s.section === id);
      const total = members.reduce((s, m) => s + m.weekPoints, 0);
      return {id, count: members.length, total, avg: members.length ? total / members.length : 0};
    });
    const topSection = sections.filter(s => s.total > 0).sort((a, b) => b.avg - a.avg || b.total - a.total)[0] || null;
    return {star, sections, topSection};
  };

  const cur = scoreWindow(startMs, Infinity);
  const prev = scoreWindow(prevStartMs, startMs);
  return {
    star: cur.star, sections: cur.sections, topSection: cur.topSection,
    prevStar: prev.star, prevTopSection: prev.topSection,
    weekStartMs: startMs,
  };
}


// مفتاح التحدي الحالي = وقت نشره؛ كل إجابات تحدٍّ معيّن تحمله، فلما تنشر المعلمة
// تحدي جديد تبدأ قائمة إجابات نظيفة للتحدي الجديد.
// المفتاح محفوظ في الحقل key (من الآن)، وللتحديات القديمة نرجع لوقت آخر حفظ.
export function challengeKeyOf(ch){
  if(ch && ch.key) return String(ch.key);
  return (ch && ch.updatedAt && ch.updatedAt.toMillis) ? String(ch.updatedAt.toMillis()) : null;
}
export function challengeAlsoKeysOf(ch){
  return Array.isArray(ch && ch.alsoKeys) ? ch.alsoKeys.map(String).filter(Boolean) : [];
}
// قائمة التحديات السابقة المحفوظة بنصها (الأحدث أولًا).
export function challengeHistoryList(ch){
  return Array.isArray(ch && ch.history) ? ch.history.filter(h => h && h.key) : [];
}
// إجابات التحدي المعتمدة فقط. نجمع طريقتين لأن بعض الإجابات قد تفقد وسم التحدي:
//  1) الوسم challengeKey (الطريقة الأساسية)
//  2) عنوان الإجابة (تحدي الأسبوع / تحدي اليوم القديم) + أنها أُرسلت بعد نشر التحدي الحالي.
// الثانية تلتقط إجابات طالبة كان تطبيقها محفوظًا بنسخة قديمة، أو فتحت التطبيق قبل
// ما تنشر المعلمة التحدي الجديد (فيكون مفتاحها قديم). كلا الاستعلامين فلاتر مساواة
// فقط ومتوافقان مع قاعدة posts.
export async function fetchChallengeAnswers(db, ch){
  const key = challengeKeyOf(ch);
  if(!key) return [];
  const keys = [key, ...challengeAlsoKeysOf(ch)].slice(0, 10);
  const startMs = Math.min(...keys.map(Number).filter(n => !isNaN(n)));
  const byKey = getDocs(query(collection(db, 'posts'),
    where('challengeKey', 'in', keys), where('status', '==', 'approved')));
  const byTitle = getDocs(query(collection(db, 'posts'),
    where('title', 'in', ['تحدي الأسبوع', '🔥 تحدي اليوم']), where('status', '==', 'approved')));
  const [a, b] = await Promise.all([byKey, byTitle]);
  const map = new Map();
  a.docs.forEach(d => map.set(d.id, {id: d.id, ...d.data()}));
  b.docs.forEach(d => {
    const p = {id: d.id, ...d.data()};
    if((p.createdAtMs || 0) >= startMs) map.set(d.id, p);
  });
  return [...map.values()].sort((x, y) => (y.createdAtMs || 0) - (x.createdAtMs || 0));
}


/* ================= حذف الطالبة لمشاركتها (حذف كامل) =================
   الترتيب مهم: نحذف التفاعلات والحفظات المرتبطة أولًا (القواعد تتحقق من أن
   المشاركة ما زالت موجودة وأنها لصاحبتها)، ثم يحذف auth.js ملفات Storage،
   وآخر خطوة حذف مستند المشاركة نفسه. */
export async function deletePostRelated(db, postId){
  const [inter, marks] = await Promise.all([
    getDocs(query(collection(db, 'interactions'), where('postId', '==', postId))),
    getDocs(query(collection(db, 'bookmarks'), where('postId', '==', postId))),
  ]);
  await Promise.all([...inter.docs, ...marks.docs].map(d => deleteDoc(d.ref)));
}
export async function deletePostDoc(db, postId){
  await deleteDoc(doc(db, 'posts', postId));
}

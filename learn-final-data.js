/* ==================================================================
   بيانات «تدربي على الاختبار النهائي» — فيزياء 2
   كل البنود مأخوذة من الاختبارات التحصيلية للمعلمة (نفس بنود نموذج الاختبار النهائي).
   بنود صح/خطأ: عبارات من بنود الاختبارات؛ وبنود الإضافة تُشتق آليًا من بنود البنك نفسها.
   ================================================================== */
export const FX_SECONDS = 7200;   // ساعتان
export const FX_MCQ = ["g1", "g4", "g9", "g18", "g19", "r2", "r6", "r13", "r15", "r17", "m1", "m5", "m7", "m13", "m18", "w2", "w5", "w11", "w13", "w16", "e2", "e3", "e6", "e10", "e14", "e17", "t3", "t4", "t6", "t10", "t14", "t18"];
export const FX_TF = [
 {
  "id": "w10",
  "ch": 4,
  "q": "الجول (J) من وحدات قياس القدرة.",
  "a": false
 },
 {
  "id": "t8",
  "ch": 6,
  "q": "التوصيل الحراري يكون أسرع في الغازات.",
  "a": false
 },
 {
  "id": "g14",
  "ch": 1,
  "q": "يشعر روّاد الفضاء في مكوك فضائي بأنهم عديمي الوزن بالرغم من أنهم في مجال الجاذبية الأرضية.",
  "a": true
 },
 {
  "id": "e7",
  "ch": 5,
  "q": "الطاقة المختزنة في الجسم المرن نتيجة تغير شكله تعرف بطاقة الوضع المرونية.",
  "a": true
 },
 {
  "id": "12",
  "ch": 3,
  "q": "في النظام المعزول، يجب أن تكون محصلة القوى الداخلية المؤثرة في النظام المغلق تساوي صفرًا.",
  "a": false
 },
 {
  "id": "w3",
  "ch": 4,
  "q": "إذا بذل المحيط الخارجي شغلًا على النظام، فإن طاقة النظام تزيد.",
  "a": true
 },
 {
  "id": "18",
  "ch": 2,
  "q": "كلما ارتفع مركز كتلة الجسم عن قاعدته زاد استقراره.",
  "a": false
 },
 {
  "id": "t12",
  "ch": 6,
  "q": "أثناء عملية انصهار المادة فإن درجة حرارتها تبقى ثابتة.",
  "a": true
 },
 {
  "id": "2",
  "ch": 3,
  "q": "الزمن كمية قياسية.",
  "a": true
 },
 {
  "id": "g16",
  "ch": 1,
  "q": "ينص مبدأ التكافؤ على أن كتلة القصور لجسم أكبر من كتلة الجاذبية لنفس الجسم من حيث المقدار.",
  "a": false
 },
 {
  "id": "e18",
  "ch": 5,
  "q": "التصادم الذي تقل فيه الطاقة الحركية يعرف بالتصادم المرن.",
  "a": false
 },
 {
  "id": "9",
  "ch": 2,
  "q": "يسمى التغير في السرعة الزاويّة المتجهة مقسومًا على الزمن الذي يتطلبه حدوث هذا التغير بالتسارع الزاويّ.",
  "a": true
 }
];
export const FX_CAL_SVG = "<svg direction=\"ltr\" class=\"fx-svg\" role=\"img\" aria-label=\"رسم تخطيطي لجهاز مغلق بغطاء يحوي وعاءين وماء ومقياس حرارة وقضيب تحريك\" xmlns=\"http://www.w3.org/2000/svg\" width=\"720\" height=\"600\" viewBox=\"-60 20 720 600\">\n<defs>\n<linearGradient id=\"gOut\" x1=\"0\" x2=\"1\"><stop offset=\"0\" stop-color=\"#2d5a99\"/><stop offset=\".5\" stop-color=\"#6fa8e0\"/><stop offset=\"1\" stop-color=\"#2a4f86\"/></linearGradient>\n<linearGradient id=\"gIn\" x1=\"0\" x2=\"1\"><stop offset=\"0\" stop-color=\"#9ac6ee\"/><stop offset=\".5\" stop-color=\"#d7ebfb\"/><stop offset=\"1\" stop-color=\"#8cb9e3\"/></linearGradient>\n<linearGradient id=\"gW\" x1=\"0\" x2=\"0\" y1=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#8fd0f5\"/><stop offset=\"1\" stop-color=\"#4aa3dc\"/></linearGradient>\n<linearGradient id=\"gLid\" x1=\"0\" x2=\"1\"><stop offset=\"0\" stop-color=\"#3a6aa8\"/><stop offset=\".5\" stop-color=\"#7fb3e6\"/><stop offset=\"1\" stop-color=\"#335f9c\"/></linearGradient>\n</defs>\n<!-- outer insulated vessel -->\n<path d=\"M150 190 V520 Q150 560 320 560 Q490 560 490 520 V190 Z\" fill=\"url(#gOut)\" stroke=\"#1d3d6b\" stroke-width=\"3\"/>\n<!-- insulation gap -->\n<path d=\"M175 215 V510 Q175 535 320 535 Q465 535 465 510 V215 Z\" fill=\"#e9f2fb\" stroke=\"#1d3d6b\" stroke-width=\"2\"/>\n<!-- inner vessel -->\n<path d=\"M195 215 V500 Q195 520 320 520 Q445 520 445 500 V215 Z\" fill=\"url(#gIn)\" stroke=\"#1d3d6b\" stroke-width=\"2.5\"/>\n<!-- water -->\n<path d=\"M197 300 H443 V500 Q443 518 320 518 Q197 518 197 500 Z\" fill=\"url(#gW)\" opacity=\".9\"/>\n<path d=\"M197 300 Q258 292 320 300 T443 300\" fill=\"none\" stroke=\"#2f7fb8\" stroke-width=\"2.5\"/>\n<!-- test material -->\n<g><rect x=\"262\" y=\"462\" width=\"62\" height=\"38\" rx=\"8\" fill=\"#b4443a\" stroke=\"#6b1f18\" stroke-width=\"2.5\"/><rect x=\"270\" y=\"469\" width=\"22\" height=\"8\" rx=\"3\" fill=\"#e58b80\"/></g>\n<!-- stirrer -->\n<line x1=\"238\" y1=\"130\" x2=\"238\" y2=\"470\" stroke=\"#51657b\" stroke-width=\"9\" stroke-linecap=\"round\"/>\n<rect x=\"224\" y=\"455\" width=\"48\" height=\"9\" rx=\"4\" fill=\"#51657b\"/>\n<!-- thermometer -->\n<rect x=\"392\" y=\"118\" width=\"12\" height=\"340\" rx=\"6\" fill=\"#f3f6fa\" stroke=\"#4b5563\" stroke-width=\"2.5\"/>\n<rect x=\"396\" y=\"250\" width=\"4\" height=\"208\" fill=\"#d92d20\"/><circle cx=\"398\" cy=\"466\" r=\"11\" fill=\"#d92d20\" stroke=\"#4b5563\" stroke-width=\"2.5\"/>\n<g stroke=\"#4b5563\" stroke-width=\"2\"><line x1=\"392\" y1=\"140\" x2=\"399\" y2=\"140\"/><line x1=\"392\" y1=\"165\" x2=\"399\" y2=\"165\"/><line x1=\"392\" y1=\"190\" x2=\"399\" y2=\"190\"/><line x1=\"392\" y1=\"215\" x2=\"399\" y2=\"215\"/></g>\n<!-- lid -->\n<path d=\"M135 190 Q135 170 320 168 Q505 170 505 190 Q505 210 320 212 Q135 210 135 190 Z\" fill=\"url(#gLid)\" stroke=\"#1d3d6b\" stroke-width=\"3\"/>\n<ellipse cx=\"320\" cy=\"190\" rx=\"170\" ry=\"16\" fill=\"none\" stroke=\"#1d3d6b\" stroke-opacity=\".35\"/>\n<!-- leader lines + labels -->\n<g stroke=\"#333\" stroke-width=\"2\" fill=\"none\">\n<polyline points=\"238,128 238,70\"/><polyline points=\"398,116 398,70\"/>\n<polyline points=\"480,188 540,188\"/>\n<polyline points=\"443,370 540,370\"/>\n<polyline points=\"324,481 540,481\"/>\n<polyline points=\"152,320 100,320\"/>\n<polyline points=\"196,420 100,420\"/>\n</g>\n<g fill=\"#1c1c1c\">\n<circle cx=\"238\" cy=\"128\" r=\"3.5\"/><circle cx=\"398\" cy=\"116\" r=\"3.5\"/><circle cx=\"480\" cy=\"188\" r=\"3.5\"/><circle cx=\"443\" cy=\"370\" r=\"3.5\"/><circle cx=\"324\" cy=\"481\" r=\"3.5\"/><circle cx=\"152\" cy=\"320\" r=\"3.5\"/><circle cx=\"196\" cy=\"420\" r=\"3.5\"/>\n</g>\n<text x=\"238\" y=\"56\" text-anchor=\"middle\">قضيب تحريك</text>\n<text x=\"398\" y=\"56\" text-anchor=\"middle\">مقياس حرارة</text>\n<text x=\"548\" y=\"195\" text-anchor=\"start\">غطاء</text>\n<text x=\"548\" y=\"377\" text-anchor=\"start\">ماء</text>\n<text x=\"548\" y=\"488\" text-anchor=\"start\">مادة الاختبار</text>\n<text x=\"94\" y=\"327\" text-anchor=\"end\">الوعاء المعزول</text>\n<text x=\"94\" y=\"427\" text-anchor=\"end\">الوعاء الداخلي</text>\n</svg>";

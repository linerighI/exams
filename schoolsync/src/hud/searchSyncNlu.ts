/**
 * Instant client-side SearchSync Micro-NLU & Fuzzy Search Engine (< 2ms offline inference):
 * normalizes Arabic/English text, recognizes natural intent commands & function calls,
 * and scores matches across Students, Teachers, 3D Rooms, and School Actions.
 */
import type { Language } from '../i18n';
import type { ResolvedSpatialRoom, TeacherAccess } from '../spatial/roomCatalog';
import { isManagerRole, type State, type Student, type TeacherProfile } from '../types';

export type SearchSyncAction =
  | { type: 'open_schedule' }
  | { type: 'toggle_editor' }
  | { type: 'toggle_roofs' }
  | { type: 'toggle_lang' }
  | { type: 'open_companion' }
  | { type: 'rewrite_absences' }
  | { type: 'show_absences' }
  | { type: 'open_room_kind'; roomKind: 'principal' | 'reception' | 'teachers' | 'auditorium' | 'library' | 'lab' }
  | { type: 'open_student'; studentId: string; targetName: string }
  | { type: 'open_teacher'; teacherId: string; targetName: string }
  | { type: 'open_class'; className: string }
  | { type: 'mark_attendance'; studentId: string; targetName: string; status: 'present' | 'absent' | 'late' | 'excused' }
  | { type: 'toggle_teacher_absence'; teacherId: string; targetName: string; isAbsent: boolean };

export type SearchResultItem =
  | { kind: 'action'; id: string; title: string; subtitle: string; badge: string; action: SearchSyncAction; score: number }
  | { kind: 'student'; id: string; title: string; subtitle: string; student: Student; room: ResolvedSpatialRoom | null; score: number }
  | { kind: 'teacher'; id: string; title: string; subtitle: string; teacher: TeacherProfile; room: ResolvedSpatialRoom | null; score: number }
  | { kind: 'room'; id: string; title: string; subtitle: string; room: ResolvedSpatialRoom; score: number };

export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fuzzyScore(haystack: string, needle: string): number {
  if (!needle) return 1;
  const h = normalizeText(haystack);
  const n = normalizeText(needle);
  if (!h || !n) return 0;
  if (h === n) return 120;
  if (h.startsWith(n)) return 95;
  if (h.includes(n)) return 75;
  const words = n.split(' ').filter((w) => w.length > 0);
  const hits = words.filter((w) => h.includes(w)).length;
  if (hits === words.length && words.length > 0) return 68;
  if (hits > 0) return 40 + hits * 10;
  // Single-word tight subsequence check for light typos
  const hWords = h.split(' ');
  for (const w of hWords) {
    let wi = 0;
    let ni = 0;
    while (wi < w.length && ni < n.length) {
      if (w[wi] === n[ni]) ni++;
      wi++;
    }
    if (ni === n.length && n.length >= 3) return 28;
  }
  return 0;
}

/** Generate executable command items + fuzzy matches across entities from a user prompt. */
export function buildSearchSyncResults(
  query: string,
  data: State,
  allowedRooms: ResolvedSpatialRoom[],
  access: TeacherAccess,
  lang: Language,
): SearchResultItem[] {
  const ar = lang === 'ar';
  const q = normalizeText(query);
  const manager = isManagerRole(data.user.role);
  const items: SearchResultItem[] = [];

  const catalog: { id: string; ar: string; en: string; subAr: string; subEn: string; keys: string; mgr?: boolean; action: SearchSyncAction }[] = [
    { id: 'act-schedule', ar: 'فتح الجدول الرئيسي للمدرسة', en: 'Open Master School Schedule', subAr: 'عرض وتعديل حصص اليوم', subEn: 'Daily matrix & bell', keys: 'جدول الحصص الرئيسي اليوم schedule timetable', action: { type: 'open_schedule' } },
    { id: 'act-absences', ar: 'تقرير الغائبين اليوم', en: 'Who is Absent Today?', subAr: 'عرض الطلبة والمعلمين الغائبين', subEn: 'Live absence summary', keys: 'من الغائب غيابات غياب اليوم absent missing', action: { type: 'show_absences' } },
    { id: 'act-principal', ar: 'فتح مكتب المدير والقيادة', en: 'Open Principal Command Center', subAr: 'الشعب والمعلمون والطلبة', subEn: 'Classes, staff & students', keys: 'مكتب المدير الاداره اعدادات الشعب المعلمين principal admin', mgr: true, action: { type: 'open_room_kind', roomKind: 'principal' } },
    { id: 'act-reception', ar: 'تسجيل طالب جديد (الاستقبال)', en: 'Enroll New Student (Reception)', subAr: 'شؤون الطلبة والدليل', subEn: 'Enrollment & directory', keys: 'تسجيل طالب جديد استقبال شؤون enroll reception', mgr: true, action: { type: 'open_room_kind', roomKind: 'reception' } },
    { id: 'act-editor', ar: 'تشغيل محرر SARE 3D', en: 'Toggle SARE 3D Studio', subAr: 'تصميم المبنى والغرف', subEn: 'Edit 3D campus', keys: 'محرر مجسم تصميم تعديل الغرف sare 3d editor build', mgr: true, action: { type: 'toggle_editor' } },
    { id: 'act-rebuild', ar: 'إعادة بناء الجدول للغيابات (AI)', en: 'Rebuild Schedule for Absences', subAr: 'ضغط الحصص وتنسيق الغيابات', subEn: 'Optimize schedule', keys: 'اعاده بناء الجدول ترتيب الغيابات حل تعارض rebuild optimize', mgr: true, action: { type: 'rewrite_absences' } },
    { id: 'act-roofs', ar: 'تبديل أسقف المبنى ثلاثي الأبعاد', en: 'Toggle 3D Building Roofs', subAr: 'منظور داخلي / خارجي', subEn: 'Interior / exterior', keys: 'اسقف سقف اخفاء اظهار المبنى roofs ceiling', action: { type: 'toggle_roofs' } },
    { id: 'act-orb', ar: 'فتح مساعد الكرة الزرقاء', en: 'Open Blue Orb Companion', subAr: 'النبض وتبديل الأدوار', subEn: 'Orb & sandbox roles', keys: 'كره زرقاء نبض مساعد اوامر orb companion pulse', action: { type: 'open_companion' } },
    { id: 'act-lang', ar: 'Switch to English Interface', en: 'التبديل إلى الواجهة العربية', subAr: 'تغيير لغة التطبيق', subEn: 'Change language', keys: 'لغه عربي انجليزي english arabic language translate', action: { type: 'toggle_lang' } },
  ];

  // 1. Dynamic natural-language function extraction (e.g. "غيب سارة" / "حضر يوسف")
  if (q) {
    const matchedStudent = data.students.find((s) => normalizeText(s.name).split(' ').some((w) => w.length >= 2 && q.includes(w)));
    if (matchedStudent && (/غيب|غياب|غائب|absent/.test(q) || /حضر|حضور|تحضير|present/.test(q) || /تاخر|متاخر|late/.test(q))) {
      const st = /حضر|حضور|تحضير|present/.test(q) ? 'present' : /تاخر|متاخر|late/.test(q) ? 'late' : 'absent';
      items.push({
        kind: 'action',
        id: `nlu-att-${matchedStudent.id}`,
        title: ar ? `تسجيل (${st === 'present' ? 'حاضر' : st === 'late' ? 'متأخر' : 'غائب'}) لـ ${matchedStudent.name}` : `Mark ${matchedStudent.name} ${st}`,
        subtitle: `${matchedStudent.section} · ${ar ? 'أمر فوري ذكي' : 'Smart Function'}`,
        badge: 'AI',
        action: { type: 'mark_attendance', studentId: matchedStudent.id, targetName: matchedStudent.name, status: st },
        score: 140,
      });
    }

    const matchedTeacher = !access.restricted
      ? data.teachers.find((t) => normalizeText(t.name).split(' ').some((w) => w.length >= 2 && q.includes(w)))
      : undefined;
    if (manager && matchedTeacher && /غيب|غياب|غائب|absent|حضر|عوده|present/.test(q)) {
      const makeAbsent = !/حضر|عوده|رجع|present/.test(q);
      items.push({
        kind: 'action',
        id: `nlu-tabs-${matchedTeacher.id}`,
        title: ar ? `${makeAbsent ? 'تسجيل غياب' : 'تثبيت حضور'} المعلم ${matchedTeacher.name}` : `Mark ${matchedTeacher.name} ${makeAbsent ? 'Absent' : 'Present'}`,
        subtitle: ar ? 'تحديث حالة المعلم اليومية' : 'Update teacher status',
        badge: 'AI',
        action: { type: 'toggle_teacher_absence', teacherId: matchedTeacher.id, targetName: matchedTeacher.name, isAbsent: makeAbsent },
        score: 138,
      });
    }
  }

  for (const c of catalog) {
    if (c.mgr && !manager) continue;
    const sc = q ? Math.max(fuzzyScore(c.ar, q), fuzzyScore(c.en, q), fuzzyScore(c.keys, q)) : 50;
    if (sc > 0) {
      items.push({
        kind: 'action',
        id: c.id,
        title: ar ? c.ar : c.en,
        subtitle: ar ? c.subAr : c.subEn,
        badge: ar ? 'أمر' : 'Run',
        action: c.action,
        score: sc,
      });
    }
  }

  // 2. Students
  for (const st of data.students) {
    const sc = q ? Math.max(fuzzyScore(st.name, q), fuzzyScore(st.section, q), fuzzyScore(st.national_id || '', q)) : 0;
    if (!q || sc > 0) {
      const room = allowedRooms.find((r) => r.className === st.section) || null;
      items.push({
        kind: 'student',
        id: `stu-${st.id}`,
        title: st.name,
        subtitle: `${st.section}${st.national_id ? ` · ${st.national_id}` : ''}`,
        student: st,
        room,
        score: sc || 10,
      });
    }
  }

  // 3. Teachers
  if (!access.restricted) {
    for (const t of data.teachers) {
      const sc = q ? Math.max(fuzzyScore(t.name, q), fuzzyScore(t.subjects.join(' '), q), fuzzyScore(t.classes.join(' '), q)) : 0;
      if (!q || sc > 0) {
        const room = allowedRooms.find((r) => t.classes.includes(r.className)) || allowedRooms.find((r) => r.kind === 'teachers') || null;
        items.push({
          kind: 'teacher',
          id: `tea-${t.id}`,
          title: t.name,
          subtitle: t.homeroomSection ? `${ar ? 'مربي' : 'Lead'}: ${t.homeroomSection}` : t.subjects.join(' · ') || t.email,
          teacher: t,
          room,
          score: sc || 12,
        });
      }
    }
  }

  // 4. 3D Rooms
  for (const r of allowedRooms) {
    const sc = q ? Math.max(fuzzyScore(r.label, q), fuzzyScore(r.className, q), fuzzyScore(r.kind, q)) : 0;
    if (!q || sc > 0) {
      items.push({
        kind: 'room',
        id: `rm-${r.slotId}`,
        title: r.label,
        subtitle: r.className || (ar ? `الطابق ${r.floor}` : `Floor ${r.floor}`),
        room: r,
        score: sc || 8,
      });
    }
  }

  return items.sort((a, b) => b.score - a.score);
}

/** Run a parsed SearchSync action against the Spatial OS UI and server mutations. */
export async function runSearchSyncAction(
  act: SearchSyncAction,
  deps: {
    data: State;
    allowedRooms: ResolvedSpatialRoom[];
    ar: boolean;
    onOpenSchedule: () => void;
    onToggleEditor: () => void;
    onToggleRoofs: () => void;
    onToggleLang: () => void;
    onOpenCompanion: () => void;
    onSelectRoom: (room: ResolvedSpatialRoom) => void;
    onSelectStudent: (studentId: string, room: ResolvedSpatialRoom | null) => void;
    onSelectTeacher: (teacherId: string, room: ResolvedSpatialRoom | null) => void;
    onShowAbsences: () => void;
    mutate: (url: string, body: unknown, success?: string) => Promise<boolean>;
  },
) {
  switch (act.type) {
    case 'open_schedule': deps.onOpenSchedule(); break;
    case 'toggle_editor': deps.onToggleEditor(); break;
    case 'toggle_roofs': deps.onToggleRoofs(); break;
    case 'toggle_lang': deps.onToggleLang(); break;
    case 'open_companion': deps.onOpenCompanion(); break;
    case 'show_absences': deps.onShowAbsences(); break;
    case 'rewrite_absences':
      await deps.mutate('/schedule/rewrite-absences', { weekday: new Date().getDay() }, deps.ar ? 'تم إعادة بناء الجدول للغيابات' : 'Schedule optimized');
      break;
    case 'open_room_kind': {
      const hit = deps.allowedRooms.find((r) => r.kind === act.roomKind);
      if (hit) deps.onSelectRoom(hit);
      break;
    }
    case 'open_class': {
      const hit = deps.allowedRooms.find((r) => r.className === act.className || r.label.includes(act.className));
      if (hit) deps.onSelectRoom(hit);
      break;
    }
    case 'open_student': {
      const st = deps.data.students.find((s) => s.id === act.studentId);
      deps.onSelectStudent(act.studentId, st ? deps.allowedRooms.find((r) => r.className === st.section) || null : null);
      break;
    }
    case 'open_teacher': {
      const t = deps.data.teachers.find((x) => x.id === act.teacherId);
      const rm = t ? deps.allowedRooms.find((r) => t.classes.includes(r.className)) || deps.allowedRooms.find((r) => r.kind === 'teachers') || null : null;
      deps.onSelectTeacher(act.teacherId, rm);
      break;
    }
    case 'mark_attendance':
      await deps.mutate('/attendance/quick', { studentId: act.studentId, status: act.status }, deps.ar ? `تم تسجيل الحالة لـ ${act.targetName}` : 'Attendance updated');
      break;
    case 'toggle_teacher_absence':
      await deps.mutate('/schedule/teacher-absence', { teacherId: act.teacherId, isAbsent: act.isAbsent }, deps.ar ? `تم تحديث حالة ${act.targetName}` : 'Teacher status updated');
      break;
  }
}

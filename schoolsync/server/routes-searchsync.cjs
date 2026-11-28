/**
 * SearchSync Tiny LLM & Micro-NLU backend route (`/api/searchsync/status`, `/api/searchsync/ask`):
 * probes local Ollama for small fast models (e.g. qwen3:1.7b, qwen2.5:0.5b, llama3.2:1b)
 * and falls back deterministically to server-side Arabic/English NLU function routing when offline.
 */
const { z } = require('zod');
const { day } = require('./db.cjs');

const OLLAMA_BASE = (process.env.OLLAMA_HOST || 'http://127.0.0.1:11434').replace(/\/+$/, '');
const TINY_MODEL_ORDER = ['qwen3:0.6b', 'qwen2.5:0.5b', 'llama3.2:1b', 'gemma3:1b', 'qwen2.5:1.5b', 'qwen3:1.7b', 'qwen3.5:2b', 'qwen3.5:4b', 'qwen3:4b'];

function normalizeAr(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

async function detectSmallOllamaModel() {
  try {
    const res = await fetch(`${OLLAMA_BASE}/api/tags`, { signal: AbortSignal.timeout(550) });
    if (!res.ok) return null;
    const data = await res.json();
    const names = (data.models || []).map((m) => String(m.name || '')).filter(Boolean);
    if (!names.length) return null;
    for (const pref of TINY_MODEL_ORDER) {
      const hit = names.find((n) => n === pref || n.startsWith(`${pref}:`));
      if (hit) return hit;
    }
    return names.find((n) => /0\.5b|0\.6b|1b|1\.5b|1\.7b|2b|3b|4b/i.test(n)) || names[0];
  } catch {
    return null;
  }
}

function heuristicAsk({ query, lang, teachers, students, classes, isManager }) {
  const nq = normalizeAr(query);
  const ar = lang === 'ar';
  const findTeacher = () => teachers.find((t) => nq.includes(normalizeAr(t.name)) || normalizeAr(t.name).split(/\s+/).some((w) => w.length > 2 && nq.includes(w)));
  const findStudent = () => students.find((s) => nq.includes(normalizeAr(s.name)) || normalizeAr(s.name).split(/\s+/).some((w) => w.length > 2 && nq.includes(w)));
  const findClass = () => classes.find((c) => nq.includes(normalizeAr(c.name)));

  if (/غائب|غياب|غيب|الغياب|absent|missing|who is out/.test(nq)) {
    const tHit = findTeacher();
    if (isManager && tHit && (/سجل|حط|mark|set|غياب|غيب/.test(nq))) {
      const makeAbsent = !/حاضر|رجع|present|back|الغ/.test(nq);
      return {
        reply: ar ? `تجهيز ${makeAbsent ? 'تسجيل غياب' : 'إعادة حضور'} المعلم ${tHit.name}` : `Ready to mark ${tHit.name} ${makeAbsent ? 'absent' : 'present'}`,
        action: { type: 'toggle_teacher_absence', teacherId: tHit.id, targetName: tHit.name, isAbsent: makeAbsent },
      };
    }
    const sHit = findStudent();
    if (sHit && /سجل|حط|mark|غيب|غياب/.test(nq)) {
      return {
        reply: ar ? `جاهز لتسجيل غياب الطالب ${sHit.name}` : `Mark ${sHit.name} absent`,
        action: { type: 'mark_attendance', studentId: sHit.id, targetName: sHit.name, status: 'absent' },
      };
    }
    const absStudents = students.filter((s) => s.today_status === 'absent');
    const absTeachers = teachers.filter((t) => t.is_absent);
    return {
      reply: ar
        ? `اليوم: ${absStudents.length} طالب غائب و ${absTeachers.length} معلم غائب.`
        : `Today: ${absStudents.length} absent student(s) and ${absTeachers.length} absent teacher(s).`,
      action: { type: 'show_absences' },
    };
  }
  if (/جدول|حصص|schedule|timetable/.test(nq)) {
    if (/بناء|رتب|اعاده|تحسين|rebuild|optimize/.test(nq) && isManager) {
      return { reply: ar ? 'جاهز لإعادة بناء الجدول للغيابات تلقائياً.' : 'Ready to optimize schedule for absences.', action: { type: 'rewrite_absences' } };
    }
    return { reply: ar ? 'فتح الجدول الرئيسي للمدرسة.' : 'Opening Master School Schedule.', action: { type: 'open_schedule' } };
  }
  if (/مدير|اداره|اعدادات|principal|settings/.test(nq) && isManager) {
    return { reply: ar ? 'فتح نافذة القيادة ومكتب المدير.' : 'Opening Principal Command Center.', action: { type: 'open_room_kind', roomKind: 'principal' } };
  }
  if (/استقبال|تسجيل طالب|reception|enroll/.test(nq) && isManager) {
    return { reply: ar ? 'فتح شؤون الطلبة والتسجيل.' : 'Opening Reception & Enrollment.', action: { type: 'open_room_kind', roomKind: 'reception' } };
  }
  if (/محرر|مجسم|تصميم|editor|sare|3d/.test(nq) && isManager) {
    return { reply: ar ? 'تبديل محرر SARE ثلاثي الأبعاد.' : 'Toggling SARE 3D Studio.', action: { type: 'toggle_editor' } };
  }
  const sHit = findStudent();
  if (sHit) {
    if (/حاضر|تحضير|present/.test(nq)) return { reply: ar ? `تسجيل حضور ${sHit.name}` : `Mark ${sHit.name} present`, action: { type: 'mark_attendance', studentId: sHit.id, targetName: sHit.name, status: 'present' } };
    if (/متاخر|تاخر|late/.test(nq)) return { reply: ar ? `تسجيل تأخر ${sHit.name}` : `Mark ${sHit.name} late`, action: { type: 'mark_attendance', studentId: sHit.id, targetName: sHit.name, status: 'late' } };
    return { reply: ar ? `فتح ملف الطالب ${sHit.name} (${sHit.section}).` : `Opening student profile for ${sHit.name}.`, action: { type: 'open_student', studentId: sHit.id, targetName: sHit.name } };
  }
  const tHit = findTeacher();
  if (tHit) {
    return { reply: ar ? `فتح بطاقة ورادار المعلم ${tHit.name}.` : `Opening teacher profile for ${tHit.name}.`, action: { type: 'open_teacher', teacherId: tHit.id, targetName: tHit.name } };
  }
  const cHit = findClass();
  if (cHit) {
    return { reply: ar ? `الانتقال إلى صف ${cHit.name}.` : `Flying to class ${cHit.name}.`, action: { type: 'open_class', className: cHit.name } };
  }
  return {
    reply: ar
      ? 'جرّب: "من الغائب اليوم؟"، "افتح الجدول"، "غيب المعلم سارة"، أو اسم طالب/معلم/قاعة.'
      : 'Try: "who is absent today?", "open schedule", "mark Sarah absent", or a student/teacher name.',
  };
}

/** Register SearchSync Tiny LLM status and command-routing endpoints. */
function registerSearchSyncRoutes(app, ctx) {
  const { all, staff } = ctx;

  app.get('/api/searchsync/status', async (req) => {
    staff(req.user);
    const model = await detectSmallOllamaModel();
    return { engine: model ? 'ollama' : 'micro-nlu', model };
  });

  app.post('/api/searchsync/ask', async (req) => {
    const u = req.user;
    staff(u);
    const v = z.object({ query: z.string().trim().min(1).max(300), lang: z.enum(['ar', 'en']).default('ar') }).parse(req.body);
    const isManager = ['admin', 'assistant'].includes(u.role);
    const school = ctx.one('SELECT timezone FROM schools WHERE id=?', u.school_id);
    const today = day(school?.timezone || 'Asia/Amman', ctx.clock());

    const teachers = all("SELECT id, name, section, is_absent FROM users WHERE school_id=? AND role='teacher' ORDER BY name", u.school_id);
    const rawStudents = ctx.students(u);
    const attRows = all('SELECT student_id, status FROM daily_attendance WHERE school_id=? AND date=?', u.school_id, today);
    const attMap = new Map(attRows.map((a) => [a.student_id, a.status]));
    const students = rawStudents.map((s) => ({ id: s.id, name: s.name, section: s.section, today_status: attMap.get(s.id) || null }));
    const classes = all('SELECT id, name FROM classes WHERE school_id=?', u.school_id);

    const model = await detectSmallOllamaModel();
    if (!model) {
      return { source: 'micro-nlu', model: null, ...heuristicAsk({ query: v.query, lang: v.lang, teachers, students, classes, isManager }) };
    }

    try {
      const prompt = [
        'You are SearchSync, a tiny school OS command router. Output STRICT JSON only: {"reply":"short helpful message","action":{"type":"...","id":"optional","status":"optional","isAbsent":true/false,"className":"optional"}}.',
        `Allowed action types: open_schedule, open_room_kind(principal|reception|teachers), toggle_editor, rewrite_absences, show_absences, open_student(id), open_teacher(id), open_class(className), mark_attendance(id, status=present|absent|late|excused), toggle_teacher_absence(id, isAbsent), none.`,
        `User role: ${u.role}. Reply in ${v.lang === 'ar' ? 'Arabic' : 'English'}.`,
        `Teachers: ${teachers.slice(0, 20).map((t) => `${t.id}:${t.name}`).join(', ')}`,
        `Classes: ${classes.slice(0, 20).map((c) => c.name).join(', ')}`,
        `Students(sample): ${students.slice(0, 25).map((s) => `${s.id}:${s.name}(${s.section},${s.today_status || '-'})`).join(', ')}`,
      ].join('\n');

      const res = await fetch(`${OLLAMA_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(5500),
        body: JSON.stringify({
          model,
          stream: false,
          think: false,
          format: 'json',
          options: { temperature: 0.1, num_predict: 160 },
          messages: [{ role: 'system', content: prompt }, { role: 'user', content: v.query }],
        }),
      });
      if (!res.ok) throw new Error('ollama error');
      const json = await res.json();
      const parsed = JSON.parse(json.message?.content || '{}');
      const a = parsed.action || {};
      const eid = a.id || a.studentId || a.teacherId;
      const validStudent = eid && students.find((s) => s.id === eid);
      const validTeacher = eid && teachers.find((t) => t.id === eid);
      const nq = normalizeAr(v.query);
      if (isManager && validTeacher && /غائب|غياب|غيب|حاضر|present|absent/.test(nq) && a.type !== 'toggle_teacher_absence') {
        return { source: 'ollama', model, ...heuristicAsk({ query: v.query, lang: v.lang, teachers, students, classes, isManager }) };
      }

      let safeAction;
      if (a.type === 'open_student' && validStudent) safeAction = { type: 'open_student', studentId: validStudent.id, targetName: validStudent.name };
      else if (a.type === 'open_teacher' && validTeacher) safeAction = { type: 'open_teacher', teacherId: validTeacher.id, targetName: validTeacher.name };
      else if (a.type === 'mark_attendance' && validStudent) safeAction = { type: 'mark_attendance', studentId: validStudent.id, targetName: validStudent.name, status: ['present', 'absent', 'late', 'excused'].includes(a.status) ? a.status : 'absent' };
      else if (a.type === 'toggle_teacher_absence' && isManager && validTeacher) safeAction = { type: 'toggle_teacher_absence', teacherId: validTeacher.id, targetName: validTeacher.name, isAbsent: Boolean(a.isAbsent ?? true) };
      else if (a.type === 'open_class' && a.className) safeAction = { type: 'open_class', className: a.className };
      else if (['open_schedule', 'show_absences'].includes(a.type)) safeAction = { type: a.type };
      else if (isManager && ['toggle_editor', 'rewrite_absences'].includes(a.type)) safeAction = { type: a.type };
      else if (a.type === 'open_room_kind' && isManager && ['principal', 'reception', 'teachers'].includes(a.kind)) safeAction = { type: 'open_room_kind', roomKind: a.kind };

      const fb = heuristicAsk({ query: v.query, lang: v.lang, teachers, students, classes, isManager });
      if (!safeAction && parsed.reply) {
        return { source: 'ollama', model, reply: String(parsed.reply), action: fb.action };
      }
      return { source: 'ollama', model, reply: String(parsed.reply || fb.reply || ''), action: safeAction || fb.action };
    } catch {
      return { source: 'micro-nlu', model: null, ...heuristicAsk({ query: v.query, lang: v.lang, teachers, students, classes, isManager }) };
    }
  });
}

module.exports = { registerSearchSyncRoutes, normalizeAr };

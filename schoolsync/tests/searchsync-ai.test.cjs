/**
 * SearchSync Tiny LLM & Micro-NLU backend route tests: verifies `/api/searchsync/status`,
 * natural Arabic & English intent routing, RBAC restrictions for non-managers, and fallback reliability.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server/app.cjs');

async function login(app, email) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/login',
    payload: { email, password: 'SchoolSync!2026' },
  });
  assert.equal(res.statusCode, 200);
  return res.headers['set-cookie'].split(';')[0];
}

test('SearchSync status and natural-language function routing work for staff and enforce RBAC', async () => {
  const { app } = createApp({ demo: true, sandbox: true, clock: () => new Date('2026-11-10T08:30:00Z') });
  try {
    const adminCookie = await login(app, 'rami@schoolsync.demo');
    const teacherCookie = await login(app, 'emma@schoolsync.demo');

    const st = await app.inject({ method: 'GET', url: '/api/searchsync/status', headers: { cookie: adminCookie } });
    assert.equal(st.statusCode, 200);
    assert.ok(['ollama', 'micro-nlu'].includes(st.json().engine));

    // Admin natural Arabic command: open schedule
    const sched = await app.inject({
      method: 'POST',
      url: '/api/searchsync/ask',
      headers: { cookie: adminCookie },
      payload: { query: 'افتح الجدول الرئيسي', lang: 'ar' },
    });
    assert.equal(sched.statusCode, 200);
    assert.equal(sched.json().action?.type, 'open_schedule');

    // Admin natural command: mark teacher absent
    const teaAbs = await app.inject({
      method: 'POST',
      url: '/api/searchsync/ask',
      headers: { cookie: adminCookie },
      payload: { query: 'سجل غياب سارة خالد', lang: 'ar' },
    });
    assert.equal(teaAbs.statusCode, 200);
    assert.equal(teaAbs.json().action?.type, 'toggle_teacher_absence');
    assert.equal(teaAbs.json().action?.teacherId, 'teacher-demo');
    assert.equal(teaAbs.json().action?.isAbsent, true);

    // Query today's absences
    const whoOut = await app.inject({
      method: 'POST',
      url: '/api/searchsync/ask',
      headers: { cookie: adminCookie },
      payload: { query: 'من الغائب اليوم؟', lang: 'ar' },
    });
    assert.equal(whoOut.statusCode, 200);
    assert.equal(whoOut.json().action?.type, 'show_absences');

    // Teacher should NOT receive principal-only mutation action when requesting manager actions
    const teaDenied = await app.inject({
      method: 'POST',
      url: '/api/searchsync/ask',
      headers: { cookie: teacherCookie },
      payload: { query: 'سجل غياب نورا محمد', lang: 'ar' },
    });
    assert.equal(teaDenied.statusCode, 200);
    assert.notEqual(teaDenied.json().action?.type, 'toggle_teacher_absence');
  } finally {
    await app.close();
  }
});

/**
 * Sandbox-only interactive 3D campus blueprint (compiled directly from `SANDBOX_CAMPUS_SAR`),
 * teacher wing isolation, locked lead teachers, and daily attendance seeder.
 */
const { layoutPayloadSchema } = require('./campus-layout-schema.cjs');
const { day, id } = require('./db.cjs');
const { SANDBOX_CAMPUS_SAR } = require('./sandbox-campus-sar.cjs');
const { sarToLayout } = require('./sar-codec.cjs');

/** Compile `SANDBOX_CAMPUS_SAR` via SAR engine and populate the isolated sandbox database. */
function seedSandboxCampus(db) {
  const existing = db
    .prepare("SELECT 1 FROM campus_layouts WHERE school_id='school-demo' AND status='published'")
    .get();
  if (existing) return;

  const layout = layoutPayloadSchema.parse(sarToLayout(SANDBOX_CAMPUS_SAR));
  const today = day('Asia/Amman', new Date());

  db.transaction(() => {
    db.prepare(
      "INSERT OR REPLACE INTO campus_layouts(school_id,status,version,payload_json,sar_source,updated_by) VALUES('school-demo','published',1,?,?,'admin-demo')",
    ).run(JSON.stringify(layout), SANDBOX_CAMPUS_SAR);

    db.prepare("INSERT OR IGNORE INTO teacher_wings(school_id,teacher_id,wing) VALUES('school-demo','teacher-demo','west-main')").run();
    db.prepare("INSERT OR IGNORE INTO teacher_wings(school_id,teacher_id,wing) VALUES('school-demo','teacher-sibling','east')").run();
    db.prepare("UPDATE classes SET lead_teacher_id='teacher-demo' WHERE school_id='school-demo' AND name='8A'").run();
    db.prepare("UPDATE classes SET lead_teacher_id='teacher-sibling' WHERE school_id='school-demo' AND name='6B'").run();

    for (const [sid, status] of [
      ['alex', 'present'],
      ['demo-student-1', 'present'],
      ['demo-student-2', 'present'],
      ['demo-student-3', 'absent'],
      ['jamie', 'present'],
      ['demo-student-5', 'late'],
    ]) {
      db.prepare(
        "INSERT OR IGNORE INTO daily_attendance(id,school_id,student_id,date,status,label,recorded_by) VALUES(?,'school-demo',?,?,?,'حضور يومي','admin-demo')",
      ).run(id(), sid, today, status);
    }
  })();
}

module.exports = { seedSandboxCampus };

/**
 * SearchSync dual-pane Inspector Preview: renders live student profile & 1-tap attendance,
 * teacher card & wing/absence controls, 3D room live stats, AI responses, and absence reports.
 */
import { useRef } from 'react';
import { Building2, Compass, GraduationCap, Play, Sparkles, UserCheck, UserRound, UserX } from 'lucide-react';
import type { Language } from '../i18n';
import { resolveClassLeadTeacher } from '../spatial/leadTeacher';
import { useGsapStagger } from '../spatial/editor/editorMotion';
import type { ResolvedSpatialRoom } from '../spatial/roomCatalog';
import { getRoomLiveSnapshot } from '../spatial/RoomCalloutLayer';
import { tr } from '../translations';
import { isManagerRole, type State } from '../types';
import type { SearchResultItem, SearchSyncAction } from './searchSyncNlu';

export interface SearchSyncCallbacks {
  onSelectRoom: (room: ResolvedSpatialRoom) => void;
  onSelectStudent: (studentId: string, room: ResolvedSpatialRoom | null) => void;
  onSelectTeacher: (teacherId: string, room: ResolvedSpatialRoom | null) => void;
  onExecuteAction: (action: SearchSyncAction) => Promise<void> | void;
  mutate: (url: string, body: unknown, success?: string) => Promise<boolean>;
}

interface SearchSyncPreviewProps {
  selected: SearchResultItem | null;
  aiReply: { source: string; model: string | null; reply: string; action?: SearchSyncAction } | null;
  aiLoading: boolean;
  showAbsencesMode: boolean;
  data: State;
  lang: Language;
  callbacks: SearchSyncCallbacks;
  onClose: () => void;
}

/** Right-side live inspector card inside the SearchSync Command Palette. */
export function SearchSyncPreview({
  selected,
  aiReply,
  aiLoading,
  showAbsencesMode,
  data,
  lang,
  callbacks,
  onClose,
}: SearchSyncPreviewProps) {
  const ar = lang === 'ar';
  const manager = isManagerRole(data.user.role);
  const cardRef = useRef<HTMLDivElement>(null);

  useGsapStagger(cardRef, '.sp-ss-preview-card, .sp-ss-ai-card', [selected?.id, aiReply?.reply, showAbsencesMode], {
    y: 8,
    stagger: 0.04,
    duration: 0.22,
  });

  const absentStudents = data.students.filter((s) => s.today_status === 'absent');
  const absentTeachers = data.teachers.filter((t) => t.isAbsent);

  return (
    <div ref={cardRef} className="sp-ss-preview">
      {(aiLoading || aiReply) && (
        <div className="sp-ss-ai-card">
          <strong>
            <Sparkles size={13} />
            <span>
              {aiLoading
                ? ar ? 'جارٍ الفهم وتنفيذ الطلب…' : 'Understanding request…'
                : aiReply?.model
                  ? `SearchSync AI · ${aiReply.model}`
                  : 'SearchSync Micro-LLM'}
            </span>
          </strong>
          {!aiLoading && aiReply && (
            <>
              <p>{aiReply.reply}</p>
              {aiReply.action && (
                <button
                  type="button"
                  className="sp-btn-primary"
                  onClick={() => {
                    void callbacks.onExecuteAction(aiReply.action!);
                    if (aiReply.action!.type !== 'show_absences') onClose();
                  }}
                >
                  <Play size={13} />
                  <span>{ar ? 'تنفيذ الأمر الآن' : 'Execute Action'}</span>
                </button>
              )}
            </>
          )}
        </div>
      )}

      {(showAbsencesMode || (selected?.kind === 'action' && selected.action.type === 'show_absences')) && (
        <div className="sp-ss-preview-card">
          <div className="sp-po-card-head">
            <strong>{ar ? 'ملخص الغيابات اليوم' : "Today's Absence Summary"}</strong>
            <span className="sp-status-tag is-absent">
              {absentStudents.length + absentTeachers.length}
            </span>
          </div>
          <small className="sp-small-copy">
            {ar
              ? `الطلبة الغائبون (${absentStudents.length}) · المعلمون الغائبون (${absentTeachers.length})`
              : `Absent students (${absentStudents.length}) · Absent teachers (${absentTeachers.length})`}
          </small>
          {absentTeachers.map((t) => (
            <button
              key={t.id}
              type="button"
              className="sp-info-row"
              onClick={() => { callbacks.onSelectTeacher(t.id, null); onClose(); }}
            >
              <div><strong>{t.name}</strong><small>{ar ? 'معلم غائب' : 'Absent teacher'}</small></div>
              <GraduationCap size={14} className="is-emerald" />
            </button>
          ))}
          {absentStudents.slice(0, 6).map((s) => (
            <button
              key={s.id}
              type="button"
              className="sp-info-row"
              onClick={() => { callbacks.onSelectStudent(s.id, null); onClose(); }}
            >
              <div><strong>{s.name}</strong><small>{s.section}</small></div>
              <UserRound size={14} className="is-blue" />
            </button>
          ))}
        </div>
      )}

      {selected?.kind === 'student' && (
        <div className="sp-ss-preview-card">
          <div className="sp-po-teacher-id">
            <span className="sp-mini-avatar">{selected.student.initials || selected.student.name.slice(0, 2)}</span>
            <div>
              <strong>{selected.title}</strong>
              <small>{selected.subtitle}</small>
            </div>
          </div>

          <div className="sp-att-group">
            {(['present', 'absent', 'late', 'excused'] as const).map((status) => (
              <button
                key={status}
                type="button"
                className={`sp-att-btn is-${status} ${selected.student.today_status === status ? 'is-active' : ''}`}
                onClick={() => void callbacks.mutate('/attendance/quick', { studentId: selected.student.id, status }, 'Attendance recorded')}
              >
                {tr(status)}
              </button>
            ))}
          </div>

          <div className="sp-row-2">
            <button
              type="button"
              className="sp-btn-primary"
              onClick={() => { callbacks.onSelectStudent(selected.student.id, selected.room); onClose(); }}
            >
              <UserRound size={14} />
              <span>{ar ? 'فتح ملف الطالب' : 'Open Profile'}</span>
            </button>
            {selected.room && (
              <button
                type="button"
                className="sp-btn-soft"
                onClick={() => { callbacks.onSelectRoom(selected.room!); onClose(); }}
              >
                <Compass size={14} />
                <span>{ar ? 'انتقال للصف' : 'Fly to Class'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {selected?.kind === 'teacher' && (
        <div className="sp-ss-preview-card">
          <div className="sp-po-teacher-id">
            <span className="sp-mini-avatar">{selected.teacher.name.slice(0, 2)}</span>
            <div>
              <strong>{selected.teacher.name}</strong>
              <small>{selected.teacher.email}</small>
            </div>
          </div>
          <div className="sp-po-badges">
            {selected.teacher.homeroomSection && (
              <span className="sp-po-badge is-emerald">{ar ? `مربي: ${selected.teacher.homeroomSection}` : `Lead: ${selected.teacher.homeroomSection}`}</span>
            )}
            {selected.teacher.subjects.map((sub) => <span key={sub} className="sp-po-badge">{sub}</span>)}
            {selected.teacher.classes.map((cls) => <span key={cls} className="sp-po-badge is-blue">{cls}</span>)}
          </div>

          {manager && (
            <button
              type="button"
              className={`sp-po-absent-btn ${selected.teacher.isAbsent ? 'is-absent' : ''}`}
              onClick={() =>
                void callbacks.mutate(
                  '/schedule/teacher-absence',
                  { teacherId: selected.teacher.id, isAbsent: !selected.teacher.isAbsent },
                  selected.teacher.isAbsent ? (ar ? 'تم تسجيل المعلم حاضراً' : 'Marked present') : (ar ? 'تم تسجيل غياب المعلم' : 'Marked absent'),
                )
              }
            >
              {selected.teacher.isAbsent ? <UserX size={13} /> : <UserCheck size={13} />}
              <span>{selected.teacher.isAbsent ? (ar ? 'غائب اليوم · اضغط للإعادة' : 'Absent Today') : (ar ? 'حاضر على رأس عمله' : 'Present Today')}</span>
            </button>
          )}

          <div className="sp-row-2">
            <button
              type="button"
              className="sp-btn-primary"
              onClick={() => { callbacks.onSelectTeacher(selected.teacher.id, selected.room); onClose(); }}
            >
              <GraduationCap size={14} />
              <span>{ar ? 'فتح ملف المعلم' : 'Teacher Profile'}</span>
            </button>
            {selected.room && (
              <button
                type="button"
                className="sp-btn-soft"
                onClick={() => { callbacks.onSelectRoom(selected.room!); onClose(); }}
              >
                <Compass size={14} />
                <span>{ar ? 'انتقال للقاعة' : 'Fly to Room'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {selected?.kind === 'room' && (() => {
        const snap = getRoomLiveSnapshot(selected.room, data);
        const lead = resolveClassLeadTeacher(data, selected.room.className);
        return (
          <div className="sp-ss-preview-card">
            <div className="sp-po-teacher-id">
              <span className="sp-mini-avatar"><Building2 size={14} /></span>
              <div>
                <strong>{selected.room.label}</strong>
                <small>{selected.room.className || (ar ? `طابق ${selected.room.floor}` : `Floor ${selected.room.floor}`)}</small>
              </div>
            </div>
            {lead && <span className="sp-po-badge is-emerald">{ar ? `مربي الصف: ${lead.name}` : `Lead: ${lead.name}`}</span>}
            {snap.activeLesson && <small className="sp-small-copy">{ar ? 'الآن:' : 'Now:'} {snap.activeLesson.subject} · {snap.activeLesson.teacher}</small>}
            {snap.totalStudents > 0 && (
              <div className="sp-stats-pills">
                <span className="is-green">{ar ? `حاضر ${snap.presentCount}` : `Present ${snap.presentCount}`}</span>
                <span className="is-coral">{ar ? `غائب ${snap.absentCount}` : `Absent ${snap.absentCount}`}</span>
                <span>{ar ? `الكل ${snap.totalStudents}` : `Total ${snap.totalStudents}`}</span>
              </div>
            )}
            <button
              type="button"
              className="sp-btn-primary"
              onClick={() => { callbacks.onSelectRoom(selected.room); onClose(); }}
            >
              <Compass size={14} />
              <span>{ar ? 'فتح القاعة والانتقال 3D' : 'Open & Fly 3D'}</span>
            </button>
          </div>
        );
      })()}

      {selected?.kind === 'action' && selected.action.type !== 'show_absences' && (
        <div className="sp-ss-preview-card">
          <div className="sp-po-teacher-id">
            <span className="sp-mini-avatar"><Sparkles size={14} /></span>
            <div>
              <strong>{selected.title}</strong>
              <small>{selected.subtitle}</small>
            </div>
          </div>
          <button
            type="button"
            className="sp-btn-primary"
            onClick={() => { void callbacks.onExecuteAction(selected.action); onClose(); }}
          >
            <Play size={14} />
            <span>{ar ? 'تنفيذ الوظيفة الآن' : 'Execute Function'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

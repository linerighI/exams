/**
 * SearchSync — Morphing Windows/Apple Spotlight Command Palette with tiny local LLM intent routing,
 * dual-pane live Student/Teacher/Room inspector, GSAP morph transitions, and Ctrl+K shortcut.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { Building2, Cpu, GraduationCap, Search, Sparkles, UserRound, X } from 'lucide-react';
import { api } from '../api';
import type { Language } from '../i18n';
import type { ResolvedSpatialRoom, TeacherAccess } from '../spatial/roomCatalog';
import type { State } from '../types';
import { buildSearchSyncResults, runSearchSyncAction, type SearchResultItem, type SearchSyncAction } from './searchSyncNlu';
import { SearchSyncPreview, type SearchSyncCallbacks } from './SearchSyncPreview';

export interface SearchSyncActions {
  onOpenSchedule: () => void;
  onToggleEditor: () => void;
  onToggleRoofs: () => void;
  onToggleLang: () => void;
  onOpenCompanion: () => void;
  onSelectTeacher: (teacherId: string, room: ResolvedSpatialRoom | null) => void;
  mutate: (url: string, body: unknown, success?: string) => Promise<boolean>;
}

interface SpotlightSearchProps {
  data: State;
  rooms: ResolvedSpatialRoom[];
  access: TeacherAccess;
  lang: Language;
  onSelectRoom: (room: ResolvedSpatialRoom) => void;
  onSelectStudent: (studentId: string, room: ResolvedSpatialRoom | null) => void;
  actions: SearchSyncActions;
}

type CategoryFilter = 'all' | 'action' | 'student' | 'teacher' | 'room';

/** Morphing SearchSync trigger pill & intelligent dual-pane command overlay. */
export function SpotlightSearch({
  data,
  rooms,
  access,
  lang,
  onSelectRoom,
  onSelectStudent,
  actions,
}: SpotlightSearchProps) {
  const ar = lang === 'ar';
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showAbsences, setShowAbsences] = useState(false);
  const [aiEngine, setAiEngine] = useState<{ engine: string; model: string | null }>({ engine: 'micro-nlu', model: null });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReply, setAiReply] = useState<{ source: string; model: string | null; reply: string; action?: SearchSyncAction } | null>(null);

  const modalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 40);
    api<{ engine: string; model: string | null }>('/searchsync/status')
      .then(setAiEngine)
      .catch(() => {});
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !modalRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        modalRef.current,
        { opacity: 0, y: -22, scaleX: 0.62, scaleY: 0.72, borderRadius: 42 },
        { opacity: 1, y: 0, scaleX: 1, scaleY: 1, borderRadius: 24, duration: 0.34, ease: 'back.out(1.25)' },
      );
    });
    return () => ctx.revert();
  }, [open]);

  const allowedRooms = useMemo(
    () => rooms.filter((r) => !access.restricted || access.allowedSlots.has(r.slotId)),
    [rooms, access],
  );

  const allItems = useMemo(
    () => buildSearchSyncResults(query, data, allowedRooms, access, lang),
    [query, data, allowedRooms, access, lang],
  );

  const filteredItems = useMemo(
    () => (filter === 'all' ? allItems : allItems.filter((i) => i.kind === filter)).slice(0, 28),
    [allItems, filter],
  );

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, filter]);

  useLayoutEffect(() => {
    if (!open || !listRef.current) return;
    const els = listRef.current.querySelectorAll('.sp-ss-item');
    if (!els.length) return;
    gsap.fromTo(els, { opacity: 0, x: ar ? 10 : -10 }, { opacity: 1, x: 0, stagger: 0.015, duration: 0.2, ease: 'power2.out', overwrite: 'auto' });
  }, [open, filter, query, ar]);

  const selectedItem: SearchResultItem | null = filteredItems[selectedIdx] || filteredItems[0] || null;

  const executeAction = (act: SearchSyncAction) =>
    runSearchSyncAction(act, {
      data, allowedRooms, ar, ...actions, onSelectRoom, onSelectStudent,
      onShowAbsences: () => setShowAbsences(true),
    });

  const askTinyLlm = async () => {
    const q = query.trim();
    if (!q || aiLoading) return;
    setAiLoading(true);
    try {
      const res = await api<{ source: string; model: string | null; reply: string; action?: SearchSyncAction }>('/searchsync/ask', { query: q, lang });
      setAiReply(res);
      if (res.action?.type === 'show_absences') setShowAbsences(true);
    } catch {
      setAiReply(null);
    } finally {
      setAiLoading(false);
    }
  };

  const handleActivateItem = (item: SearchResultItem) => {
    if (item.kind === 'action') {
      void executeAction(item.action);
      if (item.action.type !== 'show_absences') setOpen(false);
    } else if (item.kind === 'student') {
      onSelectStudent(item.student.id, item.room);
      setOpen(false);
    } else if (item.kind === 'teacher') {
      actions.onSelectTeacher(item.teacher.id, item.room);
      setOpen(false);
    } else {
      onSelectRoom(item.room);
      setOpen(false);
    }
  };

  const callbacks: SearchSyncCallbacks = {
    onSelectRoom,
    onSelectStudent,
    onSelectTeacher: actions.onSelectTeacher,
    onExecuteAction: executeAction,
    mutate: actions.mutate,
  };

  return (
    <>
      <button type="button" className="sp-searchsync-trigger" onClick={() => setOpen(true)}>
        <Sparkles size={14} className="is-blue" />
        <strong>SearchSync</strong>
        <span>{ar ? 'بحث وأوامر ذكية…' : 'AI Search & Run…'}</span>
        <kbd className="sp-searchsync-kbd">Ctrl K</kbd>
      </button>

      {open && createPortal(
        <div className="sp-ss-backdrop" onClick={() => setOpen(false)}>
          <div ref={modalRef} className="sp-ss-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sp-ss-input-bar">
              <Search size={18} className="is-blue" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => { setQuery(e.target.value); setShowAbsences(false); }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIdx((i) => Math.min(filteredItems.length - 1, i + 1)); }
                  else if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIdx((i) => Math.max(0, i - 1)); }
                  else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (selectedItem) handleActivateItem(selectedItem);
                    else void askTinyLlm();
                  }
                }}
                placeholder={ar ? 'اكتب أمراً مثل "غيب المعلم سارة" أو ابحث عن طالب، معلم، قاعة…' : 'Type a command ("mark Emma absent") or search student, teacher, room…'}
              />
              {query.trim() && (
                <button type="button" className="sp-ss-ai-btn" onClick={() => void askTinyLlm()}>
                  <Sparkles size={13} />
                  <span>{ar ? 'اسأل AI' : 'Ask AI'}</span>
                </button>
              )}
              <button type="button" className="sp-icon-btn" onClick={() => setOpen(false)} aria-label="Close">
                <X size={15} />
              </button>
            </div>

            <div className="sp-ss-filters">
              {([
                { id: 'all', ar: 'الكل', en: 'All' },
                { id: 'action', ar: 'أوامر ذكية', en: 'Functions' },
                { id: 'student', ar: 'الطلبة', en: 'Students' },
                { id: 'teacher', ar: 'المعلمون', en: 'Teachers' },
                { id: 'room', ar: 'القاعات 3D', en: 'Rooms' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`sp-ss-filter-pill ${filter === tab.id ? 'is-active' : ''}`}
                  onClick={() => setFilter(tab.id)}
                >
                  {ar ? tab.ar : tab.en}
                </button>
              ))}
              <span className="sp-ss-engine-tag">
                <Cpu size={11} style={{ verticalAlign: -1, marginInlineEnd: 4 }} />
                {aiEngine.model ? `LLM: ${aiEngine.model}` : 'Micro-NLU Ready'}
              </span>
            </div>

            <div className="sp-ss-body">
              <div ref={listRef} className="sp-ss-list">
                {filteredItems.length === 0 ? (
                  <p className="sp-empty-note">{ar ? 'اضغط "اسأل AI" لتحليل سؤالك بمساعد SearchSync.' : 'Click Ask AI to run natural language lookup.'}</p>
                ) : (
                  filteredItems.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`sp-ss-item ${idx === selectedIdx ? 'is-selected' : ''}`}
                      onMouseEnter={() => setSelectedIdx(idx)}
                      onClick={() => { setSelectedIdx(idx); handleActivateItem(item); }}
                    >
                      <span className={`sp-ss-item-icon is-${item.kind}`}>
                        {item.kind === 'student' ? <UserRound size={15} />
                          : item.kind === 'teacher' ? <GraduationCap size={15} />
                          : item.kind === 'action' ? <Sparkles size={15} />
                          : <Building2 size={15} />}
                      </span>
                      <div className="sp-ss-item-text">
                        <strong>{item.title}</strong>
                        <small>{item.subtitle}</small>
                      </div>
                      {item.kind === 'action' && <span className="sp-ss-badge">{item.badge}</span>}
                    </button>
                  ))
                )}
              </div>

              <SearchSyncPreview
                selected={selectedItem}
                aiReply={aiReply}
                aiLoading={aiLoading}
                showAbsencesMode={showAbsences}
                data={data}
                lang={lang}
                callbacks={callbacks}
                onClose={() => setOpen(false)}
              />
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

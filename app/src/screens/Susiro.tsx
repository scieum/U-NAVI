import { Artwork } from '../components/Artwork';
import { Fragment, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { ButtonOutline, ButtonPrimary } from '../components/Buttons';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { ScreenActions } from '../components/ScreenActions';
import { SegmentedControl } from '../components/SegmentedControl';
import { studentDb, useStudent } from '../store/studentDb';
import { SendToTeacher } from '../components/SendToTeacher';
import { UniversityLogo } from '../components/UniversityLogo';
import { BrandLogo } from '../components/BrandLogo';
import { boardWarnings, csatStates, examKinds, isExempt, LIMIT, newBoard, SCENARIO_NAMES, type Board, type BoardSlot, type CardWarning } from '../domain/board';
import type { ApplicationPlan, CounselTask } from '../domain/planner';
import { boardChecks, dayText, examSchedule, overlapSlots, planStatus, stepLines } from '../domain/susiroSummary';
import type { CardTask } from '../domain/classroom';
import { judgeUniversity } from '../domain/results';
import { dataAsOf } from '../data/catalog';
import { isSampleMode, useSampleMode } from '../data/sample/mode';
import { addInterestToBoard, useDoelgakResults } from '../data/doelgakLink';
import type { Interest } from '../domain/interests';
import { loadSusiIndex, loadSusiRows } from '../data/susiResults';
import { collectedUniversityCandidates } from '../domain/universityIdentity';
import { interestRows, unitKey, yearCut } from '../domain/interestRows';
import { loadAdmissionPlans } from '../data/admissionPlans';
import type { AdmissionPlan, PlanProgram } from '../domain/admissionPlans';
import { fiveToNineFor } from '../domain/results';
import { gradeCut } from '../domain/universityResultPlot';
import type { ResultRow } from '../domain/resultReview';
import '../styles/susiro.css';

/** .jnavi counsel_card payload. 판정은 검수된 판정이 생기기 전까지 null(NEVER-1). */
export const counselCard = (board: Board, apps: readonly ApplicationPlan[], tasks: readonly CounselTask[] = []) => {
  const app = (s: BoardSlot) => { const a = apps.find(x => x.id === s.application_id)!; return { university: a.university, program: a.program, department: a.department, year: a.year, exam_kind: s.exam_kind, exam_date: s.exam_date, csat: s.csat, memo: s.memo }; };
  const name = (id: string) => apps.find(x => x.id === id)?.university ?? '지운 전형';
  const label = (id: string | null) => { const a = apps.find(x => x.id === id); return a ? `${a.university} ${a.department}`.trim() : ''; };
  return { scenario: board.name, slots: board.slots.map((s, i) => ({ priority: i + 1, ...app(s), judgment: null })), exempt: board.exempt.map(app),
    warnings: boardWarnings(board, name).map(w => ({ code: w.code, title: w.title, message: w.message })),
    // 상담 처방전(counsel-rx)의 할 일 · 다음 상담 질문: 아직 안 끝난 상담 질문 · 할 일만
    tasks: tasks.filter(t => !t.done).map((t): CardTask => ({ kind: t.kind, title: t.title, label: label(t.application_id), session_date: t.session_date, due_date: t.due_date })) };
};

const JUDGE = { 안정: ['judge-safe', '●'], 적정: ['judge-fit', '◐'], 소신: ['judge-reach', '▲'], 위험: ['judge-risk', '■'] } as const;
type Verdict = keyof typeof JUDGE | '경계';
const TYPES = ['교과', '종합', '논술'] as const;
const typeOf = (program: string) => TYPES.find(t => program.includes(t));
const byName = (a: Board, b: Board) => a.name.localeCompare(b.name, 'ko');
const DAYS = '일월화수목금토';
const examText = (s: BoardSlot, long: boolean) => {
  if (s.exam_kind === 'none') return '고사 없음';
  if (!s.exam_date) return `${s.exam_kind} 일정 미정`;
  const [, m, d] = s.exam_date.split('-');
  return `${s.exam_kind} ${m}.${d}${long ? `(${DAYS[new Date(`${s.exam_date}T00:00:00`).getDay()]})` : ''}`;
};
// 경고 요약 바(모바일) 한 줄: "면접 일정이 겹쳐요" → "면접 일정 겹침", "소신·위험 쪽으로 쏠렸어요" → "소신·위험 쏠림"
const shortTitle = (w: CardWarning) => w.title.replace('이 겹쳐요', ' 겹침').replace(' 쪽으로 쏠렸어요', ' 쏠림');
const PENDING = '판정 기준이 검수되면 소신·위험 쏠림도 함께 점검해요.';
const SCENARIO_HINT = '최대 5개 안을 만들 수 있어요. 복사한 안의 카드·메모·일정은 원래 안과 따로 수정돼요.';

/** PC(≥1024)는 왼쪽 요약 · 가운데 카드 2열 · 오른쪽 점검 · 일정 패널 3단, 모바일은 요약 카드 · 6칸 목록 · 고사 일정 · 경고 요약 바 · 시트예요.
 *  태블릿(600~1023, Figma susiro/768 1505:141384)은 모바일 흐름(경고 바 · 점검 카드 · 고사 일정 · 하단 버튼)에 PC 요소(새 안 · 안 관리 ▾ · PDF · 요약 2칸 · 카드 2열)를 섞어요. */
function useMedia(query: string) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const media = matchMedia(query), update = () => setOn(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return on;
}

function SheetHead({ title, sub, onClose }: { title: string; sub?: string; onClose: () => void }) {
  return <div className="susi-sheet__head"><div><h3 className="t-heading-4">{title}</h3>{sub && <p className="t-caption text-muted">{sub}</p>}</div>
    <button type="button" className="susi-sheet__close" aria-label={`${title} 닫기`} onClick={onClose}><Icon name="x" /></button></div>;
}

function Confirm({ title, body, action, error, busy, onCancel, onConfirm, cancel = '취소' }: { title: string; body: string; action: string; error?: string; busy: boolean; onCancel: () => void; onConfirm: () => void; cancel?: string }) {
  return <><h3 className="t-heading-4">{title}</h3><p>{body}</p>
    {error && <p role="alert" className="error-note">{error}</p>}
    <div className="susi-confirm-actions sheet-actions"><ButtonOutline disabled={busy} onClick={onCancel}>{cancel}</ButtonOutline><ButtonPrimary disabled={busy} onClick={onConfirm}>{action}</ButtonPrimary></div></>;
}

type Sheet = 'pick' | 'warnings' | 'reorder' | 'scenario' | null;

export function Susiro() {
  const state = useStudent();
  useSampleMode(); // 샘플 전형·판정 규칙이 켜고 끌 때 바뀌어요
  const desktop = useMedia('(min-width: 1024px)'), tablet = useMedia('(min-width: 600px) and (max-width: 1023px)'), wide = desktop || tablet;
  const [query, setQuery] = useSearchParams();
  // 아직 저장하지 않은 안(탭은 늘 A안 · B안 · C안부터 보여요). 처음 담을 때 그 이름으로 저장돼요.
  const [drafts] = useState(() => Object.fromEntries(SCENARIO_NAMES.map(n => [n, newBoard(n)])) as Record<string, Board>);
  const [boardId, setBoardId] = useState(''), [sheet, setSheet] = useState<Sheet>(null), [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState<{ boardId: string; slot: BoardSlot } | null>(null), [sharing, setSharing] = useState(false);
  const [deleting, setDeleting] = useState<Board | null>(null), [busy, setBusy] = useState(false), lock = useRef(false);
  const [error, setError] = useState(''), [message, setMessage] = useState(''), [focus, setFocus] = useState<string[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null), [dragId, setDragId] = useState<string | null>(null);
  // 요약지는 인쇄할 때만 그려요(화면 DOM에 같은 글이 두 번 생기지 않게). Ctrl+P도 beforeprint로 같은 요약지를 써요.
  const [printing, setPrinting] = useState(false);
  useEffect(() => { const on = () => flushSync(() => setPrinting(true)), off = () => setPrinting(false);
    window.addEventListener('beforeprint', on); window.addEventListener('afterprint', off);
    return () => { window.removeEventListener('beforeprint', on); window.removeEventListener('afterprint', off); }; }, []);
  useEffect(() => { if (!message) return; const t = window.setTimeout(() => setMessage(''), 3000); return () => window.clearTimeout(t); }, [message]);
  // 훅은 아래 조기 반환보다 먼저 불러요(관심 전형·될각 연계)
  const NONE = useMemo(() => [] as never[], []);
  const doelgak = useDoelgakResults(state?.data?.grades ?? NONE, state?.data?.attendance ?? NONE, state?.data?.interests ?? NONE);
  // PDF 리포트의 최근 3개년 입결(2026-12-08 사용자 요청): 인쇄는 동기라 지원 준비 대학의 수시 입결을 미리 읽어 둬요(관심 전형 비교와 같은 자료·매칭)
  const [results, setResults] = useState<Record<string, ResultRow[]>>({});
  const wanted = [...new Set((state?.data?.planning?.applications ?? []).map(a => a.university))].sort().join('|');
  useEffect(() => { if (!wanted) return; let live = true;
    loadSusiIndex().then(index => { const names = index.universities.map(e => e.university);
      for (const u of wanted.split('|')) Promise.all(index.universities.filter(e => collectedUniversityCandidates(u, names).includes(e.university)).map(e => loadSusiRows(e)))
        .then(all => { if (live) setResults(p => ({ ...p, [u]: all.flat() })); }).catch(() => { /* 입결을 못 읽으면 리포트에 '입결 자료 없음' */ }); }).catch(() => {});
    return () => { live = false; }; }, [wanted]);
  // 같은 리포트의 2028 시행계획 요약(2026-12-08 사용자 요청): 시행계획 자료(검수 전 참고)를 미리 읽어 둬요
  const [plans, setPlans] = useState<readonly AdmissionPlan[]>([]);
  useEffect(() => { if (!wanted) return; let live = true; loadAdmissionPlans().then(c => { if (live) setPlans(c.entries); }).catch(() => {}); return () => { live = false; }; }, [wanted]);
  if (!state) return <section className="student-screen susiro" data-slug="susiro"><p role="status" className="t-body-sm text-muted">기기에 저장된 기록을 읽고 있어요.</p></section>;
  if (!state.data) return <section className="student-screen susiro" data-slug="susiro">
    <div role="alert" className="susi-error"><Icon name="triangle-alert" size={20} /><p>기기에 저장된 기록을 읽지 못했어요. 브라우저 저장 권한을 확인해 주세요.</p></div>
    <ButtonOutline onClick={() => window.location.reload()}>다시 읽기</ButtonOutline>
    <p className="disclaimer-note"><Icon name="info" size={16} /><span>대학 공식 자료가 최종 기준이에요 · 6회 제외 기관은 과학기술원·사관학교·경찰대 목록으로 나눠요{isSampleMode() && ' · 샘플의 대학·숫자는 예시예요'}</span></p></section>;

  const data = state.data, apps = data.planning?.applications ?? [], boards = data.boards ?? [];
  const saved = [...boards].sort(byName);
  const missing = SCENARIO_NAMES.filter(n => !saved.some(b => b.name === n)).slice(0, Math.max(0, 3 - saved.length));
  const tabs = [...saved, ...missing.map(n => drafts[n])].sort(byName);
  const board = tabs.find(b => b.id === boardId) ?? tabs[0];
  const draft = !boards.includes(board), full = boards.length >= SCENARIO_NAMES.length;
  const app = (id: string) => apps.find(a => a.id === id);
  const name = (id: string) => app(id)?.university ?? '지운 전형';
  // 될각과 같은 조건(같은 대학·모집단위의 교과 전형 입결)일 때만 판정해요. 그 밖은 판정 준비 중(NEVER-1).
  const judgment = (id: string) => { const a = app(id); return a ? judgeUniversity(data.grades, a.university, undefined, a.department || undefined) : null; };
  const judged = new Map([...board.slots, ...board.exempt].map(s => [s.application_id, judgment(s.application_id)]));
  // 2026-11-30 사용자 요청: 관심 전형·될각 연계 — 칸마다 될각과 같은 참고 비교, 담기에 관심 전형도
  const interests = data.interests ?? [];
  const sameAs = (i: Interest, a: { university: string; program: string; department?: string }) => i.university === a.university && i.program === a.program && (i.department ?? '') === (a.department ?? '');
  const interestOf = (id: string) => { const a = app(id); return a ? interests.find(i => sameAs(i, a)) : undefined; };
  const verdict = (id: string): Verdict | null => { const j = judged.get(id); return j ? (j.v.boundary ? '경계' : j.v.label) : null; };
  const warnings = boardWarnings(board, name, id => judged.get(id)?.v.label ?? null);
  // PC 시안 기본 상태(1440): 첫 경고가 선택돼 관련 칸·경고에 1px 잉크 테두리. 경고를 누르거나 칸을 비우면 그 선택을 따라요.
  const focused = focus ?? (desktop ? warnings[0]?.slots ?? [] : []);
  const filled = board.slots.length + board.exempt.length > 0;
  const allJudged = board.slots.length > 0 && board.slots.every(s => judged.get(s.application_id));
  const typeCount = (t: string) => board.slots.filter(s => typeOf(app(s.application_id)?.program ?? '') === t).length;
  const others = board.slots.length - TYPES.reduce((n, t) => n + typeCount(t), 0);
  const dist: [Verdict, number][] = (['안정', '적정', '소신', '위험', '경계'] as Verdict[]).map(v => [v, board.slots.filter(s => verdict(s.application_id) === v).length] as [Verdict, number]).filter(([v, n]) => v !== '경계' || n > 0);

  const requested = app(query.get('plan') ?? '');
  const alreadyAdded = !!requested && [...board.slots, ...board.exempt].some(slot => slot.application_id === requested.id);
  const clearRequest = () => { const next = new URLSearchParams(query); next.delete('plan'); setQuery(next, { replace: true }); };
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(''); setMessage('');
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : '저장하지 못했어요. 다시 시도해 주세요.'); }
    finally { lock.current = false; setBusy(false); }
  };
  const select = (id: string) => { setBoardId(id); setFocus(null); setPicked(null); setError(''); setMessage(''); };
  const openPick = () => { setError(''); setSheet('pick'); };
  const add = (a: ApplicationPlan) => run(async () => {
    const next = await studentDb.changeBoard(board.id, { kind: 'add', application_id: a.id }, draft && board.name);
    setBoardId(next.id); setSheet(null); setMessage(`${next.name}에 카드를 담았어요.`);
  });
  const addScenario = (copy = false) => { setMenu(false); setSheet(null); void run(async () => {
    const next = await studentDb.createScenario(copy ? board.id : undefined);
    select(next.id); setMessage(copy ? `${board.name}을 ${next.name}으로 복사했어요.` : `${next.name}을 만들었어요.`);
  }); };
  const askDelete = () => { setMenu(false); setSheet(null); setError(''); setDeleting(board); };
  const reorder = (ids: string[]) => run(async () => { await studentDb.changeBoard(board.id, { kind: 'order', ids }); setSheet(null); });
  const moveTo = (id: string, to: number) => { const ids = board.slots.map(s => s.application_id).filter(x => x !== id); ids.splice(to, 0, id); void reorder(ids); };
  const move = (id: string, delta: -1 | 1) => void run(async () => { await studentDb.changeBoard(board.id, { kind: 'move', application_id: id, delta }); });
  const exportPdf = () => {
    const old = document.title;
    document.title = `수시로-${board.name}-${printDay(new Date())}`; // 'PDF로 저장' 기본 파일 이름
    try { window.print(); } finally { document.title = old; }
    setMessage(`${board.name} 요약을 인쇄 창으로 보냈어요. 'PDF로 저장'을 고르면 파일로 남아요.`);
  };
  const pickedBoard = board, pickable = apps.filter(a => ![...pickedBoard.slots, ...pickedBoard.exempt].some(s => s.application_id === a.id));
  // 지원 준비에 아직 없는 관심 전형(하트) — 고르면 지원 준비에 등록하고 이 안에 담아요
  const interestPickable = interests.filter(i => !apps.some(a => sameAs(i, a)));
  const addInterest = (i: Interest) => run(async () => {
    const next = await addInterestToBoard(i, board.id, draft && board.name);
    setBoardId(next.id); setSheet(null); setMessage(`${next.name}에 카드를 담았어요.`);
  });
  const anyOpen = !!sheet || !!editing || !!deleting || sharing;

  const now = new Date();
  const status = (id: string) => { const a = app(id); return a ? planStatus(a, now) : null; };
  const checks = boardChecks(board, app, now), clash = overlapSlots(board), schedule = examSchedule(board, now);
  const refLabel = (id: string) => { const r = doelgak.get(interestOf(id)?.id ?? '')?.assessment; return !verdict(id) && r?.status === 'ready' && r.label && r.label in JUDGE ? r.label as keyof typeof JUDGE : null; };
  const judgedN = board.slots.filter(s => verdict(s.application_id)).length, refs = board.slots.map(s => refLabel(s.application_id)).filter(Boolean) as (keyof typeof JUDGE)[];
  const pendingN = board.slots.length - judgedN - refs.length;
  const balance = warnings.find(w => w.code === 'R-CARD-003');

  const badge = (v: Verdict, compact = false) => <span className={`judge-badge ${v === '경계' ? 'judge-edge' : JUDGE[v][0]}${compact ? ' judge-badge--compact' : ''}`}>{v !== '경계' && <span aria-hidden="true">{JUDGE[v][1]}</span>}<span>{v}</span></span>;
  const judgeBadge = (id: string) => { const v = verdict(id);
    // 검수된 판정이 없으면 될각의 과거 입결 참고 판정을 '될각 참고'로 보여 줘요(쏠림 점검에는 쓰지 않아요)
    const ref = !v ? doelgak.get(interestOf(id)?.id ?? '')?.assessment : undefined;
    if (ref?.status === 'ready') return ref.label ? <span className={`judge-badge ${JUDGE[ref.label as keyof typeof JUDGE]?.[0] ?? ''}`}><span aria-hidden="true">{JUDGE[ref.label as keyof typeof JUDGE]?.[1]}</span><span>될각 참고 {ref.label}</span></span>
      : <span className="data-status-badge">될각 교과 위치 참고</span>;
    return !v ? <span className="data-status-badge judge-pending">판정 준비 중</span> : badge(v); };
  const mark = (label?: string) => <span className="susi-mark" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>▲</span>;
  const bar = (n: number, of: number) => <span className="score-bar" aria-hidden="true"><span style={{ width: `${of ? (n / of) * 100 : 0}%` }} /></span>;
  const openSlot = (s: BoardSlot) => { if (busy) return; setError(''); setEditing({ boardId: board.id, slot: s }); };

  const slotView = (s: BoardSlot, rank: number | null, index = -1) => { const a = app(s.application_id), title = a?.university ?? '지운 전형', st = status(s.application_id);
    const program = a ? [a.program, a.department].filter(Boolean).join(' · ') : '목록에서 지운 전형이에요. 이 칸을 비워 주세요.';
    const cls = ['susi-card', rank === null && 'susi-card--exempt', focused.includes(s.application_id) && 'susi-card--focus', picked === s.application_id && 'susi-card--picked', dragId === s.application_id && 'susi-card--dragging'].filter(Boolean).join(' ');
    const drag = desktop && rank !== null ? { draggable: !busy, onDragStart: (e: DragEvent) => { setDragId(s.application_id); e.dataTransfer.effectAllowed = 'move'; },
      onDragOver: (e: DragEvent) => e.preventDefault(), onDrop: (e: DragEvent) => { e.preventDefault(); if (dragId && dragId !== s.application_id) moveTo(dragId, index); setDragId(null); }, onDragEnd: () => setDragId(null) } : {};
    return <li key={s.application_id} className={cls} {...drag}><div className="susi-slot">
      <button type="button" className="susi-slot__open" disabled={busy} aria-label={`${rank ? `${rank}순위` : '6회 제외'} ${title} 상세`} onClick={() => openSlot(s)}>
        {rank !== null ? <span className="susi-slot__rank num">{rank}</span> : <span className="data-status-badge susi-slot__exempt">6회 제외</span>}
        <UniversityLogo university={a?.university} />
        <span className="susi-slot__info"><strong>{title}</strong><span className="susi-slot__program">{program}</span></span>
        <span className="susi-slot__badges">{a && judgeBadge(s.application_id)}</span>
      </button>
      {rank !== null && <button type="button" className="susi-slot__grip" disabled={busy} aria-pressed={desktop ? picked === s.application_id : undefined}
        aria-label={desktop ? `${rank}순위 ${title} 순서 옮기기` : `${rank}순위 ${title} 순서 변경`} onClick={() => desktop ? setPicked(picked === s.application_id ? null : s.application_id) : setSheet('reorder')}
        onKeyDown={e => { if (!desktop || picked !== s.application_id) return;
          const delta = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : 0;
          if (delta) { e.preventDefault(); if (index + delta >= 0 && index + delta < board.slots.length) move(s.application_id, delta); }
          if (e.key === 'Escape') setPicked(null); }}><Icon name="grip-vertical" /></button>}</div>
      {/* 카드 키-값 줄: 고사 · 최저 / 마감 / 자격 / 준비 — 체크리스트 값은 보기만(고치기는 체크리스트에서) */}
      <div className="susi-kv" onClick={() => openSlot(s)}>
        <p className="susi-kv__exam">{clash.has(s.application_id) && mark('같은 날 고사 있음')}<span className="data-status-badge num">{examText(s, true)}</span><span className="data-status-badge">{csatStates[s.csat]}</span></p>
        {st && <><p className="susi-kv__row"><span>마감</span><span className={st.deadlineStrong ? 'is-strong num' : 'num'}>{st.deadline}</span></p>
          <p className="susi-kv__row"><span>자격</span><span className={st.eligibilityStrong ? 'is-strong' : undefined}>{st.eligibility}</span></p>
          {st.empty ? <Link className="button-pill-soft susi-kv__add" to={`/application-checklist?plan=${s.application_id}`} onClick={e => e.stopPropagation()}>체크리스트에서 항목 추가 ›</Link>
            : <div className="susi-prep-bar"><p><span>준비</span><span className="num">완료 {st.done} / {st.total}</span></p>{bar(st.done, st.total)}</div>}</>}
        {s.memo && <p className="susi-kv__memo">{s.memo}</p>}
      </div></li>; };

  const callouts = (after?: () => void) => warnings.map(w => <button key={w.code + w.title} type="button" className={`warning-callout${w.slots.length && w.slots.every(id => focused.includes(id)) ? ' warning-callout--selected' : ''}`}
    onClick={() => { setFocus(w.slots); after?.(); }}><Icon name="triangle-alert" size={20} /><span><strong>{w.title}</strong><span>{w.message}</span></span></button>);
  const noWarning = <p className="t-body-sm text-muted">{!filled ? '카드를 담으면 점검해요.' : allJudged ? '고사 일정 겹침과 쏠림이 없어요' : '고사 일정 겹침이 없어요'}</p>;
  const disclaimer = <p className="disclaimer-note"><Icon name="info" size={16} /><span>대학 공식 자료가 최종 기준이에요 · 6회 제외 기관은 과학기술원·사관학교·경찰대 목록으로 나눠요{isSampleMode() && ' · 샘플의 대학·숫자는 예시예요'}</span></p>;
  const Send = query.has('plan') && requested ? ButtonOutline : ButtonPrimary; // 지원 준비 카드가 있는 동안은 그 카드 버튼이 주요 버튼
  const send = <>{!filled && <p className="t-caption text-muted">1장 이상 담아야 보낼 수 있어요</p>}<Send disabled={busy || !filled} onClick={() => setSharing(true)}>상담카드 보내기</Send></>;
  const scenarioTabs = <SegmentedControl label="시나리오" value={board.id} onChange={select} options={tabs.map(b => ({ value: b.id, label: b.name }))} />;

  // 요약: hero(n/6장) · 전형 유형 · 판정 분포(판정 / 될각 참고 / 판정 준비 따로 셈) · 점검 행
  const hero = <div className="stat-tile susi-hero"><span>{board.name} · 6회 제한</span><strong className="num">{board.slots.length}/{LIMIT}장</strong><span className="num">6회 제외 {board.exempt.length}장 · 빈 칸 {LIMIT - board.slots.length}칸</span></div>;
  const types: [string, number][] = [...TYPES.map(t => [t, typeCount(t)] as [string, number]), ['기타', others]];
  const typesView = <section className="susi-types" aria-label="전형 유형"><h4>전형 유형</h4><ul>{types.map(([t, n]) => wide
    ? <li key={t}><span>{t}</span>{bar(n, LIMIT)}<strong className="num">{n}장</strong></li>
    : <li key={t}><p><span>{t}</span><strong className="num">{n}</strong></p>{bar(n, LIMIT)}</li>)}</ul></section>;
  const tally = `판정 ${judgedN}장 · 될각 참고 ${refs.length}장 · 판정 준비 ${pendingN}장`;
  const refCount = (['안정', '적정', '소신', '위험'] as const).map(v => [v, refs.filter(r => r === v).length] as const).filter(([, n]) => n);
  const distView = wide ? <section className="susi-dist" aria-label="판정 분포"><h4>판정 분포</h4>
    {filled ? <><ul>{dist.map(([v, n]) => <li key={v}>{badge(v)}<strong className="num">{n}</strong></li>)}</ul>
      <ul className="susi-dist__more"><li><span>될각 참고</span><strong className="num">{refs.length}장</strong></li><li><span className="data-status-badge">판정 준비 중</span><strong className="num">{pendingN}장</strong></li></ul>
      {refs.length > 0 && <p className="t-caption text-muted">될각 참고는 과거 입결과 비교한 참고 판정이라 쏠림 점검에 넣지 않아요.</p>}</>
      : <p className="t-caption text-muted">카드를 담으면 판정 분포를 보여 줘요</p>}</section>
    : <section className="susi-dist" aria-label="판정 분포"><h4>판정 분포</h4>
      {filled ? <>{judgedN > 0 && <ul>{dist.map(([v, n]) => <li key={v}>{badge(v, true)}<strong className="num">{n}</strong></li>)}</ul>}
        {refCount.length > 0 && <ul><li><span>될각 참고</span></li>{refCount.map(([v, n]) => <li key={v}>{badge(v, true)}<strong className="num">{n}</strong></li>)}</ul>}
        <p className="num">{tally}</p></> : <p>카드를 담으면 판정 분포를 보여 줘요</p>}</section>;
  const checkRow = (label: string, value: string, opts: { mark?: boolean; to?: string; onClick?: () => void } = {}) => {
    const body = <><span className="susi-check__label">{label}</span><span className="susi-check__value">{opts.mark && mark()}<span className="num">{value.split(' · ').map((part, i, all) => <Fragment key={i}>{i > 0 && ' '}<span className="susi-check__part">{part}{i < all.length - 1 && ' ·'}</span></Fragment>)}</span></span>{opts.to && <Icon name="chevron-right" size={24} />}</>;
    return <li key={label}>{opts.to ? <Link className="susi-check susi-check--link" to={opts.to} aria-label={`${label} ${value} 보기`}>{body}</Link>
      : opts.onClick ? <button type="button" className="susi-check" onClick={opts.onClick}>{body}</button> : <div className="susi-check">{body}</div>}</li>; };
  const checksView = filled ? <ul className="susi-checks" aria-label="조합 점검 목록">
    {checkRow('고사 일정', `겹침 ${checks.overlap}번 · 일정 미정 ${checks.undated}장`, { mark: checks.overlap > 0, onClick: () => document.getElementById('susi-schedule')?.scrollIntoView({ block: 'start' }) })}
    {checkRow('수능 최저', `최저 있음 ${checks.csatHas}장 · 확인 필요 ${checks.csatCheck}장`)}
    {checkRow('원서·서류 마감', `기한 지남 ${checks.late}건 · 오늘 마감 ${checks.today}건 · 7일 안 ${checks.week}건${checks.noItems ? ` · 항목 없는 전형 ${checks.noItems}장` : ''}`, { to: '/application-checklist' })}
    {checkRow('지원 자격', `미충족 기록 ${checks.unmet}장 · 확인 필요 ${checks.unknown}장`, { to: '/eligibility-check' })}
    {checkRow('소신·위험 쏠림', !allJudged ? '판정 기준 검수 전이라 점검하지 않아요' : balance ? shortTitle(balance) : '쏠림 경고 없음', { mark: !!balance })}
  </ul> : <p className="t-body-sm text-muted">카드를 담으면 점검해요.</p>;
  const scheduleView = <section className="susi-schedule" id="susi-schedule" aria-labelledby="susi-schedule-title">
    <div className="susi-schedule__head"><h3 id="susi-schedule-title">고사 일정</h3><p>{board.name}에 적은 면접 · 논술 · 실기 날짜예요</p></div>
    {schedule.length ? <ul>{schedule.map(r => <li key={r.date ?? 'none'}><p className="susi-day__date"><strong className="num">{r.date ? dayText(r.date) : `일정 미정 ${r.items.length}장`}</strong>{r.past && <span>지난 날짜</span>}</p>
      <p className="susi-day__items">{r.items.map(x => <span key={x.slot.application_id} className="num">{x.rank ?? '6회 제외'} {name(x.slot.application_id)} {x.slot.exam_kind}</span>)}
        {r.overlap > 0 && <span className="susi-day__clash">{mark()}<span className="num">같은 날 {r.overlap}곳</span></span>}
        {!r.date && <span className="susi-day__hint">대학 발표 후 칸 상세에서 날짜를 넣어 주세요</span>}</p></li>)}</ul>
      : <p className="t-body-sm text-muted">{board.name}에 적은 고사 일정이 없어요</p>}
    <Link className="susi-schedule__link" to="/calendar">입시 일정에서 보기 ›</Link></section>;
  const fromPlan = query.has('plan') && <section className="filter-panel susi-from-plan" aria-label="지원 준비에서 가져온 전형">{requested ? <><h3 className="t-heading-3">{requested.university} · {requested.department || '모집단위 미입력'}</h3><p>{requested.year}학년도 · {requested.program}</p><p className="t-caption text-muted">아래에서 담을 안을 선택한 뒤 추가해 주세요. 학년도·전형·학과를 그대로 연결해요.</p><div className="toolbar"><ButtonPrimary disabled={busy || alreadyAdded} onClick={() => void run(async () => { const next = await studentDb.changeBoard(board.id, { kind: 'add', application_id: requested.id }, draft && board.name); setBoardId(next.id); setFocus([requested.id]); clearRequest(); setMessage(`${next.name}에 ${requested.department || requested.program}을 담았어요.`); })}>{alreadyAdded ? `${board.name}에 이미 담았어요` : `이 전형을 ${board.name}에 담기`}</ButtonPrimary><ButtonOutline disabled={busy} onClick={clearRequest}>나중에 담기</ButtonOutline></div></>
    : <><div role="alert" className="susi-error"><Icon name="triangle-alert" size={20} /><p>연결된 지원 준비 기록을 찾지 못했어요. 체크리스트에서 다시 선택해 주세요.</p></div><div className="toolbar"><Link to="/application-checklist">지원 준비 확인</Link><button type="button" className="button-pill-soft" onClick={clearRequest}>안내 닫기</button></div></>}</section>;
  const editingApp = editing ? app(editing.slot.application_id) : undefined;
  const prep = editingApp && (() => { const st = planStatus(editingApp, now), lines = stepLines(editingApp, now), unknown = editingApp.eligibility.filter(e => e.status === 'unknown').length;
    return <section className="susi-prep" aria-label="원서·서류 준비"><h4>원서·서류 준비</h4>
      {!st.empty && <div className="susi-prep-bar"><p><span>준비</span><span className="num">완료 {st.done} / {st.total}</span></p>{bar(st.done, st.total)}</div>}
      {lines.length > 0 && <ul>{lines.slice(0, 3).map(l => <li key={l.id} className="num">{l.title} · {l.status} · {l.due}</li>)}</ul>}
      {lines.length > 3 && <p className="t-caption text-muted">외 {lines.length - 3}개</p>}
      <p>자격 {st.eligibility}{unknown && st.eligibility !== '확인 필요' ? ` · 확인 필요 ${unknown}개` : st.eligibility === '확인 필요' ? ` ${unknown}개` : ''}</p>
      <div className="toolbar"><Link className="button-pill-soft" to={`/application-checklist?plan=${editingApp.id}`}>{st.empty ? '체크리스트에서 항목 추가 ›' : '체크리스트 열기 ›'}</Link><Link className="button-pill-soft" to={`/eligibility-check?plan=${editingApp.id}`}>자격 확인표 열기 ›</Link></div></section>; })();

  return <section className="student-screen susiro" data-slug="susiro" aria-label="수시로">
    <ScreenActions><span className="data-status-badge susi-asof">시행계획 기준 · {dataAsOf}</span></ScreenActions>
    {/* 태블릿 앱바 오른쪽 배지(시안 768). tablet은 마운트 뒤 effect로 켜져서 그때는 셸 앱바가 이미 그려져 있어요 */}
    {tablet && (slot => slot && createPortal(<span className="data-status-badge susi-asof-bar">시행계획 기준</span>, slot))(document.getElementById('appbar-actions'))}
    {!desktop && <div className="susi-check-bar">
      {warnings.length ? <button type="button" className="warning-callout susi-check-bar__button" onClick={() => setSheet('warnings')}><Icon name="triangle-alert" size={20} />
        <strong>경고 {warnings.length}개 · {shortTitle(warnings[0])}{warnings.length > 1 && ` 외 ${warnings.length - 1}개`}</strong><Icon name="chevron-down" size={20} /></button>
        : <button type="button" className="warning-callout warning-callout--neutral susi-check-bar__button" onClick={() => setSheet('warnings')}><Icon name="info" size={20} />
          <span><strong>조합 경고 0개</strong><span>{!filled ? '카드를 담으면 점검해요.' : allJudged ? '고사 일정 겹침과 쏠림이 없어요' : '고사 일정 겹침이 없어요'}</span></span></button>}
    </div>}

    <div className="susi-top">
      <fieldset className="susi-scenarios" disabled={busy}><legend className="sr-only">시나리오 관리</legend>{scenarioTabs}
        {wide && <button type="button" className="button-pill-soft" disabled={full} onClick={() => addScenario()}><Icon name="plus" size={20} />새 안</button>}
        {!wide && <button type="button" className="button-pill-soft" onClick={() => setSheet('scenario')}>안 관리</button>}</fieldset>
      {wide && <><div className="susi-menu"><button type="button" className="button-pill-soft" aria-expanded={menu} disabled={busy} onClick={() => setMenu(!menu)}>안 관리 ▾</button>
        {menu && <div className="susi-menu__list" onKeyDown={e => { if (e.key === 'Escape') setMenu(false); }}>
          <button type="button" disabled={full || draft} onClick={() => addScenario(true)}>현재 안 복사</button>
          <button type="button" disabled={draft} onClick={askDelete}>현재 안 삭제</button></div>}</div>
        <ButtonOutline disabled={!filled} onClick={exportPdf}><Icon name="download" size={20} />PDF로 내보내기</ButtonOutline></>}
    </div>
    {wide && (menu || full) && <p className="t-caption text-muted">{full ? '최대 5개 안을 만들 수 있어요. 사용하지 않는 안을 삭제한 뒤 다시 시도해 주세요.' : SCENARIO_HINT}</p>}
    {fromPlan}
    {error && !anyOpen && <p role="alert" className="error-note">{error}</p>}

    <div className="susi-columns">
      {desktop ? <div className="susi-summary">{hero}{typesView}{distView}</div>
        : tablet ? <><div className="susi-sum-row"><div className="susi-summary">{hero}{typesView}</div>{distView}</div>
          <section className="susi-sum" aria-label="조합 점검">{checksView}</section></>
        : <>{hero}<section className="susi-sum" aria-label="조합 요약">{typesView}{distView}{checksView}</section></>}
      <div className="susi-main">
        {!desktop && <div className="susi-cards-head"><h3>6장 순위</h3>
          <button type="button" className="button-pill-soft" disabled={busy || board.slots.length < 2} onClick={() => setSheet('reorder')}><Icon name="arrow-up-down" size={20} />순서 변경</button></div>}
        {!filled && <div className="empty-state susi-empty"><Artwork name="cards" size={108} /><h3 className="t-heading-4">아직 담은 대학이 없어요</h3>
          <p>원서·서류 체크리스트에 등록한 전형을 빈 칸에 담으면 여기에 6칸으로 모여요.</p><ButtonPrimary disabled={busy} onClick={openPick}>전형 담기</ButtonPrimary></div>}
        {picked && <p className="t-caption text-muted">Space로 놓고 방향키로 옮겨요.</p>}
        <ol className="susi-board">{board.slots.map((s, i) => slotView(s, i + 1, i))}
          {Array.from({ length: LIMIT - board.slots.length }, (_, i) => <li key={`empty-${i}`} className="susi-slot susi-slot--empty"><button type="button" disabled={busy} onClick={openPick}>+ 대학 담기</button></li>)}</ol>
        {/* 6장이 차면 6회 제외 전형만 담을 수 있어서, 담을 제외 전형이 있을 때만 보여요 */}
        {board.slots.length === LIMIT && pickable.some(a => isExempt(a.university)) && <ButtonOutline disabled={busy} onClick={openPick}>6회 제외 전형 담기</ButtonOutline>}
        {board.exempt.length > 0 && <div className="susi-exempt"><p className="t-caption text-muted">6회 제외 {board.exempt.length}장</p><ul className="susi-board susi-board--exempt">{board.exempt.map(s => slotView(s, null))}</ul></div>}
        {!desktop && scheduleView}
        {!desktop && disclaimer}
      </div>
    </div>
    {/* PC 오른쪽 점검 · 일정 패널은 화면 높이 전체에 고정돼 본문 흐름 밖(body)에 그려요 */}
    {desktop && createPortal(<aside className="susiro susi-panel" aria-label="조합 점검"><div className="susi-panel__body">
      <div className="susi-panel__head"><h3>조합 점검</h3><p>경고 {warnings.length}개</p></div>
      {warnings.length ? callouts() : noWarning}
      {checksView}
      {filled && !allJudged && <p className="t-caption text-muted">{PENDING}</p>}
      {scheduleView}</div>
      <div className="susi-panel__foot">{disclaimer}{send}</div>
    </aside>, document.body)}
    {!desktop && <div className="susi-send-bar">{send}</div>}

    {sheet === 'warnings' && <Modal label="조합 점검" onClose={() => setSheet(null)}><SheetHead title="조합 점검" sub={`경고 ${warnings.length}개`} onClose={() => setSheet(null)} />
      {warnings.length ? callouts(() => setSheet(null)) : noWarning}
      {filled && !allJudged && <p className="t-caption text-muted">{PENDING}</p>}
      {warnings.length > 0 && <p className="t-caption text-muted">경고를 누르면 관련 칸을 표시해요.</p>}</Modal>}
    {sheet === 'pick' && <Modal label="대학 담기" onClose={() => { if (!busy) setSheet(null); }}><SheetHead title="담을 전형 고르기" onClose={() => { if (!busy) setSheet(null); }} />
      {error && <p role="alert" className="error-note">{error}</p>}
      {pickedBoard.slots.length >= LIMIT && pickable.length > 0 && <p className="warning-callout warning-callout--neutral"><Artwork name="graduate" size={54} />6장을 모두 채웠어요. 6회 제외 전형만 추가할 수 있어요.</p>}
      {pickable.length > 0 && <ul className="susi-pick-list">{pickable.map(a => { const exempt = isExempt(a.university); return <li key={a.id}><button type="button" disabled={busy || (pickedBoard.slots.length >= LIMIT && !exempt)} className="susi-pick" aria-label={[a.university, `${a.year}학년도`, a.program, a.department].filter(Boolean).join(' · ')} onClick={() => void add(a)}>
        <span><strong>{a.university}</strong><span className="t-body-sm text-muted">{[`${a.year}학년도`, a.program, a.department].filter(Boolean).join(' · ')}</span></span>{exempt && <span className="data-status-badge">6회 제외</span>}</button></li>; })}</ul>}
      {interestPickable.length > 0 && <><h4 className="t-body-sm susi-pick-head">관심 전형</h4><ul className="susi-pick-list">{interestPickable.map(i => { const exempt = isExempt(i.university); return <li key={i.id}><button type="button" disabled={busy || (pickedBoard.slots.length >= LIMIT && !exempt)} className="susi-pick" aria-label={[i.university, i.program, i.department, '관심 전형'].filter(Boolean).join(' · ')} onClick={() => void addInterest(i)}>
        <span><strong>{i.university}</strong><span className="t-body-sm text-muted">{[i.program, i.department].filter(Boolean).join(' · ')} · 담으면 지원 준비에도 등록돼요</span></span>{exempt && <span className="data-status-badge">6회 제외</span>}</button></li>; })}</ul></>}
      {!apps.length && !interestPickable.length && <p>먼저 원서·서류 체크리스트에서 지원할 전형을 등록하거나, 수시 입결·전형계획에서 하트를 눌러 관심 전형을 담아 주세요.</p>}
      {apps.length > 0 && !pickable.length && !interestPickable.length && <p>등록한 전형을 모두 이 안에 담았어요.</p>}
      <div className="susi-confirm-actions susi-confirm-actions--row sheet-actions">{!busy && <Link className={apps.length ? 'button-outline' : 'button-primary'} to="/application-checklist">전형 등록하러 가기</Link>}<ButtonOutline disabled={busy} onClick={() => setSheet(null)}>닫기</ButtonOutline></div></Modal>}
    {sheet === 'reorder' && <ReorderSheet slots={board.slots} name={name} busy={busy} error={error} onClose={() => setSheet(null)} onApply={ids => void reorder(ids)} />}
    {sheet === 'scenario' && <Modal label="안 관리" onClose={() => setSheet(null)}><SheetHead title="안 관리" onClose={() => setSheet(null)} />
      <ul className="susi-actions">
        <li><button type="button" disabled={busy || full} onClick={() => addScenario()}>빈 새 안 만들기</button></li>
        <li><button type="button" disabled={busy || full || draft} onClick={() => addScenario(true)}>{board.name} 복사해서 새 안 만들기</button></li>
        <li><button type="button" disabled={busy || draft} onClick={askDelete}>{board.name} 삭제</button></li></ul>
      <p className="t-caption text-muted">{SCENARIO_HINT}</p></Modal>}
    {editing && <SlotEditor prep={prep} doelgak={(r => r?.status === 'ready' ? (r.label ? `될각 참고 ${r.label}` : '될각 교과 위치 참고') : r ? `될각: ${r.reason}` : '')(doelgak.get(interestOf(editing.slot.application_id)?.id ?? '')?.assessment)} slot={editing.slot} title={name(editing.slot.application_id)} program={(a => a ? [a.program, a.department].filter(Boolean).join(' · ') : '')(app(editing.slot.application_id))} busy={busy} error={error} onClose={() => { setError(''); setEditing(null); }}
      onSave={s => void run(async () => { await studentDb.changeBoard(editing.boardId, { kind: 'update', slot: s }); setEditing(null); setMessage('칸을 저장했어요.'); })}
      onClear={() => void run(async () => { await studentDb.changeBoard(editing.boardId, { kind: 'remove', application_id: editing.slot.application_id }); setEditing(null); setFocus([]); setMessage('칸을 비웠어요.'); })} />}
    {deleting && <Modal label="수시로 안 삭제 확인" onClose={() => { if (!busy) setDeleting(null); }}>
      <Confirm title={`${deleting.name}을 삭제할까요?`} body="이 안의 카드 배치·메모·일정을 지워요. 지원 준비 체크리스트, 관심 전형과 다른 안은 유지돼요." action="안 삭제" error={error} busy={busy}
        onCancel={() => setDeleting(null)} onConfirm={() => void run(async () => { await studentDb.deleteBoard(deleting.id); select(''); setDeleting(null); setMessage(`${deleting.name}을 삭제했어요.`); })} /></Modal>}
    {sharing && (card => <SendToTeacher title="상담카드" kind="counsel_card" payload={card} filename={`상담카드_${board.name}`} onClose={() => setSharing(false)} onDone={setMessage}>
      {shareNote(board.name, board.slots.length + board.exempt.length, card.tasks.length)}</SendToTeacher>)(counselCard(board, apps, data.planning?.tasks))}
    {message && <p role="status" className="toast">{message}</p>}
    {printing && filled && <PrintSummary board={board} mine={(c => c.min != null && c.max != null ? [c.min, c.max] as [number, number] : null)(fiveToNineFor(data.grades, '전 교과'))} printed={printDay(now)} types={types} warnings={warnings} schedule={schedule} name={name}
      dist={dist.filter(([, n]) => n)} refs={refs.length} pending={pendingN} badge={badge}
      checks={[
        ['고사 일정', `겹침 ${checks.overlap}번 · 일정 미정 ${checks.undated}장`, checks.overlap + checks.undated > 0],
        ['수능 최저', `최저 있음 ${checks.csatHas}장 · 확인 필요 ${checks.csatCheck}장`, checks.csatCheck > 0],
        ['원서·서류 마감', `기한 지남 ${checks.late}건 · 오늘 마감 ${checks.today}건 · 7일 안 ${checks.week}건${checks.noItems ? ` · 항목 없는 전형 ${checks.noItems}장` : ''}`, checks.late + checks.today + checks.week + checks.noItems > 0],
        ['지원 자격', `미충족 기록 ${checks.unmet}장 · 확인 필요 ${checks.unknown}장`, checks.unmet + checks.unknown > 0],
        ['소신·위험 쏠림', !allJudged ? '판정 기준 검수 전이라 점검하지 않아요' : balance ? shortTitle(balance) : '쏠림 경고 없음', !!balance]]}
      row={s => { const a = app(s.application_id), st = status(s.application_id);
        return { title: a?.university ?? '지운 전형', program: a ? [a.program, a.department].filter(Boolean).join(' · ') : '', judge: a ? judgeBadge(s.application_id) : null, exam: examText(s, true), csat: csatStates[s.csat],
          deadline: st?.deadline ?? '-', eligibility: st?.eligibility ?? '-', done: st && !st.empty ? [st.done, st.total] : null,
          plan: a ? planSummary(plans, a) : null,
          history: a ? recentYears(interestRows({ program: a.program, department: a.department }, results[a.university] ?? []).rows) : [] }; }} />}
  </section>;
}

const printDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
type PlanSummary = { year: number; quota: string; method: string; minimum: string; interview: string };
type PrintRow = { title: string; program: string; judge: ReactNode; exam: string; csat: string; deadline: string; eligibility: string; done: [number, number] | null; history: ResultRow[]; plan: PlanSummary | null };
const planKey = (s: string) => s.normalize('NFKC').replace(/\s|\(|\)|\[|\]|학생부|전형/g, '');
/** 지원 준비 전형에 맞는 시행계획 전형: 같은 대학에서 이름이 같거나, 한쪽이 다른 쪽을 품는 전형이 하나일 때만(애매하면 null). */
export function planSummary(plans: readonly AdmissionPlan[], a: Pick<ApplicationPlan, 'university' | 'program' | 'department'>): PlanSummary | null {
  const uni = planKey(a.university), key = planKey(a.program);
  const own = plans.filter(p => planKey(p.university) === uni).flatMap(p => p.programs.map(pr => [p, pr] as const)).filter(([, pr]) => pr.round === '수시');
  const exact = own.filter(([, pr]) => planKey(pr.name) === key);
  const near = own.filter(([, pr]) => planKey(pr.name).includes(key) || key.includes(planKey(pr.name)));
  const hit = exact.length === 1 ? exact[0] : !exact.length && near.length === 1 ? near[0] : undefined;
  if (!hit || !key) return null;
  const [plan, pr]: readonly [AdmissionPlan, PlanProgram] = hit;
  const unit = a.department.trim() ? pr.units?.find(([u]) => unitKey(u) === unitKey(a.department)) : undefined;
  return { year: plan.year, quota: unit ? `${a.department} ${typeof unit[1] === 'number' ? `${unit[1]}명` : unit[1]} · 전형 전체 ${pr.quota}` : `전형 전체 ${pr.quota}`,
    method: pr.method, minimum: pr.minimum, interview: pr.interview ?? '' };
}
/** 학년도마다 한 줄(같은 해 여러 줄이면 컷이 있는 줄 먼저), 최근 3개년. */
export const recentYears = (rows: readonly ResultRow[]) => [...new Set(rows.map(r => r.result_year))].sort().reverse().slice(0, 3)
  .map(y => { const same = rows.filter(r => r.result_year === y); return same.find(r => gradeCut(r) !== null || gradeCut(r, 'cut_50') !== null) ?? same[0]; });
const cell = (v: string, unit = '') => v.trim() ? (/^[\d.]+$/.test(v.trim()) ? `${v.trim()}${unit}` : v.trim()) : '-';

/** print-summary(design.md, 2026-12-08 승인 시안 print-report): 학부모·상담 공유용 A4 리포트.
 *  표지 · 한눈에 보기 · 내 위치 · 카드별 상세(이어서 흐름) · 점검·일정. 화면에서는 숨고 인쇄할 때만 그려요.
 *  학생 기기에는 이름·별칭을 저장하지 않아서(R-PRIV) 학생 칸은 손으로 적도록 비워 둬요. */
function PrintSummary({ mine, board, printed, types, checks, warnings, schedule, name, row, dist, refs, pending, badge }: { board: Board; printed: string; types: [string, number][];
  checks: [string, string, boolean][]; warnings: CardWarning[]; schedule: ReturnType<typeof examSchedule>; name: (id: string) => string; row: (s: BoardSlot) => PrintRow;
  dist: [Verdict, number][]; refs: number; pending: number; badge: (v: Verdict, compact?: boolean) => ReactNode; mine: [number, number] | null }) {
  const cards = [...board.slots.map((s, i) => [String(i + 1), s] as const), ...board.exempt.map(s => ['6회 제외', s] as const)];
  // 내 위치 비교: 9등급제 교과 입결의 최근 학년도 70% 컷(없으면 50%)과 내 5 to 9 환산 범위
  const marks = cards.map(([rank, s]) => { const r = row(s), nine = r.history.filter(h => h.grade_system.trim() === '9'), year = nine[0]?.result_year;
    return { rank, title: r.title, cut: year ? yearCut(nine, year) : null }; });
  const values = [...marks.flatMap(m => m.cut ? [m.cut.value] : []), ...(mine ?? [])];
  const lo = values.length ? Math.max(1, Math.floor(Math.min(...values) * 2) / 2 - .5) : 1, hi = values.length ? Math.min(9, Math.ceil(Math.max(...values) * 2) / 2 + .5) : 3;
  const at = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const ticks = Array.from({ length: Math.round((hi - lo) / .5) + 1 }, (_, i) => lo + i * .5);
  const memos = cards.filter(([, s]) => s.memo.trim());
  const typeLine = types.filter(([, n]) => n).map(([t, n]) => `${t} ${n}`).join(' · ');
  // 쪽 번호·꼬리말은 @page 여백 상자가 그려요(카드 길이가 달라도 빈 장이 생기지 않게 카드는 이어서 흘러요)
  const page = (key: string, body: ReactNode, cls = '') => <section key={key} className={`susi-page${cls}`}>{body}</section>;
  const head = (no: number, title: string, sub?: string) => <h3 className="susi-print__h"><span className="num">{no}</span>{title}{sub && <small>{sub}</small>}</h3>;
  const line = (s: BoardSlot, rank: string) => { const r = row(s);
    return <tr key={s.application_id}><td className="num">{rank}</td><td><strong>{r.title}</strong>{r.program && <span>{r.program}</span>}</td><td>{r.judge}</td>
      <td className="num">{r.exam}<span>{r.csat}</span></td><td className="num">{r.deadline}</td><td>{r.eligibility}</td><td className="num">{r.done ? `${r.done[0]} / ${r.done[1]}` : '항목 없음'}</td></tr>; };
  const card = ([rank, s]: readonly [string, BoardSlot]) => { const r = row(s);
    return <article key={s.application_id} className="susi-pcard">
      <header><span className={rank === '6회 제외' ? 'susi-pcard__rank susi-pcard__rank--exempt' : 'susi-pcard__rank num'}>{rank}</span><UniversityLogo university={r.title} />
        <div><strong>{r.title}</strong>{r.program && <span>{r.program}</span>}</div>{r.judge}</header>
      <dl><div><dt>고사 · 수능최저</dt><dd className="num">{r.exam}<br />{r.csat}</dd></div><div><dt>마감</dt><dd className="num">{r.deadline}</dd></div><div><dt>자격</dt><dd>{r.eligibility}</dd></div></dl>
      <div className="susi-pcard__prep"><p><span>준비 진행</span><strong className="num">{r.done ? `완료 ${r.done[0]} / ${r.done[1]}` : '체크리스트 항목 없음'}</strong></p>
        <span className="susi-pcard__bar"><span style={{ width: `${r.done && r.done[1] ? (r.done[0] / r.done[1]) * 100 : 0}%` }} /></span></div>
      {r.plan ? <dl className="susi-pcard__plan"><div><dt>{r.plan.year} 시행계획 모집</dt><dd>{r.plan.quota}</dd></div><div><dt>전형 방법</dt><dd>{r.plan.method}</dd></div>
        <div><dt>수능최저</dt><dd>{r.plan.minimum}</dd></div>{r.plan.interview && <div><dt>면접</dt><dd>{r.plan.interview}</dd></div>}</dl>
        : <p className="susi-pcard__plan susi-pcard__plan--none">2028 시행계획에서 이 전형을 찾지 못했어요. 대학 모집요강에서 확인해 주세요.</p>}
      <div className="susi-pcard__hist"><p>최근 3개년 입결 <small>대학 공개 자료{r.history[0]?.metric.trim() && ` · 컷 기준 ${r.history[0].metric.trim()}`}</small></p>{r.history.length ? <table><thead><tr><th>학년도</th><th>모집</th><th>경쟁률</th><th>충원</th><th>50% 컷</th><th>70% 컷</th></tr></thead>
        <tbody>{r.history.map(h => <tr key={h.result_year} className="num"><td>{h.result_year}</td><td>{cell(h.quota, '명')}</td><td>{cell(h.competition_rate, ' : 1')}</td><td>{cell(h.fill_count, '명')}</td><td>{cell(h.cut_50)}</td><td>{cell(h.cut_70)}</td></tr>)}</tbody></table>
        : <span>이 전형·학과의 공개 입결 자료가 아직 없어요.</span>}</div>
      <p className="susi-pcard__memo"><span>상담 메모</span>{s.memo.trim() || '칸에 적은 메모가 없어요.'}</p></article>; };
  const tiles = [...dist.map(([v, n]) => [v, n] as const), ...(refs ? [['될각 참고', refs] as const] : []), ...(pending ? [['판정 준비 중', pending] as const] : [])];
  const cls = (v: string) => v === '경계' ? 'judge-edge' : v in JUDGE ? JUDGE[v as keyof typeof JUDGE][0] : 'judge-none';
  return <article className="print-summary susi-print" aria-hidden="true">
    {page('cover', <><BrandLogo /><div className="susi-cover">
      <p className="susi-cover__eyebrow">학부모 · 상담 공유용</p><h1>수시로 {board.name} 리포트</h1>
      <p>수시 6장의 순서와 판정, 준비 상태, 고사 일정을 한 번에 정리했어요.</p>
      <dl className="susi-cover__info"><div><dt>학생</dt><dd className="susi-print__blank" /></div><div><dt>출력일</dt><dd className="num">{printed}</dd></div>
        <div><dt>데이터 기준</dt><dd className="num">시행계획 {dataAsOf}</dd></div>
        <div><dt>담은 카드</dt><dd className="num">6회 제한 {board.slots.length}/{LIMIT}장 · 6회 제외 {board.exempt.length}장{typeLine && ` · ${typeLine}`}</dd></div></dl></div>
      <div className="susi-toc"><h2>이 리포트에 담긴 것</h2><ul>
        <li><strong>한눈에 보기</strong><span>6회 요약 · 판정 분포 · 6장 목록</span></li>
        <li><strong>내 위치 비교</strong><span>내 교과 환산 범위 · 카드별 최근 입결 컷</span></li>
        <li><strong>카드별 상세</strong><span>순위별 판정 · 시행계획 · 3개년 입결 · 준비 · 메모</span></li>
        <li><strong>점검 · 일정</strong><span>조합 점검 · 경고 · 고사 일정 · 상담 메모</span></li></ul></div></>, ' susi-page--cover')}
    {page('overview', <><h2>한눈에 보기</h2>
      {head(1, '6회 요약')}<div className="susi-p-sum"><p><strong className="num">{board.slots.length}/{LIMIT}장</strong><span className="num">6회 제외 {board.exempt.length}장 · 빈 칸 {LIMIT - board.slots.length}칸</span></p>
        <ul>{types.map(([t, n]) => <li key={t}><span>{t}</span><strong className="num">{n}장</strong></li>)}</ul></div>
      {head(2, '판정 분포', `${board.slots.length}장 기준`)}
      <div className="susi-p-dist">{tiles.map(([v, n]) => <span key={v} className={`susi-p-dist__seg ${cls(v)}`} style={{ flexGrow: n }}><span aria-hidden="true">{v in JUDGE ? JUDGE[v as keyof typeof JUDGE][1] : ''}</span>{v} {n}</span>)}</div>
      <ul className="susi-p-legend">{(['안정', '적정', '소신', '위험', '경계'] as Verdict[]).map(v => <li key={v}>{badge(v, true)}<span className="num">{dist.find(([d]) => d === v)?.[1] ?? 0}장</span></li>)}</ul>
      {head(3, '6장 목록')}
      <table><thead><tr><th>순위</th><th>대학 · 전형</th><th>판정</th><th>고사 · 수능최저</th><th>마감</th><th>자격</th><th>준비</th></tr></thead>
        <tbody>{board.slots.map((s, i) => line(s, String(i + 1)))}
          {Array.from({ length: LIMIT - board.slots.length }, (_, i) => <tr key={`empty-${i}`}><td className="num">{board.slots.length + i + 1}</td><td colSpan={6}>빈 칸</td></tr>)}
          {board.exempt.map(s => line(s, '6회 제외'))}</tbody></table></>)}
    {page('position', <><h2>내 위치 비교</h2>
      {head(4, '내 교과 위치와 최근 입결 컷', '9등급 기준 · 왼쪽일수록 높은 등급')}
      <p className="susi-print__sub">{mine ? `내 교과 5 to 9 환산 약 ${mine[0].toFixed(2)}~${mine[1].toFixed(2)}등급(전 교과, 추정 범위)` : '내신 성적을 입력하면 내 환산 범위를 함께 보여 줘요.'} · 컷은 각 카드 전형의 최근 학년도 공개 입결이에요.</p>
      <div className="susi-pos"><div className="susi-pos__axis">{ticks.map(t => <span key={t} className="num" style={{ left: at(t) }}>{Number.isInteger(t) ? t : ''}</span>)}</div>
        {marks.map(m => <div key={m.rank + m.title} className="susi-pos__row"><span className="susi-pos__label"><strong className="num">{m.rank}</strong>{m.title}</span>
          <span className="susi-pos__track">{mine && <span className="susi-pos__mine" style={{ left: at(mine[0]), width: `calc(${at(mine[1])} - ${at(mine[0])})` }} />}
            {m.cut && <span className="susi-pos__cut" style={{ left: at(m.cut.value) }} />}</span>
          <span className="susi-pos__value num">{m.cut ? `${m.cut.row.result_year} ${m.cut.cut === 'cut_70' ? '70%' : '50%'} ${m.cut.value.toFixed(2)}` : '9등급 교과 컷 없음'}</span></div>)}</div>
      <ul className="susi-pos__legend"><li><span className="susi-pos__mine" />내 환산 범위</li><li><span className="susi-pos__cut" />입결 컷</li></ul>
      <p className="susi-p-box">환산 범위와 컷은 비교 참고용 추정이에요. 컷보다 왼쪽(높은 등급)에 있어도 결과를 뜻하지 않아요. 대학 공식 자료가 최종 기준이에요.</p></>)}
    {page('cards', <><h2>카드별 상세</h2><div className="susi-pcards">{cards.map(card)}</div></>, ' susi-page--flow')}
    {page('checks', <><div className="susi-keep"><h2>점검 · 일정</h2><p className="susi-print__sub">수시로 {board.name} · 조합 점검 경고 {warnings.length}개</p>
      {head(5, '조합 점검')}<ul className="susi-p-checks">{checks.map(([label, value, warn]) => <li key={label}>
        <span className={warn ? 'susi-p-checks__mark is-warn' : 'susi-p-checks__mark'} aria-hidden="true">{warn ? '▲' : <Icon name="check" size={14} />}</span><strong>{label}</strong><span className="num">{value}</span></li>)}</ul></div>
      {head(6, '경고', `${warnings.length}개`)}
      {warnings.length ? warnings.map(w => <div key={w.code + w.title} className="warning-callout"><Icon name="triangle-alert" size={20} /><span><strong>{w.title}</strong><span>{w.message}</span></span></div>) : <p className="susi-p-box">조합 경고가 없어요.</p>}
      {head(7, '고사 일정', `${board.name}에 적은 면접 · 논술 · 실기 날짜`)}
      {schedule.length ? <ul className="susi-p-days">{schedule.map(r => <li key={r.date ?? 'none'} className={r.date ? undefined : 'is-undated'}>
        <p><strong className="num">{r.date ? dayText(r.date) : '일정 미정'}</strong>{r.past && <span>지난 날짜</span>}</p>
        <p className="num">{r.items.map(x => `${x.rank ?? '6회 제외'} ${name(x.slot.application_id)} ${x.slot.exam_kind}`).join(' · ')}
          {r.overlap > 0 && <span className="susi-p-days__clash">▲ 같은 날 {r.overlap}곳</span>}</p></li>)}</ul> : <p className="susi-p-box">{board.name}에 적은 고사 일정이 없어요.</p>}
      {head(8, '상담 메모')}
      {memos.length ? <ul className="susi-p-box susi-p-memos">{memos.map(([rank, s]) => <li key={s.application_id}><strong className="num">{rank} {name(s.application_id)}</strong> {s.memo}</li>)}</ul> : <p className="susi-p-box">칸에 적은 메모가 없어요.</p>}
      <p className="disclaimer-note"><Icon name="info" size={14} /><span>판정 표시 ● 안정 · ◐ 적정 · ▲ 소신 · ■ 위험 · 경계는 점선 상자 · 대학 공식 자료가 최종 기준이에요 · 6회 제외 기관은 과학기술원·사관학교·경찰대 목록으로 나눠요{isSampleMode() && ' · 샘플의 대학·숫자는 예시예요'}</span></p></>, ' susi-page--last')}
  </article>;
}

/** 상담카드 보내기 안내문(counsel-rx 02-spec A5): 안 끝난 할 일 · 질문이 있으면 그 수와 고치는 곳을 같이 알려요. */
export function shareNote(name: string, cards: number, tasks: number) {
  return tasks ? <><p>{name}의 {cards}장과 순위·메모, 아직 안 끝난 할 일 · 질문 {tasks}개를 상담카드 파일(.jnavi)로 저장해요. 파일을 담임 선생님께 전달해 주세요. 파일에는 내 성적이 들어가지 않아요.</p>
    <p className="t-caption text-muted">할 일 · 질문은 상담 질문·할 일에서 고치거나 지울 수 있어요.</p></>
    : <p>{name}의 {cards}장과 순위·메모를 상담카드 파일(.jnavi)로 저장해요. 파일을 담임 선생님께 전달해 주세요. 파일에는 내 성적이 들어가지 않아요.</p>;
}

function ReorderSheet({ slots, name, busy, error, onClose, onApply }: { slots: BoardSlot[]; name: (id: string) => string; busy: boolean; error: string; onClose: () => void; onApply: (ids: string[]) => void }) {
  const [ids, setIds] = useState(() => slots.map(s => s.application_id)), [moved, setMoved] = useState<string | null>(null);
  const shift = (i: number, d: -1 | 1) => { const next = [...ids]; [next[i], next[i + d]] = [next[i + d], next[i]]; setIds(next); setMoved(next[i + d]); };
  const changed = ids.some((id, i) => id !== slots[i]?.application_id);
  return <Modal label="순서 변경" onClose={() => { if (!busy) onClose(); }}><SheetHead title="순서 변경" onClose={onClose} />
    <p className="t-caption text-muted">화살표로 순서를 옮겨요.</p>
    {error && <p role="alert" className="error-note">{error}</p>}
    <ol className="susi-reorder">{ids.map((id, i) => <li key={id} className={moved === id ? 'is-moved' : undefined}><span className="num">{i + 1}</span><strong>{name(id)}</strong>
      <button type="button" className="button-outline" aria-label={`${i + 1}순위 위로`} disabled={busy || i === 0} onClick={() => shift(i, -1)}>↑</button>
      <button type="button" className="button-outline" aria-label={`${i + 1}순위 아래로`} disabled={busy || i === ids.length - 1} onClick={() => shift(i, 1)}>↓</button>
      <Icon name="grip-vertical" /></li>)}</ol>
    <div className="susi-confirm-actions susi-confirm-actions--row susi-confirm-actions--grow sheet-actions"><ButtonOutline disabled={busy} onClick={onClose}>취소</ButtonOutline><ButtonPrimary disabled={busy} onClick={() => changed ? onApply(ids) : onClose()}>적용하기</ButtonPrimary></div></Modal>;
}

function SlotEditor({ slot, title, program, doelgak, prep, busy, error, onSave, onClear, onClose }: { slot: BoardSlot; title: string; program: string; doelgak: string; prep?: ReactNode; busy: boolean; error: string; onSave: (s: BoardSlot) => void; onClear: () => void; onClose: () => void }) {
  const [draft, setDraft] = useState(slot), [confirm, setConfirm] = useState<'clear' | 'leave' | null>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(slot);
  const close = () => { if (busy) return; if (dirty) setConfirm('leave'); else onClose(); };
  let body: ReactNode;
  if (confirm === 'clear') body = <Confirm title={`${title} 칸을 비울까요?`} body="순위·고사 일정·메모가 함께 지워져요. 원서·서류 체크리스트의 전형은 그대로예요." action="칸 비우기" error={error} busy={busy} onCancel={() => setConfirm(null)} onConfirm={onClear} />;
  else if (confirm === 'leave') body = <Confirm title="고친 내용을 저장하지 않고 닫을까요?" body="메모와 고사 일정이 고치기 전으로 돌아가요." action="저장하지 않고 닫기" cancel="계속 고치기" busy={busy} onCancel={() => setConfirm(null)} onConfirm={onClose} />;
  else body = <><SheetHead title={title} sub={program} onClose={close} />
    {error && <p role="alert" className="error-note">{error}</p>}
    {doelgak && <p className="t-body-sm susi-editor__doelgak">{doelgak} <Link className="t-link" to="/doelgak">될각에서 자세히 보기 ›</Link></p>}
    {prep}
    <fieldset className="form-grid susi-editor" disabled={busy}><legend className="sr-only">카드 정보</legend>
      <label>고사<select value={draft.exam_kind} onChange={e => setDraft({ ...draft, exam_kind: e.target.value as BoardSlot['exam_kind'], exam_date: e.target.value === 'none' ? null : draft.exam_date })}>
        {Object.entries(examKinds).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      {draft.exam_kind !== 'none' && <label>고사일<input type="date" value={draft.exam_date ?? ''} onChange={e => setDraft({ ...draft, exam_date: e.target.value || null })} /></label>}
      <label>수능최저<select value={draft.csat} onChange={e => setDraft({ ...draft, csat: e.target.value as BoardSlot['csat'] })}>
        {Object.entries(csatStates).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label>메모<textarea maxLength={200} rows={4} value={draft.memo} onChange={e => setDraft({ ...draft, memo: e.target.value })} /></label>
      <p className="t-caption text-muted num">{draft.memo.length}/200</p>
    </fieldset>
    <div className="susi-confirm-actions susi-confirm-actions--row susi-editor__actions sheet-actions"><ButtonOutline disabled={busy} onClick={() => setConfirm('clear')}>이 칸 비우기</ButtonOutline><ButtonOutline disabled={busy} onClick={close}>취소</ButtonOutline><ButtonPrimary disabled={busy} onClick={() => onSave(draft)}>{busy ? '저장 중' : '저장'}</ButtonPrimary></div></>;
  return <Modal label={`${title} 칸 상세`} onClose={close}>{body}</Modal>;
}

import { LoadingStatus } from '../components/LoadingStatus';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { ButtonPrimary } from '../components/Buttons';
import { Icon } from '../components/Icon';
import { MockCuts, PickList, PickPop } from '../components/MockCuts';
import { Modal } from '../components/Modal';
import { ScreenActions } from '../components/ScreenActions';
import { SendToTeacher } from '../components/SendToTeacher';
import { UniversityLogo } from '../components/UniversityLogo';
import { dataAsOf } from '../data/catalog';
import { cutTableFor, defaultExam, mockExams } from '../data/mock-exams';
import { sampleMinimums, sampleScreenMocks, type MinimumCriterion } from '../data/sample/mockScore';
import { isSampleMode, useSampleMode } from '../data/sample/mode';
import { AREAS, OPTIONAL_AREAS, areasFor, pendingTables, readGrade, readProviders, reviewedAt, reviewedTables, spanText, tableKinds, validRaw, type Area, type CutTable, type GradeRead, type MockScore as Mock } from '../domain/mock';
import { CORE, examsByRecent, gradesForMinimum, judgeMinimum, minimumSum, type Core, type Verdict } from '../domain/minimum';
import type { MockGrades } from '../domain/scoreImport';
import { passesReview } from '../engine/types';
import { studentDb, useStudent } from '../store/studentDb';
import { currentBoard } from '../store/currentBoard';
import '../styles/mock-score.css';

/* 모의고사(가채점) — work/mock-score/02-spec.md(2026-12-08 개편) · Figma 346:140444(mock-score/390 346:140445 · mock-score/1440 346:140564 + 상태 54장).
   예상 등급 · 표준점수 · 백분위는 검수된(또는 샘플 모드의 sample 표식) 업체 표에서 내 원점수 행을 읽은 업체 간 범위예요(계산 · 보간 없음, NEVER-1).
   수능 최저는 검수된 기준만 판정하고, 교사 입력 · 미검수 기준은 "준비 중"으로 개수만 보여요. 판정 = 색 + 아이콘 + 이름. */

const LEAD = '원점수를 넣으면 업체 분석표로 등급 범위를 보고, 수능 최저 충족 현황을 보여 줘요.';
const SHORT: Record<Core, string> = { 국어: '국', 수학: '수', 영어: '영', 탐구: '탐' };
const MARK: Partial<Record<Verdict, string>> = { 충족: '●', 근접: '▲', 미충족: '✕' };
const BADGE: Record<Verdict, string> = { 충족: 'safe', 근접: 'fit', 미충족: 'risk', '자료 부족': 'none', '판정 불가': 'none' };

function useMedia(query: string) {
  const [desktop, setDesktop] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const media = matchMedia(query), update = () => setDesktop(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return desktop;
}

// ── 한국어 조사 · 목록
const final = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 !== 0; };
const josa = (w: string, yes: string, no: string) => w + (final(w) ? yes : no);
const list = (xs: string[]) => xs.length === 2 ? `${josa(xs[0], '과', '와')} ${xs[1]}` : xs.join('·');
const subj = (xs: string[]) => josa(list(xs), '이', '가');

// ── 수능 최저 카드
type Card = { no: number; university: string; department: string; source: MinimumCriterion | null; judged: ReturnType<typeof judgeMinimum> | null; sum: number | null; line: string };
const coreOrder = (c: MinimumCriterion['criterion']) => [...(c.required ? [c.required] : []), ...CORE.filter(a => c.areas.includes(a) && a !== c.required)];
function lower(g: MockGrades, a: Core): MockGrades {
  const grades = { ...g.grades };
  for (const k of a === '탐구' ? ['탐구1', '탐구2'] : [a]) if (typeof grades[k] === 'number') grades[k] = Math.max(1, grades[k]! - 1);
  return { ...g, grades };
}
function cardLine(v: Verdict, g: MockGrades | null, m: MinimumCriterion, sum: number | null, values: Partial<Record<Core, number>>) {
  const c = m.criterion;
  if (v === '충족') return '기준 안이에요';
  if (v === '미충족') return `기준보다 등급 합이 ${sum! - c.sum} 커요`;
  if (v === '근접' && g) {
    const ok = coreOrder(c).filter(a => values[a] !== undefined && values[a]! > 1 && (minimumSum(lower(g, a), c) ?? 99) <= c.sum);
    const to = [...new Set(ok.map(a => values[a]! - 1))];
    if (to.length > 1) return `${ok.map(a => `${a} ${values[a]! - 1}등급`).join(' 또는 ')}이면 기준 안이에요`;
    return `${ok.length > 1 ? `${ok.join('·')} 중 하나가` : josa(ok[0], '이', '가')} ${to[0]}등급이면 기준 안이에요`;
  }
  const missing = c.areas.filter(a => values[a] === undefined);
  return `${list(missing)} 점수를 넣으면 볼 수 있어요`;
}
function buildCards(mock: Mock | undefined, table: CutTable | undefined, slots: { university: string; department: string; csat: string }[]) {
  const minimums = isSampleMode() ? sampleMinimums : [];
  const g = mock && table ? gradesForMinimum(mock, table) : null;
  const cards: Card[] = [], excluded: number[] = [];
  slots.forEach((s, i) => {
    const m = minimums.find(x => x.university === s.university) ?? null;
    if (isSampleMode() ? !m : s.csat === 'none') { excluded.push(i + 1); return; }
    if (!m || !passesReview(m)) { cards.push({ no: i + 1, university: s.university, department: s.department, source: m, judged: null, sum: null, line: '검수 전 기준이라 판정하지 않았어요' }); return; }
    const judged = judgeMinimum(mock?.exam ?? '', g ?? undefined, m.criterion), sum = g ? minimumSum(g, m.criterion) : null;
    cards.push({ no: i + 1, university: s.university, department: s.department, source: m, judged, sum, line: cardLine(judged.verdict, g, m, sum, judged.values) });
  });
  return { cards, excluded, grades: g };
}

const gradeText = (r: GradeRead & { status: 'ready' }) => `${r.absolute || r.official ? '' : '약 '}${spanText([r.min, r.max])}등급`;
/** 근거 단계(시안 trace-accordion): 등급 읽은 표 → 기준 시각 · 검수일 → (모바일) 영역별 범위 → 판정에 쓴 등급 → 카드 기준 → 고른 영역 → 판정 규칙 → 결과. */
function steps(card: Card, table: CutTable, g: MockGrades | null, mock: Mock | undefined, areas: Area[], desktop: boolean): [string, string][] {
  const m = card.source!, c = m.criterion, v = card.judged!.values;
  const grade = (a: Core) => v[a] === undefined ? '—' : String(v[a]);
  const pair = g && (g.grades.탐구1 !== undefined || g.grades.탐구2 !== undefined) && mock?.raw.탐구1 === undefined && mock?.raw.탐구2 === undefined ? '통합사회·통합과학' : '탐구1·탐구2';
  const used = v.탐구 === undefined ? (['국어', '수학', '영어', '탐구'] as Core[]).map(a => `${SHORT[a]} ${grade(a)}`).join(' · ')
    : `국 ${grade('국어')} · 수 ${grade('수학')} · 영 ${grade('영어')}\n탐 ${grade('탐구')}(${pair} 중 좋은 쪽)`;
  const ok = reviewedTables(table), times = ok.map(t => t.as_of ?? '').filter(Boolean).sort(), at = reviewedAt(table);
  const out: [string, string][] = [
    ['등급 읽은 표', `${tableKinds(ok)}\n${ok.map(t => t.provider).join(' · ')}`],
    ['기준 시각 · 검수일', `${times[0] ?? '—'}${times.length > 1 ? ` ~ ${times.at(-1)}` : ''}${at ? `\n검수 ${at}` : ''}`],
  ];
  if (!desktop) out.push(['영역별 범위', areas.filter(a => mock?.raw[a] !== undefined).map(a => {
    const raw = mock!.raw[a]!, r = readGrade(raw, a, table);
    return r.status === 'ready' ? `${a} ${raw} → 업체별 ${readProviders(raw, a, table).map(x => x.grade).join(' · ')} → ${gradeText(r)}` : `${a} ${raw} → 준비 중`;
  }).join('\n')]);
  out.push(['판정에 쓴 등급', used], [`${card.no}번 카드 기준`, `${m.scope}\n${m.rule}${m.extra ? ` · ${m.extra}` : ''}`]);
  if (g && card.sum !== null) {
    const rest = CORE.filter(a => c.areas.includes(a) && a !== c.required && v[a] !== undefined).sort((a, b) => v[a]! - v[b]!);
    const picked = [...(c.required ? [c.required] : []), ...rest].slice(0, c.count);
    const last = v[picked[picked.length - 1]]!, tied = rest.filter(a => v[a] === last), tiedPicked = tied.filter(a => picked.includes(a));
    const why = tied.length > tiedPicked.length ? `\n${subj(tied)} 같은 ${last}라\n${josa(list(tiedPicked), '을', '를')} 골랐어요` : '';
    out.push(['고른 영역', `${picked.map(a => `${a} ${v[a]}`).join(' + ')} = ${card.sum}${why}`]);
  }
  const rule: Record<Verdict, string> = { 근접: '한 영역만 1등급 좋아지면\n기준 안이므로 근접', 충족: '등급 합이 기준 안이라\n충족', 미충족: '한 영역이 1등급 좋아져도\n기준 밖이라 미충족', '자료 부족': '필요한 영역 점수가 없어\n자료 부족', '판정 불가': '대학 기준이 없어\n판정 불가' };
  out.push(['판정 규칙', rule[card.judged!.verdict]]);
  return out;
}

function Badge({ children, tone = 'none' }: { children: ReactNode; tone?: string }) {
  return <span className={`ms-badge ms-badge--${tone}`}>{children}</span>;
}
function Judge({ verdict }: { verdict: Verdict }) {
  const mark = MARK[verdict];
  return <span className={`judge-badge ms-judge ms-badge--${BADGE[verdict]}`}>{mark && <span className={`ms-mark ms-mark--${BADGE[verdict]}`} aria-hidden="true" />}<span>{verdict}</span></span>;
}
function Note({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`disclaimer-note ${className}`}><Icon name="info" size={16} /><span>{children}</span></p>;
}

const EXAM_KEY = 'unavi.mock.exam';
const sessionExam = () => { try { return sessionStorage.getItem(EXAM_KEY); } catch { return null; } };
const rememberExam = (e: string) => { try { sessionStorage.setItem(EXAM_KEY, e); } catch { /* 이 화면에서만 */ } };

export function MockScore() {
  const [query] = useSearchParams();
  return <MockScoreForm key={query.get('exam') ?? ''} requestedExam={query.get('exam')} />;
}

function MockScoreForm({ requestedExam }: { requestedExam: string | null }) {
  useSampleMode();
  const state = useStudent();
  const desktop = useMedia('(min-width: 1024px)'), wide = useMedia('(min-width: 600px)'); // wide: 태블릿 768 시안도 보내기 버튼이 시험 행 오른쪽
  // 고른 시험은 이 창에서 기억해요(다른 화면에 다녀와도 다시 고르지 않아요). 주소로 정한 시험(?exam=)이 먼저예요.
  const [chosenExam, setChosenExam] = useState<string | null>(() => requestedExam ? null : sessionExam()), [drafts, setDrafts] = useState<Partial<Record<Area, string>>>({});
  const [error, setError] = useState(''), [saveFailed, setSaveFailed] = useState<{ area: Area; text: string } | null>(null);
  const [toast, setToast] = useState(''), [sending, setSending] = useState(false), [picking, setPicking] = useState(false), [photo, setPhoto] = useState(false);
  const [confirm, setConfirm] = useState<Area | null>(null), [selected, setSelected] = useState<number | null>(null), [started, setStarted] = useState(false);
  const [open, setOpen] = useState<Area[]>([]);
  const [head, setHead] = useState<Element | null>(null);
  useEffect(() => { setHead(desktop ? document.querySelector('.topbar__heading') : null); }, [desktop]);
  // 시안 390: sub-nav를 첫 탭(성적 입력)이 다 가려질 만큼 민 상태. 셸은 고른 탭이 보일 만큼만 밀어서 이 화면만 더 밀어요.
  useEffect(() => {
    if (desktop) return;
    const t = setTimeout(() => { const tabs = document.querySelectorAll<HTMLElement>('.sub-nav .sub-nav__tab'); if (tabs.length > 1) tabs[0].parentElement!.scrollLeft = tabs[1].offsetLeft - tabs[0].offsetLeft - 2; }); // 시안 탭 x(성적 추이 20 · 모의고사 261)
    return () => clearTimeout(t);
  }, [desktop]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); }, [toast]);
  const firstInput = useRef<HTMLInputElement>(null);
  // 시안 1440: 들어오면 첫 원점수 칸이 편집 중(2px 잉크 링) — PC 표는 Tab·Enter로 이어 넣는 입력 표라 첫 칸에 포커스를 둬요
  const focused = useRef(false);
  useEffect(() => { if (desktop && !focused.current && firstInput.current) { focused.current = true; firstInput.current.focus({ preventScroll: true }); } });

  const stored = state?.data?.mocks ?? [];
  // 샘플 모드: 저장하지 않은 11월 시안 데모 기록을 덧붙여 보여요(data/sample/mockScore sampleScreenMocks).
  const mocks = [...stored, ...(isSampleMode() ? sampleScreenMocks.filter(s => !stored.some(m => m.exam === s.exam)) : [])];
  const exams = examsByRecent([...mockExams, ...mocks.map(m => m.exam)]);
  const latestSaved = exams.find(e => mocks.some(m => m.exam === e && Object.keys(m.raw).length));
  const exam = (chosenExam && exams.includes(chosenExam) ? chosenExam : null) ?? (requestedExam && exams.includes(requestedExam) ? requestedExam : latestSaved ?? mocks[0]?.exam ?? defaultExam);
  const activeExam = useRef(exam); activeExam.current = exam;
  const lead = head && createPortal(<p className="t-body-lg ms-lead">{LEAD}</p>, head);

  if (!state?.data) return <section className="student-screen mock-score" data-slug="mock-score" aria-label="모의고사">{lead}
    {state ? <div className="ms-error" role="alert"><Icon name="triangle-alert" size={20} /><p>이 기기에 저장된 기록을 읽지 못했어요. 브라우저 저장 공간을 확인한 뒤 다시 읽어 주세요.</p><button type="button" className="button-outline" onClick={() => window.location.reload()}>다시 읽기</button></div>
      : <LoadingStatus scene="exam">기기에 저장된 기록을 읽고 있어요.</LoadingStatus>}</section>;

  const saved = mocks.find(m => m.exam === exam), table = cutTableFor(exam);
  const reviewed = reviewedTables(table), pending = pendingTables(table), checked = reviewedAt(table), official = reviewed.find(t => t.kind === 'official');
  const base = areasFor(exam), shown = [...base, ...AREAS.filter(a => saved?.raw[a.key] !== undefined && !base.some(b => b.key === a.key))]; // 예전 기록의 탐구1 · 탐구2도 보여요
  const required = shown.filter(a => !OPTIONAL_AREAS.includes(a.key)), optional = shown.length - required.length;
  const value = (a: Area) => drafts[a] ?? (saved?.raw[a] !== undefined ? String(saved.raw[a]) : '');
  const max = (a: Area) => AREAS.find(x => x.key === a)!.max;
  const save = async (a: Area, text: string) => {
    const next = text.trim() === '' ? undefined : Number(text);
    try {
      if (saved && !stored.some(m => m.exam === exam)) { // 샘플 데모 기록을 처음 고치면 나머지 영역까지 함께 저장해요
        const raw = { ...saved.raw }; if (next === undefined) delete raw[a]; else raw[a] = next;
        await studentDb.saveMock({ exam, raw, updated_at: new Date().toISOString() });
      } else await studentDb.saveMockArea(exam, a, next);
      if (activeExam.current !== exam) return;
      setDrafts(d => { if (d[a] !== text) return d; const { [a]: _, ...rest } = d; return rest; });
      setSaveFailed(null); setToast(next === undefined ? `${a} 원점수를 지웠어요` : '이 기기에 저장했어요');
    } catch { if (activeExam.current === exam) setSaveFailed({ area: a, text }); }
  };
  const commit = (a: Area, text: string) => {
    setError('');
    if (drafts[a] === undefined) return; // 바꾸지 않은 칸
    const next = text.trim() === '' ? undefined : Number(text);
    if (next !== undefined && !validRaw(a, next)) { setError(`${a} 원점수는 0~${max(a)} 사이 정수로 적어 주세요`); return; }
    if (next === undefined && saved?.raw[a] !== undefined) { setConfirm(a); return; }
    if (next === saved?.raw[a]) { setDrafts(d => { const { [a]: _, ...rest } = d; return rest; }); return; }
    void save(a, text);
  };
  const changeExam = (e: string) => { setChosenExam(e); rememberExam(e); setDrafts({}); setError(''); setSaveFailed(null); setPicking(false); setSelected(null); setOpen([]); };

  const entered = required.filter(a => saved?.raw[a.key] !== undefined).length, anyRaw = shown.some(a => saved?.raw[a.key] !== undefined);
  const apps = state.data.planning?.applications ?? [], board = currentBoard(state.data.boards ?? []); // 수시로에서 마지막으로 본 안
  const slots = (board?.slots ?? []).map(s => ({ s, a: apps.find(x => x.id === s.application_id) })).filter(x => x.a)
    .map(({ s, a }) => ({ university: a!.university, department: a!.department, csat: s.csat }));
  const { cards, excluded, grades } = buildCards(saved, table, slots);
  const judgedCards = cards.filter(c => c.judged && c.judged.verdict !== '자료 부족' && c.judged.verdict !== '판정 불가');
  const count = (v: Verdict) => cards.filter(c => c.judged?.verdict === v).length;
  const pendingCount = cards.filter(c => !c.judged).length;
  const verdictCounts = (['충족', '근접', '미충족', '자료 부족'] as Verdict[]).filter(v => count(v)).map(v => `${v} ${count(v)}`);
  const active = cards.find(c => c.no === selected && c.judged) ?? cards.find(c => c.judged?.verdict === '근접') ?? cards.find(c => c.judged);
  const empty = !anyRaw && !started;
  const noCut = !reviewed.length;
  const examCaption = official ? `공식 등급컷${official.reviewed_at ? ` · 검수 ${official.reviewed_at}` : ''}` : `${tableKinds(reviewed)}${checked ? ` · 검수 ${checked}` : ''}`;

  // ── 숫자 타일
  const tile = !board ? { value: '0장', sub: '수시로에 담은 카드가 없어요' }
    : !cards.length ? { value: '0장', sub: `담은 ${slots.length}장 모두 최저 없음` }
    : noCut ? { value: '준비 중', sub: '검수된 등급컷이 등록되면 충족 현황을 보여 드려요', muted: true }
    : { value: `${count('충족')} / ${judgedCards.length}장`, sub: [...(['근접', '미충족', '자료 부족'] as Verdict[]).filter(v => count(v)).map(v => `${v} ${count(v)}장`),
      ...(pendingCount ? [`검수 전이라 판정하지 않은 전형 ${pendingCount}개`] : []), ...(desktop && excluded.length ? [`최저 없는 카드 ${excluded.length}장 제외`] : [])].join(' · ') };

  // ── 영역별 원점수: 업체 간 범위(펼치면 업체별 값)
  const read = (a: Area) => readGrade(saved?.raw[a], a, table);
  const vendors = official ? `공식 · 업체 ${reviewed.length - 1}곳` : `업체 ${reviewed.length}곳`;
  const arrow = (on: boolean) => <span className="ms-toggle__arrow" aria-hidden="true">{on ? '▴' : '▾'}</span>;
  const toggle = (a: Area) => setOpen(o => o.includes(a) ? o.filter(x => x !== a) : [...o, a]);
  const input = (a: Area, ref?: typeof firstInput) => <input ref={ref} className="ms-input num" aria-label={`${a} 원점수`} inputMode="numeric" autoComplete="off"
    placeholder={OPTIONAL_AREAS.includes(a) ? '선택' : desktop ? '' : '점수'} aria-invalid={error.startsWith(a) || undefined} value={value(a)}
    onChange={e => setDrafts(d => ({ ...d, [a]: e.target.value }))} onBlur={e => commit(a, e.target.value)}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />;
  const fieldError = error && <p className="ms-field-error" role="alert"><Icon name="triangle-alert" size={14} />{error}</p>;
  const saveError = saveFailed && <div className="ms-error" role="alert"><Icon name="triangle-alert" size={20} /><p>원점수를 저장하지 못했어요. 저장 공간을 확인한 뒤 다시 넣어 주세요.</p>
    <button type="button" className="button-outline" onClick={() => void save(saveFailed.area, saveFailed.text)}>다시 저장</button></div>;
  const disclaimer = noCut ? <p className="t-body-sm ms-nocut">이 시험의 업체 분석표는 검수 중이에요. 원점수는 이 기기에 저장되고, 검수가 끝나면 예상 등급 · 표준점수 · 백분위를 보여 드려요.</p>
    : official ? <Note>가채점 원점수를 공식 등급컷에 대어 본 값이에요 · 성적 통지표가 최종 기준이에요</Note>
    : <Note>예상 등급 · 표준점수 · 백분위는 가채점 원점수를 업체 분석표에 대어 본 추정이에요 · 성적 통지표가 최종 기준이에요{checked && ` · 검수 ${checked}`}</Note>;
  const photoButton = <button type="button" className="button-outline ms-photo" onClick={() => setPhoto(true)}><Icon name="upload" size={20} />성적표 사진으로 채우기</button>;
  /** 펼친 업체별 값(3-19): 가나다순(공식 맨 위), 강조 · 순위 · 판정 색 없음. */
  const expand = (a: Area) => {
    const rows = readProviders(saved?.raw[a], a, table);
    return <div className="ms-expand"><p className="t-caption text-muted">{official ? tableKinds(reviewed) : `${tableKinds(reviewed)}${reviewed.every(t => t.kind === 'expected') ? ' · 공식 발표 전이에요' : ''}`}</p>
      <table className="data-table ms-expand__table"><thead><tr><th scope="col">업체</th><th scope="col">등급</th><th scope="col">표준점수</th><th scope="col">백분위</th>{desktop && <><th scope="col">기준 시각</th><th scope="col">검수일</th></>}</tr></thead>
        <tbody>{rows.map(r => <tr key={r.table.provider}><th scope="row">{r.table.kind === 'official' ? <Badge>공식</Badge> : r.table.provider}{!desktop && r.table.as_of && <small className="t-caption text-muted">{r.table.as_of}</small>}</th>
          <td className="num">{r.grade}</td><td className={`num${r.std === null ? ' text-muted' : ''}`}>{r.std ?? '준비 중'}</td><td className={`num${r.pct === null ? ' text-muted' : ''}`}>{r.pct ?? '준비 중'}</td>
          {desktop && <><td className="num">{r.table.as_of ?? '—'}</td><td className="num">{r.table.reviewed_at ?? '—'}</td></>}</tr>)}</tbody></table>
      {pending.length > 0 && <p className="t-caption text-muted">검수 전이라 뺀 업체 {pending.length}곳 — 검수가 끝나면 채워져요</p>}</div>;
  };

  const scores = empty ? <div className="empty-state ms-empty"><Icon name="clipboard-check" size={40} /><h3 className="t-heading-4">이 시험에 넣은 원점수가 아직 없어요</h3>
    <p className="t-body-sm">영역별 원점수를 넣으면 예상 등급과 수능 최저 충족 현황을 보여 드려요</p>
    <button type="button" className="button-primary" onClick={() => { setStarted(true); setTimeout(() => firstInput.current?.focus()); }}>원점수 넣기</button>{photoButton}</div>
    : desktop ? <section className="ms-scores" aria-label="영역별 원점수">
      <div className="ms-scores__head"><div><h3 className="ms-scores__title">영역별 원점수</h3><p className="t-caption text-muted">칸을 누르고 숫자를 넣어요 · Tab·Enter로 다음 칸</p></div>{photoButton}</div>
      {!noCut && <div className="ms-pending"><span className="t-caption text-muted">검수된 업체 {reviewed.length}곳 기준{pending.length ? ` · 검수 전이라 뺀 업체 ${pending.length}곳` : ''}</span>{pending.length > 0 && <Badge>준비 중</Badge>}</div>}
      {/* grade-input-table: 시안 블록이 data-table이 아니라서 표 요소 대신 ARIA 표로 그려요(등급컷 표만 data-table). */}
      <div className="ms-grid" role="table" aria-label="영역별 원점수와 예상 등급">
        <div className="ms-grid__row ms-grid__head" role="row">{['영역', '원점수', '만점', '예상 등급', '표준점수', '백분위', '업체별'].map(h => <span key={h} role="columnheader">{h}</span>)}</div>
        {shown.map(({ key, max: m }, i) => { const r = read(key), has = saved?.raw[key] !== undefined, ready = r.status === 'ready' ? r : null, on = open.includes(key);
          const na = ready?.absolute;
          return <Fragment key={key}><div className="ms-grid__row" role="row"><span role="rowheader">{key}{OPTIONAL_AREAS.includes(key) && <small className="t-caption text-muted">선택</small>}</span>
            <span role="cell">{input(key, i === 0 ? firstInput : undefined)}</span><span role="cell" className="num">{m}</span>
            <span role="cell" className={`num${ready ? '' : ' text-muted'}`}>{ready ? gradeText(ready) : has ? '준비 중' : '—'}</span>
            <span role="cell" className={`num${na ? ' is-na' : ready?.std ? '' : ' text-muted'}`}>{na ? '해당 없음' : ready?.std ? spanText(ready.std) : has ? '준비 중' : '—'}</span>
            <span role="cell" className={`num${na ? ' is-na' : ready?.pct ? '' : ' text-muted'}`}>{na ? '준비 중' : ready?.pct ? spanText(ready.pct) : has ? '준비 중' : '—'}</span>
            <span role="cell" className="num">{ready && !na && !ready.official ? <button type="button" className="ms-toggle" aria-expanded={on} onClick={() => toggle(key)}>{official ? `공식 · ${reviewed.length - 1}곳` : `${ready.count}곳`}{arrow(on)}</button> : '—'}</span></div>
            {on && ready && <div className="ms-grid__expand" role="row"><span role="cell">{expand(key)}</span></div>}</Fragment>; })}
      </div>
      {fieldError}
      {disclaimer}
    </section>
    : <section className="ms-scores" aria-label="영역별 원점수">
      <div className="ms-scores__head"><h3 className="ms-scores__title">영역별 원점수</h3><span className="t-caption text-muted num">{optional ? `필수 ${required.length}개 중 ${entered}개 입력 · 선택 ${optional}개` : `${required.length}개 중 ${entered}개 입력`}</span></div>
      {photoButton}
      <div className="ms-cols t-caption text-muted" aria-hidden="true"><span>영역</span><span>원점수</span><span>예상 등급(추정)</span></div>
      <ul className="ms-rows">{shown.map(({ key, max: m }, i) => { const r = read(key), has = saved?.raw[key] !== undefined, ready = r.status === 'ready' ? r : null, on = open.includes(key);
        const line2 = !has ? (OPTIONAL_AREAS.includes(key) ? '응시하지 않았으면 비워 두세요' : '—') : !ready ? '표준점수 · 백분위 준비 중' : ready.absolute ? '표준점수 · 백분위 해당 없음'
          : `표준점수 ${ready.std ? spanText(ready.std) : '준비 중'} · 백분위 ${ready.pct ? spanText(ready.pct) : '준비 중'}`;
        return <li key={key}>
          <div className="ms-rows__line"><span className="ms-rows__name">{key}{OPTIONAL_AREAS.includes(key) && <small className="t-caption text-muted">선택</small>}</span>
            <span className={`ms-field ms-field--${m}`}>{input(key, i === 0 ? firstInput : undefined)}<span className="ms-field__suffix" aria-hidden="true">/ {m}</span></span>
            {ready ? <span className="ms-grade"><span className="ms-grade__line">{!ready.absolute && !ready.official && <span className="ms-grade__approx">약</span>}<strong className="num">{spanText([ready.min, ready.max])}</strong><span className="ms-grade__unit">등급</span></span>{ready.absolute && <span className="ms-grade__note">절대평가</span>}</span>
              : <span className="ms-grade text-muted">{has ? '준비 중' : '—'}</span>}</div>
          <div className="ms-rows__line2"><span className={`num${ready ? '' : ' text-muted'}`}>{line2}</span>
            {ready && !ready.absolute && !ready.official && <button type="button" className="ms-toggle" aria-expanded={on} onClick={() => toggle(key)}>{vendors}{arrow(on)}</button>}</div>
          {on && ready && expand(key)}
        </li>; })}</ul>
      {fieldError}
      {!noCut && pending.length > 0 && <div className="ms-foot"><span className="t-caption text-muted">검수 전이라 뺀 업체 {pending.length}곳 · 검수가 끝나면 범위에 들어가요</span><Badge>검수 전</Badge></div>}
      {disclaimer}
    </section>;

  // ── 수능 최저 패널
  const cardItem = (c: Card) => {
    const on = desktop && c.judged && c === active, m = c.source;
    const criteria = m ? `${m.scope} ${m.rule}${m.extra ? `\n${m.extra}` : ''}` : '최저 기준 등록 전';
    return <li key={c.no} className={`ms-card${on ? ' is-selected' : ''}`} onClick={c.judged && desktop ? () => setSelected(c.no) : undefined}>
      <div className="ms-card__l1"><UniversityLogo university={c.university} /><strong className="ms-card__title">{c.no}번 · {c.university} {c.department}</strong></div>
      <div className="ms-card__l2"><span className="ms-card__criteria">{criteria}</span><Badge>{m && passesReview(m) ? '모집요강 반영' : '교사 입력 · 미검수'}</Badge></div>
      <div className="ms-card__l3">{c.judged && c.sum !== null ? <span className="ms-card__sum"><span className="num">등급 합 {c.sum}</span><span className="ms-card__std num">/ 기준 {m!.criterion.sum}</span></span>
        : <span className="ms-card__sum text-muted num">등급 합 —</span>}
        {c.judged ? <Judge verdict={c.judged.verdict} /> : <Badge>준비 중</Badge>}</div>
      <p className="ms-card__l4">{c.line}</p>
    </li>;
  };
  const trace = (isOpen: boolean) => {
    const title = active && !noCut ? `어떻게 계산했나요? · ${active.university}` : '어떻게 계산했나요?';
    const items = active && table && !noCut ? steps(active, table, grades, saved, shown.map(a => a.key), desktop) : null, v = active?.judged?.verdict;
    return <details className="trace-accordion ms-trace" open={isOpen || undefined}><summary><span>{title}</span><Icon name="chevron-down" size={20} /></summary>
      {items ? <ol>{items.map(([label, val], i) => <li key={label}><span className="ms-trace__label">{i + 1}. {label}</span><span className="ms-trace__value num">{val}</span></li>)}
        <li className="ms-trace__final"><span>{v} {MARK[v!] ?? ''}</span><span>{active!.line}</span></li></ol>
        : <p className="t-body-sm text-muted ms-trace__empty">검수된 등급컷이 등록되기 전에는 원점수만 표시해요</p>}
      {desktop && <Note className="ms-trace__note">수능 최저 기준은 대학 모집요강이 최종 기준이에요 · 데이터 기준일 {dataAsOf}{isSampleMode() && ' · 샘플의 대학·숫자는 예시예요'}</Note>}
    </details>;
  };
  const panelBody = !board ? <p className="text-muted ms-panel__msg">수시로에 카드를 담으면 최저가 있는 카드를 여기서 함께 볼 수 있어요. <Link className="t-link" to="/susiro">수시로 가기 ›</Link></p>
    : !cards.length ? <><p className="text-muted ms-panel__msg">{board.name ?? '1번 보드'}에 최저가 있거나 확인이 필요한 카드가 없어요.</p><Link className="button-outline" to="/susiro">수시로 카드 확인</Link></>
    : noCut ? <p className="t-caption text-muted">등급컷이 등록되면 볼 수 있어요</p>
    : <>
      {!desktop && <><p className="ms-panel__summary num">{verdictCounts.join(' · ') || '판정한 카드 없음'}</p>
        {pendingCount > 0 && <div className="ms-foot"><span className="t-caption text-muted">검수 전이라 판정하지 않은 전형 {pendingCount}개</span><Badge>준비 중</Badge></div>}</>}
      <ul className="ms-cards">{cards.map(cardItem)}</ul></>;
  const boardName = (state.data.boards?.length ?? 0) > 1 && board ? `${board.name} ` : ''; // 안이 여럿이면 어느 안인지
  const panelCaption = !board || !cards.length || noCut ? null : desktop
    ? `수시로 ${boardName}카드 중 최저 있는 ${cards.length}장 · ${[...verdictCounts, ...(pendingCount ? [`검수 전 ${pendingCount}`] : [])].join(' · ')}`
    : `수시로 ${boardName}카드 ${slots.length}장 중 최저 있는 ${cards.length}장${excluded.length ? ` · 최저 없는 ${excluded.join('·')}번은 뺐어요` : ''}`;
  const panel = <aside className="ms-panel" aria-label="수능 최저 충족 현황">
    <div className="ms-panel__head"><h3 className="ms-panel__title">수능 최저 충족 현황</h3>{panelCaption && <p className="t-caption text-muted">{panelCaption}</p>}</div>
    {panelBody}
    {(board && cards.length > 0) && trace(desktop && !noCut)}
    {!desktop && <Note>수능 최저 기준은 대학 모집요강이 최종 기준이에요 · 데이터 기준일 {dataAsOf}{isSampleMode() && ' · 샘플의 대학·숫자는 예시예요'}</Note>}
  </aside>;
  const cuts = <MockCuts key={exam} exam={exam} mocks={mocks} desktop={desktop} note={<Note>업체 분석 등급컷은 실제 성적과 다를 수 있어요 · 성적 통지표가 최종 기준이에요</Note>} />;

  const examDesc = (e: string) => { const t = cutTableFor(e), n = AREAS.filter(a => mocks.find(m => m.exam === e)?.raw[a.key] !== undefined).length, r = reviewedTables(t).length, d = reviewedAt(t);
    return `${r ? `${tableKinds(reviewedTables(t))}${d ? ` · 검수 ${d}` : ''}` : t ? '업체 분석 검수 중' : '등급컷 준비 중'} · ${n ? `원점수 ${n}개` : '원점수 없음'}`; };
  const examList = <PickList label="시험 고르기" items={exams.map(e => ({ value: e, label: e, desc: examDesc(e) }))} current={exam} onPick={changeExam} />;
  const closePick = () => setPicking(false);
  const send = <ButtonPrimary disabled={!anyRaw} onClick={() => setSending(true)}>선생님께 보내기</ButtonPrimary>;
  const sentRaw = AREAS.filter(a => saved?.raw[a.key] !== undefined).length;

  return <section className="student-screen mock-score" data-slug="mock-score" aria-label="모의고사">{lead}
    {desktop && <ScreenActions><span className="ms-asof">{noCut ? '등급컷 준비 중' : `등급컷 검수 ${checked ?? '—'}`}</span></ScreenActions>}
    <div className="ms-layout">
      <div className="ms-main">
        <div className="ms-exam">
          <div className="ms-exam__name"><h3 className="ms-exam__title">{exam}</h3>{noCut ? <Badge>등급컷 준비 중</Badge> : <p className="t-caption text-muted">{examCaption}</p>}</div>
          <div className="ms-exam__pick"><button type="button" className="button-pill-soft" aria-haspopup="listbox" aria-expanded={picking} onClick={() => setPicking(!picking)}><Icon name="chevron-down" size={20} />시험 바꾸기</button>
            {picking && desktop && <PickPop onClose={closePick}>{examList}</PickPop>}</div>
          {wide && <div className="ms-exam__send">{!anyRaw && <span className="t-caption text-muted">원점수를 하나 이상 넣으면 보낼 수 있어요</span>}{send}</div>}
        </div>
        {saveError}
        {!empty && <div className="stat-tile ms-tile"><span className="ms-tile__label">수능 최저 충족 현황</span><strong className={`ms-tile__value num${tile.muted ? ' text-muted' : ''}`}>{tile.value}</strong><span className="ms-tile__sub">{tile.sub}</span></div>}
        {scores}
        {desktop && cuts}
      </div>
      {!empty && panel}
      {!desktop && cuts}
    </div>
    {!wide && <div className="ms-cta">{!anyRaw && <span className="t-caption text-muted">원점수를 하나 이상 넣으면 보낼 수 있어요</span>}{send}</div>}

    {picking && !desktop && <Modal label="시험 고르기" onClose={() => setPicking(false)}><div className="ms-sheet"><span className="ms-sheet__handle" aria-hidden="true" /><h3 className="t-heading-4">시험 고르기</h3>{examList}</div></Modal>}
    {photo && <Modal label="성적표 사진으로 채울까요?" onClose={() => setPhoto(false)}><div className="ms-sheet ms-photo-consent">
      <h3 className="t-heading-4">성적표 사진으로 채울까요?</h3>
      <dl className="ms-send-summary"><div><dt>보내는 것</dt><dd>성적표 사진 1장</dd></div><div><dt>보내는 곳</dt><dd>U:NAVI 읽기 서버(AI가 글자를 읽어요)</dd></div><div><dt>남는 것</dt><dd>사진과 읽은 결과는 서버에 저장되지 않아요. 내가 확인한 값만 이 기기에 저장돼요.</dd></div></dl>
      <ul className="ms-photo-tips t-body-sm"><li>성적표 전체가 보이게</li><li>흔들리지 않게</li><li>빛 반사 없이</li><li>이름과 학교는 가리고 찍어도 돼요</li></ul>
      {/* shortcut: 성적표 읽기 서버(사진 → 값, 하루 한도)는 아직 없어요. 서버 함수가 생기면 이 버튼에 파일 고르기 → 읽는 중 → 확인 · 수정(3-23~3-27)을 붙여요. */}
      <p className="t-caption text-muted">성적표 읽기 서버를 준비하고 있어요. 지금은 원점수를 직접 넣어 주세요.</p>
      <div className="ms-confirm__actions sheet-actions"><button type="button" className="button-outline" onClick={() => setPhoto(false)}>취소</button><button type="button" className="button-primary" disabled>{desktop ? '동의하고 파일 고르기' : '동의하고 사진 고르기'}</button></div>
    </div></Modal>}
    {confirm && <Modal label={`${confirm} 원점수를 지울까요?`} onClose={() => { setDrafts(d => { const { [confirm]: _, ...rest } = d; return rest; }); setConfirm(null); }}>
      <div className="ms-confirm"><h3 className="t-heading-4">{confirm} 원점수를 지울까요?</h3><p>이 기기에 저장한 {saved?.raw[confirm]}점과 {confirm} 예상 등급, {josa(confirm, '이', '가')} 들어간 수능 최저 충족 현황이 함께 지워져요.</p>
        <div className="ms-confirm__actions sheet-actions"><button type="button" className="button-outline" onClick={() => { setDrafts(d => { const { [confirm]: _, ...rest } = d; return rest; }); setConfirm(null); }}>취소</button>
          <button type="button" className="button-primary" onClick={() => { const a = confirm; setConfirm(null); void save(a, ''); }}>지우기</button></div></div>
    </Modal>}
    {sending && saved && <SendToTeacher title="모의고사" kind="mock_score" payload={{ exam, raw: saved.raw, cut_table: noCut ? null : examCaption }} filename={`모의고사_${exam}`} onClose={() => setSending(false)} onDone={setToast}>
      <dl className="ms-send-summary"><div><dt>시험</dt><dd>{exam}</dd></div><div><dt>담는 것</dt><dd>{noCut ? '원점수만 보내요(등급컷 준비 중)' : `원점수 ${sentRaw}개와 등급컷 검수일 ${checked ?? '—'}`}</dd></div><div><dt>보내는 사람</dt><dd>학급 코드 · 번호 · 별칭(실명은 담지 않아요)</dd></div></dl>
      <p className="t-caption text-muted">서버에 저장되지 않고 이 기기에서 파일·QR로만 전달돼요</p></SendToTeacher>}
    {toast && <div className="toast" role="status"><strong><Icon name="check" size={16} /> {toast}</strong></div>}
  </section>;
}

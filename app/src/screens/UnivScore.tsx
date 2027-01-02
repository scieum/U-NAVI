import { Artwork, type Illustration } from '../components/Artwork';
import { LoadingStatus } from '../components/LoadingStatus';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { Disclaimer } from '../components/CalculationDetails';
import { Icon } from '../components/Icon';
import { AchievementBody } from '../components/AchievementRule';
import { AchievementSearch } from './AchievementPoints';
import { SegmentedControl } from '../components/SegmentedControl';
import { achievementRulesFor, useAchievementRules } from '../data/achievementRules';
import { sampleAchievementEntries } from '../data/sample/achievement';
import type { AchievementEntry } from '../domain/achievementReview';
import { Modal } from '../components/Modal';
import { RemoveInterestDialog, type InterestChoice } from '../components/RemoveInterestDialog';
import { ScreenActions } from '../components/ScreenActions';
import { UniversityLogo, universityLogoFile } from '../components/UniversityLogo';
import { admissionYear, dataAsOf, programs, type ProgramData } from '../data/catalog';
import { useReleasedRulesState } from '../data/releasedRules';
import { isSampleMode, useSampleMode } from '../data/sample/mode';
import { scoreUniversity } from '../engine/scoring';
import { sampleScoreRows } from '../data/sample/univScore';
import { evidenceOfRule, pagesText, reportText, type CheckEvidence, type CheckStep } from '../domain/scoreCheck';
import type { Trace } from '../engine/types';
import type { AttendanceRecord, GradeRecord } from '../domain/student';
import { studentDb, useStudent } from '../store/studentDb';
import { withReleasedRules } from './Results';
import { scoringProgramFor } from '../domain/interestScoring';
import '../styles/univ-score.css';

/* 대학별 환산 (work/univ-score/02-spec.md · Figma univ-score/390 346:131150 · univ-score/1440 346:131176 · 상태 31장).
   관심 대학마다 검수된 규칙으로만 교과·출결·합계를 계산해요(NEVER-1). 판정 색·판정 이름은 쓰지 않아요. */

type Sort = 'ratio' | 'diff' | 'name';
const SORTS: { key: Sort; label: string; help: string }[] = [
  { key: 'ratio', label: '환산 기준 순위', help: '대학 만점 대비 내 합계 비율 순서예요' },
  { key: 'diff', label: '순위 차이', help: '단순 평균 기준보다 환산 순위가 오른 대학부터예요' },
  { key: 'name', label: '대학 이름', help: '가나다 순서예요' },
];
const RANK_NOTE = '환산 기준 순위는 대학 만점 대비 내 합계 비율로, 단순 평균 기준 순위는 대학별 반영 교과 평균 등급으로 줄 세운 순서예요. 대학 선호도나 지원 결과를 뜻하지 않아요.';
const PENDING_NOTE = '대학 공식 자료와 대조한 규칙부터 공개해요. 등록되지 않은 대학은 임의로 계산하지 않아요.';
const ONE_NOTE = '대학을 2개 이상 담으면 유불리를 비교할 수 있어요';
const PICK_PATH = '/admissions-list';
const SHOWN_SUBJECTS = 3;

type Ready = { grade: number; attendance: number; total: number; max: number; attendance_deduction: number; average_rank: number | null; assumptions?: string[] };
type Row = {
  id: string; university: string; program: string; p?: ProgramData; trace: readonly Trace[];
  kind: 'ready' | 'input' | 'pending'; value?: Ready; reason?: string;
  ratioRank?: number; avgRank?: number;
  /** 검산 모드: 단계 줄(없으면 엔진 trace 목록) · 계산에 쓴 그 규칙의 근거 · 규칙 이름 · 원문 주소 */
  steps?: CheckStep[] | null; evidence?: CheckEvidence | null; ruleName?: string; source?: string;
};
const PENDING = '검수 전';

const two = (v: number) => v.toFixed(2);
const signed = (v: number) => v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0';
const isAttendance = (reason = '') => reason.includes('출결');
const inputLine = (reason?: string) => isAttendance(reason) ? '반영 학년의 출결을 입력하면 계산해요' : reason ?? '성적을 더 입력하면 계산해요';
const needsDepartment = (reason = '') => reason.startsWith('학과를 고르면'); // 계열별 규칙: 담은 전형에 학과가 없어요
const inputAction = (reason?: string) => needsDepartment(reason) ? '될각에서 학과 고르기' : isAttendance(reason) ? '출결 입력하기' : '성적 입력하기';
const inputPath = (reason?: string) => needsDepartment(reason) ? '/doelgak' : '/grade-input';
const rankLine = (r: Row) => r.avgRank ? `단순 평균 기준 ${r.avgRank}위 → 이 대학 환산 기준 ${r.ratioRank}위` : `이 대학 환산 기준 ${r.ratioRank}위`;

function useDesktop() {
  const query = '(min-width: 1024px)';
  const [desktop, setDesktop] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const media = matchMedia(query), update = () => setDesktop(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return desktop;
}

/** 관심 대학마다 첫 관심 전형을 표시하고, 그 전형·모집단위에 맞는 규칙으로만 계산해요. */
function buildRows(interests: { university: string; program: string; department?: string }[], all: ProgramData[], score: (p: ProgramData, department?: string) => ReturnType<typeof scoreUniversity> | null): Row[] {  const seen = new Set<string>(), rows: Row[] = [];
  for (const i of interests) {
    if (seen.has(i.university)) continue;
    seen.add(i.university);
    const matched = scoringProgramFor(i, all, admissionYear);
    const p = matched.program ?? undefined;
    const r = p?.rule ? score(p, i.department) : null; // 계열별 규칙은 담은 학과로 계열을 골라요
    const base = { id: p?.id ?? `interest-${i.university}`, university: i.university, program: i.program, p, trace: r?.trace ?? [],
      evidence: p?.rule ? evidenceOfRule(p.rule) : null, ruleName: !p?.rule ? undefined : `${p.rule.university} ${p.rule.admission_year} ${p.rule.program} 규칙 v${p.rule.version}`,
      source: p?.source.startsWith('https://') ? p.source : undefined };
    if (r?.status === 'ready') rows.push({ ...base, kind: 'ready', value: r.value });
    else if (r && r.reason !== PENDING) rows.push({ ...base, kind: 'input', reason: r.reason });
    else rows.push({ ...base, kind: 'pending', reason: matched.reason });
  }
  return rank(rows);
}
/** 샘플 모드 '내 환산' = 이 화면 전용 가상 대학 샘플(data/sample/univScore.ts, 시안 고정값). 계산 · 근거가 같은 샘플 규칙 하나에서 나와요. */
function sampleRows(): Row[] {
  return rank(sampleScoreRows.map(s => ({ id: `sample-score-${s.university}`, university: s.university, program: s.program, trace: [],
    kind: s.value ? 'ready' : 'pending', value: s.value, steps: s.steps ?? null, evidence: s.evidence ?? null, ruleName: s.rule, source: s.source })));
}
function rank(rows: Row[]) {
  // 순위는 계산된 대학끼리만 다시 세요.
  const ready = rows.filter(r => r.kind === 'ready');
  [...ready].sort((a, b) => b.value!.total / b.value!.max - a.value!.total / a.value!.max).forEach((r, k) => { r.ratioRank = k + 1; });
  [...ready].filter(r => r.value!.average_rank !== null).sort((a, b) => a.value!.average_rank! - b.value!.average_rank!).forEach((r, k) => { r.avgRank = k + 1; });
  return rows;
}
const diffOf = (r: Row) => r.avgRank && r.ratioRank ? r.avgRank - r.ratioRank : null;
function sortRows(rows: Row[], sort: Sort) {
  const group = (r: Row) => r.kind === 'ready' ? 0 : r.kind === 'input' ? 1 : 2; // 입력 부족은 계산된 대학 아래 · 준비 중 위
  const byName = (a: Row, b: Row) => a.university.localeCompare(b.university, 'ko');
  return [...rows].sort((a, b) => group(a) - group(b) || (group(a) ? 0
    : sort === 'name' ? byName(a, b) : sort === 'diff' ? (diffOf(b) ?? -99) - (diffOf(a) ?? -99) || a.ratioRank! - b.ratioRank! : a.ratioRank! - b.ratioRank!));
}

/** 엔진 trace 목록(단계 줄로 다시 셀 수 없는 규칙 모양일 때) — 지어낸 단계 값 없이 엔진이 남긴 줄 그대로예요. */
function TraceList({ trace }: { trace: readonly Trace[] }) {
  const [all, setAll] = useState(false);
  const subjects = trace.filter(t => t.subject_id), hidden = all ? 0 : Math.max(0, subjects.length - SHOWN_SUBJECTS);
  const shown = new Set(subjects.slice(0, all ? subjects.length : SHOWN_SUBJECTS));
  const items = trace.filter(t => !t.subject_id || shown.has(t));
  const last = items.length - 1;
  return <>
    <ol>{items.map((t, i) => <li key={i} className={i === last ? 'us-trace__total' : undefined}><span>{t.detail}</span>{t.value !== undefined && <strong className="num">{num(t.value)}</strong>}
      {t.subject_id && t === subjects[Math.min(subjects.length, SHOWN_SUBJECTS) - 1] && !all && hidden > 0 && <button type="button" className="button-pill-soft" onClick={() => setAll(true)}>나머지 {hidden}과목 보기</button>}</li>)}</ol>
    {all && subjects.length > SHOWN_SUBJECTS && <button type="button" className="button-pill-soft" onClick={() => setAll(false)}>접기</button>}
  </>;
}

/* v3 검산 모드 단계 줄: 단순한 규칙 모양(전 과목 · 성취도 미반영 · 학년 가중 없음 · 기본점 0)일 때만 엔진 trace·성적에서 그대로 다시 세어
   머리 줄(번호 · 이름 | 결과값) + 수식 줄로 보여 주고, 다른 모양은 엔진 trace 목록(TraceList)을 그대로 보여요(지어낸 단계 값 없음). */
const ORDINAL = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째'];
const num = (v: number, digits = 6) => v.toLocaleString('ko-KR', { maximumFractionDigits: digits });
function stepsOf(row: Row, grades: readonly GradeRecord[], attendance: readonly AttendanceRecord[]): CheckStep[] | null {
  const rule = row.p?.rule, v = row.value;
  if (!rule || !v || row.kind !== 'ready' || rule.selection.mode !== 'all' || rule.achievement_blend.mode !== 'none' || rule.year_weights
    || rule.no_rank_subject_policy !== 'exclude' || rule.base_score !== 0) return null;
  const byId = new Map(grades.map((g, i) => [g.id, { g, i }]));
  const subjects = row.trace.filter(t => t.subject_id && byId.has(t.subject_id));
  const chosen = subjects.filter(t => t.value !== undefined).map(t => byId.get(t.subject_id!)!).sort((a, b) => a.i - b.i).map(x => x.g);
  const excluded = subjects.filter(t => t.value === undefined).map(t => ({ g: byId.get(t.subject_id!)!.g, why: t.detail.split('제외: ')[1] }));
  if (!chosen.length || chosen.some(g => g.rank_grade === null)) return null;
  const rankMax = Math.max(...Object.values(rule.rank_grade_points));
  const weight = (g: GradeRecord) => rule.credit_weighted ? g.credits : 1;
  const points = (g: GradeRecord) => rule.rank_grade_points[g.rank_grade!];
  const credits = chosen.reduce((n, g) => n + weight(g), 0), sum = chosen.reduce((n, g) => n + points(g) * weight(g), 0), avg = two(sum / credits);
  const types = [...new Set(excluded.map(x => x.g.type))].map(t => { const xs = excluded.filter(x => x.g.type === t);
    return `${t} ${xs.length}과목(${xs.every(x => x.g.rank_grade === null) ? '석차등급 미산출 → 규칙상 제외' : xs.map(x => x.why ?? '규칙상 제외').join(', ')})`; });
  const steps: CheckStep[] = [
    { label: '적용 규칙', value: `v${rule.version} · ${rule.review_status === 'verified' ? '검수 완료' : '샘플 규칙(가상)'}`, formula: row.ruleName ?? '' },
    { label: '반영 학기', value: `${rule.semesters.length}개 학기`, formula: `${rule.semesters[0]} ~ ${rule.semesters[rule.semesters.length - 1]} · 학년 가중 없음` },
    { label: '반영 과목', value: `${chosen.length}과목`, formula: `${rule.subject_groups.join('·')} · ${rule.credit_weighted ? `학점 합 ${credits}` : '학점 가중 없음'}` },
    { label: '제외한 과목', value: `${excluded.length}과목`, formula: types.join('\n') || '없음' },
    { label: '과목별 적용 점수', value: `${chosen.length}과목`, formula: '', lines: chosen.map(g => `${g.name} ${g.rank_grade}등급 → ${points(g)}점${rule.credit_weighted ? ` × ${g.credits}학점` : ''}`) },
    { label: `석차등급 점수${rule.credit_weighted ? ' 학점 가중' : ''} 평균`, value: avg, formula: `${num(sum)} ÷ ${credits}` },
    { label: '성취도 점수 반영', value: '반영 안 함', formula: '이 규칙은 성취도를 반영하지 않아요' },
    { label: '등급·성취도 반영', value: avg, formula: '석차등급 점수만 반영' },
    { label: `교과 환산 (만점 ${num(rule.grade_max_score)})`, value: two(v.grade), formula: `${avg} × ${num(rule.grade_max_score / rankMax)}` },
  ];
  const a = rule.attendance_rule;
  if (a) {
    const records = attendance.filter(r => a.years.includes(r.year));
    const absence = records.reduce((n, r) => n + r.absence.unexcused, 0), tardyOnly = records.reduce((n, r) => n + r.tardy.unexcused, 0);
    const tardy = records.reduce((n, r) => n + r.tardy.unexcused + r.early_leave.unexcused + r.class_absence.unexcused, 0), equivalent = absence + Math.floor(tardy / a.tardy_to_absence);
    const parts = [tardy ? `미인정 ${tardy === tardyOnly ? '지각' : '지각·조퇴·결과'} ${tardy}회 → 결석 ${Math.floor(tardy / a.tardy_to_absence)}일` : '', absence ? `미인정 결석 ${absence}일` : '',
      !absence && !tardy ? '미인정 결석·지각 없음' : ''].filter(Boolean).join(', ');
    steps.push({ label: '출결', value: two(v.attendance), formula: `${parts}${absence || tardy ? `\n→ 결석 ${equivalent}일` : ''} → 감점 ${num(v.attendance_deduction)} → ${num(a.max_score)} − ${num(v.attendance_deduction)}` });
  }
  const digits = rule.rounding.digits, mode = { round: '반올림', floor: '버림', ceil: '올림' }[rule.rounding.mode];
  steps.push({ label: '최종 합계', value: `${v.total.toFixed(digits)} / ${num(v.max)}`, formula: `${two(v.grade)}${a ? ` + ${two(v.attendance)}` : ''} · 소수 ${ORDINAL[digits] ?? `${digits + 1}번째`} 자리에서 ${mode}` });
  return steps;
}

function StepList({ steps }: { steps: CheckStep[] }) {
  const [all, setAll] = useState(false);
  const last = steps.length - 1;
  return <ol className="us-steps">{steps.map((s, i) => {
    const lines = s.lines ?? [], total = parseInt(s.value) || lines.length, hidden = total - SHOWN_SUBJECTS; // 값 'n과목' = 과목 수
    return <li key={i} className={`trace-step${i === last ? ' trace-step--total' : ''}`}>
      <div className="trace-step-head"><span>{i + 1}. {s.label}</span><span className="num">{s.value}</span></div>
      {lines.length ? <p className="trace-step-formula num">{(all ? lines : lines.slice(0, SHOWN_SUBJECTS)).join('\n')}</p> : s.formula && <p className="trace-step-formula num">{s.formula}</p>}
      {hidden > 0 && lines.length > SHOWN_SUBJECTS && <button type="button" className="button-pill-soft" onClick={() => setAll(!all)}>{all ? '접기' : `나머지 ${hidden}과목 보기`}</button>}
    </li>;
  })}</ol>;
}

const QUOTES = 2;
/** 모집요강 근거: 계산에 쓴 그 규칙의 쪽수 · 원문 발췌 · 검수자(항목당 한 번, 단계별 쪽수 없음) */
function Evidence({ e }: { e: CheckEvidence }) {
  const [all, setAll] = useState(false);
  const link = <a className="us-link-plain" href={e.source_url} target="_blank" rel="noreferrer">{e.pages.length ? `${pagesText(e.pages)} ↗` : '원문 보기 ↗'}</a>;
  return <section className="trace-evidence" aria-label="모집요강 근거">
    <h4>모집요강 근거</h4>
    <p className="trace-evidence__pages">{e.pages.length ? `${e.university} ${e.year}학년도 ${e.doc} · ` : '쪽수 정보가 없어요 · '}{link}</p>
    {e.ev.length > 0 && <ul className={`trace-evidence__quotes${all ? ' is-open' : ''}`}>{(all ? e.ev : e.ev.slice(0, QUOTES)).map(q => <li key={q} title={q}>“{q}”</li>)}</ul>}
    {e.ev.length > QUOTES && <button type="button" className="button-pill-soft" onClick={() => setAll(!all)}>{all ? '접기' : '발췌 전체 보기'}</button>}
    {e.reviewers.length > 0 && <p className="trace-evidence__by">검수 완료 · {e.reviewers.join(' · ')} · {e.doc} 원문과 대조했어요</p>}
  </section>;
}

/** trace-accordion "어떻게 계산했나요?": 단계 줄 → 근거 영역 → "내 계산과 달라요" → disclaimer-note(모두 아코디언 안) */
function TraceBlock({ row, steps, open, onReport }: { row: Row; steps: CheckStep[] | null; open: boolean; onReport?: () => void }) {
  return <details className="trace-accordion us-trace" open={open || undefined}><summary><span>어떻게 계산했나요?</span><Icon name="chevron-down" size={20} /></summary><div className="us-trace__body">
    {steps ? <StepList steps={steps} /> : row.trace.length ? <TraceList trace={row.trace} /> : <p className="text-muted">검수된 규칙과 필요한 성적이 준비되면 계산 과정을 보여드려요.</p>}
    {row.evidence && <Evidence e={row.evidence} />}
    {onReport && <button type="button" className="button-pill-soft us-report-open" onClick={onReport}>내 계산과 달라요</button>}
    {/* 시안(1440-trace-evidence · 390-detail-evidence): 아코디언 안 disclaimer-note는 샘플 표시를 '· 샘플'로 줄여요 */}
    <p className="disclaimer-note t-caption text-muted"><Icon name="info" size={16} />대학 공식 계산기·모집요강이 최종 기준이에요 · 데이터 기준일 {dataAsOf}{isSampleMode() && ' · 샘플'}</p>
  </div></details>;
}

/** 신고 문구 단계 = 단계 줄, 없으면 엔진 trace 값 줄 */
const reportSteps = (row: Row, steps: CheckStep[] | null): CheckStep[] => steps ?? row.trace.filter(t => t.value !== undefined).map(t => ({ label: t.detail, value: num(t.value!), formula: '' }));

/** "내 계산과 달라요": 모바일 · 태블릿 bottom-sheet / PC modal. 복사만 하고 어디에도 보내지 않아요. */
function ReportSheet({ row, steps, desktop, onClose, onCopied }: { row: Row; steps: CheckStep[]; desktop: boolean; onClose: () => void; onCopied: () => void }) {
  const [pick, setPick] = useState(-1), [mine, setMine] = useState(''), [failed, setFailed] = useState(false);
  const preview = useRef<HTMLParagraphElement>(null);
  const step = steps[pick];
  const text = step ? reportText({ university: row.university, program: row.program, step, index: pick, mine, evidence: row.evidence ?? null, rule: row.ruleName ?? '', asOf: dataAsOf }) : '';
  const ready = !!step && !!mine.trim();
  const copy = async () => {
    try { if (!navigator.clipboard) throw new Error('clipboard'); await navigator.clipboard.writeText(text); onCopied(); }
    catch {
      setFailed(true);
      requestAnimationFrame(() => { const el = preview.current, sel = window.getSelection(); if (!el || !sel) return; const r = document.createRange(); r.selectNodeContents(el); sel.removeAllRanges(); sel.addRange(r); });
    }
  };
  const meta = [row.evidence?.pages.length ? `${row.evidence.doc} ${pagesText(row.evidence.pages)}` : '', row.ruleName ? `규칙 ${row.ruleName.split(' ').at(-1)}` : ''].filter(Boolean).join(' · ');
  return <Modal label="내 계산과 달라요" onClose={onClose}>
    <div className="us-report">
      {!desktop && <span className="us-report__handle" aria-hidden="true" />}
      <header className="us-report__head"><h3>내 계산과 달라요</h3><button type="button" className="us-icon-button" aria-label="닫기" onClick={onClose}><Icon name="x" /></button></header>
      <div className="us-report__body">
        <p className="us-report__desc">다른 단계를 고르고 내 값을 넣으면 신고 문구를 만들어 드려요. 문구는 복사만 하고 어디에도 보내지 않아요.</p>
        <div className="report-target"><strong>{row.university} · {row.program}</strong>{meta && <span>{meta}</span>}</div>
        <div className="us-report__field">
          <span className="us-report__label" id="us-report-step">어느 단계가 다른가요?</span>
          {desktop ? <span className="us-report__select"><select className="text-input" aria-labelledby="us-report-step" value={pick} onChange={e => setPick(Number(e.target.value))}>
            <option value={-1} disabled>단계를 골라 주세요</option>{steps.map((s, i) => <option key={i} value={i}>{i + 1}. {s.label}</option>)}</select><Icon name="chevron-down" size={20} /></span>
            : <ul className="us-report__options" aria-labelledby="us-report-step">{steps.map((s, i) => <li key={i}><button type="button" aria-pressed={pick === i} onClick={() => setPick(i)}>
              <span><span className="us-report__option-name">{i + 1}. {s.label}</span><small>앱 값 {s.value}</small></span>{pick === i && <Icon name="check" size={20} />}</button></li>)}</ul>}
        </div>
        {step && <div className="report-values">
          <div><span className="us-report__label">앱 값</span><span className="report-values__app num">{step.value}</span></div>
          <label><span className="us-report__label">내 값</span><input className="text-input" value={mine} placeholder="예: 939.50" onChange={e => setMine(e.target.value)} /></label>
        </div>}
        <div className="us-report__field">
          <span className="us-report__label">복사할 문구</span>
          {failed && <p className="copy-error-line" role="alert"><Icon name="triangle-alert" size={20} />{desktop ? '복사하지 못했어요. 아래 문구를 골라 Ctrl+C로 복사해 주세요.' : '복사하지 못했어요. 아래 문구를 길게 눌러 직접 복사해 주세요.'}</p>}
          {step ? <p ref={preview} className={`report-preview num${failed ? ' is-selected' : ''}`}>{text}</p> : <p className="report-preview report-preview--empty">단계를 고르면 문구가 여기 보여요</p>}
        </div>
      </div>
      {!ready && <p className="us-report__hint">단계를 고르고 내 값을 넣으면 복사할 수 있어요</p>}
      <div className="sheet-actions us-report__actions"><button type="button" className="button-outline" onClick={onClose}>닫기</button><button type="button" className="button-primary" disabled={!ready} onClick={() => void copy()}>신고 문구 복사</button></div>
    </div>
  </Modal>;
}

/** 로고 파일이 없는 대학(샘플 가상 대학 등)은 univ-monogram(첫 글자) */
const Logo = ({ university }: { university: string }) => universityLogoFile(university) ? <UniversityLogo university={university} /> : <span className="ach-mono us-mono" aria-hidden="true">{university.slice(0, 1)}</span>;

function Heart({ row, onRemove }: { row: Row; onRemove: (r: Row) => void }) {
  return <button type="button" className="interest-heart us-heart" aria-pressed="true" aria-label={`${row.university} 관심에서 빼기`} title={`${row.university} 관심에서 빼기`} onClick={() => onRemove(row)}><Icon name="heart" size={20} /></button>;
}

/** 오른쪽 패널(PC)과 전체 화면 상세(모바일)가 같이 써요. */
function Detail({ row, single, desktop, onRemove, onReport, grades, attendance }: { row: Row; single: boolean; desktop: boolean; onRemove: (r: Row) => void; onReport: (r: Row, steps: CheckStep[]) => void; grades: readonly GradeRecord[]; attendance: readonly AttendanceRecord[] }) {
  const pub = row.p?.rule?.publication;
  const steps = row.steps !== undefined ? row.steps : stepsOf(row, grades, attendance), report = row.kind === 'ready' ? reportSteps(row, steps) : [];
  const v = row.value, digits = pub?.rounding === 'display_only' ? 2 : row.p?.rule?.rounding.digits ?? 2;
  return <div className="us-detail">
    {desktop && <header className="us-detail__head"><Logo university={row.university} /><div><h3 className="t-heading-3">{row.university}</h3><p className="t-body-sm text-muted">{row.program}</p></div><Heart row={row} onRemove={onRemove} /></header>}
    {!desktop && <header className="us-detail__head"><Logo university={row.university} /><div><h3 className="t-heading-3">{row.university}</h3><p className="t-body-sm text-muted">{row.program}</p></div><span className="data-status-badge">시행계획 기준</span></header>}
    {row.kind === 'ready' && v ? <>
      <div className="us-detail__total"><span className="t-caption text-muted">{pub?.scope === 'grade_component' ? '교과 정량 부분' : '합계'}</span><p className="us-detail__value"><strong className="num">{v.total.toFixed(digits)}</strong> <span className="text-muted">/ {v.max.toLocaleString('ko-KR')}</span></p>
        {pub && <p className="t-caption text-muted">{pub.scope === 'grade_component' ? '전형 전체 총점이 아니에요. ' : ''}{pub.notes[0]}{pub.rounding === 'display_only' ? ' 소수점은 표시용이에요.' : ''}</p>}
        {desktop ? <p className="t-body-sm num">교과 {two(v.grade)} · 출결 {two(v.attendance)}</p>
          : <dl className="us-detail__facts"><div><dt>교과</dt><dd className="num">{two(v.grade)}</dd></div><div><dt>출결</dt><dd className="num">{two(v.attendance)}</dd></div></dl>}
        {!desktop && v.attendance_deduction > 0 && <p className="t-body-sm">출결 감점 {v.attendance_deduction}점이 있어요.</p>}
        {v.assumptions?.map(a => <p key={a} className="t-caption text-muted">{a}</p>)}</div>
      <p className="us-detail__rank">{single ? ONE_NOTE : rankLine(row)}</p>
      {!desktop && !single && <p className="t-caption text-muted">환산 기준 순위는 대학 만점 대비 내 합계 비율로 줄 세운 순서예요. 대학 선호도나 지원 결과를 뜻하지 않아요.</p>}
    </> : <div className="us-detail__total"><p>{isAttendance(row.reason) ? '합계는 출결을 입력하면 계산해요' : row.reason}</p>{isAttendance(row.reason) && <p className="t-body-sm text-muted">출결 입력 필요</p>}</div>}
    <TraceBlock key={row.id} row={row} steps={steps} open={desktop && row.kind === 'ready' || row.kind === 'input'} onReport={report.length ? () => onReport(row, report) : undefined} />
    {row.kind === 'input' && <Link className="button-primary" to={inputPath(row.reason)}>{inputAction(row.reason)}</Link>}
    {row.source && <a className="button-pill-soft us-source" href={row.source} target="_blank" rel="noreferrer"><Icon name="external-link" size={20} />원문 보기</a>}
  </div>;
}

function Empty({ scene, title, body, action }: { scene: Illustration; title: string; body: string; action: ReactNode }) {
  return <div className="empty-state us-empty"><Artwork name={scene} size={96} /><h3 className="t-heading-4">{title}</h3><p className="t-body-sm">{body}</p>{action}</div>;
}
function ErrorLine({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="us-error" role="alert"><Icon name="triangle-alert" size={20} /><p>{message}</p><button type="button" className="button-outline" onClick={onRetry}>다시 불러오기</button></div>;
}

const VIEWS = [{ value: 'mine', label: '내 환산' }, { value: 'achievement', label: '대학별 반영점' }] as const;
type View = (typeof VIEWS)[number]['value'];

/** '대학별 반영점': 관심 대학 중 관리자 2명이 원문과 대조한(검수 완료) 석차등급·성취도 반영점. 관심 대학이 없어도 전체로 바꿔 찾을 수 있어요. */
function AchievementView({ entries, onAll }: { entries: readonly AchievementEntry[]; onAll: () => void }) {
  if (!entries.length) return <div className="empty-state ach-empty"><Icon name="file-text" size={48} /><h3 className="t-heading-4">원문 대조를 마친 대학이 아직 없어요</h3><p>관리자가 시행계획 원문과 대조하면 여기에 보여요.</p>
    <button type="button" className="button-outline" onClick={onAll}>전체 대학에서 찾기</button></div>;
  return <>
    <ul className="ach-cards">{entries.map(e => <li key={`${e.university}|${e.campus}|${e.programs.join('·')}`} className="ach-card">
      <div className="ach-card__head"><span className="ach-mono" aria-hidden="true">{e.university.slice(0, 1)}</span>
        <span className="ach-card__name"><strong className="t-heading-3">{e.university}</strong><span className="t-body-sm text-muted">{e.programs.join(' · ')}</span></span></div>
      <AchievementBody scheme={e} sourceUrl={e.source_url} spacer />
    </li>)}</ul>
    <p className="disclaimer-note t-caption text-muted"><Icon name="info" size={16} />2028 시행계획 원문을 AI가 옮긴 표예요. 원문과 다를 수 있고, 모집요강이 나오면 바뀔 수 있어요.</p>
  </>;
}

export function UniversityScores() {
  const sampleOn = useSampleMode(); // 샘플 전형(sample 규칙)이 켜고 끌 때 들어오고 빠져요
  const [query, setQuery] = useSearchParams();
  const view: View = query.get('view') === 'achievement' ? 'achievement' : 'mine';
  const setView = (v: View) => setQuery(q => { const n = new URLSearchParams(q); if (v === 'mine') n.delete('view'); else n.set('view', v); return n; }, { replace: true });
  const rules = useAchievementRules();
  const state = useStudent();
  const released = useReleasedRulesState();
  const desktop = useDesktop();
  const [sort, setSort] = useState<Sort>('ratio');
  const [selected, setSelected] = useState(''), [detail, setDetail] = useState('');
  const [sheet, setSheet] = useState(false), [confirm, setConfirm] = useState<InterestChoice[] | null>(null), [toast, setToast] = useState('');
  const [report, setReport] = useState<{ row: Row; steps: CheckStep[] } | null>(null);
  const [removedSample, setRemovedSample] = useState<string[]>([]); // 샘플 가상 대학은 저장소에 없어서 관심 빼기를 이 화면에서만 숨겨요
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); }, [toast]);
  const headSlot = desktop && typeof document !== 'undefined' ? document.querySelector('.topbar__heading') : null;

  const data = state?.data;
  const interests = [...(data?.interests ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  // shortcut: 샘플 모드는 가상 대학 4곳(시안 고정값)이 샘플 관심 대학 자리를 대신해요 — 샘플 관심 대학(실제 대학)과 이어 붙이려면 샘플 학생 관심 목록을 바꿔야 해요
  const achievements = sampleOn ? sampleAchievementEntries : achievementRulesFor(rules, [...new Set(interests.map(i => i.university))]);
  const toggle = <SegmentedControl label="보기" value={view} onChange={setView} options={[...VIEWS]} />;
  // 반영점: 관심 대학 · 전체(석차·성취도 반영점과 같은 목록) 전환(2027-01 로드맵 7번)
  const scope = query.get('scope') === 'all' ? 'all' : 'mine';
  const setScope = (v: 'mine' | 'all') => setQuery(q => { const n = new URLSearchParams(q); if (v === 'all') n.set('scope', 'all'); else n.delete('scope'); return n; }, { replace: true });
  const scopeToggle = <SegmentedControl label="반영점 대학" value={scope} onChange={setScope} options={[{ value: 'mine', label: '관심 대학' }, { value: 'all', label: '전체' }]} />;
  const all = withReleasedRules(programs, released.rules).filter(p => p.admission_year === admissionYear);
  const hasGrades = !!data?.grades.length;
  const rows = !data ? [] : sortRows(sampleOn ? sampleRows().filter(r => !removedSample.includes(r.university))
    : buildRows(interests, all, (p, department) => hasGrades ? scoreUniversity(data.grades, data.attendance, p.rule!, department, { keepCurrent: true }) : null), sort);
  const ready = rows.filter(r => r.kind === 'ready'), inputs = rows.filter(r => r.kind === 'input'), pendings = rows.filter(r => r.kind === 'pending');
  const universities = rows.length, single = universities === 1 || ready.length < 2, grouped = pendings.length >= 3;
  const selectable = rows.filter(r => r.kind !== 'pending');
  const active = selectable.find(r => r.id === selected) ?? selectable[0];
  const summary = !hasGrades ? [`관심 대학 ${universities}곳`, '성적을 입력하면 계산해요']
    : [`관심 대학 ${universities}곳`, `계산 ${ready.length}곳`, ...(inputs.length ? [`입력 필요 ${inputs.length}곳`] : []), ...(pendings.length ? [`검수 전 ${pendings.length}곳`] : [])];
  const sortName = SORTS.find(s => s.key === sort)!.label;

  // 환산 표는 대학당 한 줄이라 여러 전형이 같은 하트에 연결될 수 있어요.
  const askRemove = (row: Row) => {
    const items = row.id.startsWith('sample-score-') ? [row] : interests.filter(i => i.university === row.university);
    if (items.length) setConfirm(items);
  };
  const remove = async (item: InterestChoice) => {
    try {
      if (item.id.startsWith('sample-score-')) setRemovedSample(r => [...r, item.university]);
      else await studentDb.interests.delete(item.id);
      setDetail(''); setSelected(''); setToast('관심 전형에서 뺐어요');
    } catch { setToast('관심 전형을 빼지 못했어요. 다시 시도해 주세요.'); }
  };

  const empty = !data ? null
    : !universities ? <Empty scene="telescope" title="아직 담은 대학이 없어요" body="관심 대학을 담으면 대학마다 환산점수를 계산해 드려요" action={<Link className="button-primary" to={PICK_PATH}>관심 대학 담기</Link>} />
    : !hasGrades ? <Empty scene="calculate" title="아직 입력한 성적이 없어요" body="성적 입력 화면에서 과목을 추가해 주세요." action={<Link className="button-primary" to="/grade-input">성적 입력하기</Link>} />
    : null;
  const groupLine = <div className="us-group"><span className="data-status-badge">{PENDING}</span><span className="t-body-sm">검수 전인 대학 {pendings.length}곳 — 검수가 끝나면 계산해요</span></div>;
  const oneSlot = universities === 1 && <Link className="us-slot" to={PICK_PATH}><Icon name="plus" size={20} />관심 대학 담기</Link>;

  // ---- 모바일 카드
  const card = (r: Row) => {
    const head = <><Logo university={r.university} /><span className="us-card__name"><strong className="t-heading-3">{r.university}</strong><span className="t-body-sm text-muted">{r.program}</span></span></>;
    if (r.kind === 'pending') return <li key={r.id} className={`us-card us-card--pending${grouped ? ' us-card--compact' : ''}`}><div className="us-card__head">{head}{!grouped && <span className="data-status-badge">{PENDING}</span>}</div>{!grouped && <p className="t-body-sm text-muted">검수가 끝나면 계산해요</p>}</li>;
    return <li key={r.id} className="us-card"><button type="button" className="us-card__open" aria-label={`${r.university} ${r.program} 환산 상세`} onClick={() => setDetail(r.id)}>
      <span className="us-card__head">{head}<Icon name="chevron-right" size={24} /></span>
      {r.kind === 'ready' && r.value ? <>
        <span className="us-card__cells"><span><span className="t-caption text-muted">교과</span><strong className="num">{two(r.value.grade)}</strong></span><span><span className="t-caption text-muted">출결</span><strong className="num">{two(r.value.attendance)}</strong></span>
          <span><span className="t-caption text-muted">{r.p?.rule?.publication?.scope === 'grade_component' ? '교과 부분' : '합계'}</span><span><strong className="num">{r.value.total.toFixed(r.p?.rule?.publication?.rounding === 'display_only' ? 2 : r.p?.rule?.rounding.digits ?? 2)}</strong> <span className="t-caption text-muted num">/ {r.value.max.toLocaleString('ko-KR')}</span></span></span></span>
        <span className="t-body-sm">{single ? ONE_NOTE : rankLine(r)}</span></>
        : <span className="t-body-sm">{inputLine(r.reason)} <span className="us-link">{inputAction(r.reason)} ›</span></span>}
    </button></li>;
  };

  // ---- PC 표
  const sortHead = (key: Sort, label: string, ascending = false) => {
    const on = sort === key;
    return <button type="button" className="us-sort" aria-label={`${label} 기준 정렬`} aria-pressed={on} onClick={() => setSort(key)} disabled={!ready.length}>
      <span>{on ? `${label} ${ascending ? '▲' : '▼'}` : label}</span>{!on && <Icon name="arrow-up-down" size={16} />}</button>;
  };
  const tableRow = (r: Row) => {
    const digits = r.p?.rule?.publication?.rounding === 'display_only' ? 2 : r.p?.rule?.rounding.digits ?? 2, on = r.kind !== 'pending' && r.id === active?.id;
    const name = <span className="us-table__univ"><Logo university={r.university} />{r.kind === 'pending' ? <span>{r.university}</span>
      : <button type="button" className="us-table__pick" aria-pressed={on} aria-label={`${r.university} ${r.program} 환산 근거 보기`} onClick={() => setSelected(r.id)}>{r.university}</button>}</span>;
    return <tr key={r.id} className={on ? 'is-selected' : r.kind === 'pending' ? 'us-table__pending' : undefined} onClick={r.kind === 'pending' ? undefined : () => setSelected(r.id)}>
      <td>{name}</td><td className="t-body-sm">{r.program}{r.p?.rule?.publication?.scope === 'grade_component' && <small className="text-muted"> · 교과 정량 부분만</small>}</td>
      {r.kind === 'ready' && r.value ? <><td className="num">{two(r.value.grade)}</td><td className="num">{two(r.value.attendance)}</td>
        <td className="num"><span className="us-stack"><span>{r.value.total.toFixed(digits)}</span><small className="t-caption text-muted">/ {r.value.max.toLocaleString('ko-KR')}</small></span></td>
        <td className="num"><span className="us-stack">{single ? <span>—</span> : <><strong>{signed(diffOf(r) ?? 0)}</strong><small className="t-caption text-muted">{r.avgRank ?? '—'}위 → {r.ratioRank}위</small></>}</span></td></>
      : r.kind === 'input' ? <><td colSpan={3} className="us-table__note">{isAttendance(r.reason) ? '출결을 입력하면 계산해요' : inputLine(r.reason)} <Link className="us-link" to={inputPath(r.reason)}>{needsDepartment(r.reason) ? '학과 고르기 ›' : '입력 ›'}</Link></td><td className="num">—</td></>
      : grouped ? <><td /><td /><td /><td /></>
      : <><td colSpan={3} className="us-table__note us-table__wait"><span><span className="text-muted">검수가 끝나면 계산해요</span><span className="data-status-badge">{PENDING}</span></span></td><td className="num">—</td></>}
    </tr>;
  };

  const lead = <p className="t-body-lg us-lead">같은 성적도 대학마다 반영 방식이 달라서 점수가 달라져요</p>;
  const mobileDetail = !desktop && rows.find(r => r.id === detail && r.kind !== 'pending');

  return <section data-slug="univ-score" aria-label="대학별 환산" className="student-screen univ-score">
    <div className="screen-heading"><h2 className="t-heading-1">대학별 환산</h2><ScreenActions><span className="data-status-badge us-asof">시행계획 기준 · 데이터 기준일 {dataAsOf}</span><Link className="button-outline" to="/grade-input">성적 입력·수정</Link></ScreenActions></div>
    {headSlot && createPortal(lead, headSlot)}
    {view === 'achievement' ? <div className="ach-view us-toggle-host">{toggle}{scopeToggle}{scope === 'all' ? <AchievementSearch /> : <AchievementView entries={achievements} onAll={() => setScope('all')} />}</div> : <div className="us-layout">
      <div className="us-main">
        {toggle}
        {!state ? <LoadingStatus scene="calculate">기기에 저장된 성적을 읽고 있어요.</LoadingStatus>
          : !data ? <ErrorLine message={state.error} onRetry={() => window.location.reload()} />
          : <>
            {universities > 0 && <div className="us-summary"><p className="num">{summary.join(' · ').split(/(\d+)/).map((t, k) => k % 2 ? <strong key={k}>{t}</strong> : t)}</p>
              {!desktop && hasGrades && <button type="button" className="button-pill-soft" onClick={() => setSheet(true)} disabled={!ready.length}>{sortName} <span className="us-caret">▾</span></button>}</div>}
            {desktop && universities > 0 && hasGrades && <p className="t-caption text-muted">{RANK_NOTE}</p>}
            {released.failed && <ErrorLine message="새로 검수된 환산 규칙을 불러오지 못했어요. 지금 보이는 대학은 이미 받은 규칙으로 계산했어요." onRetry={released.retry} />}
            {empty ?? (desktop ? <>
              {grouped && !ready.length && !inputs.length && groupLine}
              <div className="table-scroll us-table-card"><table className="data-table us-table">
                <thead><tr><th scope="col">{sortHead('name', '대학', true)}</th><th scope="col">전형</th><th scope="col" className="num">교과</th><th scope="col" className="num">출결</th><th scope="col" className="num">{sortHead('ratio', '합계')}</th><th scope="col" className="num">{sortHead('diff', '순위 차이')}</th></tr></thead>
                <tbody>{rows.filter(r => r.kind !== 'pending').map(tableRow)}
                  {grouped && (ready.length > 0 || inputs.length > 0) && <tr className="us-table__group"><td colSpan={6}>{groupLine}</td></tr>}
                  {pendings.map(tableRow)}</tbody></table></div>
              {oneSlot}
            </> : <>
              <ul className="us-cards">{rows.filter(r => r.kind !== 'pending').map(card)}</ul>
              {grouped && groupLine}
              {pendings.length > 0 && <ul className="us-cards">{pendings.map(card)}</ul>}
              {grouped && !ready.length && !inputs.length && <p className="t-body-sm text-muted">{PENDING_NOTE}</p>}
              {oneSlot}
            </>)}
          </>}
        <Disclaimer icon sample={isSampleMode()} />
      </div>
      {desktop && <aside className="us-panel" aria-label="대학별 환산 근거">
        {!data ? <p className="t-body-sm text-muted">대학을 고르면 계산 근거가 여기 보여요</p>
          : empty ? <p className="t-body-sm text-muted">대학을 담으면 계산 근거가 여기 보여요</p>
          : active ? <Detail row={active} single={single} desktop onRemove={askRemove} onReport={(row, steps) => setReport({ row, steps })} grades={data.grades} attendance={data.attendance} />
          : <div className="us-detail"><h3 className="t-heading-4">계산할 수 있는 대학이 아직 없어요</h3><p className="t-body-sm text-muted">{PENDING_NOTE}</p><TraceBlock row={{ id: '', university: '', program: '', trace: [], kind: 'pending' }} steps={null} open={false} /></div>}
      </aside>}
    </div>}

    {mobileDetail && !confirm && <Modal label={`${mobileDetail.university} 환산 상세`} onClose={() => setDetail('')}>
      <div className="us-sheet-detail"><header className="us-sheet-detail__bar"><button type="button" className="us-icon-button" aria-label="뒤로" onClick={() => setDetail('')}><Icon name="chevron-left" /></button><h2 className="t-heading-4">{mobileDetail.university}</h2><Heart row={mobileDetail} onRemove={askRemove} /></header>
        <Detail row={mobileDetail} single={single} desktop={false} onRemove={askRemove} onReport={(row, steps) => setReport({ row, steps })} grades={data?.grades ?? []} attendance={data?.attendance ?? []} /></div>
    </Modal>}
    {sheet && <Modal label="정렬" onClose={() => setSheet(false)}>
      <div className="us-sort-sheet"><span className="us-sort-sheet__handle" aria-hidden="true" /><h3 className="t-heading-4">정렬</h3>
        <ul>{SORTS.map(s => <li key={s.key}><button type="button" aria-pressed={sort === s.key} onClick={() => { setSort(s.key); setSheet(false); }}><span><strong>{s.label}</strong><small className="t-caption text-muted">{s.help}</small></span>{sort === s.key && <Icon name="check" size={20} />}</button></li>)}</ul></div>
    </Modal>}
    {confirm && <RemoveInterestDialog items={confirm} onClose={() => setConfirm(null)} onRemove={remove} />}
    {report && <ReportSheet row={report.row} steps={report.steps} desktop={desktop} onClose={() => setReport(null)} onCopied={() => { setReport(null); setToast('신고 문구를 복사했어요. 필요한 곳에 붙여 넣어 쓰세요.'); }} />}
    {toast && <p className="toast" role="status">{toast}</p>}
  </section>;
}

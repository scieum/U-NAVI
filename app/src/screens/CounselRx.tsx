import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ButtonOutline, ButtonPrimary } from '../components/Buttons';
import { ClassGate } from '../components/ClassGate';
import { Icon } from '../components/Icon';
import { useCompactResults } from '../components/ResultFilters';
import { useDesktop } from '../components/TeacherBoard';
import { soonestCounsel, upcomingCounsel, type CardSlot } from '../domain/classroom';
import { counselDate, criterionText, fold, minimumRows, prescription, shortProgram, topic, type RxList, type RxSheet } from '../domain/counselRx';
import { examsByRecent, VERDICT_CLASS, verdictText, type Verdict } from '../domain/minimum';
import { openTeacherFile, TEACHER_FILE_MAX } from '../domain/reply';
import { dataAsOf } from '../data/catalog';
import { useSampleMode } from '../data/sample';
import { rel } from '../data/sample/sampleClock';
import { SAMPLE_CLASS, SAMPLE_SLOT_CRITERIA } from '../data/sample/teacher';
import { downloadFile } from '../io/backup';
import { loadSender, packExchange, type Exchange } from '../io/exchange';
import { useClass, type ClassState } from '../store/teacherDb';
import { lastStudent } from '../store/teacherSession';
import { JudgeMark } from './CardCollect';
import { g9Range } from './Counsel';
import '../styles/counsel-rx.css';

const today = () => new Date().toLocaleDateString('sv-SE');
const md = (d: string) => d.slice(5);
// 최저 판정 배지 모양(● ▲ ✕)은 시안 8px 도형 크기로 따로 그려요. 이름은 글자로 그대로 읽혀요.
const mark = (v: Verdict) => { const m = verdictText(v).split(' ')[0]; return m === v ? null : <span className="rx-mark" aria-hidden="true">{m}</span>; };
const label = (s: CardSlot) => [s.university, s.department].filter(Boolean).join(' ');
// '1.4' 뒤 목적격 조사: 끝 숫자 읽기(일·삼·육·칠·팔·영 = 받침 있음 → 을)
const objectOf = (n: string) => ('013678'.includes(n.at(-1)!) ? '을' : '를');
const fileTitle = (who: string, day: string) => `상담처방전-${who.replace(/\s/g, '')}-${day}`;
type Ready = ClassState & { info: NonNullable<ClassState['info']> };

export function CounselRx() {
  return <ClassGate slug="counsel-rx" title="상담 처방전" loading={<Rx lead="" busy><p role="status" className="rx-loading">처방전을 만들고 있어요.</p></Rx>}>{c => <RxBody {...c} />}</ClassGate>;
}

/** 화면 머리(PC = 셸 page-header에 리드 · 기준일 · 출력 버튼, 모바일 = 안내 줄 아래 출력 줄)와 종이 자리.
 *  교사 = 학생에게 보낼 파일 · 인쇄·PDF 저장, 학생(student) = 인쇄·PDF 저장(읽기 전용, 02-spec A2 · A3).
 *  인쇄와 PDF는 같은 브라우저 인쇄 창이라 버튼 하나(2027-01 로드맵 7번). 저장했는지는 알 수 없어 '저장했어요'를 띄우지 않아요. */
function Rx({ lead, who, busy = false, student = false, asOf = dataAsOf, onSend, onPrint, error, children }: { lead: string; who?: string; busy?: boolean; student?: boolean; asOf?: string;
  onSend?: () => void; onPrint?: () => void; error?: ReactNode; children: ReactNode }) {
  const desktop = useDesktop(), { search } = useLocation(); // 학생 상담으로 돌아갈 때 같은 학생(n) · 같은 명단(list)
  const [slots, setSlots] = useState<{ head: Element | null; actions: Element | null }>({ head: null, actions: null });
  // 학생 태블릿(768): 종이가 길어 인쇄 · PDF로 저장을 앱바 오른쪽에 둬요(1440처럼 머리에)
  const tablet = useCompactResults('(min-width: 600px) and (max-width: 1023px)') && student;
  useEffect(() => { setSlots(desktop ? { head: document.querySelector('.topbar__heading'), actions: document.getElementById('topbar-screen-actions') } : { head: null, actions: tablet ? document.getElementById('appbar-actions') : null }); }, [desktop, tablet]);
  const send = !student && <ButtonOutline className="rx-send" disabled={busy} onClick={onSend}>학생에게 보낼 파일</ButtonOutline>;
  const out = <ButtonPrimary className="rx-out" disabled={busy} onClick={onPrint}>인쇄·PDF 저장</ButtonPrimary>;
  const guide = student ? '이 처방전은 이 기기에 남지 않아요. 다시 보려면 파일을 다시 열거나, 인쇄 창에서 ‘PDF로 저장’을 골라 두세요.' : '내용은 학생 상담의 상담 메모 · 관심 전형 · 상담카드 질문에서 가져와요. 고치려면 학생 상담에서 고쳐 주세요. PDF는 인쇄 창에서 ‘PDF로 저장’을 골라요.';
  return <div className={`rx ${student ? 'rx--student' : 'rx--teacher'}`}>
    {slots.head && lead && createPortal(<p className="t-body-lg rx-lead">{lead}</p>, slots.head)}
    {slots.actions && createPortal(desktop ? <><span className="data-status-badge rx-asof">데이터 기준일 {asOf}</span>{send}{out}</> : out, slots.actions)}
    {desktop && (student ? <Link className="rx-back" to="/grade-input">‹ 성적 입력으로</Link> : <Link className="rx-back" to={`/teacher/counsel${search}`}>‹ 학생 상담으로</Link>)}
    {desktop ? (error ?? <p className="t-caption text-muted rx-guide">{guide}</p>)
      : <div className="rx-guide">{who && <p className="t-body-sm">{who}</p>}{student
        ? <p className="t-caption text-muted">이 기기에는 남지 않아요 · 남기려면 PDF로 저장해 주세요</p>
        : <p className="t-caption text-muted">A4 1장으로 인쇄돼요 · 두 손가락으로 크게 볼 수 있어요<br />내용은 학생 상담에서 고쳐요</p>}</div>}
    {children}
    {!desktop && !tablet && <div className="rx-actions">{send}{out}</div>}
  </div>;
}

/** 교사 화면 종이 값(02-spec R1~R8). 학생에게 보내는 파일에도 이 값이 그대로 실려요. */
export function buildSheet(c: Ready, s: Ready['students'][number], sampleMode: boolean, now: string): RxSheet {
  const { info, cards, memos, mocks, school, targets } = c;
  const latest = cards.filter(x => x.number === s.number).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  // NEVER-1: 샘플 학급 카드 판정 · 예시 최저 기준은 샘플 모드일 때만(학생 상담과 같은 규칙)
  const sample = info.code === SAMPLE_CLASS.code && info.created_at === SAMPLE_CLASS.created_at;
  const judgment = (j?: string | null) => (sample && !sampleMode ? null : j ?? null);
  const slots = latest?.card.slots ?? [], tasks = latest?.card.tasks ?? [];
  const g = g9Range(school.find(x => x.number === s.number));
  const exam = examsByRecent(mocks.filter(m => m.number === s.number).map(m => m.exam))[0];
  const mock = exam ? mocks.find(m => m.number === s.number && m.exam === exam) : undefined;
  const target = targets.find(t => t.number === s.number), sampleCriteria = sample && sampleMode ? SAMPLE_SLOT_CRITERIA[s.number] : undefined;
  const criterionOf = (x: CardSlot) => sampleCriteria?.[x.university] ?? (target?.university === x.university ? target.criterion : null);
  const rows = exam ? minimumRows(slots, criterionOf, mock, exam) : [];
  const { actions, questions } = prescription(tasks);
  const folded = (items: typeof actions, meta: (t: typeof items[number]) => string): RxList => { const f = fold(items); return { items: f.shown.map(t => ({ title: t.title, meta: meta(t) })), more: f.more }; };
  return {
    school: info.name, who: `${Number(s.number)}번 ${s.alias}`, date: counselDate(memos.filter(m => m.number === s.number), tasks, now), printed: now, asOf: dataAsOf, sample: sampleMode,
    position: g ? { range: g.range, g5: g.g5.toFixed(1), semesters: g.semesters, count: g.count, weighted: g.weighted } : null,
    slots: slots.map(x => ({ label: label(x), program: shortProgram(x.program), judgment: judgment(x.judgment) })),
    exam: exam?.replace(/^\d{4}년\s*/, '') ?? null,
    minimum: rows.map(r => ({ name: `${r.slot.university} ${shortProgram(r.slot.program)}`, criterion: r.criterion ? criterionText(r.criterion) : '–', sum: r.sum, verdict: r.verdict, gap: r.gap, short: r.short })),
    near: rows.filter(r => r.verdict === '근접').map(r => r.slot.university), none: slots.filter(x => x.csat === 'none').map(x => x.university),
    actions: folded(actions, t => [t.label, t.due_date && `${md(t.due_date)}까지`].filter(Boolean).join(' · ')), questions: folded(questions, t => t.label),
    due: upcomingCounsel(s.number, memos, now),
  };
}

/** 종이(print-summary). 교사 화면 · 학생 화면이 같은 값으로 같은 글을 그려요(02-spec A0 E9). */
function RxPaper({ sheet: x }: { sheet: RxSheet }) {
  const list = ({ items, more }: RxList, emptyLine: string) => !items.length && !more ? <p className="rx-sm rx-muted">{emptyLine}</p> : <>
    <ol className="rx-list">{items.map((t, i) => <li key={i}><span className="rx-list__num num">{i + 1}.</span><span className="rx-list__line"><span>{t.title}</span>{t.meta && <span className="rx-sm rx-muted num">{t.meta}</span>}</span></li>)}</ol>
    {more > 0 && <p className="rx-sm rx-muted">외 {more}개는 학생 상담에서 봐요</p>}</>;
  const g = x.position;
  return <article className="rx-paper print-summary" aria-label="상담 처방전">
    <header className="rx-head">
      <h1 className="rx-title">상담 처방전</h1>
      <dl className="rx-meta">
        <div><dt>학생</dt><dd>{x.school} {x.who}</dd></div>
        <div><dt>상담일</dt><dd className="num">{x.date ?? '–'}</dd></div>
        <div><dt>발급</dt><dd>{x.school} 담임</dd></div>
        <div><dt>출력일</dt><dd className="num">{x.printed}</dd></div>
      </dl>
    </header>

    <section className="rx-sec">
      <div className="rx-sec__head"><h2 className="rx-h2">① 진단</h2><p className="rx-cap rx-muted">입결과 비교한 판정이에요</p></div>
      <div className="rx-pos">
        {g ? <>
          <p className="rx-pos__row"><span className="rx-cap rx-muted">내 위치</span><strong className="rx-num num">환산 9등급 {g.range} (추정)</strong></p>
          <p className="rx-sm num">내신 5등급 평균 {g.g5}({g.semesters}, {g.weighted ? '학점 가중' : '학기 평균의 단순 평균'}){objectOf(g.g5)} 두 가정(유리 · 엄격)으로 옮긴 전체 범위예요 · 참고 추정</p>
          {g.count !== undefined && g.count <= 2 && <p className="rx-sm num">아직 {g.count}개 학기 성적이에요. 학기가 쌓이면 같은 평균도 환산 범위가 불리하게(숫자가 크게) 나올 수 있어요.</p>}
        </> : <p className="rx-sm rx-muted">입력한 내신 성적이 없어 내 위치를 내지 않았어요.</p>}
        <p className="rx-sm rx-muted">실측표 방법(B)과 대학별 환산 점수는 검수 전이라 넣지 않았어요 · 준비 중</p>
      </div>
      {x.slots.length ? <div role="table" className="rx-table rx-table--judge" aria-label="관심 전형 판정">
        <div role="row" className="data-table rx-row rx-row--head"><span role="columnheader">관심 전형 · 대학 · 모집단위</span><span role="columnheader">전형</span><span role="columnheader">판정</span></div>
        {x.slots.map((s, i) => <div role="row" key={i} className="data-table rx-row"><span role="cell">{s.label}</span><span role="cell">{s.program}</span>
          <span role="cell">{JudgeMark({ value: s.judgment }) ?? <span className="judge-badge judge-none">판정 준비 중</span>}</span></div>)}
      </div> : <p className="rx-sm rx-muted">아직 관심 전형이 없어요. 학생 상담에서 관심 전형을 정하면 판정이 들어가요.</p>}
    </section>

    <section className="rx-sec">
      <div className="rx-sec__head rx-sec__head--min"><h2 className="rx-h2">② 수능 최저 차이</h2><span className="data-status-badge">교사 입력 · 미검수</span>
        {x.exam && <p className="rx-sm rx-muted">{x.exam} 기준이에요 · 최저 기준은 담임이 입력한 값이에요</p>}</div>
      {!x.slots.length ? <p className="rx-sm rx-muted">관심 전형이 없어 수능 최저 차이를 보지 않았어요.</p>
        : !x.exam ? <p className="rx-sm rx-muted">최근 모의고사 성적이 없어 계산하지 않았어요.</p>
        : !x.minimum.length ? <p className="rx-sm rx-muted">관심 전형에 수능 최저 기준이 없어요.</p>
        : <div role="table" className="rx-table rx-table--min" aria-label="수능 최저 차이">
          <div role="row" className="data-table rx-row rx-row--head"><span role="columnheader">대학 · 전형</span><span role="columnheader">최저 기준 (탐 1과목)</span><span role="columnheader">내 등급 합</span><span role="columnheader">충족 현황</span><span role="columnheader">차이</span></div>
          {x.minimum.map((r, i) => <div role="row" key={i} className="data-table rx-row"><span role="cell">{r.name}</span>
            <span role="cell">{r.criterion}</span><span role="cell" className="num">{r.sum}</span>
            <span role="cell">{r.verdict === '판정 불가' ? <span className="judge-badge judge-none">판정 준비 중</span> : <span className={`judge-badge ${VERDICT_CLASS[r.verdict]}`}>{mark(r.verdict)}{r.verdict}</span>}</span>
            <span role="cell" className={`num${r.short ? ' rx-short' : ''}`}>{r.gap}</span></div>)}
        </div>}
      {x.near.length > 0 && <p className="rx-sm">{x.near.join(' · ')}{topic(x.near.at(-1)!)} 고른 영역 중 한 영역만 1등급 오르면 충족해요.</p>}
      {x.slots.length > 0 && x.none.length > 0 && <p className="rx-cap rx-muted">최저 기준이 없는 전형 {x.none.length}개 · {x.none.join(' · ')}</p>}
    </section>

    <section className="rx-sec">
      <h2 className="rx-h2">③ 처방</h2>
      <div className="rx-lists">
        <div><h3 className="rx-h3">할 일</h3>{list(x.actions, '상담에서 정한 할 일이 아직 없어요.')}</div>
        <div><h3 className="rx-h3">다음 상담{x.due ? `(${md(x.due)})` : ''} 때 이야기할 질문</h3>{list(x.questions, '다음 상담 때 이야기할 질문이 아직 없어요.')}</div>
      </div>
    </section>

    <footer className="rx-foot">
      <p className="disclaimer-note"><Icon name="info" size={16} /><span>판정과 환산 9등급은 입력한 성적으로 낸 추정이고 참고용이에요. 대학 공식 자료(모집요강)가 최종 기준이에요 · 수능 최저 기준은 담임이 입력한 값이라 검수 전이에요 · 데이터 기준일 {x.asOf}{x.sample ? ' · 샘플의 대학·숫자는 예시예요' : ''}</span></p>
      <p className="rx-cap rx-muted rx-tail num">U:NAVI · 출력 {x.printed} · 1 / 1쪽</p>
    </footer>
  </article>;
}

/** 인쇄·PDF 저장 · toast · 오류 줄(교사 · 학생 같은 동작). 인쇄 창을 닫아도(취소해도) 저장 완료라고 하지 않아요. */
function useOutput(title: string) {
  const [toast, setToast] = useState(''), [failed, setFailed] = useState<'pdf' | 'send' | null>(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); }, [toast]);
  const print = () => {
    const old = document.title;
    document.title = title; // 'PDF로 저장' 기본 파일 이름
    try { window.print(); setFailed(null); } catch { setFailed('pdf'); } finally { document.title = old; }
  };
  return { toast, setToast, failed, setFailed, print };
}
const ErrorRow = ({ text, action, onClick }: { text: string; action: string; onClick: () => void }) =>
  <div role="alert" className="rx-error"><Icon name="triangle-alert" size={20} /><p className="t-body">{text}</p><ButtonOutline onClick={onClick}>{action}</ButtonOutline></div>;

function RxBody(c: Ready) {
  const sampleMode = useSampleMode(), desktop = useDesktop();
  const [params] = useSearchParams();
  // 주소에 학생이 없으면 학생 상담과 같은 학생(마지막으로 연 학생 → 다음 상담이 가장 가까운 학생)
  const byNumber = (n: string | null) => c.students.find(x => x.number === n);
  const now = today(), s = byNumber(params.get('n')) ?? byNumber(lastStudent(c.info.code)) ?? soonestCounsel(c.students, c.memos, now) ?? c.students[0];
  const sheet = buildSheet(c, s, sampleMode, now);
  const o = useOutput(fileTitle(sheet.who, now));
  // 학생에게 보낼 파일: 확인 창 없이 바로 저장(design.md 확인 창 예외 '내 기기에 파일로 저장'), 이름표 = 그 학생의 학급 코드 · 번호 · 별칭
  const send = async () => {
    try {
      downloadFile(await packExchange('counsel_rx', { class_code: c.info.code, number: s.number, alias: s.alias }, sheet), `${fileTitle(sheet.who, now)}.jnavi`, 'application/json');
      o.setFailed(null); o.setToast(`학생에게 보낼 파일을 저장했어요. ${sheet.who}에게만 전달해 주세요.`);
    } catch { o.setFailed('send'); }
  };
  const error = o.failed === 'pdf' ? <ErrorRow text="인쇄 창을 열지 못했어요. 다시 시도해 주세요." action="다시 열기" onClick={o.print} />
    : o.failed === 'send' ? <ErrorRow text="학생에게 보낼 파일을 저장하지 못했어요. 다시 저장해 주세요." action="다시 저장" onClick={() => void send()} /> : null;

  return <Rx lead={`${sheet.who} · ${sheet.date ? `${sheet.date} 상담 기록으로` : '상담 기록으로'} 만든 A4 1장이에요.`} who={`${sheet.who}${sheet.date ? ` · ${sheet.date} 상담` : ''}`}
    onSend={() => void send()} onPrint={o.print} error={desktop ? error ?? undefined : undefined}>
    {!desktop && error}
    <div className="rx-sheet"><RxPaper sheet={sheet} /></div>
    {o.toast && <p role="status" className="toast rx-toast">{o.toast}</p>}
  </Rx>;
}

// 학생 쪽: 성적 입력 '선생님이 보낸 파일 열기'로 연 처방전. 이 기기에 저장하지 않고(02-spec E6) 이 모듈 변수로만 화면에 넘겨요 — 새로고침하면 사라져요.
let opened: Exchange<RxSheet> | null = null;
export const showRx = (file: Exchange<RxSheet>) => { opened = file; };

/** 학생 상담 처방전(counsel-rx 390-student · 1440-student). 읽기 전용: 인쇄 · PDF로 저장. */
export function StudentRx() {
  const [params] = useSearchParams(), sampleMode = useSampleMode();
  const [file, setFile] = useState(opened);
  useEffect(() => () => { opened = null; }, []);
  // 시안 재현(샘플 모드에서만): 샘플 학급 하늘에게 2026-11-20에 보낸 처방전
  const demo = !file && sampleMode && params.get('sample') === 'rx';
  return <section className="student-screen" data-slug="counsel-rx-student" aria-label="상담 처방전">
    {file ? <StudentPaper sheet={file.payload} /> : demo ? <SampleRx /> : <NoRx onOpen={setFile} />}
  </section>;
}

function SampleRx() {
  const state = useClass();
  if (!state?.data?.info || state.data.info.code !== SAMPLE_CLASS.code) return <Rx lead="" busy student><p role="status" className="rx-loading">처방전을 읽고 있어요.</p></Rx>;
  const c = state.data as Ready, day = rel('2026-11-20'), s = c.students.find(x => x.number === '07');
  return s ? <StudentPaper sheet={buildSheet(c, s, true, day)} /> : null;
}

function StudentPaper({ sheet }: { sheet: RxSheet }) {
  const desktop = useDesktop();
  const o = useOutput(fileTitle(sheet.who, sheet.printed));
  const error = o.failed && <ErrorRow text="인쇄 창을 열지 못했어요. 다시 시도해 주세요." action="다시 열기" onClick={o.print} />;
  return <Rx student asOf={sheet.asOf} lead={`담임 선생님이 ${sheet.printed}에 보낸 처방전이에요.`} who={`담임 선생님이 ${sheet.printed}에 보낸 처방전이에요`}
    onPrint={o.print} error={desktop ? error || undefined : undefined}>
    {!desktop && error}
    <div className="rx-sheet"><RxPaper sheet={sheet} /></div>
    {o.toast && <p role="status" className="toast rx-toast">{o.toast}</p>}
  </Rx>;
}

/** 열린 처방전이 없을 때(주소로 바로 오거나 새로고침, 02-spec A3): 파일을 여기서도 열 수 있어요. */
function NoRx({ onOpen }: { onOpen: (f: Exchange<RxSheet>) => void }) {
  const ref = useRef<HTMLInputElement>(null), navigate = useNavigate(), [error, setError] = useState('');
  const pick = async (f: File) => {
    try {
      if (f.size > TEACHER_FILE_MAX) throw new Error('1MB 이하 파일을 골라 주세요.');
      const r = await openTeacherFile(await f.text(), loadSender());
      if (r.kind === 'rx') { setError(''); onOpen(r.file); } else navigate('/grade-input', { state: { reply: r.file } }); // 답장은 성적 입력의 답장 창에서
    } catch (e) { setError(e instanceof Error ? e.message : '파일을 열지 못했어요.'); }
  };
  return <Rx lead="" busy student>
    <input hidden ref={ref} type="file" accept=".jnavi" aria-label="선생님이 보낸 파일" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void pick(f); }} />
    {error && <ErrorRow text={error} action="파일 다시 고르기" onClick={() => ref.current?.click()} />}
    <div className="empty-state rx-empty"><h3 className="t-heading-3">열린 처방전이 없어요</h3><p className="t-body-sm">선생님이 보낸 처방전 파일을 열면 여기에 보여요.</p>
      <ButtonPrimary onClick={() => ref.current?.click()}>선생님이 보낸 파일 열기</ButtonPrimary></div>
  </Rx>;
}

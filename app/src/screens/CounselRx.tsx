import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { ButtonOutline, ButtonPrimary } from '../components/Buttons';
import { ClassGate } from '../components/ClassGate';
import { Icon } from '../components/Icon';
import { useDesktop } from '../components/TeacherBoard';
import { soonestCounsel, upcomingCounsel, type CardSlot } from '../domain/classroom';
import { counselDate, criterionText, fold, minimumRows, prescription, shortProgram, topic } from '../domain/counselRx';
import { examsByRecent, VERDICT_CLASS, verdictText, type Verdict } from '../domain/minimum';
import { dataAsOf } from '../data/catalog';
import { useSampleMode } from '../data/sample';
import { SAMPLE_CLASS, SAMPLE_SLOT_CRITERIA } from '../data/sample/teacher';
import type { ClassState } from '../store/teacherDb';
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

export function CounselRx() {
  return <ClassGate slug="counsel-rx" title="상담 처방전" loading={<Rx lead="" busy><p role="status" className="rx-loading">처방전을 만들고 있어요.</p></Rx>}>{c => <RxBody {...c} />}</ClassGate>;
}

/** 화면 머리(PC = 셸 page-header에 리드 · 기준일 · 인쇄 · PDF로 저장, 모바일 = 안내 줄 아래 출력 줄)와 종이 자리. */
function Rx({ lead, who, busy = false, onPrint, onSave, error, children }: { lead: string; who?: string; busy?: boolean; onPrint?: () => void; onSave?: () => void; error?: ReactNode; children: ReactNode }) {
  const desktop = useDesktop();
  const [slots, setSlots] = useState<{ head: Element | null; actions: Element | null }>({ head: null, actions: null });
  useEffect(() => { setSlots(desktop ? { head: document.querySelector('.topbar__heading'), actions: document.getElementById('topbar-screen-actions') } : { head: null, actions: null }); }, [desktop]);
  const buttons = <><ButtonOutline disabled={busy} onClick={onPrint}>인쇄</ButtonOutline><ButtonPrimary disabled={busy} onClick={onSave}>PDF로 저장</ButtonPrimary></>;
  return <div className="rx">
    {slots.head && lead && createPortal(<p className="t-body-lg rx-lead">{lead}</p>, slots.head)}
    {slots.actions && createPortal(<><span className="data-status-badge rx-asof">데이터 기준일 {dataAsOf}</span>{buttons}</>, slots.actions)}
    {desktop && <Link className="rx-back" to="/teacher/counsel">‹ 학생 상담으로</Link>}
    {desktop ? (error ?? <p className="t-caption text-muted rx-guide">내용은 학생 상담의 상담 메모 · 관심 전형 · 상담카드 질문에서 가져와요. 고치려면 학생 상담에서 고쳐 주세요.</p>)
      : <div className="rx-guide">{who && <p className="t-body-sm">{who}</p>}<p className="t-caption text-muted">A4 1장으로 인쇄돼요 · 두 손가락으로 크게 볼 수 있어요<br />내용은 학생 상담에서 고쳐요</p></div>}
    {children}
    {!desktop && <div className="rx-actions">{buttons}</div>}
  </div>;
}

function RxBody(c: ClassState & { info: NonNullable<ClassState['info']> }) {
  const { info, students, cards, memos, mocks, school, targets } = c;
  const sampleMode = useSampleMode(), desktop = useDesktop();
  const [params] = useSearchParams();
  const [toast, setToast] = useState(''), [failed, setFailed] = useState(false);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); }, [toast]);

  // 주소에 학생이 없으면 학생 상담과 같은 학생(다음 상담이 가장 가까운 학생)
  const now = today(), s = students.find(x => x.number === params.get('n')) ?? soonestCounsel(students, memos, now) ?? students[0];
  const who = `${Number(s.number)}번 ${s.alias}`;
  const latest = cards.filter(x => x.number === s.number).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  // NEVER-1: 샘플 학급 카드 판정 · 예시 최저 기준은 샘플 모드일 때만(학생 상담과 같은 규칙)
  const sample = info.code === SAMPLE_CLASS.code && info.created_at === SAMPLE_CLASS.created_at;
  const judgment = (j?: string | null) => sample && !sampleMode ? null : j;
  const slots = latest?.card.slots ?? [], tasks = latest?.card.tasks ?? [];
  const g = g9Range(school.find(x => x.number === s.number));
  const exam = examsByRecent(mocks.filter(m => m.number === s.number).map(m => m.exam))[0];
  const mock = exam ? mocks.find(m => m.number === s.number && m.exam === exam) : undefined;
  const examName = exam?.replace(/^\d{4}년\s*/, '');
  const target = targets.find(t => t.number === s.number), sampleCriteria = sample && sampleMode ? SAMPLE_SLOT_CRITERIA[s.number] : undefined;
  const criterionOf = (x: CardSlot) => sampleCriteria?.[x.university] ?? (target?.university === x.university ? target.criterion : null);
  const rows = exam ? minimumRows(slots, criterionOf, mock, exam) : [];
  const near = rows.filter(r => r.verdict === '근접').map(r => r.slot.university), none = slots.filter(x => x.csat === 'none');
  const { actions, questions } = prescription(tasks);
  const due = upcomingCounsel(s.number, memos, now), date = counselDate(memos.filter(m => m.number === s.number), tasks, now);
  const g5 = g?.g5.toFixed(1);

  const print = () => {
    const title = document.title;
    document.title = `상담처방전-${who.replace(/\s/g, '')}-${now}`; // 'PDF로 저장' 기본 파일 이름
    try { window.print(); } finally { document.title = title; }
  };
  const save = () => {
    try { print(); setFailed(false); setToast('PDF로 저장했어요. 학생에게 건네 주세요.'); } catch { setFailed(true); }
  };
  const error = failed && <div role="alert" className="rx-error"><Icon name="triangle-alert" size={20} /><p className="t-body">PDF를 저장하지 못했어요. 다시 저장해 주세요.</p><ButtonOutline onClick={save}>다시 저장</ButtonOutline></div>;

  const list = (items: ReturnType<typeof prescription>['actions'], meta: (t: typeof items[number]) => string, emptyLine: string) => {
    const { shown, more } = fold(items);
    return !items.length ? <p className="rx-sm rx-muted">{emptyLine}</p> : <>
      <ol className="rx-list">{shown.map((t, i) => <li key={i}><span className="rx-list__num num">{i + 1}.</span><span className="rx-list__line"><span>{t.title}</span>{meta(t) && <span className="rx-sm rx-muted num">{meta(t)}</span>}</span></li>)}</ol>
      {more > 0 && <p className="rx-sm rx-muted">외 {more}개는 학생 상담에서 봐요</p>}</>;
  };

  const paper = <article className="rx-paper print-summary" aria-label="상담 처방전">
    <header className="rx-head">
      <h1 className="rx-title">상담 처방전</h1>
      <dl className="rx-meta">
        <div><dt>학생</dt><dd>{info.name} {who}</dd></div>
        <div><dt>상담일</dt><dd className="num">{date ?? '–'}</dd></div>
        <div><dt>발급</dt><dd>{info.name} 담임</dd></div>
        <div><dt>출력일</dt><dd className="num">{now}</dd></div>
      </dl>
    </header>

    <section className="rx-sec">
      <div className="rx-sec__head"><h2 className="rx-h2">① 진단</h2><p className="rx-cap rx-muted">입결과 비교한 판정이에요</p></div>
      <div className="rx-pos">
        {g ? <>
          <p className="rx-pos__row"><span className="rx-cap rx-muted">내 위치</span><strong className="rx-num num">환산 9등급 {g.range} (추정)</strong></p>
          <p className="rx-sm num">내신 5등급 평균 {g5}({g.semesters}, {g.weighted ? '학점 가중' : '학기 평균의 단순 평균'}){objectOf(g5!)} 두 가정(유리 · 엄격)으로 옮긴 전체 범위예요 · 참고 추정</p>
        </> : <p className="rx-sm rx-muted">입력한 내신 성적이 없어 내 위치를 내지 않았어요.</p>}
        <p className="rx-sm rx-muted">실측표 방법(B)과 대학별 환산 점수는 검수 전이라 넣지 않았어요 · 준비 중</p>
      </div>
      {slots.length ? <div role="table" className="rx-table rx-table--judge" aria-label="관심 전형 판정">
        <div role="row" className="data-table rx-row rx-row--head"><span role="columnheader">관심 전형 · 대학 · 모집단위</span><span role="columnheader">전형</span><span role="columnheader">판정</span></div>
        {slots.map((x, i) => <div role="row" key={i} className="data-table rx-row"><span role="cell">{label(x)}</span><span role="cell">{shortProgram(x.program)}</span>
          <span role="cell">{JudgeMark({ value: judgment(x.judgment) }) ?? <span className="judge-badge judge-none">판정 준비 중</span>}</span></div>)}
      </div> : <p className="rx-sm rx-muted">아직 관심 전형이 없어요. 학생 상담에서 관심 전형을 정하면 판정이 들어가요.</p>}
    </section>

    <section className="rx-sec">
      <div className="rx-sec__head rx-sec__head--min"><h2 className="rx-h2">② 수능 최저 차이</h2><span className="data-status-badge">교사 입력 · 미검수</span>
        {exam && <p className="rx-sm rx-muted">{examName} 기준이에요 · 최저 기준은 담임이 입력한 값이에요</p>}</div>
      {!slots.length ? <p className="rx-sm rx-muted">관심 전형이 없어 수능 최저 차이를 보지 않았어요.</p>
        : !exam ? <p className="rx-sm rx-muted">최근 모의고사 성적이 없어 계산하지 않았어요.</p>
        : !rows.length ? <p className="rx-sm rx-muted">관심 전형에 수능 최저 기준이 없어요.</p>
        : <div role="table" className="rx-table rx-table--min" aria-label="수능 최저 차이">
          <div role="row" className="data-table rx-row rx-row--head"><span role="columnheader">대학 · 전형</span><span role="columnheader">최저 기준 (탐 1과목)</span><span role="columnheader">내 등급 합</span><span role="columnheader">충족 현황</span><span role="columnheader">차이</span></div>
          {rows.map((r, i) => <div role="row" key={i} className="data-table rx-row"><span role="cell">{r.slot.university} {shortProgram(r.slot.program)}</span>
            <span role="cell">{r.criterion ? criterionText(r.criterion) : '–'}</span><span role="cell" className="num">{r.sum}</span>
            <span role="cell">{r.verdict === '판정 불가' ? <span className="judge-badge judge-none">판정 준비 중</span> : <span className={`judge-badge ${VERDICT_CLASS[r.verdict]}`}>{mark(r.verdict)}{r.verdict}</span>}</span>
            <span role="cell" className={`num${r.short ? ' rx-short' : ''}`}>{r.gap}</span></div>)}
        </div>}
      {near.length > 0 && <p className="rx-sm">{near.join(' · ')}{topic(near.at(-1)!)} 고른 영역 중 한 영역만 1등급 오르면 충족해요.</p>}
      {slots.length > 0 && none.length > 0 && <p className="rx-cap rx-muted">최저 기준이 없는 전형 {none.length}개 · {none.map(x => x.university).join(' · ')}</p>}
    </section>

    <section className="rx-sec">
      <h2 className="rx-h2">③ 처방</h2>
      <div className="rx-lists">
        <div><h3 className="rx-h3">할 일</h3>{list(actions, t => [t.label, t.due_date && `${md(t.due_date)}까지`].filter(Boolean).join(' · '), '상담에서 정한 할 일이 아직 없어요.')}</div>
        <div><h3 className="rx-h3">다음 상담{due ? `(${md(due)})` : ''} 때 이야기할 질문</h3>{list(questions, t => t.label, '다음 상담 때 이야기할 질문이 아직 없어요.')}</div>
      </div>
    </section>

    <footer className="rx-foot">
      <p className="disclaimer-note"><Icon name="info" size={16} /><span>판정과 환산 9등급은 입력한 성적으로 낸 추정이고 참고용이에요. 대학 공식 자료(모집요강)가 최종 기준이에요 · 수능 최저 기준은 담임이 입력한 값이라 검수 전이에요 · 데이터 기준일 {dataAsOf}{sampleMode ? ' · 샘플의 대학·숫자는 예시예요' : ''}</span></p>
      <p className="rx-cap rx-muted rx-tail num">U:NAVI · 출력 {now} · 1 / 1쪽</p>
    </footer>
  </article>;

  return <Rx lead={`${who} · ${date ? `${date} 상담 기록으로` : '상담 기록으로'} 만든 A4 1장이에요.`} who={`${who}${date ? ` · ${date} 상담` : ''}`} onPrint={print} onSave={save} error={desktop ? error || undefined : undefined}>
    {!desktop && error}
    <div className="rx-sheet">{paper}</div>
    {toast && <p role="status" className="toast rx-toast">{toast}</p>}
  </Rx>;
}

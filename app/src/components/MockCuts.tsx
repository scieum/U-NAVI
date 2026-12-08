import { useEffect, useState, type ReactNode } from 'react';
import { cutExams, cutTableFor, mockExams } from '../data/mock-exams';
import { areasFor, cutGrade, examGrade, isReviewed, orderedTables, reviewedAt, reviewedTables, tableKinds, type Area, type CutTable, type MockScore, type ProviderTable } from '../domain/mock';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { SegmentedControl } from './SegmentedControl';

/* 등급컷 표 보기(work/mock-score/02-spec 결정 4 · 1-9 · 2-7 · 3-20계열). 업체별 · 과목별 두 보기, 칩 = 회차 · 학년 · 업체/과목.
   검수된(또는 샘플 모드의 sample 표식) 업체 표만 값을 보이고, 검수 전 표는 이름만 "준비 중"(NEVER-1). 업체 사이 최고 · 최저 강조 · 순위 · 판정 색은 없어요. */

type View = 'vendor' | 'subject';
type Picker = 'month' | 'grade' | 'provider' | 'subject';
const ABSOLUTE: readonly Area[] = ['영어', '한국사', '제2외국어/한문'];
const final = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 !== 0; };
const topic = (w: string) => w + (final(w) ? '은' : '는');
const month = (exam: string) => exam.includes('수능') ? '수능' : `${exam.match(/(\d+)월/)?.[1] ?? ''}월`;
const year = (exam: string) => { const m = exam.match(/(\d{4})(년|학년도)/); return m ? Number(m[1]) - (m[2] === '학년도' ? 1 : 0) : 0; }; // 2028학년도 수능 = 2027년 11월
const examsOf = (g: number, extra: string) => [...new Set([...cutExams, ...mockExams, extra])].filter(e => e && examGrade(e) === g)
  .sort((a, b) => year(b) - year(a) || Number(b.match(/(\d+)월/)?.[1] ?? 99) - Number(a.match(/(\d+)월/)?.[1] ?? 99)); // 최근 회차가 위
/** 같은 학년 목록에 여러 해가 섞이면 회차 이름에 연도를 붙여요(2025 고1 · 2026 고1). */
const monthOf = (exam: string) => new Set(examsOf(examGrade(exam), exam).map(year)).size > 1 ? `${year(exam)}년 ${month(exam)}` : month(exam);
const defaultProvider = (t: CutTable | undefined) => { const list = orderedTables(t); return (list.find(x => x.kind === 'official') ?? list.find(x => x.provider === '대성마이맥') ?? list[0])?.provider ?? null; };
const sourceLine = (t: ProviderTable) => [`${t.provider} ${t.kind === 'official' ? '공식' : t.kind === 'analysis' ? '분석' : '예상'}${t.as_of ? ` · ${t.as_of} 기준` : ''}`, t.reviewed_at ? `검수 ${t.reviewed_at}` : ''].filter(Boolean);
const caption = (t: CutTable | undefined) => { const n = reviewedTables(t).length, d = reviewedAt(t); return n ? `${tableKinds(reviewedTables(t))}${d ? ` · 검수 ${d}` : ''}` : t ? '검수 중' : '아직 없어요'; };
const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** 모의고사 화면의 고르기 목록(시험 바꾸기 · 등급컷 칩 공용): 행 = 이름 + caption 설명, 고른 행 = Selected + 오른쪽 체크. */
export type PickItem = { value: string; label: string; desc?: string; pending?: boolean };
export function PickList({ label, items, current, onPick }: { label: string; items: PickItem[]; current: string; onPick: (value: string) => void }) {
  return <ul className="ms-exams" role="listbox" aria-label={label}>{items.map(o => <li key={o.value}>
    <button type="button" role="option" aria-selected={o.value === current} onClick={() => onPick(o.value)}>
      <span><strong>{o.label}</strong>{o.desc && <small className="t-body-sm text-muted">{o.desc}</small>}</span>
      {o.pending && <span className="ms-badge">준비 중</span>}{o.value === current && <Icon name="check" size={20} />}</button></li>)}</ul>;
}
/** PC: 누른 자리 바로 아래 떠 있는 목록. 바깥 클릭 · Esc로 닫혀요. */
export function PickPop({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, [onClose]);
  return <><div className="ms-exams__backdrop" onClick={onClose} /><div className="ms-exams__pop">{children}</div></>;
}

export function MockCuts({ exam, mocks, desktop, note }: { exam: string; mocks: readonly MockScore[]; desktop: boolean; note: ReactNode }) {
  const [view, setView] = useState<View>('vendor');
  const [cutExam, setCutExam] = useState(exam);
  const [provider, setProvider] = useState<string | null>(null), [subject, setSubject] = useState<Area>('국어');
  const [picker, setPicker] = useState<Picker | null>(null), [detail, setDetail] = useState<{ t: ProviderTable | null; area: Area } | null>(null);
  const table = cutTableFor(cutExam), tables = orderedTables(table), grade = examGrade(cutExam), areas = areasFor(cutExam);
  const chosen = tables.find(t => t.provider === (provider ?? defaultProvider(table)));
  const mine = (a: Area) => mocks.find(m => m.exam === cutExam)?.raw[a];
  const absolute = (a: Area) => tables.find(t => t.subjects[a])?.subjects[a]?.absolute ?? ABSOLUTE.includes(a);
  const subj = areas.some(a => a.key === subject) ? subject : '국어';

  const pick = (kind: Picker, value: string) => {
    setPicker(null);
    if (kind === 'month') setCutExam(value);
    if (kind === 'grade') { const list = examsOf(Number(value), ''); setCutExam(list.find(e => month(e) === month(cutExam)) ?? list[0] ?? cutExam); }
    if (kind === 'provider') setProvider(value);
    if (kind === 'subject') setSubject(value as Area);
  };
  const options: Record<Picker, { title: string; items: PickItem[]; current: string }> = {
    month: { title: '회차 고르기', current: cutExam, items: examsOf(grade, cutExam).map(e => ({ value: e, label: monthOf(e), desc: caption(cutTableFor(e)) })) },
    grade: { title: '학년 고르기', current: String(grade), items: [1, 2, 3].map(g => ({ value: String(g), label: `고${g}` })) },
    provider: { title: '업체 고르기', current: chosen?.provider ?? '', items: tables.map(t => ({ value: t.provider, label: t.kind === 'official' ? '공식' : t.provider, desc: isReviewed(t) ? `${t.as_of ?? ''} 기준` : '검수 중', pending: !isReviewed(t) })) },
    subject: { title: '과목 고르기', current: subj, items: areas.map(a => ({ value: a.key, label: a.key, desc: absolute(a.key) ? '절대평가 · 업체와 상관없이 같아요' : undefined })) },
  };
  const list = (kind: Picker) => <PickList label={options[kind].title} items={options[kind].items} current={options[kind].current} onPick={v => pick(kind, v)} />;
  const chip = (kind: Picker, label: string, name: string) => <div className="ms-chip">
    <button type="button" className="filter-chip" aria-label={`${name} ${label}`} aria-haspopup="listbox" aria-expanded={picker === kind} data-on={picker === kind || undefined} onClick={() => setPicker(picker === kind ? null : kind)}>
      <span>{label}</span><Icon name="chevron-down" size={16} /></button>
    {picker === kind && desktop && <PickPop onClose={() => setPicker(null)}>{list(kind)}</PickPop>}</div>;

  const empty = (text: string) => <div className="ms-cuts__empty"><span className="ms-badge">준비 중</span><p className="t-body-sm">{text}</p></div>;
  const head = (label: string, onOpen: (() => void) | null, extra?: ReactNode) => <th scope="col">{onOpen ? <button type="button" className="ms-cuts__head" onClick={onOpen}>{label} ›</button> : <span className="ms-cuts__head">{label}</span>}{extra}</th>;
  const cell = (t: ProviderTable, a: Area, g: number, key: string) => {
    const s = t.subjects[a], raw = s?.rows.find(r => r.grade === g)?.raw ?? null, my = mine(a);
    const on = !!s && my !== undefined && cutGrade(my, s) === g;
    return <td key={key} className={`num${raw === null ? ' text-muted' : ''}${on ? ' is-mine' : ''}`} aria-label={on ? `${a} ${g}등급 컷 ${raw ?? '없음'}, 내 원점수 ${my}점이 들어가는 칸` : undefined}>{raw ?? '—'}</td>;
  };

  let body: ReactNode, source: string[] = [], foot: string[] = [];
  if (!table) body = empty('이 회차의 등급컷은 아직 없어요');
  else if (view === 'vendor') {
    if (!chosen || !isReviewed(chosen)) body = empty(`이 시험의 ${chosen?.provider ?? '업체'} 등급컷은 검수 중이에요. 검수가 끝나면 채워져요.`);
    else {
      source = sourceLine(chosen);
      body = <table className="data-table ms-cut-table" style={{ ['--cols' as string]: areas.length }}><thead><tr><th scope="col">등급</th>{areas.map(a => head(a.key, () => setDetail({ t: absolute(a.key) ? null : chosen, area: a.key })))}</tr></thead>
        <tbody>{GRADES.map(g => <tr key={g}><th scope="row" className={g === 9 ? 'text-muted' : ''}>{g}</th>{areas.map(a => cell(chosen, a.key, g, a.key))}</tr>)}</tbody></table>;
      foot = ['색칠한 칸은 내 원점수가 들어가는 등급이에요 · 과목 이름을 누르면 백분위 · 표준점수까지 보여요',
        `${desktop ? '' : '옆으로 밀면 나머지 과목이 보여요 · '}${areas.filter(a => absolute(a.key)).map(a => a.key).join(' · ')}${final(areas.filter(a => absolute(a.key)).at(-1)?.key ?? '') ? '은' : '는'} 절대평가라 어느 업체를 골라도 컷이 같아요`];
    }
  } else if (absolute(subj)) {
    const t = reviewedTables(table).find(x => x.subjects[subj]);
    source = [`${topic(subj)} 절대평가라 등급컷이 업체와 상관없이 같아요 · 백분위 · 표준점수가 없어요`];
    body = t ? <table className="data-table ms-cut-table ms-cut-table--two"><thead><tr><th scope="col">등급</th><th scope="col"><span className="ms-cuts__head">원점수</span></th></tr></thead>
      <tbody>{GRADES.map(g => <tr key={g}><th scope="row" className={g === 9 ? 'text-muted' : ''}>{g}</th>{cell(t, subj, g, 'raw')}</tr>)}</tbody></table> : empty('이 회차의 등급컷은 아직 없어요');
  } else {
    const ok = tables.filter(isReviewed), wait = tables.length - ok.length, times = ok.map(t => t.as_of ?? '').filter(Boolean).sort(), my = mine(subj);
    source = [`${tableKinds(ok)}${times.length ? ` · 기준 ${times[0]}${times.length > 1 ? ` ~ ${times.at(-1)}` : ''}` : ''}`, `${reviewedAt(table) ? `검수 ${reviewedAt(table)}` : ''}${wait ? ` · 검수 전 업체 ${wait}곳은 준비 중이에요` : ''}`.replace(/^ · /, '')];
    body = <table className="data-table ms-cut-table" style={{ ['--cols' as string]: tables.length }}><thead><tr><th scope="col">등급</th>{tables.map(t => isReviewed(t)
      ? head(t.kind === 'official' ? '공식' : t.provider, () => setDetail({ t, area: subj }))
      : head(t.provider, null, <span className="ms-badge">준비 중</span>))}</tr></thead>
      <tbody>{GRADES.map(g => <tr key={g}><th scope="row" className={g === 9 ? 'text-muted' : ''}>{g}</th>{tables.map(t => isReviewed(t) ? cell(t, subj, g, t.provider) : <td key={t.provider} />)}</tr>)}</tbody></table>;
    foot = [`색칠한 칸은 ${my === undefined ? '내 원점수가' : `내 ${subj} 원점수 ${my}점이`} 그 업체 표에서 들어가는 등급이에요 · 업체 이름을 누르면 백분위 · 표준점수까지 보여요`,
      `${desktop ? '' : '옆으로 밀면 나머지 업체가 보여요'}${!desktop && wait ? ' · ' : ''}${wait ? '검수 전 업체는 검수가 끝나면 채워져요' : ''}`].filter(Boolean);
  }

  const detailSheet = detail && (() => {
    const { t, area } = detail, abs = !t, src = t ?? reviewedTables(table).find(x => x.subjects[area]), s = src?.subjects[area], my = mine(area);
    const myGrade = s && my !== undefined ? cutGrade(my, s) : null;
    return <Modal label={abs ? `${area} 등급컷` : `${t!.provider} · ${area} 등급컷`} onClose={() => setDetail(null)}><div className="ms-sheet ms-detail">
      <div className="ms-detail__head"><h3 className="t-heading-4">{abs ? `${area} 등급컷` : `${t!.provider} · ${area} 등급컷`}</h3><button type="button" className="ms-close" aria-label="닫기" onClick={() => setDetail(null)}><Icon name="x" size={20} /></button></div>
      {!abs && <p className="t-caption text-muted">{[cutExam, ...sourceLine(t!)].join(' · ')}</p>}
      {s ? <table className={`data-table ms-detail__table${abs ? ' ms-detail__table--two' : ''}`}><thead><tr><th scope="col">등급</th><th scope="col">원점수</th>{!abs && <><th scope="col">백분위</th><th scope="col">표준점수</th></>}</tr></thead>
        <tbody>{GRADES.map(g => { const r = s.rows.find(x => x.grade === g), v = (x: number | null | undefined) => x ?? '—';
          return <tr key={g} className={g === myGrade ? 'is-mine' : ''}><th scope="row">{g}</th><td className={`num${r?.raw == null ? ' text-muted' : ''}`}>{v(r?.raw)}</td>
            {!abs && <><td className={`num${r?.pct == null ? ' text-muted' : ''}`}>{v(r?.pct)}</td><td className={`num${r?.std == null ? ' text-muted' : ''}`}>{v(r?.std)}</td></>}</tr>; })}</tbody></table>
        : <p className="t-body-sm">이 과목 등급컷은 아직 없어요</p>}
      <p className="t-caption text-muted">{abs ? `${topic(area)} 절대평가라 백분위 · 표준점수가 없어요 · 등급컷은 업체와 상관없이 같아요`
        : `색칠한 행은 ${my === undefined ? '내 원점수가' : `내 ${area} 원점수 ${my}점이`} 들어가는 등급이에요 · 9등급은 8등급 컷보다 낮은 점수 전부예요`}</p>
      {note}</div></Modal>;
  })();

  return <section className="ms-cuts" aria-label="등급컷 표 보기">
    <div className="ms-cuts__title"><h3 className="ms-scores__title">등급컷 표 보기</h3><p className="t-caption text-muted">관리자가 검수한 표만 보여 줘요</p></div>
    <div className="ms-cuts__controls">
      <SegmentedControl label="등급컷 보기" value={view} onChange={setView} options={[{ value: 'vendor', label: '업체별' }, { value: 'subject', label: '과목별' }]} />
      <div className="ms-cuts__chips">{chip('month', monthOf(cutExam), '회차')}{chip('grade', `고${grade}`, '학년')}
        {view === 'vendor' ? chip('provider', chosen ? (chosen.kind === 'official' ? '공식' : chosen.provider) : '업체', '업체') : chip('subject', subj, '과목')}</div>
    </div>
    {source.length > 0 && <div className="ms-cuts__source t-caption text-muted">{view === 'vendor' && chosen?.kind === 'official' && <span className="ms-badge">공식</span>}{desktop ? <p>{source.join(' · ')}</p> : source.map(l => <p key={l}>{l}</p>)}</div>}
    <div className="ms-cuts__scroll">{body}</div>
    {foot.length > 0 && <p className="ms-cuts__note t-caption text-muted">{desktop ? foot.join(' · ') : foot.join('\n')}</p>}
    {note}
    {picker && !desktop && <Modal label={options[picker].title} onClose={() => setPicker(null)}><div className="ms-sheet"><span className="ms-sheet__handle" aria-hidden="true" /><h3 className="t-heading-4">{options[picker].title}</h3>{list(picker)}</div></Modal>}
    {detailSheet}
  </section>;
}

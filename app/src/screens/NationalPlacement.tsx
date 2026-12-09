import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { loadNationalCatalog, loadNationalYear, loadPlacementSource } from '../data/nationalPlacement';
import { dataAsOf } from '../data/catalog';
import { PartialSubjectBadge } from '../components/PartialSubjectBadge';
import { methodProfiles, partialFor, partialRules, programPartials, ruleSelectionLabel, type ProgramPartial } from '../domain/partialSubjects';
import { useSelectionProfiles } from '../data/selectionProfiles';
import { useReleasedRules } from '../data/releasedRules';
import { usePartialProfiles } from '../data/partialReviews';
import { defaultPlacementFilters, filterNationalRows, gradeCoordinate, matchesUniversity, orderRows, orderUniversities, placementBounds, PLACEMENT_ORDERS, smallSample, type PlacementOrder, statisticValue, statisticDetail, STATISTIC_LABELS, typeBucket, universityPoints, type CutField, type NationalPlacementRow, type PlacementFilters } from '../domain/nationalPlacement';
import { currentUniversityName } from '../domain/universityIdentity';
import { fiveToNineFor, partialFiveToNine } from '../domain/results';
import { useStudent } from '../store/studentDb';
import { nextTableSort, sortTableRows, type TableSort } from '../domain/tableSort';
import type { ResultRow } from '../domain/resultReview';
import { SegmentedControl } from '../components/SegmentedControl';
import { SortableHeader } from '../components/SortableHeader';
import { Modal } from '../components/Modal';
import { Icon } from '../components/Icon';
import { ScreenActions } from '../components/ScreenActions';
import { universityLogoFile } from '../components/UniversityLogo';
import { useCompactResults } from '../components/ResultFilters';
import { CollectedResultFields } from '../components/CollectedResultFields';
import { PlacementCoverage } from '../components/PlacementCoverage';
import { SAMPLE_PENDING_NOTE, sampleNationalCatalog, sampleNationalRows, sampleSourceRow } from '../data/sample/nationalPlacement';
import '../styles/national-placement.css';

type Catalog = Awaited<ReturnType<typeof loadNationalCatalog>>;
type SortKey = 'university' | 'program' | 'recruit_unit' | 'admission_type' | 'round' | CutField | 'basis';
const UNIVERSITY_PAGE = 10, ROW_PAGE = 50;
// 시안(530:85565 · 532:86654) 등급 범위 입력은 "1.0 ~ 9.0"
const DEFAULTS: PlacementFilters = { ...defaultPlacementFilters, min: '1.0', max: '9.0' };
const CUT_CHIPS: CutField[] = ['cut_50', 'cut_70', 'cut_75', 'cut_80', 'cut_85', 'cut_90', 'cut_100'];
const MEAN_CHIPS: [CutField, string][] = [['mean', '평균'], ['mean_university', '대학 반영·환산 평균'], ['mean_all', '전과목 평균'], ['mean_top9', '상위 9과목 평균'], ['mean_main', '국영수사과 평균']];
const TYPE_TABS = ['교과', '종합', '논술', '기타', '전체'];
const grade = (value: string) => { const n = gradeCoordinate(value); return n === null ? value : String(Number(n.toFixed(2))); };

export function NationalPlacement() {
  // 2026-11-25 사용자 요청: 전국 배치표는 공개 입결이라 샘플 모드에서도 실제 자료(전체 대학)를 보여 줘요.
  const compact = useCompactResults('(max-width: 1023px)'), sample = false; // 태블릿 768 시안(1532:148058)도 390과 같은 배치
  // 2026-11-26 사용자 요청: 수시 입결처럼 내 참고 추정 범위(5 to 9 · 전 교과)를 배치표 위에 띠로 보여 줘요
  const student = useStudent();
  const mine = useMemo(() => { const g = student?.data?.grades; const r = g?.length ? fiveToNineFor(g, '전 교과') : null;
    return r?.min != null && r.max != null ? { lo: Math.floor(r.min * 10 + 1e-9) / 10, hi: Math.ceil(r.max * 10 - 1e-9) / 10 } : null; }, [student?.data?.grades]);
  const [catalog, setCatalog] = useState<Catalog | null>(null), [year, setYear] = useState('');
  const [rows, setRows] = useState<NationalPlacementRow[] | null>(null), [error, setError] = useState(''), [indexError, setIndexError] = useState('');
  const [attempt, setAttempt] = useState(0), [indexAttempt, setIndexAttempt] = useState(0);
  const [params] = useSearchParams(), band = (k: 'min' | 'max') => { const v = params.get(k); return v && /^[1-9](\.\d)?$/.test(v) && +v <= 9 ? v : DEFAULTS[k]; };
  const [filters, setFilters] = useState<PlacementFilters>({ ...DEFAULTS, min: band('min'), max: band('max') }); // 5 to 9 "이 등급대 입결 보기"가 ?min=&max=로 넘겨요
  const [view, setView] = useState<'plot' | 'table' | 'coverage'>('plot'), [page, setPage] = useState(0);
  const [sort, setSort] = useState<TableSort<SortKey>>(null), [selected, setSelected] = useState<NationalPlacementRow[] | null>(null);
  const [detailOpen, setDetailOpen] = useState(true), [sheet, setSheet] = useState(false);
  const [head, setHead] = useState<Element | null>(null);
  useEffect(() => { setHead(compact ? null : document.querySelector('.topbar__heading')); }, [compact]);
  useEffect(() => {
    let active = true; setIndexError('');
    (sample ? Promise.resolve(sampleNationalCatalog) : loadNationalCatalog()).then(value => { if (active) { setCatalog(value); setYear([...value.index.years].sort((a, b) => b.year.localeCompare(a.year))[0].year); } })
      .catch(() => { if (active) setIndexError('배치표 목록을 불러오지 못했어요. 다시 시도해 주세요.'); });
    return () => { active = false; };
  }, [indexAttempt, sample]);
  useEffect(() => {
    let active = true; setRows(null); setError(''); setPage(0); setSelected(null);
    const entry = catalog?.index.years.find(y => y.year === year);
    if (catalog && entry) (catalog === sampleNationalCatalog ? Promise.resolve(sampleNationalRows.filter(r => r.year === entry.year)) : loadNationalYear(entry, catalog.collection)).then(value => { if (active) setRows(value); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : '배치표를 불러오지 못했어요.'); });
    return () => { active = false; };
  }, [catalog, year, attempt]);
  const filtered = useMemo(() => filterNationalRows(rows ?? [], filters), [rows, filters]);
  // 2026-11-30 사용자 요청: 같은 대학·전형 원문의 '상위 N과목'을 그 전형의 다른 행에도 꼬리표로 물려줘요
  const ruleMap = usePartialProfiles();
  const partials = useMemo(() => programPartials(rows ?? [], ruleMap), [rows, ruleMap]);
  // 대학·학과를 검색하면(성적이 있을 때) 내 위치에 가까운 대학이 먼저 와요. 사용자가 고른 정렬이 있으면 그걸 써요.
  const [chosenOrder, setChosenOrder] = useState<PlacementOrder | null>(null);
  const autoOrder: PlacementOrder = mine && (filters.university.trim() || filters.query.trim()) ? 'near' : 'name';
  const order: PlacementOrder = chosenOrder === 'near' && !mine ? 'name' : chosenOrder ?? autoOrder;
  // 2026-11-30 사용자 결정(2안): 규칙이 있는 '상위 N과목' 대학은 내 과목을 그 대학 방식으로 골라 다시 낸 범위를 그 대학 줄에만 보여 줘요
  // 관리자가 '전 과목'으로 확인했거나 범위를 다르게 확인한 대학은 규칙 범위로 다시 계산하지 않아요
  const released = useReleasedRules(), selection = useSelectionProfiles();
  const ownRanges = useMemo(() => { const g = student?.data?.grades, out = new Map<string, { lo: number; hi: number; label: string }>();
    if (!g?.length) return out;
    for (const [u, rule] of partialRules(released)) { const p = ruleMap.get(u), r = p && (p.source === 'rule' || (p.source === 'review' && p.label === ruleSelectionLabel(rule))) ? partialFiveToNine(g, rule) : null; if (r && p) out.set(u, { lo: r.lo, hi: r.hi, label: p.label }); }
    // 11-30 사용자 결정(①): 환산 규칙이 없는 대학도 원문 반영 범위대로 내 과목을 골라 9등급 참고 범위로(관리자가 '전 과목'으로 확인한 상위 N과목 추정은 빼요)
    for (const [u, prof] of methodProfiles(released, selection)) {
      if (out.has(u) || (ruleMap.get(u) === null && ruleSelectionLabel(prof))) continue;
      // 내 전 과목 범위와 같으면 따로 그리지 않아요(같은 띠 반복). 문구는 상위 N과목이면 짧게
      const r = partialFiveToNine(g, prof); if (r && !(mine && r.lo === mine.lo && r.hi === mine.hi)) out.set(u, { lo: r.lo, hi: r.hi, label: ruleSelectionLabel(prof) ?? prof.label });
    }
    return out; }, [student?.data?.grades, released, ruleMap, selection, mine]);
  // 행마다 비교할 내 범위: 그 대학 방식 범위가 있으면 그것, 없으면 일부 과목 행은 null(비교 안 함), 나머지는 전 과목 범위
  const rangeOf = useCallback((r: NationalPlacementRow) => ownRanges.get(currentUniversityName(r.university)) ?? (partialFor(partials.get(`${r.university}|${r.program}`), r) ? null : mine), [partials, ownRanges, mine]);
  const groups = useMemo(() => orderUniversities(universityPoints(filtered, filters.cut), order, mine, rangeOf), [filtered, filters.cut, order, mine, rangeOf]);
  const searching = !!(filters.university.trim() || filters.query.trim());
  const alternatives = useMemo(() => {
    const visible = new Set(filtered.map(r => r.university));
    return (Object.keys(STATISTIC_LABELS) as CutField[]).filter(cut => cut !== filters.cut).map(cut => ({ cut,
      names: [...new Set(filterNationalRows(rows ?? [], { ...filters, cut }).map(r => r.university))].filter(name => !visible.has(name)) })).filter(item => item.names.length);
  }, [rows, filtered, filters]);
  const collectedMatches = useMemo(() => filters.university.trim()
    ? catalog?.collection.universities.filter(e => matchesUniversity(e.university, filters.university)) ?? [] : [], [catalog, filters.university]);
  const tableValue = (row: NationalPlacementRow, key: SortKey) => key in STATISTIC_LABELS ? statisticValue(row, key as CutField) : key === 'basis' ? statisticDetail(row, filters.cut) : row[key as 'university'];
  const sorted = sort ? sortTableRows(filtered, sort, tableValue, key => key in STATISTIC_LABELS) : orderRows(filtered, order, mine, filters.cut, rangeOf);
  const tableColumns: [SortKey, string][] = [['university', '대학·캠퍼스'], ['recruit_unit', '모집단위'], ['program', '전형'], ['admission_type', '유형'], ['round', '시기'], [filters.cut, STATISTIC_LABELS[filters.cut]], ['basis', '산출 기준·대상']];
  const pages = Math.max(1, Math.ceil((view === 'plot' ? groups.length : filtered.length) / (view === 'plot' ? UNIVERSITY_PAGE : ROW_PAGE)));
  const current = Math.min(page, pages - 1), bounds = placementBounds(filters);
  const patch = (next: Partial<PlacementFilters>) => { setFilters(f => ({ ...f, ...next })); setPage(0); setSelected(null); };
  const reset = () => { setFilters({ ...DEFAULTS }); setSort(null); setPage(0); };
  const chooseCut = (cut: CutField) => { patch({ cut }); setSort(null); };
  const chooseYear = (value: string) => { setYear(value); setPage(0); };
  const years = catalog ? [...catalog.index.years].sort((a, b) => a.year.localeCompare(b.year)).map(y => y.year) : [];
  const range = `등급 ${grade(filters.min)}~${grade(filters.max)}`;
  const cutLabel = STATISTIC_LABELS[filters.cut];
  const pending = catalog ? catalog.collection.universities.length - groups.length : 0;
  const collectedCount = catalog?.collection.universities.length ?? 0;
  const universitySearch = <label className="text-input np-search"><Icon name="search" size={20} /><input type="search" aria-label="대학 검색" value={filters.university} onChange={e => patch({ university: e.target.value })} placeholder="대학 검색 (예: 강원, 경북)" /></label>;
  const querySearch = <label className="text-input np-search"><Icon name="search" size={20} /><input type="search" aria-label="학과·전형 검색" value={filters.query} onChange={e => patch({ query: e.target.value })} placeholder="학과·전형 검색 (예: 간호, 교과)" /></label>;
  const detail = <div className="np-detail">
    <div className="np-detail__line">
      <div className="np-field"><span className="np-label">입결 학년도</span><SegmentedControl label="입결 학년도" value={year} onChange={chooseYear} options={years.map(y => ({ value: y, label: y }))} /></div>
      <div className="np-field"><span className="np-label">모집시기</span><SegmentedControl label="모집시기" value={filters.round} onChange={round => patch({ round })} options={[{ value: '수시', label: '수시' }, { value: '정시', label: '정시' }]} /></div>
      <div className="np-field"><span className="np-label">입결 지표</span><SegmentedControl label="입결 지표" value={filters.metric} onChange={metric => patch({ metric })} options={[{ value: '교과등급', label: '교과등급' }, { value: '수능등급', label: '수능등급' }]} /></div>
    </div>
    <div className="np-field np-field--cuts" role="group" aria-label="컷·통계 기준"><span className="np-label" aria-hidden="true">컷·통계 기준</span><div className="np-chips">
      <div><span className="np-chip-group">컷</span>{CUT_CHIPS.map(cut => <button key={cut} type="button" className="filter-chip" aria-pressed={filters.cut === cut} onClick={() => chooseCut(cut)}>{STATISTIC_LABELS[cut]}</button>)}</div>
      <div><span className="np-chip-group">평균</span>{MEAN_CHIPS.map(([cut, label]) => <button key={cut} type="button" className="filter-chip" aria-pressed={filters.cut === cut} onClick={() => chooseCut(cut)}>{label}</button>)}</div>
    </div></div>
    <div className="np-field"><span className="np-label">등급 범위</span><div className="np-range">
      <label className="text-input np-grade"><input type="number" min="1" max="9" step="0.1" aria-label="등급 범위 시작" value={filters.min} onChange={e => patch({ min: e.target.value })} /></label><span aria-hidden="true">~</span>
      <label className="text-input np-grade"><input type="number" min="1" max="9" step="0.1" aria-label="등급 범위 끝" value={filters.max} onChange={e => patch({ max: e.target.value })} /></label>
      <span className="np-hint">1~9 사이, 0.1 단위</span></div></div>
    <div className="np-field"><span className="np-label">특별전형</span><div className="np-range">
      <button type="button" className="filter-chip" aria-pressed={!!filters.special} onClick={() => patch({ special: !filters.special })}>특별전형 포함</button>
      <span className="np-hint">특성화고·기회균형·농어촌 등은 모집 인원이 적어 값이 튈 수 있어 기본으로 숨겨요</span></div></div>
  </div>;
  const viewTabs = catalog && <SegmentedControl label="배치표 보기" value={view} onChange={value => { setView(value); setPage(0); }} options={[{ value: 'plot', label: compact ? '좌표' : '좌표 배치표' }, { value: 'table', label: compact ? '목록' : '전체 목록' }, { value: 'coverage', label: `수집 대학 ${collectedCount}` }]} />;
  const chipSelect = (label: string, text: string, on: boolean, value: string, onChange: (v: string) => void, options: [string, string][]) =>
    <label className="filter-chip" data-on={on || undefined}><span aria-hidden="true">{text} <span className="np-caret">▾</span></span><select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
  const orders = PLACEMENT_ORDERS.filter(([value]) => value !== 'near' || mine);
  const orderLabel = orders.find(([value]) => value === order)?.[1] ?? '가나다순';
  const orderChip = chipSelect('정렬', orderLabel, order !== autoOrder, order, v => { setChosenOrder(v as PlacementOrder); setSort(null); setPage(0); }, orders);
  return <section className="student-screen national-placement" data-slug="national-placement" aria-label="전국 대학 배치표">
    {head && createPortal(<><h1 className="np-title">전국 대학 배치표</h1><p className="np-lead">대학이 발표한 지난 입결의 위치를 살펴봐요</p></>, head)}
    {compact ? <div className="np-head"><h2>전국 대학 배치표</h2><p className="np-lead">대학이 발표한 지난 입결의 위치를 살펴봐요</p>
      <div className="np-head__row"><span className="data-status-badge np-asof">데이터 기준일 {dataAsOf}</span><Link className="np-link" to="/admission-results">대학별 입결 보기 ›</Link></div></div>
      : <ScreenActions><span className="data-status-badge np-asof">데이터 기준일 {dataAsOf}</span><Link className="button-outline" to="/admission-results">대학별 입결 보기</Link></ScreenActions>}
    {indexError ? <div role="alert" className="empty-state"><p>{indexError}</p><button className="button-outline" onClick={() => setIndexAttempt(n => n + 1)}>목록 다시 불러오기</button></div>
      : !catalog ? <p role="status">전국 배치표 목록을 읽고 있어요.</p> : <>
        {compact ? <>
          {universitySearch}
          <div className="np-chiprow" aria-label="배치표 조회 조건">
            <button type="button" className="filter-chip" onClick={() => setSheet(true)}><Icon name="sliders-horizontal" size={16} />전체 조건</button>
            {chipSelect('입결 학년도', `${year}학년도`, year !== years[years.length - 1], year, chooseYear, years.map(y => [y, `${y}학년도`]))}
            {chipSelect('모집시기', filters.round, filters.round !== DEFAULTS.round, filters.round, round => patch({ round }), [['수시', '수시'], ['정시', '정시']])}
            {chipSelect('입결 지표', filters.metric, filters.metric !== DEFAULTS.metric, filters.metric, metric => patch({ metric }), [['교과등급', '교과등급'], ['수능등급', '수능등급']])}
            {chipSelect('컷·통계 기준', cutLabel, filters.cut !== DEFAULTS.cut, filters.cut, v => chooseCut(v as CutField), (Object.entries(STATISTIC_LABELS) as [string, string][]))}
            <button type="button" className="filter-chip" data-on={filters.min !== DEFAULTS.min || filters.max !== DEFAULTS.max || undefined} onClick={() => setSheet(true)}>{range} <span className="np-caret" aria-hidden="true">▾</span></button>
            <button type="button" className="filter-chip" data-on={!!filters.query.trim() || undefined} onClick={() => setSheet(true)}>{filters.query.trim() ? `학과·전형: ${filters.query.trim()}` : '학과·전형'} <span className="np-caret" aria-hidden="true">▾</span></button>
            <button type="button" className="filter-chip" aria-pressed={!!filters.special} onClick={() => patch({ special: !filters.special })}>특별전형 포함</button>
          </div>
          {viewTabs}
          {sheet && <Modal label="조회 조건" onClose={() => setSheet(false)}><div className="section-row"><h3 className="t-heading-3">조회 조건</h3><button className="button-outline" onClick={() => setSheet(false)}>닫기</button></div>
            {querySearch}{detail}<div className="toolbar sheet-actions"><button className="button-outline" onClick={reset}>조건 초기화</button><button className="button-primary" onClick={() => setSheet(false)}>대학 {groups.length}곳 보기</button></div></Modal>}
        </> : <section className="np-card np-conditions" aria-label="배치표 조회 조건">
          <div className="np-search-row">{universitySearch}{querySearch}<button className="button-outline" onClick={reset}>조건 초기화</button></div>
          <div className="np-toggle"><button type="button" aria-expanded={detailOpen} onClick={() => setDetailOpen(o => !o)}>상세 조건 {detailOpen ? '▴' : '▾'}</button><span>{year}학년도 · {filters.round} · {filters.metric} · {cutLabel} · {range}</span></div>
          {detailOpen && detail}
        </section>}
        {!bounds && <p className="error-note" role="alert">등급 범위는 1~9 사이에서 시작 값이 끝 값보다 작거나 같게 입력해 주세요.</p>}
        <section className="np-card np-result" aria-label="전국 배치표 조회 결과" aria-busy={!rows && !error}>
          <div className="np-result__head"><div><h3>{year}학년도 · {filters.metric} {cutLabel}</h3>{rows && <p role="status">대학 {groups.length}곳 · 원문 {filtered.length.toLocaleString()}행</p>}</div>{!compact && viewTabs}</div>
          {view !== 'coverage' && <SegmentedControl label="전형 유형" value={filters.type} onChange={type => patch({ type })} options={TYPE_TABS.map(t => ({ value: t, label: t }))} />}
          {view !== 'coverage' && <div className="np-status">
            <div className="np-mine"><span className="np-label">내 위치</span>{mine
                ? <><strong className="num">약 {mine.lo.toFixed(1)}~{mine.hi.toFixed(1)}</strong><span className="data-status-badge">참고 추정</span><Link className="np-link" to="/five-to-nine?view=mine">5 to 9에서 근거 보기 ›</Link></>
                : <><span className="data-status-badge">성적 필요</span><p>성적을 입력하면 배치표 위에 내 환산 범위를 보여 드려요 <Link className="np-link" to="/grade-input">성적 입력하기 ›</Link></p></>}</div>
            <div className="np-pending"><span className="data-status-badge">준비 중</span><p>{sample ? SAMPLE_PENDING_NOTE : `수집 대학 중 ${pending}곳은 좌표를 찍지 않았어요`}</p><button type="button" className="np-link" onClick={() => { setView('coverage'); setPage(0); }}>수집 대학에서 원문 보기 ›</button></div>
          </div>}
          {view !== 'coverage' && rows && !error && alternatives.length > 0 && (searching || !filtered.length) && <div className="national-coverage-note" role="note">
            <p>지금 보이지 않는 대학도 다른 통계로 볼 수 있어요.</p>
            <div className="national-statistic-actions">{alternatives.map(item => <button key={item.cut} className="filter-chip" onClick={() => chooseCut(item.cut)} aria-label={`${STATISTIC_LABELS[item.cut]}으로 보기`}>{STATISTIC_LABELS[item.cut]} · 추가 {item.names.length}곳</button>)}</div>
          </div>}
          {view !== 'coverage' && rows && !error && collectedMatches.length > 0 && <details className="national-coverage-note" open={!filtered.length}>
            <summary>검색한 대학의 수집 자료 {collectedMatches.length}곳 · 좌표가 없어도 원문 보기</summary>
            <ul>{collectedMatches.map(entry => <li key={entry.university}><Link to={`/admission-results?view=collected&cu=${encodeURIComponent(entry.university)}`}>{entry.university} 수집 자료</Link><span className="t-caption text-muted"> · {entry.years.join('·')}학년도</span></li>)}</ul>
          </details>}
          {error ? <div role="alert"><p>{error}</p><button className="button-outline" onClick={() => setAttempt(n => n + 1)}>자료 다시 불러오기</button></div>
            : !rows ? <p role="status">{year}학년도 배치표를 읽고 있어요.</p>
              : view === 'coverage' ? <PlacementCoverage key={JSON.stringify([year, filters])} collection={catalog.collection} rows={rows} filters={filters} year={year} onChoose={(university, cut) => { patch({ university, cut, min: DEFAULTS.min, max: DEFAULTS.max }); setSort(null); setView('plot'); }} />
                : !filtered.length ? <div className="empty-state"><h4 className="t-heading-3">조건에 맞는 입결 좌표가 없어요</h4><p>대학·학과 검색이나 학년도·지표·컷 기준을 바꿔 보세요. 9등급제와 선택한 컷 수치가 명시된 자료만 표시해요.</p></div> : <>
                  <div className="np-order-row">{view === 'plot' ? <p className="np-caption">가로 = 발표 등급 · 1이 왼쪽 · 세로 위치는 {order === 'name' ? '대학 가나다순' : orderLabel}</p> : <span />}{orderChip}</div>
                  {view === 'plot' ? <>
                    <NationalPlot key={JSON.stringify([year, current, filters])} groups={groups.slice(current * UNIVERSITY_PAGE, (current + 1) * UNIVERSITY_PAGE)} cut={filters.cut} mine={mine} rangeOf={rangeOf} ownRanges={ownRanges} onSelect={setSelected} />
                  </> : <div className="table-scroll"><table className="data-table national-table"><caption className="sr-only">전국 대학 수집 입결 목록</caption><thead><tr>{tableColumns.map(([key, label]) => <SortableHeader key={key} column={key} label={label} sort={sort} onSort={key => { setSort(s => nextTableSort(s, key)); setPage(0); }} />)}<th scope="col">상세</th></tr></thead>
                    <tbody>{sorted.slice(current * ROW_PAGE, (current + 1) * ROW_PAGE).map(r => <tr key={r.id}>{tableColumns.map(([key]) => <td key={key}>{tableValue(r, key) || '—'}{key === filters.cut && smallSample(r) && <span className="np-thin-tag">표본 적음</span>}{key === filters.cut && <PartialSubjectBadge basis={r.basis} program={partialFor(partials.get(`${r.university}|${r.program}`), r)} />}</td>)}<td><button className="text-button" onClick={() => setSelected([r])} aria-label={`${r.university} ${r.program} ${r.recruit_unit} 원문 상세`}>원문·상세</button></td></tr>)}</tbody></table></div>}
                  <nav className="np-pagination" aria-label="배치표 페이지"><button className="button-outline" disabled={!current} onClick={() => setPage(p => p - 1)}>이전</button><span>{current + 1} / {pages}</span><button className="button-outline" disabled={current + 1 >= pages} onClick={() => setPage(p => p + 1)}>다음</button></nav>
                </>}
        </section>
        <details className="trace-accordion np-trace"><summary>어떻게 찍었나요?<Icon name="chevron-down" size={20} /></summary><ol>
          <li>점은 대학이 발표한 9등급제 단일 수치를 그대로 찍었어요. 가로 위치 = 발표 등급이고, 겹치는 점만 위아래로 나눴어요.</li>
          <li>통계마다 대상과 산출 기준이 달라요. 평균을 컷으로 바꾸거나 서로 다른 컷을 같은 값으로 묶지 않아요.</li>
          <li>같은 대학 · 같은 값 · 같은 전형 유형은 점 하나로 묶고, 옆 숫자가 원문 행 수예요. 점을 누르면 원문을 볼 수 있어요.</li>
          <li>원문 대조와 이용 조건 확인 전 참고자료예요. 좌표가 없는 대학도 ‘수집 대학’에서 제외 사유와 원문을 볼 수 있어요.</li>
          <li>수집 여부와 좌표 표시 여부는 달라요. 다른 학년도 · 다른 통계는 조건을 바꿔 봐요.</li>
          {rows && <li><strong>이번 화면: 대학 {groups.length}곳 · 원문 {filtered.length.toLocaleString()}행 · 좌표 없음 {pending}곳</strong></li>}
        </ol></details>
        <p className="disclaimer-note np-note"><Icon name="info" size={16} /><span>대학이 발표한 지난 입결을 옮긴 자료예요 · 대학마다 반영 교과와 산출 기준이 달라요 · 성적 판정과 계산에 쓰지 않아요 · 대학 공식 자료가 최종 기준이에요 · 데이터 기준일 {dataAsOf} · {sample ? '샘플의 대학·숫자는 예시예요' : '원문 대조 전 참고자료예요'}</span></p>
      </>}
    {selected && catalog && <NationalSource key={selected[0].id} records={selected} cut={filters.cut} collection={catalog.collection} onClose={() => setSelected(null)} partials={partials} />}
  </section>;
}

// 원형 표식은 SVG로 그려요(base.css 모서리 0 규칙). 교과 ● · 종합 ○ · 논술 ■ · 기타 □
function Mark({ type }: { type: string }) {
  const fill = type === '교과' || type === '논술' ? 'np-mark--fill' : '';
  // design.md cut-dot-plot: 교과 ● · 종합 ○ · 논술 ◆ 채운 마름모 · 기타 ◇ 빈 마름모
  return <svg className={`np-mark ${fill}`} viewBox="0 0 11 11" aria-hidden="true">{type === '교과' || type === '종합' ? <circle cx="5.5" cy="5.5" r="5" /> : <polygon points="5.5,0.5 10.5,5.5 5.5,10.5 0.5,5.5" />}</svg>;
}
const BUCKETS = ['교과', '종합', '논술', '기타'];
/** 시안 D5: 같은 대학 점끼리 0.15등급 안으로 붙으면 아래 줄로 내려요(교과 → 종합 → 논술 → 기타 순으로 자리를 잡아요). 같은 값이라도 전형 유형이 다르면 따로 찍어요. 가로 위치는 항상 정확한 값. */
function plotPoints(points: ReturnType<typeof universityPoints>[number]['points'], width: number) {
  const split = points.flatMap(point => {
    const byType = new Map<string, NationalPlacementRow[]>();
    for (const r of point.records) byType.set(typeBucket(r.admission_type), [...byType.get(typeBucket(r.admission_type)) ?? [], r]);
    return [...byType].map(([bucket, records]) => ({ value: point.value, bucket, records }));
  }).sort((a, b) => BUCKETS.indexOf(a.bucket) - BUCKETS.indexOf(b.bucket) || a.value - b.value);
  const lanes: number[][] = [];
  return split.map(point => {
    let lane = lanes.findIndex(values => values.every(v => Math.abs(v - point.value) > 0.15 - 1e-9));
    if (lane === -1) lane = lanes.push([]) - 1;
    lanes[lane].push(point.value);
    return { ...point, x: (point.value - 1) / 8 * width, lane };
  });
}

function NationalPlot({ groups, cut, mine, rangeOf, ownRanges, onSelect }: { groups: ReturnType<typeof universityPoints>; cut: CutField; mine: { lo: number; hi: number } | null; rangeOf: (r: NationalPlacementRow) => { lo: number; hi: number } | null; ownRanges: Map<string, { lo: number; hi: number; label: string }>; onSelect: (rows: NationalPlacementRow[]) => void }) {
  const axis = useRef<HTMLDivElement>(null), [width, setWidth] = useState(848);
  useLayoutEffect(() => {
    const element = axis.current;
    if (!element) return;
    const measure = () => setWidth(element.getBoundingClientRect().width || 848);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const grid = Array.from({ length: 17 }, (_, i) => <i key={i} className="np-gridline" style={{ left: `${i / 16 * 100}%` }} aria-hidden="true" />);
  const pct = (v: number) => `${(Math.min(9, Math.max(1, v)) - 1) / 8 * 100}%`, mid = mine && (mine.lo + mine.hi) / 2;
  // 수시 입결과 같은 모양: 범위 띠(accent-soft) + 가운데 선(accent), 점보다 아래 층
  // 2026-12-01 사용자 결정(②): 그 대학 방식 범위(own)는 빗금 + 점선 테두리 · 점선 가운데 선으로 그려 공통 범위 띠와 구분해요
  const bandOf = (m: { lo: number; hi: number } | null | undefined, own = false) => m && <><i className={own ? 'np-band np-band--own' : 'np-band'} aria-hidden="true" style={{ left: pct(m.lo), width: `calc(${pct(m.hi)} - ${pct(m.lo)})` }} /><i className={own ? 'np-mine-line np-mine-line--own' : 'np-mine-line'} aria-hidden="true" style={{ left: pct((m.lo + m.hi) / 2) }} /></>;
  // 2026-12-01 사용자 요청: '내 ○○ 약 x~y'는 줄 이름 옆이 아니라 빗금 띠에 마우스를 올리거나(누르면) 띠 위 말풍선으로
  const ownTip = (m: { lo: number; hi: number; label: string }) => <span className="np-own-hit" tabIndex={0} role="note" aria-label={`이 대학 방식으로 고른 내 범위: ${m.label} 약 ${m.lo.toFixed(1)}~${m.hi.toFixed(1)}`}
    style={{ left: pct(m.lo), width: `calc(${pct(m.hi)} - ${pct(m.lo)})` }}><span className="np-bubble np-own-tip" aria-hidden="true">내 {m.label} 약 {m.lo.toFixed(1)}~{m.hi.toFixed(1)}</span></span>;
  const band = bandOf(mine);
  return <div className="result-plot np-plot">
    <div className="np-legend" aria-hidden="true">{['교과', '종합', '논술', '기타'].map(t => <span key={t}><Mark type={t} />{t}</span>)}<span className="np-legend__thin"><Mark type="교과" />흐린 점 = 50%·70% 컷 같음(표본 적음)</span></div>
    <div className="np-rows">
      {mine && <div className="np-row np-bubble-row" aria-hidden="true"><div /><div className="np-row__cell"><span className="np-bubble" style={{ left: pct(mid!) }}>내 환산 범위 약 {mine.lo.toFixed(1)}~{mine.hi.toFixed(1)}</span></div></div>}
      {groups.map(group => { const points = plotPoints(group.points, width), lanes = Math.max(...points.map(p => p.lane)) + 1, logo = universityLogoFile(group.university), name = currentUniversityName(group.university);
        // 줄 띠: 그 대학 방식 범위가 있으면 그것, 줄의 모든 점이 일부 과목인데 범위가 없으면 띠 없음, 아니면 전 과목 범위
        const own = ownRanges.get(name), allPartial = group.points.every(p => p.records.every(r => rangeOf(r) !== mine)), rowBand = own ? bandOf(own, true) : allPartial ? null : band;
        return <div className="np-row" key={group.university} style={{ '--np-lanes': lanes - 1 } as CSSProperties}>
          <div className="np-row__head">{logo ? <img className="np-logo" src={`${import.meta.env.BASE_URL}assets/universities/${logo}`} alt="" width={20} height={20} loading="lazy" /> : <span className="np-monogram" aria-hidden="true">{name.slice(0, 1)}</span>}<span>{name}</span></div>
          <div className="np-row__cell">{grid}{rowBand}{own && ownTip(own)}
            {points.map(point => { const thin = point.records.every(smallSample), note = thin ? ' · 표본 적음(50%·70% 컷 같음)' : '';
              return <button type="button" key={`${point.value}-${point.bucket}`} className={thin ? 'np-dot np-dot--thin' : 'np-dot'} style={{ left: point.x, '--np-lane': point.lane } as CSSProperties} onClick={() => onSelect(point.records)}
              title={`${group.university} · ${point.bucket} · ${point.value}등급 · ${point.records.length}행${note}`}
              aria-label={`${group.university} ${STATISTIC_LABELS[cut]} ${point.value}등급, ${point.bucket}, 원문 ${point.records.length}행${note} 상세`}><Mark type={point.bucket} />{point.records.length > 1 && <span className="np-count" aria-hidden="true">{point.records.length}</span>}</button>; })}
          </div>
        </div>;
      })}
      <div className="np-row np-axis" aria-hidden="true"><div /><div className="np-row__cell" ref={axis}>{grid}{band}{Array.from({ length: 9 }, (_, i) => <span key={i} style={{ left: `${i / 8 * 100}%` }}>{i + 1}</span>)}</div></div>
    </div>
  </div>;
}

function NationalSource({ records, cut, collection, onClose, partials }: { records: NationalPlacementRow[]; cut: CutField; collection: Catalog['collection']; onClose: () => void; partials: Map<string, ProgramPartial> }) {
  const [chosen, setChosen] = useState<NationalPlacementRow | null>(records.length === 1 ? records[0] : null);
  const [row, setRow] = useState<ResultRow | null>(null), [error, setError] = useState(''), [attempt, setAttempt] = useState(0), [page, setPage] = useState(0);
  useEffect(() => {
    let active = true; setRow(null); setError('');
    if (chosen) (collection === sampleNationalCatalog.collection ? Promise.resolve(sampleSourceRow(chosen)) : loadPlacementSource(chosen, collection)).then(value => { if (active) setRow(value); }).catch(e => { if (active) setError(e instanceof Error ? e.message : '원문 자료를 불러오지 못했어요.'); });
    return () => { active = false; };
  }, [chosen, collection, attempt]);
  return <Modal wide label="배치표 입결 원문 상세" onClose={onClose}>
    <div className="section-row"><h3 className="t-heading-3">{records[0].university} · {records[0].year}학년도</h3><button className="button-outline" onClick={onClose}>닫기</button></div>
    {chosen ? <><div className="national-coverage-note"><strong>{STATISTIC_LABELS[cut]} · {statisticValue(chosen, cut)}등급</strong> <PartialSubjectBadge basis={chosen.basis} program={partialFor(partials.get(`${chosen.university}|${chosen.program}`), chosen)} /><p>{statisticDetail(chosen, cut)}</p>{smallSample(chosen) && <p className="np-thin-note">표본 적음 · 50%·70% 컷이 {chosen.cut_50}등급으로 같아요. 합격자가 아주 적었을 수 있어 참고만 해 주세요.</p>}</div>{records.length > 1 && <button className="button-outline" onClick={() => setChosen(null)}>같은 위치의 {records.length}행 보기</button>}
      {error ? <div role="alert"><p>{error}</p><button className="button-outline" onClick={() => setAttempt(n => n + 1)}>원문 다시 불러오기</button></div> : row ? <CollectedResultFields row={row} /> : <p role="status">원문 자료를 읽고 있어요.</p>}</>
      : <><p>같은 위치의 원문 {records.length}행이에요. 확인할 전형·모집단위를 선택해 주세요.</p><div className="national-source-options">{records.slice(page * 20, (page + 1) * 20).map(r => <button className="button-outline" key={r.id} onClick={() => setChosen(r)}><span>{r.recruit_unit} · {r.program} · {r.round}</span><span className="t-caption text-muted">{r.basis || '산출 기준 미기재'}</span></button>)}</div>
        {records.length > 20 && <nav className="toolbar" aria-label="같은 좌표 원문 페이지"><button className="button-outline" disabled={!page} onClick={() => setPage(p => p - 1)}>이전</button><span>{page + 1} / {Math.ceil(records.length / 20)}</span><button className="button-outline" disabled={(page + 1) * 20 >= records.length} onClick={() => setPage(p => p + 1)}>다음</button></nav>}</>}
  </Modal>;
}

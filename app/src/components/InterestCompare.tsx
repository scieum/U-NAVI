// 수시 입결 · 내 비교 (Figma admission-results 1440-compare 762:282739 · 390-compare 767:296407 · 빈 상태 767:302831 · 추가 767:309525).
// 하트로 담은 학과(최대 10개)의 같은 학년도 컷을 한 그래프에 놓고, 오른쪽에서 고른 학과의 3개년 값을 봐요. 판정 이름은 붙이지 않아요(NEVER-1).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { yearUnitKey } from '../domain/yearNames';
import { FAMILIES, familyOf, regionOf } from '../domain/compareFilters';
import { loadUnivMap } from '../data/univMap';
import { loadTierDraft } from '../data/deptTier';
import type { Campus } from '../domain/univMap';
import type { FieldRow } from '../domain/univWiki';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { loadSusiIndex, loadSusiRows } from '../data/susiResults';
import { useSampleMode } from '../data/sample/mode';
import { dataAsOf } from '../data/catalog';
import type { CollectedIndex } from '../domain/collectedResults';
import type { ResultRow } from '../domain/resultReview';
import type { Interest } from '../domain/interests';
import { axisRange, axisTicks, axisMinorTicks, TYPE_TABS, typeTab, type TypeTab } from '../domain/resultBrowse';
import { gradeCut } from '../domain/universityResultPlot';
import { interestRows, yearCut } from '../domain/interestRows';
import { collectedUniversityCandidates, currentUniversityName, matchesUniversityIdentity } from '../domain/universityIdentity';
import { fiveToNineFor } from '../domain/results';
import { usePinchZoom } from './usePinchZoom';
import { studentDb, useStudent } from '../store/studentDb';
import { UniversityLogo } from './UniversityLogo';
import { Icon } from './Icon';
import { SegmentedControl } from './SegmentedControl';
import { InterestButton } from './InterestButton';
import { RemoveInterestDialog } from './RemoveInterestDialog';
import { Modal } from './Modal';
import { CollectedResultFields } from './CollectedResultFields';
import { SelectedDetail } from './UniversityResultOverview';
import { PrepareProgram } from './PrepareProgram';
import { ScreenActions } from './ScreenActions';
import '../styles/university-result-overview.css';

export const COMPARE_MAX = 10; // 그래프에 한 번에 올리는 수. 관심(하트)은 더 담을 수 있어요.
// 그래프에 올릴 학과(하트와 별개). 없으면 먼저 담은 10개, 고른 뒤에 새로 담은 학과는 자리가 있으면 들어와요.
const GRAPH_KEY = 'unavi.interest-graph';
type Graph = { ids: string[]; at: string };
function readGraph(): Graph | null {
  try { const v = JSON.parse(localStorage.getItem(GRAPH_KEY) ?? 'null'); return v && Array.isArray(v.ids) && typeof v.at === 'string' ? { ids: v.ids.filter((x: unknown): x is string => typeof x === 'string'), at: v.at } : null; }
  catch { return null; }
}
function onGraph(all: Interest[], graph: Graph | null) {
  const chosen = graph ? all.filter(i => graph.ids.includes(i.id) || i.created_at > graph.at) : [];
  return (chosen.length ? chosen : all).slice(0, COMPARE_MAX); // 고른 학과의 하트를 모두 뺐으면 먼저 담은 순서로
}
const short = (u: string) => currentUniversityName(u);
const narrow = () => typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 1023px)').matches;
const PAN_MIN = 1, PAN_SPAN = 8; // 그래프 아래 이동 막대: 전체 1~9등급(대학별과 같음)
type Loaded = Record<string, ResultRow[] | 'error'>;

function Mark({ type }: { type: string }) {
  return <svg className="ic-mark" viewBox="0 0 12 12" aria-hidden="true">{type === '교과' ? <circle cx="6" cy="6" r="5" />
    : type === '종합' ? <circle cx="6" cy="6" r="4.2" className="is-open" /> : type === '논술' ? <rect x="2.5" y="2.5" width="7" height="7" transform="rotate(45 6 6)" />
      : <rect x="3" y="3" width="6" height="6" transform="rotate(45 6 6)" className="is-open" />}</svg>;
}

export function InterestCompare({ tabs }: { tabs: ReactNode }) {
  const interests = useLiveQuery(() => studentDb.interests.toArray().then(l => l.sort((a, b) => a.created_at.localeCompare(b.created_at))), []);
  const [index, setIndex] = useState<CollectedIndex | null>(null), [indexError, setIndexError] = useState('');
  const [loaded, setLoaded] = useState<Loaded>({});
  const [tab, setTab] = useState<TypeTab>('전체'), [view, setView] = useState<'plot' | 'table'>('plot'), [year, setYear] = useState('');
  const [picked, setPicked] = useState(''), [adding, setAdding] = useState(false), [opened, setOpened] = useState<ResultRow | null>(null), [sheet, setSheet] = useState(false);
  const sample = useSampleMode() && import.meta.env.VITE_SUSI_DESIGN_FIXTURE === 'true';
  // 지역 · 계열 칩(시안 1440-compare): 캠퍼스 위치(univ-map)와 계열표(dept-tier) — 못 읽으면 칩만 '전체'로 남아요
  const [region, setRegion] = useState(''), [family, setFamily] = useState('');
  const [campuses, setCampuses] = useState<readonly Campus[]>([]), [fields, setFields] = useState<readonly FieldRow[]>([]);
  useEffect(() => { let live = true; loadUnivMap().then(m => { if (live) setCampuses(m.campuses); }).catch(() => {}); loadTierDraft().then(d => { if (live) setFields(d.fields); }); return () => { live = false; }; }, []);
  const student = useStudent();
  useEffect(() => { let live = true; loadSusiIndex().then(v => { if (live) setIndex(v); }).catch(e => { if (live) setIndexError(e instanceof Error ? e.message : '입결 목록을 읽지 못했어요.'); }); return () => { live = false; }; }, []);
  const [graph, setGraph] = useState(readGraph), [choosingGraph, setChoosingGraph] = useState(false);
  const saveGraph = (ids: string[]) => { const g = { ids, at: new Date().toISOString() }; setGraph(g); setChoosingGraph(false); try { localStorage.setItem(GRAPH_KEY, JSON.stringify(g)); } catch { /* 이 화면에서만 유지 */ } };
  const shown = onGraph(interests ?? [], graph);
  const names = index?.universities.map(e => e.university) ?? [];
  const wanted = [...new Set(shown.map(i => i.university))].join('|');
  useEffect(() => {
    if (!index) { if (indexError) setLoaded(p => Object.fromEntries(wanted.split('|').filter(Boolean).map(u => [u, p[u] ?? 'error']))); return; }
    let live = true;
    for (const university of wanted ? wanted.split('|') : []) {
      if (loaded[university]) continue;
      const entries = index.universities.filter(e => collectedUniversityCandidates(university, names).includes(e.university));
      Promise.all(entries.map(e => loadSusiRows(e))).then(all => { if (live) setLoaded(p => ({ ...p, [university]: all.flat() })); })
        .catch(() => { if (live) setLoaded(p => ({ ...p, [university]: 'error' })); });
    }
    return () => { live = false; };
  }, [index, wanted, indexError]);

  const items = useMemo(() => shown.map(i => {
    const all = loaded[i.university];
    const match = Array.isArray(all) ? interestRows(i, all) : { rows: [], unit: '', programMatched: false };
    const latest = [...match.rows].sort((a, b) => Number(b.result_year) - Number(a.result_year))[0];
    return { interest: i, ...match, loading: all === undefined, failed: all === 'error', type: latest ? typeTab(latest) : '',
      region: regionOf(i.university, campuses), family: familyOf(i.university, match.unit || i.department || '', fields) };
  }), [shown.map(i => i.id).join('|'), loaded, campuses, fields]);
  const years = [...new Set(items.flatMap(x => x.rows.filter(r => gradeCut(r) !== null || gradeCut(r, 'cut_50') !== null).map(r => r.result_year)))].sort().reverse();
  const chosenYear = years.includes(year) ? year : years[0] ?? '';
  const regions = [...new Set(items.map(x => x.region).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  const count = (key: 'region' | 'family', v: string) => items.filter(x => x[key] === v).length;
  const visible = items.filter(x => (tab === '전체' || x.type === tab) && (!region || x.region === region) && (!family || x.family === family));
  const points = visible.map(x => ({ x, cut: yearCut(x.rows, chosenYear) }));
  const conversion = useMemo(() => student?.data?.grades.length ? fiveToNineFor(student.data.grades, '전 교과') : null, [student]);
  const mine = conversion?.min != null && conversion.max != null ? { lo: Math.floor(conversion.min * 10) / 10, hi: Math.ceil(conversion.max * 10) / 10 } : null;
  const auto = axisRange([...points.flatMap(p => p.cut ? [p.cut.value] : []), ...(mine ? [mine.lo, mine.hi] : [])]);
  const [zoom, setZoom] = useState<{ key: string; min: number; max: number } | null>(null), zoomKey = [chosenYear, tab, region, family, visible.length].join('|');
  const range = zoom?.key === zoomKey ? zoom : auto;
  const inRange = (v: number) => v >= range.min - 1e-9 && v <= range.max + 1e-9;
  const pos = (v: number) => `${(Math.min(range.max, Math.max(range.min, v)) - range.min) / (range.max - range.min) * 100}%`;
  // 시안 pan-row: 대학별 그래프와 같은 가로 이동 막대(손잡이 = 보이는 범위)
  const pan = useRef<HTMLDivElement>(null), panning = useRef(false);
  useEffect(() => {
    const el = pan.current;
    if (!el) return;
    const left = (range.min - PAN_MIN) / PAN_SPAN * el.scrollWidth;
    if (Math.abs(el.scrollLeft - left) > 1) { panning.current = true; el.scrollLeft = left; }
  }, [range.min, range.max, view]);
  const onPan = () => {
    const el = pan.current;
    if (!el) return;
    if (panning.current) { panning.current = false; return; }
    const w = range.max - range.min, min = Math.min(PAN_MIN + PAN_SPAN - w, Math.max(PAN_MIN, PAN_MIN + el.scrollLeft / el.scrollWidth * PAN_SPAN));
    setZoom({ key: zoomKey, min: Math.round(min * 1000) / 1000, max: Math.round((min + w) * 1000) / 1000 });
  };
  const plotBody = useRef<HTMLDivElement>(null);
  usePinchZoom(plotBody, range, r => setZoom({ key: zoomKey, ...r }), [zoomKey, view, visible.length > 0]);
  const generated = index?.generated_at ? new Date(index.generated_at) : null;
  const dateLabel = sample ? `데이터 기준일 ${dataAsOf}` : `자료 정리일 ${generated && Number.isFinite(generated.getTime()) ? new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(generated) : '확인 중'}`;
  const choose = (id: string) => { setPicked(id); if (narrow()) setSheet(true); }; // 모바일은 시안에 목록 패널이 없어 고른 학과를 시트로 열어요
  const selected = items.find(x => x.interest.id === picked) ?? items[0];
  const pickedCut = points.find(p => p.x === selected)?.cut;
  const cutKinds = new Set(points.flatMap(p => p.cut ? [p.cut.cut] : []));
  const cutLabel = cutKinds.size === 1 && cutKinds.has('cut_50') ? '50% 컷' : cutKinds.size > 1 ? '70% 컷(없으면 50% 컷)' : '70% 컷';
  const label = (i: Interest) => `${short(i.university)} ${i.department || i.program}`;
  // 그래프에 보이는 학과(학과가 있는 것)를 그대로 전형 비교표로 넘겨요. 4개가 넘으면 비교표에서 고르게 해요.
  const tablePath = `/compare${visible.some(x => x.interest.department) ? `?${new URLSearchParams(visible.filter(x => x.interest.department).map(x => ['i', x.interest.id]))}` : ''}`;

  const list = <section className="ar-panel ic-list" aria-label="내 비교 목록">
    {shown.length ? <><h4>내 비교 {interests!.length}개 · {interests!.length > COMPARE_MAX ? `그래프 ${shown.length}개` : `최대 ${COMPARE_MAX}개`}</h4>
      <ul>{shown.map(i => <li key={i.id} aria-current={selected?.interest.id === i.id || undefined}>
        <button type="button" onClick={() => choose(i.id)}><UniversityLogo university={i.university} /><span>{label(i)}</span></button>
        <InterestButton university={i.university} program={i.program} department={i.department || undefined} compact /></li>)}</ul></>
      : <p className="ar-muted">하트로 담은 학과가 여기 모여요</p>}
  </section>;
  const detail = selected && (selected.rows.length
    ? <section className="ar-panel" aria-label="고른 학과"><SelectedDetail university={selected.interest.university} program={selected.interest.program}
        department={{ name: selected.unit, rows: selected.rows, points: selected.rows.filter(r => gradeCut(r) !== null) }}
        years={[...new Set(selected.rows.map(r => Number(r.result_year)))].sort((a, b) => a - b).slice(-3)} cut={selected.rows.some(r => gradeCut(r) !== null) ? 'cut_70' : 'cut_50'} onSource={setOpened} /></section>
    : <section className="ar-panel" aria-label="고른 학과"><p className="ar-muted ar-caption">고른 학과</p><h4 className="ic-detail-title"><UniversityLogo university={selected.interest.university} />{label(selected.interest)}</h4>
      <p className="ar-muted">{!selected.interest.department ? '학과 없이 담은 전형이라 비교할 학과가 없어요. 될각에서 학과를 골라 주세요.' : selected.loading ? '입결 자료를 읽고 있어요.' : selected.failed ? '입결 자료를 읽지 못했어요.' : '수집한 수시 입결에서 이 학과를 찾지 못했어요. 관심 기록은 그대로예요.'}</p>
      <Link className="t-link" to={`/admission-results?view=university&gu=${encodeURIComponent(selected.interest.university)}`}>대학별 입결에서 찾아보기 ›</Link>
      <PrepareProgram university={selected.interest.university} program={selected.interest.program} department={selected.interest.department ?? ''} /></section>);

  return <section className="ar ic" aria-label="내 비교">
    <ScreenActions><span className="data-status-badge ar-asof">{dateLabel}</span></ScreenActions>
    <div className="ar-columns">
      <div className="ar-center">
        <div className="ar-top">{tabs}<button type="button" className="button-outline ic-add" onClick={() => setAdding(true)}><Icon name="plus" size={20} />학교·학과 추가</button></div>
        {indexError && <p role="alert" className="notice">{indexError} 담은 목록은 그대로 볼 수 있어요.</p>}
        {!interests ? <p role="status">내 비교를 읽고 있어요.</p> : !shown.length
          ? <section className="ar-card ic-empty"><div className="empty-state"><Icon name="heart" size={40} /><h4 className="t-heading-4">비교할 학교·학과를 담아 주세요</h4>
            <p>하트로 담은 학과가 여기 모여요. 최대 {COMPARE_MAX}개까지 같은 그래프에서 볼 수 있어요.</p><button type="button" className="button-primary" onClick={() => setAdding(true)}>학교·학과 추가</button></div></section>
          : <>
            <div className="ar-controls">
              <div className="ar-type"><SegmentedControl label="전형 유형" value={tab} onChange={setTab} options={TYPE_TABS.map(value => ({ value, label: value }))} /></div>
              <div className="ar-view"><SegmentedControl label="좌표와 표" value={view} onChange={setView} options={[{ value: 'plot', label: '좌표' }, { value: 'table', label: '표' }]} /></div>
              <div className="ar-chips">
                <label className={`filter-chip${region ? ' is-on' : ''}`}><span aria-hidden="true">{region || '지역 전체'}</span><select aria-label="지역" value={region} onChange={e => setRegion(e.target.value)}><option value="">지역 전체</option>{regions.map(r => <option key={r} value={r}>{r} ({count('region', r)})</option>)}</select><Icon name="chevron-down" size={16} /></label>
                <label className={`filter-chip${family ? ' is-on' : ''}`}><span aria-hidden="true">{family || '계열 전체'}</span><select aria-label="계열" value={family} onChange={e => setFamily(e.target.value)}><option value="">계열 전체</option>{FAMILIES.map(f => <option key={f} value={f}>{f} ({count('family', f)})</option>)}</select><Icon name="chevron-down" size={16} /></label>
                {years.length > 0 && <label className="filter-chip"><span aria-hidden="true">{chosenYear}학년도</span><select aria-label="학년도" value={chosenYear} onChange={e => setYear(e.target.value)}>{years.map(y => <option key={y} value={y}>{y}학년도</option>)}</select><Icon name="chevron-down" size={16} /></label>}
              </div>
            </div>
            <section className="ar-card" aria-label="내 비교 그래프">
              <div className="ar-head"><p className="ar-lead">내 비교에 담은 {visible.length}개 학과의 {chosenYear ? `${chosenYear}학년도 ` : ''}{cutLabel}이에요. 점 모양은 전형 유형이에요.</p>
                <div className="ar-legend" aria-hidden="true">{chosenYear && <span><svg viewBox="0 0 11 11" className="result-plot ar-dot"><circle cx="5.5" cy="5.5" r="5" /></svg>{chosenYear}학년도</span>}{mine && <span><i className="ar-swatch" />내 환산 범위</span>}</div></div>
              {/* 그래프 밖 관심이 있으면(10개 넘게 담았거나 직접 뺀 경우) 하트는 그대로 두고 그래프에 올릴 학과만 바꿔요 */}
              {interests!.length > shown.length && <p className="ar-muted ic-more">그래프에 {shown.length}개를 올렸어요 · 나머지 {interests!.length - shown.length}개는 하트 그대로예요 <button type="button" className="text-button" onClick={() => setChoosingGraph(true)}>그래프에 올릴 학과 고르기</button></p>}
              <div className="ar-basis-link">{zoom?.key === zoomKey && <button type="button" className="ar-zoom-reset" onClick={() => setZoom(null)}>범위 원래대로</button>}<Link to={tablePath}>상세 비교표 ›</Link><Link to="/five-to-nine?view=mine">5 to 9에서 근거 보기 ›</Link></div>
              <div className="ic-legend" aria-hidden="true">{['교과', '종합', '논술', '기타'].map(t => <span key={t}><Mark type={t} />{t}</span>)}</div>
              {!visible.length ? <p className="ar-muted">이 유형으로 담은 학과가 없어요.</p> : view === 'table'
                ? <div className="table-scroll"><table className="data-table ar-table"><thead><tr><th scope="col">학과</th><th scope="col">전형</th><th scope="col">{chosenYear}학년도 컷</th><th scope="col">기준</th></tr></thead>
                  <tbody>{points.map(({ x, cut }) => <tr key={x.interest.id} aria-selected={selected?.interest.id === x.interest.id} onClick={() => choose(x.interest.id)}>
                    <th scope="row"><button type="button" onClick={() => choose(x.interest.id)}>{label(x.interest)}</button></th><td>{x.interest.program}</td>
                    <td className="num">{cut ? `${cut.cut === 'cut_70' ? '70%' : '50%'} ${cut.row[cut.cut]}` : '—'}</td><td>{cut?.row.basis || (x.loading ? '읽는 중' : '좌표 없음')}</td></tr>)}</tbody></table></div>
                : <div className="result-plot ar-plot">
                  {mine && <div className="ar-plot__bubble-row" aria-hidden="true"><div><span className="ar-plot__bubble" style={{ left: pos((mine.lo + mine.hi) / 2) }}>내 환산 범위 약 {mine.lo.toFixed(1)}~{mine.hi.toFixed(1)}</span></div></div>}
                  <div className="ar-plot__body" ref={plotBody} onDoubleClick={() => setZoom(null)}>
                    <div className="ar-plot__layer" aria-hidden="true">
                      {axisMinorTicks(range).map(t => <i className="ar-plot__grid ar-plot__grid--minor" key={`m${t}`} style={{ left: pos(t) }} />)}{axisTicks(range).map(t => <i className="ar-plot__grid" key={t} style={{ left: pos(t) }} />)}
                      {mine && <><i className="ar-plot__band" style={{ left: pos(mine.lo), width: `calc(${pos(mine.hi)} - ${pos(mine.lo)})` }} /><i className="ar-plot__mine" style={{ left: pos((mine.lo + mine.hi) / 2) }} /></>}
                      {pickedCut && inRange(pickedCut.value) && <i className="ar-plot__guide" style={{ left: pos(pickedCut.value) }} />}
                    </div>
                    {points.map(({ x, cut }) => <div className="ar-plot__row ic-row" role="listitem" key={x.interest.id}>
                      <button type="button" className="ar-plot__name ic-name" aria-label={label(x.interest)} onClick={() => choose(x.interest.id)}><UniversityLogo university={x.interest.university} /><span><span>{short(x.interest.university)}</span> <span>{x.interest.department || x.interest.program}</span></span></button>
                      <div className="ar-plot__track">{cut ? inRange(cut.value) && <button type="button" className={`ic-point${selected?.interest.id === x.interest.id ? ' is-picked' : ''}`} style={{ left: pos(cut.value) }}
                        aria-label={`${label(x.interest)} ${chosenYear}학년도 ${cut.cut === 'cut_70' ? '70%' : '50%'} 컷 ${cut.row[cut.cut]}`} onClick={() => { setPicked(x.interest.id); setOpened(cut.row); }}>{selected?.interest.id === x.interest.id && <svg className="ic-ring" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /></svg>}<Mark type={x.type || '교과'} /></button>
                        : <span className="ar-muted ic-none">{x.loading ? '읽는 중' : x.rows.length ? `${chosenYear}학년도 컷 없음` : '입결 없음'}</span>}</div>
                    </div>)}
                    <div className="ar-plot__axis" aria-hidden="true"><div>{axisTicks(range).map(t => <span key={t} style={{ left: pos(t) }}>{Math.round(t * 10) / 10}</span>)}</div></div>
                    {range.max - range.min < PAN_SPAN - 1e-9 && <div className="ar-plot__pan-row"><div className="ar-plot__pan" ref={pan} onScroll={onPan} tabIndex={0} role="group"
                      aria-label={`보이는 등급 범위 ${range.min.toFixed(1)}~${range.max.toFixed(1)}, 좌우로 옮겨 보기`}><i style={{ width: `${PAN_SPAN / (range.max - range.min) * 100}%` }} /></div></div>}
                  </div>
                </div>}
              <button type="button" className="button-outline ic-add ic-add--card" onClick={() => setAdding(true)}><Icon name="plus" size={20} />학교·학과 추가</button>
              {years.length > 0 && <p className="ar-source">출처: 각 대학 공식 수시 입시결과 · {years[years.length - 1]}~{years[0]}학년도 · {cutLabel} · {dateLabel}</p>}
            </section>
          </>}
      </div>
      <aside className="ar-side ic-side" aria-label="내 비교 목록과 고른 학과">{list}{shown.length > 0 && detail}{shown.length > 0 && <button type="button" className="button-outline ic-add--side" onClick={() => setAdding(true)}>학교·학과 추가</button>}</aside>
    </div>
    <p className="disclaimer-note ar-note"><Icon name="info" size={16} /><span>각 대학이 공식 발표한 수시 입결을 모은 참고 자료예요 · 대학마다 컷 산출 기준이 달라 대학끼리 같은 축에서 바로 비교하기 어려워요 · 내 환산 범위는 5 to 9 추정값이에요 · 대학 공식 자료가 최종 기준이에요{sample ? ' · 샘플의 대학·숫자는 예시예요' : ' · 검수 전 자료는 성적 판정에 쓰지 않아요'} · {dateLabel}</span></p>
    {sheet && detail && <Modal label="고른 학과 상세" onClose={() => setSheet(false)}><div className="section-row"><span /><button className="button-outline" onClick={() => setSheet(false)}>닫기</button></div>{detail}</Modal>}
    {adding && index && <AddModal index={index} interests={interests ?? []} onClose={() => setAdding(false)} />}
    {choosingGraph && <GraphPicker items={interests ?? []} selected={shown.map(i => i.id)} onApply={saveGraph} onClose={() => setChoosingGraph(false)} />}
    {opened && <Modal wide label="입결 원문 상세" onClose={() => setOpened(null)}><div className="section-row"><h3 className="t-heading-3">{opened.recruit_unit} · {opened.result_year}학년도</h3><button className="button-outline" onClick={() => setOpened(null)}>닫기</button></div><CollectedResultFields row={opened} /></Modal>}
  </section>;
}

/** 학교·학과 추가: 왼쪽에서 대학을 고르면 오른쪽에 수시 입결이 있는 학과가 나오고, 하트로 담아요(전형은 그 학과의 최근 컷 있는 전형). */
function AddModal({ index, interests, onClose }: { index: CollectedIndex; interests: Interest[]; onClose: () => void }) {
  const [removing, setRemoving] = useState<Interest[] | null>(null);
  const [q, setQ] = useState(''), [university, setUniversity] = useState(''), [rows, setRows] = useState<ResultRow[] | null>(null), [error, setError] = useState('');
  const names = index.universities.map(e => e.university).filter(n => matchesUniversityIdentity(n, q));
  useEffect(() => {
    if (!university) return;
    let live = true; setRows(null);
    const entry = index.universities.find(e => e.university === university)!;
    loadSusiRows(entry).then(v => { if (live) setRows(v); }).catch(() => { if (live) setRows([]); });
    return () => { live = false; };
  }, [university]);
  const units = useMemo(() => {
    const map = new Map<string, ResultRow[]>();
    // 해마다 표기가 다른 같은 학과는 한 줄로, 이름은 가장 최근 학년도 것(2026-11-27 3개년 점검)
    for (const r of rows ?? []) if (r.round === '수시' && r.recruit_unit.trim()) map.set(yearUnitKey(r.recruit_unit), [...(map.get(yearUnitKey(r.recruit_unit)) ?? []), r]);
    return [...map].map(([, list]) => {
      const best = [...list].sort((a, b) => Number(b.result_year) - Number(a.result_year) || Number(gradeCut(b) !== null) - Number(gradeCut(a) !== null))[0];
      return { name: best.recruit_unit.trim(), program: best.program, types: [...new Set(list.map(typeTab))].join(' · ') };
    }).filter(u => !q.trim() || u.name.includes(q.trim()) || matchesUniversityIdentity(university, q)).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  }, [rows, q]);
  const saved = (unit: string) => interests.filter(i => i.university === university && i.department === unit);
  const remove = async (id: string) => {
    try { await studentDb.interests.delete(id); }
    catch { setError('관심 전형을 빼지 못했어요. 다시 시도해 주세요.'); }
  };
  const toggle = async (unit: { name: string; program: string }) => {
    setError('');
    try {
      const have = saved(unit.name);
      if (have.length > 1) setRemoving(have);
      else if (have.length) await remove(have[0].id);
      else await studentDb.setInterest(university, unit.program, true, unit.name);
    } catch (e) { setError(e instanceof Error ? e.message : '저장하지 못했어요.'); }
  };
  return <Modal wide label="학교·학과 추가" onClose={onClose}>
    {removing && <RemoveInterestDialog items={removing} onClose={() => setRemoving(null)} onRemove={i => void remove(i.id)} />}
    <div className="section-row"><h3 className="t-heading-3">학교·학과 추가</h3><button type="button" className="icon-button" aria-label="닫기" onClick={onClose}><Icon name="x" size={24} /></button></div>
    <p className="t-label">{interests.length > COMPARE_MAX ? `${interests.length}개 담음 · 그래프에는 ${COMPARE_MAX}개까지 올려요` : `${interests.length} / ${COMPARE_MAX}개 담음`}</p>
    <label className="ar-search ic-search"><Icon name="search" size={20} /><input className="text-input" type="search" aria-label="대학·학과 검색" placeholder="대학·학과 검색" value={q} onChange={e => setQ(e.target.value)} /></label>
    {error && <p className="error-note" role="alert">{error}</p>}
    <div className="ic-add">
      <ul className="ic-add__univs" aria-label="대학">{names.map(n => <li key={n}><button type="button" aria-current={n === university || undefined} onClick={() => setUniversity(n)}><UniversityLogo university={n} />{currentUniversityName(n)}</button></li>)}</ul>
      <ul className="ic-add__units" aria-label="학과">{!university ? <li className="ar-muted">왼쪽에서 대학을 골라 주세요</li> : !rows ? <li className="ar-muted">학과를 읽고 있어요</li> : !units.length ? <li className="ar-muted">수시 입결이 있는 학과가 없어요</li>
        : units.map(u => <li key={u.name}><span><strong>{u.name}</strong><span className="t-caption text-muted">{u.types}</span></span>
          <button type="button" className="interest-heart ic-heart" aria-pressed={saved(u.name).length > 0} aria-label={`${currentUniversityName(university)} ${u.name} ${saved(u.name).length ? '관심에서 빼기' : '관심에 담기'}`} onClick={() => void toggle(u)}><Icon name="heart" size={20} /></button></li>)}</ul>
    </div>
    <div className="toolbar sheet-actions"><button type="button" className="button-primary" onClick={onClose}>다 담았어요</button></div>
  </Modal>;
}

/** 그래프에 올릴 학과 고르기(최대 10개). 하트(관심 기록)는 건드리지 않아요. */
function GraphPicker({ items, selected, onApply, onClose }: { items: Interest[]; selected: string[]; onApply: (ids: string[]) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(selected);
  return <Modal label="그래프에 올릴 학과" onClose={onClose}>
    <div className="section-row"><h3 className="t-heading-3">그래프에 올릴 학과</h3><button type="button" className="button-outline" onClick={onClose}>닫기</button></div>
    <p role="status">{draft.length} / {COMPARE_MAX}개 선택 · 고르지 않은 학과도 관심(하트)에 그대로 남아요.</p>
    <ul className="comparison-picker-list">{items.map(i => <li key={i.id}><label>
      <input type="checkbox" aria-label={`${short(i.university)} ${i.program} · ${i.department || '학과 미지정'}`} checked={draft.includes(i.id)} disabled={!draft.includes(i.id) && draft.length >= COMPARE_MAX}
        onChange={e => setDraft(p => e.target.checked ? [...p, i.id] : p.filter(x => x !== i.id))} />
      <span><strong>{short(i.university)}</strong><span>{i.program} · {i.department || '학과 미지정'}</span></span></label></li>)}</ul>
    <div className="toolbar sheet-actions"><button type="button" className="button-outline" onClick={onClose}>취소</button>
      <button type="button" className="button-primary" disabled={!draft.length} onClick={() => onApply(draft)}>{draft.length}개 그래프에 올리기</button></div>
  </Modal>;
}

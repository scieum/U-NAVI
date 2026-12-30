import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Artwork } from '../components/Artwork';
import { Icon } from '../components/Icon';
import { LoadingStatus } from '../components/LoadingStatus';
import { SegmentedControl } from '../components/SegmentedControl';
import { UniversityLogo } from '../components/UniversityLogo';
import { loadAdmissionPlans } from '../data/admissionPlans';
import { loadSusiIndex, loadSusiUnits } from '../data/susiResults';
import { programUnits, type AdmissionPlan } from '../domain/admissionPlans';
import { findDepartments } from '../domain/susiResults';
import { currentUniversityName, matchesUniversityIdentity } from '../domain/universityIdentity';
import '../styles/department-search.css';

type Source = 'results' | 'plans';
const sources = [{ value: 'results', label: '수시 입결' }, { value: 'plans', label: '2028 전형계획' }] satisfies { value: Source; label: string }[];
const examples = ['간호', '컴퓨터공학', '심리', '교육', '경영', '인공지능'];
const pageSize = 20;

interface Directory {
  units: Record<string, string[]>;
  plans?: Map<string, AdmissionPlan>;
}

async function loadDirectory(source: Source): Promise<Directory> {
  if (source === 'results') {
    const index = await loadSusiIndex();
    const units = await loadSusiUnits(index.source_sha256);
    return { units: Object.fromEntries(index.universities.map(({ university }) => [university, units[university] ?? []])) };
  }
  // 전형계획은 같은 대학의 캠퍼스별로 모집단위와 원문이 달라요.
  const { entries } = await loadAdmissionPlans();
  return {
    plans: new Map(entries.map(plan => [plan.id, plan])),
    units: Object.fromEntries(entries.map(plan => [plan.id, [...new Set(plan.programs.flatMap(programUnits))]])),
  };
}

function search(directory: Directory, q: string) {
  const { units, plans } = directory;
  const name = (key: string) => plans?.get(key)?.university ?? key;
  return findDepartments(units, Object.keys(units), q, (key, word) => matchesUniversityIdentity(name(key), word))
    .map(({ university: key, unit }) => ({ key, unit, university: name(key), plan: plans?.get(key) }))
    .sort((a, b) => currentUniversityName(a.university).localeCompare(currentUniversityName(b.university), 'ko')
      || a.unit.localeCompare(b.unit, 'ko'));
}

export function DepartmentSearch() {
  const [params, setParams] = useSearchParams();
  const source = params.get('source') === 'plans' ? 'plans' : 'results';
  const query = params.get('q') ?? '';
  const [text, setText] = useState(query);
  const input = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  useEffect(() => { setText(query); }, [query]);
  const q = useDeferredValue(query.trim());
  const [directories, setDirectories] = useState<Partial<Record<Source, Directory>>>({});
  const [failed, setFailed] = useState<Source | null>(null);
  const directory = directories[source];
  const active = !!q;
  useEffect(() => {
    if (!active || directory || failed === source) return;
    let live = true;
    loadDirectory(source).then(data => {
      if (live) setDirectories(prev => ({ ...prev, [source]: data }));
    }).catch(() => { if (live) setFailed(source); });
    return () => { live = false; };
  }, [source, active, directory, failed]);
  const hits = useMemo(() => directory && q ? search(directory, q) : [], [directory, q]);
  const campuses = new Set(hits.map(h => h.key)).size;
  const pages = Math.ceil(hits.length / pageSize);
  const page = Math.max(1, Math.min(pages, Number.parseInt(params.get('page') ?? '', 10) || 1));

  function update(value: string, tab: Source = source, toPage = 1) {
    const next = new URLSearchParams();
    if (value) next.set('q', value);
    if (tab === 'plans') next.set('source', tab);
    if (toPage > 1) next.set('page', String(toPage));
    setParams(next, { replace: true });
  }
  function go(toPage: number) {
    update(query, source, toPage);
    result.current?.focus({ preventScroll: true });
    result.current?.scrollIntoView?.({ block: 'start' });
  }

  return <section className="student-screen dept-search" data-slug="department-search" aria-label="학과 검색">
    <div className="dept-search__intro" data-active={active}>
      <div>
        <h2>어떤 학과를 찾고 있나요?</h2>
        <p>학과 이름만 입력하거나 대학 이름을 함께 적어 보세요.</p>
      </div>
      <Artwork name="telescope" size={144} />
      <label className="dept-search__field">
        <Icon name="search" size={20} />
        <input ref={input} type="search" aria-label="학과 이름" placeholder="예) 간호, 강원대 간호" value={text}
          onChange={e => {
            setText(e.target.value);
            if (!(e.nativeEvent as InputEvent).isComposing) update(e.target.value);
          }} onCompositionEnd={e => update(e.currentTarget.value)} />
      </label>
      <div className="dept-search__examples" role="group" aria-label="검색어 예시">
        {examples.map(word => <button type="button" key={word} onClick={() => update(word)}>{word}</button>)}
      </div>
    </div>
    <div className="dept-search__sources">
      <SegmentedControl<Source> label="검색 자료" options={sources} value={source} onChange={tab => update(query, tab)} />
      <p className="t-body-sm text-muted">{source === 'results'
        ? '지난 수시 입결에 나온 학과예요. 2028학년도 모집 여부는 전형계획에서 확인하세요.'
        : '2028학년도 시행계획에서 정리한 일부 모집단위예요. 최종 모집요강을 확인하세요.'}</p>
    </div>
    {!active ? null : failed === source ? <div className="empty-state dept-search__message" role="alert">
      <Artwork name="umbrella" size={88} /><p>학과 목록을 불러오지 못했어요.</p>
      <button className="button-outline" onClick={() => setFailed(null)}>다시 불러오기</button>
    </div> : !directory ? <LoadingStatus scene="explore">학과 목록을 읽고 있어요.</LoadingStatus>
    : !hits.length ? <div className="empty-state dept-search__message" role="status">
      <Artwork name="empty" size={96} /><h3 className="t-heading-4">‘{q}’에 맞는 학과가 없어요</h3>
      <p>학과 이름을 짧게 입력하거나 다른 자료에서 찾아보세요.</p>
      <button className="button-outline" onClick={() => { update(''); input.current?.focus(); }}>검색어 지우기</button>
    </div> : <div className="dept-search__results">
      <h3 className="t-title" ref={result} tabIndex={-1} aria-live="polite">대학·캠퍼스 {campuses}곳 · 모집단위 {hits.length.toLocaleString('ko-KR')}개</h3>
      <ul>{hits.slice((page - 1) * pageSize, page * pageSize).map(({ key, university, unit, plan }) => {
        const target = plan
          ? '/admissions-list?' + new URLSearchParams({ plan: plan.id, unit, q: university + ' ' + unit })
          : '/admission-results?' + new URLSearchParams({ gu: university, gd: unit });
        return <li key={key + '|' + unit}>
          <Link to={target}>
            <UniversityLogo university={university} planId={plan?.id} />
            <span className="dept-search__name">{currentUniversityName(university)}{plan && <small>{plan.region} · {plan.campus}</small>}</span>
            <strong>{unit}</strong>
            <span className="dept-search__action">{plan ? '전형계획' : '입결 보기'}<Icon name="chevron-right" size={16} /></span>
          </Link>
        </li>;
      })}</ul>
      {pages > 1 && <nav aria-label="학과 검색 페이지">
        <button className="button-outline" disabled={page <= 1} onClick={() => go(page - 1)}>이전</button>
        <span className="num">{page} / {pages}</span>
        <button className="button-outline" disabled={page >= pages} onClick={() => go(page + 1)}>다음</button>
      </nav>}
    </div>}
  </section>;
}

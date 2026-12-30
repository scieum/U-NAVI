import { Artwork } from '../components/Artwork';
import { formatScenarioRange } from '../engine/scenarioReference';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useStudent } from '../store/studentDb';
import { gradeSummary } from '../domain/student';
import { fiveToNineFor, judgeUniversity } from '../domain/results';
import { collectedProgramPath } from '../domain/interests';
import { useReferenceCuts } from '../data/referenceCuts';
import { useSampleMode } from '../data/sample/mode';
import { SAMPLE_STUDENT_NAME } from '../data/sample/student';
import { admissionYear, dataAsOf, programs } from '../data/catalog';
import { UniversityLogo } from './UniversityLogo';
import { GradeRange } from './GradeRange';
import { PromoBanner } from './PromoBanner';
import { LoadingStatus } from './LoadingStatus';
import { Icon } from './Icon';
import '../styles/home.css';

// 기존 홈의 성적 요약과 바로가기에 길콩과 기능별 그림을 추가해요.
// shortcut: 2028학년도 일정은 시안 값(공식 발표 대조 전). 대교협·평가원 확정 일정이 데이터로 들어오면 그 값으로 바꿔요.
const DDAYS = [['수시 원서 접수', '2027-09-08'], ['수능', '2027-11-18']] as const;
const JUDGE = { 안정: ['judge-safe', '●'], 적정: ['judge-fit', '◐'], 소신: ['judge-reach', '▲'], 위험: ['judge-risk', '■'] } as const;
const COMBO = '국수영사과'; // 될각 화면 기본 반영 교과와 같아요

// 시안: 관심 대학 행 둘째 줄은 전형만 "학생부교과 · 지역균형"(모집단위는 빼요)
const programLine = (program: string) => program.replace(/\s*\((.+)\)$/, ' · $1');
const one = (v: number) => (Math.round(v * 10) / 10).toFixed(1);
const rangeText = (min: number | null, max: number | null) => min === null || max === null ? '환산 준비 중' : `약 ${formatScenarioRange([min, max])}`;
const dday = (date: string) => { const now = new Date(); const d = Math.round((Date.parse(`${date}T00:00:00`) - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 864e5); return d > 0 ? `D-${d}` : d === 0 ? 'D-day' : `D+${-d}`; };

/** PC(≥1024)면 셸 머리(page-header)에, 모바일이면 화면 안에 그려요. */
function useDesktop() {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const media = matchMedia('(min-width: 1024px)'), update = () => setDesktop(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return desktop;
}

export function HomeDashboard() {
  const navigate = useNavigate();
  const state = useStudent();
  const desktop = useDesktop();
  const sample = useSampleMode(); // 샘플을 켜고 끄면 샘플 전형·판정 규칙이 바뀌어서 다시 그려요
  // 담은 순서(저장소는 id 순이라 created_at으로 다시 정렬) · 대학마다 첫 관심 하나
  const universities = [...(state?.data?.interests ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at)).filter((i, k, all) => all.findIndex(x => x.university === i.university) === k);
  // 검수된 판정 전형이 아직 없으면(실제 모드) 될각처럼 최근 수집 입결 컷과 참고 비교만 해요(판정 이름 없음, NEVER-1)
  const reference = !programs.some(p => p.admission_year === admissionYear);
  const { cuts } = useReferenceCuts(reference ? universities : []);
  if (!state?.data) return <section className="student-screen" data-slug="home">{state ? <p role="alert">{state.error}</p> : <LoadingStatus scene="report">기기에 저장된 성적을 읽고 있어요.</LoadingStatus>}</section>;
  const data = state.data, has = data.grades.length > 0;
  const result = fiveToNineFor(data.grades, '전 교과'), average = gradeSummary(data.grades).average;
  const ready = result.min !== null && result.max !== null;

  // 관심 대학 될각: 될각 화면과 같은 조건(검수된 입결 · 같은 비교 기준)일 때만 판정해요. 그 밖은 판정 없음(NEVER-1).
  const judged = (university: string) => judgeUniversity(data.grades, university, COMBO);
  const rows = universities.map(i => ({ i, j: judged(i.university) }));
  // 4곳만 보일 때는 판정이 다른 대학을 먼저 골라 담은 순서대로 보여요(demo-dataset: 6곳 중 1·3·5·6).
  const verdict = (j: typeof rows[number]['j']) => j ? (j.v.boundary ? '경계' : j.v.label) : '';
  const firsts = rows.filter((r, k) => rows.findIndex(x => verdict(x.j) === verdict(r.j)) === k).slice(0, 4);
  const shown = rows.filter(r => firsts.includes(r) || rows.filter(x => !firsts.includes(x)).indexOf(r) < 4 - firsts.length);
  const judgedCount = rows.filter(r => r.j).length;

  const Title = desktop ? 'h1' : 'h2'; // 모바일은 앱바 로고가 h1이에요
  const heading = <div className={`home-heading${desktop ? '' : ' screen-heading'}`}><Title>{has ? `${sample ? `${SAMPLE_STUDENT_NAME}님, ` : ''}지금 내 위치예요` : '반가워요'}</Title><p>{has ? '입력한 성적으로 계산한 추정 범위예요.' : desktop ? '성적을 입력하면 내 위치를 추정 범위로 보여 드려요.' : '성적을 입력하면 내 위치를 보여 드려요.'}</p></div>;
  const headSlot = desktop ? document.querySelector('.topbar__heading') : null;
  const badgeSlot = typeof document === 'undefined' ? null : document.getElementById(desktop ? 'topbar-screen-actions' : 'appbar-actions');
  const shortcuts = [
    ...(has ? [['성적 입력·수정', 'grade-input', 'grades'] as const] : []),
    ['대학별 환산', 'univ-score', 'calculator'],
    ['전형계획 살펴보기', 'admissions-list', 'campus'],
    ['될각 확인하기', 'doelgak', 'chart'],
  ] as const;

  return <section className={`student-screen home-dashboard${has ? '' : ' home-dashboard--empty'}`} data-slug="home" aria-label="나의 U:NAVI">
    {headSlot ? createPortal(heading, headSlot) : heading}
    {badgeSlot && createPortal(<span className="data-status-badge home-asof">시행계획 기준{desktop ? ` · ${dataAsOf}` : ''}</span>, badgeSlot)}
    <div className="home-columns">
      <div className="home-left">
        {has ? <section className="home-hero" aria-label="내 성적 요약">
          <div className="home-overview"><div className="stat-tile home-stat"><span>내 환산 9등급</span><strong className="num">{rangeText(result.min, result.max)}</strong><p>{ready ? '5등급 평균을 9등급 기준으로 옮긴 추정 범위예요.' : '석차등급이 있는 과목을 입력하면 범위를 보여 드려요.'}</p></div>
          <p className="home-chips"><span>5등급 평균</span><b className="grade-chip num">{average === null ? '—' : one(average)}</b>
            {result.representative !== null && <><span>대표값</span><b className="grade-chip grade-chip--9 num">{result.representative.toFixed(2)}<sub>9</sub></b></>}
            <span className="home-chips__count num">입력 과목 {data.grades.length}개</span></p>
          <Artwork name="report" size={134} /></div>
        </section> : <section className="home-card home-empty" aria-label="내 성적 요약"><div className="empty-state"><Artwork name="report" size={114} /><h2>아직 입력한 성적이 없어요</h2><p>성적표를 한 번 입력하면 {desktop ? '' : <br />}환산 9등급 범위를 {desktop ? '여기에서 ' : ''}볼 수 있어요.</p><Link className="button-primary" to="/grade-input">성적 입력하기</Link></div></section>}
        <section className="home-card home-discover" aria-label="학과 검색">
          <Artwork name="telescope" size={96} />
          <h2>어떤 학과에 관심 있나요?</h2>
          <p>학과 이름으로 대학별 수시 입결과 전형계획을 찾아보세요.</p>
          <form role="search" onSubmit={e => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
            navigate(q ? `/department-search?${new URLSearchParams({ q })}` : '/department-search');
          }}>
            <input type="search" name="q" aria-label="학과 이름" placeholder="예) 간호, 강원대 간호" />
            <button className="button-primary" type="submit">학과 검색</button>
          </form>
        </section>
        {!desktop && <PromoBanner closable />}{/* PC는 사이드바 아래(AppShell), 모바일은 사이드바가 없어 홈 이 자리 */}
        {has && <section className="home-card home-range" aria-label="5 to 9 내 위치">
          <h2>5 to 9 내 위치</h2>
          {ready && <div className="home-range__bar"><GradeRange min={result.min!} max={result.max!} representative={result.representative ?? undefined} digits={2} /><span className="data-status-badge">참고 추정 · v{result.modelVersion}</span></div>}
          <p className="home-range__note">방법마다 값이 조금씩 달라서 범위로 보여드려요.</p>
          <Link className="button-pill-soft" to="/five-to-nine?view=mine">5 to 9 자세히 보기</Link>
        </section>}
      </div>
      <div className="home-right">
        <div className="home-dday">{DDAYS.map(([label, date]) => <div className="stat-tile home-tile" key={label}><span>{label}</span><strong className="num">{dday(date)}</strong><small className="num">{date} 예정</small></div>)}</div>
        <section className="home-card home-judge" aria-label="관심 대학 될각">
          <div>{!rows.length && <Artwork name="cards" size={76} />}<h2>관심 대학 될각</h2><p>{!rows.length ? (reference ? '관심 대학을 담으면 여기에서 최근 입결과 비교해요.' : '관심 대학을 담으면 여기에서 될각 판정을 볼 수 있어요.')
            : reference ? `관심 대학 ${rows.length}곳 · 과거 입결 참고자료예요`
            : has ? `관심 대학 ${rows.length}곳 중 ${judgedCount}곳 · 교과전형 입결과 비교했어요` : `관심 대학 ${rows.length}곳 · 성적을 입력하면 될각 판정이 보여요`}</p></div>
          {rows.length > 0 && <ul>{shown.map(({ i, j }) => {
            const ref = reference ? cuts[i.id] : null, cut = ref && 'value' in ref ? ref : null;
            // 참고 비교는 배지 대신 전형 줄 아래 한 줄(배지가 넓으면 대학 이름이 꺾여요)
            const refLine = !reference || !ref ? null : cut ? `${cut.year}학년도 ${cut.cut === 'cut_70' ? '70%' : '50%'} 컷 ${cut.row[cut.cut]}` : '입결 확인 필요';
            const badge = reference ? null
              : !j ? (has ? <span className="judge-badge judge-none">자료 준비 중</span> : null) // 성적 전이면 대학마다 같은 배지를 반복하지 않고 위 설명 한 줄로 알려요
              : j.v.boundary ? <span className="judge-badge judge-edge">경계</span>
              : <span className={`judge-badge ${JUDGE[j.v.label][0]}`}><span aria-hidden="true">{JUDGE[j.v.label][1]}</span> {j.v.label}</span>;
            return <li className="univ-card" key={i.university}><UniversityLogo university={i.university} />
              <Link to={cut ? collectedProgramPath(cut.row.university, cut.row.program, cut.row.recruit_unit) : collectedProgramPath(i.university, j?.p.program ?? i.program, j ? j.p.department || undefined : i.department)}
                aria-label={[i.university, programLine(j ? j.p.program : i.program), j ? j.p.department : i.department].filter(Boolean).join(' · ')}><strong>{i.university}</strong><span>{programLine(j ? j.p.program : i.program)}</span>{refLine && <span className="num">{refLine}</span>}</Link>{badge}</li>;
          })}</ul>}
          {rows.length ? <Link className="button-pill-soft" to="/doelgak">될각 전체 보기</Link> : <Link className="button-pill-soft" to="/admissions-list">전형계획 둘러보기</Link>}
        </section>
      </div>
    </div>
    <section className="home-shortcuts" aria-labelledby="home-shortcuts-title">
      <h2 id="home-shortcuts-title"><span className="home-pc">이어서 준비해요</span><span className="home-mobile">바로가기</span></h2>
      <div className="home-shortcuts__list">{shortcuts.map(([label, route, icon]) => <Link to={`/${route}`} key={route}><Artwork name={icon} size={40} /><span>{label}</span><Icon name="chevron-right" /></Link>)}</div>
    </section>
    <p className="disclaimer-note home-note"><Icon name="info" size={16} /><span>대학 공식 자료가 최종 기준이에요 · 데이터 기준일 {dataAsOf}{sample && <> · <br className="home-mobile" />샘플의 대학·숫자는 예시예요</>}</span></p>
  </section>;
}

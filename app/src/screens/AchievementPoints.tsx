// 석차·성취도 반영점(achievement-points): 공개 파일의 검수 완료 항목 전부를 검색 · 방식으로 찾아봐요. 카드 본문은 대학별 반영점과 같아요.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { AchievementBody } from '../components/AchievementRule';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { ScreenActions } from '../components/ScreenActions';
import { useDesktop } from '../components/TeacherBoard';
import { loadAchievementRules } from '../data/achievementRules';
import { dataAsOf } from '../data/catalog';
import { useSampleMode } from '../data/sample/mode';
import { sampleAchievementEntries } from '../data/sample/achievement';
import { ACHIEVEMENT_TYPE_NAMES, type AchievementEntry, type AchievementType } from '../domain/achievementReview';
import '../styles/achievement.css';

const TYPES = Object.keys(ACHIEVEMENT_TYPE_NAMES) as AchievementType[];
const byName = (a: AchievementEntry, b: AchievementEntry) => a.university.localeCompare(b.university, 'ko') || a.programs.join().localeCompare(b.programs.join(), 'ko');

export function AchievementPoints() {
  const desktop = useDesktop();
  const [head, setHead] = useState<Element | null>(null);
  useEffect(() => { setHead(desktop ? document.querySelector('.topbar__heading') : null); }, [desktop]);
  return <section className="student-screen ach-points" data-slug="achievement-points" aria-label="석차·성취도 반영점">
    {head && createPortal(<p className="t-body-lg ach-points__lead">대학마다 석차등급과 성취도를 몇 점으로 바꾸는지 원문 그대로 모았어요</p>, head)}
    {desktop && <ScreenActions><span className="data-status-badge ach-points__asof">시행계획 기준 · 데이터 기준일 {dataAsOf}</span></ScreenActions>}
    <AchievementSearch />
  </section>;
}

/** 검수 완료 반영점 전체: 검색 · 방식 칩 · 카드(석차·성취도 반영점 화면과 대학별 환산 '반영점 · 전체'가 같이 써요). */
export function AchievementSearch() {
  const sample = useSampleMode(), desktop = useDesktop();
  const [query, setQuery] = useSearchParams();
  const [list, setList] = useState<AchievementEntry[] | null>(null);
  const [text, setText] = useState(query.get('q') ?? ''), [sheet, setSheet] = useState(false);
  useEffect(() => {
    let live = true; setList(null);
    // 샘플 모드는 가상 대학 4곳만(전형 상세 시안용 항목은 빼요)
    (sample ? Promise.resolve(sampleAchievementEntries) : loadAchievementRules()).then(l => { if (live) setList([...l].sort(byName)); });
    return () => { live = false; };
  }, [sample]);

  const q = (query.get('q') ?? '').trim();
  const type = TYPES.find(t => t === query.get('type')) ?? '';
  const update = (changes: Record<string, string>) => setQuery(p => { const n = new URLSearchParams(p); for (const [k, v] of Object.entries(changes)) if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  const search = (v: string) => { setText(v); update({ q: v }); };
  const reset = () => { setText(''); update({ q: '', type: '' }); };
  const shown = (list ?? []).filter(e => (!type || e.type === type) && (!q || [e.university, ...e.programs].some(s => s.includes(q))));

  const searchBox = <label className="ach-search"><Icon name="search" size={20} />
    <input className="text-input" type="search" value={text} placeholder="대학 이름 · 전형 이름으로 찾기" aria-label="대학 이름 · 전형 이름으로 찾기"
      onChange={e => { setText(e.target.value); if (!(e.nativeEvent as InputEvent).isComposing) update({ q: e.target.value }); }} onCompositionEnd={e => update({ q: e.currentTarget.value })} />
    {text && <button type="button" className="ach-search__clear" aria-label="검색어 지우기" onClick={() => search('')}><Icon name="x" size={20} /></button>}</label>;
  const chips = desktop
    ? <div className="ach-chips" role="group" aria-label="방식">{(['', ...TYPES] as const).map(t => <button key={t || 'all'} type="button" className="filter-chip" aria-pressed={type === t} data-on={type === t || undefined} onClick={() => update({ type: t })}>{t ? ACHIEVEMENT_TYPE_NAMES[t] : '전체'}</button>)}</div>
    : <div className="ach-chips"><button type="button" className="filter-chip ach-type-chip" data-on={type ? true : undefined} aria-haspopup="dialog" onClick={() => setSheet(true)}>{type ? ACHIEVEMENT_TYPE_NAMES[type] : '방식 · 전체'}<Icon name="chevron-down" size={16} /></button></div>;
  const noMatch = `'${q || (type ? ACHIEVEMENT_TYPE_NAMES[type] : '')}'에 맞는 대학이 없어요`;

  return <>
    {list && !list.length
      ? <div className="ach-empty-card"><div className="empty-state ach-empty"><Icon name="file-text" size={48} /><h3 className="t-heading-4">원문 대조를 마친 대학이 아직 없어요</h3><p>관리자가 시행계획 원문과 대조하면 여기에 보여요.</p></div></div>
      : <>
        {searchBox}{chips}
        {!list ? <p className="ach-count" role="status">공개된 반영점 파일을 읽고 있어요.</p> : <>
          <p className="ach-count num" role="status">원문 대조를 마친 항목 <strong>{shown.length}개</strong></p>
          {shown.length ? <ul className="ach-cards">{shown.map(e => <li key={`${e.university}|${e.campus}|${e.programs.join('·')}`} className="ach-card">
            <div className="ach-card__head"><span className="ach-mono" aria-hidden="true">{e.university.slice(0, 1)}</span>
              <span className="ach-card__name"><strong className="t-heading-3">{e.university}</strong><span className="t-body-sm text-muted">{e.programs.join(' · ')}</span></span></div>
            <AchievementBody scheme={e} sourceUrl={e.source_url} spacer />
          </li>)}</ul>
            : <div className="ach-empty-card"><div className="empty-state ach-empty"><Icon name="search" size={48} /><h3 className="t-heading-4">{noMatch}</h3><p>다른 이름이나 방식으로 찾아보세요</p><button type="button" className="button-primary" onClick={reset}>필터 초기화</button></div></div>}
        </>}
      </>}
    {/* 시안: 검색 · 방식 결과 0건 빈 상태에는 고지가 없어요(공개 파일 없음에는 있어요) */}
    {!(list?.length && !shown.length) && <p className="disclaimer-note t-caption text-muted"><Icon name="info" size={16} />2028 시행계획 원문을 AI가 옮긴 표예요. 원문과 다를 수 있고, 모집요강이 나오면 바뀔 수 있어요.</p>}
    {sheet && <Modal label="방식" onClose={() => setSheet(false)}>
      <div className="ach-sheet"><span className="ach-sheet__handle" aria-hidden="true" />
        <div className="ach-sheet__head"><h3 className="t-heading-4">방식</h3><button type="button" className="ach-sheet__close" aria-label="닫기" onClick={() => setSheet(false)}><Icon name="x" size={24} /></button></div>
        <ul>{(['', ...TYPES] as const).map(t => <li key={t || 'all'}><button type="button" aria-pressed={type === t} onClick={() => { update({ type: t }); setSheet(false); }}>
          <span>{t ? ACHIEVEMENT_TYPE_NAMES[t] : '전체'}</span>{type === t && <Icon name="check" size={20} />}</button></li>)}</ul></div>
    </Modal>}
  </>;
}

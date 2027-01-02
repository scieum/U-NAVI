import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { DesktopUpdates } from '../components/DesktopUpdates';
import { Icon } from '../components/Icon';
import { PromoBanner } from '../components/PromoBanner';
import { BrandLogo } from '../components/BrandLogo';
import { ModeSwitch } from './ModeSwitch';
import { DETAILS, MODE_HOME, MORE_PATH, NAV, locate, modeOf, type NavGroup } from './nav';
import { workspaceOf } from './workspace';
import { isDesktop, teacherAllowed } from './desktop';
import { TeacherLockButton, TeacherLockGate } from '../components/TeacherLock';
import { StudentLockButton, StudentLockGate } from '../components/StudentLock';
import { TeacherBackupButton } from '../components/TeacherBackup';
import { dataAsOf } from '../data/catalog';
import { SampleBanner, SampleReshowButton } from './SampleBanner';
import { useAdminName } from '../store/adminName';
import './shell.css';

// "관리자 A로" · "김민준으로": 받침(ㄹ 빼고)이 있으면 '으로'
const withRo = (name: string) => { const c = name.charCodeAt(name.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 !== 0 && c % 28 !== 8 ? '으로' : '로'; };

// 소분류가 없는 대분류(학생 "홈")는 그룹 행 없이 바로 선택하는 메뉴 하나로 그린다
const isSingle = (g: NavGroup) => g.items.length === 1 && g.items[0].label === g.label;

export function AppShell() {
  const { pathname, key } = useLocation();
  const navigate = useNavigate();
  const loc = locate(pathname);
  const { group, item } = loc;
  // 소분류이면서 모바일은 상세 화면인 곳(학생 기록)도 상세 앱바로 그려요
  const detail = loc.detail ?? DETAILS.find((d) => d.path === pathname && !d.tab);
  const mode = workspaceOf(pathname);
  const adminName = useAdminName();
  const isMore = pathname === MORE_PATH[mode];
  // 교사 셸은 교사 메뉴만(v2 시안, 2026-11-24 사용자 결정). PC 프로그램은 학생 기능도 함께(2026-12-09 사용자 요청).
  // 2026-12-09 사용자 결정: 학생 화면 묶음 이름은 '공통 기능'. 교사 기능은 옅은 회색(canvas-soft) 상자로 묶어 공통 기능(학생 화면)과 갈라 보여요
  const desktopTeacher = isDesktop() && mode === 'teacher';
  const sections: [string | null, NavGroup[]][] = desktopTeacher ? [['교사 기능', NAV.teacher], ['공통 기능', NAV.student]] : [[null, NAV[mode]]];
  // 모드 전환: 웹은 학생만, PC 프로그램은 교사만이라 개발·G5 빌드에서만 보여요
  const canSwitch = mode !== 'admin' && teacherAllowed() && !isDesktop();
  const title = item?.label ?? detail?.label ?? (isMore ? '더보기' : 'U:NAVI');
  const parent = detail?.parent ? group?.items.find((i) => i.path === detail.parent) : undefined;
  const breadcrumb = group && !isSingle(group) ? `${group.label} › ${parent ? `${parent.label} › ` : ''}${title}` : null;
  const groups = NAV[mode];
  // 모바일 머리(v2 시안 · design.md page-header/brand-logo): 상세 = app-bar 뒤로가기 + 화면 제목,
  // 그 밖 = app-bar brand-logo → 대분류 제목 heading-1 → sub-nav (소분류 없는 홈은 제목 줄 없음)
  // page-header show back(design.md, 2027-01-03 사용자 요청: PC 프로그램에 브라우저 뒤로 버튼이 없어요). 홈 · 대분류 첫 화면 · 더보기만 빼요.
  // PC 프로그램은 학생 화면도 교사 셸이라 모든 모드의 메뉴로 봐요
  const showBack = !isMore && !Object.values(MODE_HOME).includes(pathname) && !Object.values(NAV).flat().some((g) => g.items[0].path === pathname);
  const back = () => (key === 'default' ? navigate(group?.items[0].path ?? MODE_HOME[mode]) : navigate(-1));
  const mobileTitle = detail ? null : isMore ? '더보기' : group && !isSingle(group) ? group.label : null;

  // 지금 대분류는 항상 펼침, 나머지는 눌러서 펼친다
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const toggle = (label: string) =>
    setOpened((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });

  // 넘치는 sub-nav는 고른 탭이 보이게 가로로 민다(v2 시안: 선택 탭이 화면 안)
  const subNav = useRef<HTMLElement>(null);
  useEffect(() => {
    const n = subNav.current, t = n?.querySelector<HTMLElement>('[aria-current="page"]');
    if (n && t && t.offsetLeft + t.offsetWidth > n.clientWidth) n.scrollLeft = t.offsetLeft + t.offsetWidth - n.clientWidth + t.offsetWidth / 2;
  }, [pathname]);

  const current = (path: string) => (path === pathname || path === item?.path || path === parent?.path ? 'page' : undefined);
  const tabs = [
    ...groups.map((g) => ({ label: g.label, icon: g.icon, path: g.items[0].path, on: g === group && !isMore })),
    { label: '더보기', icon: 'menu', path: MORE_PATH[mode], on: isMore },
  ];

  return (
    <div className="shell" data-screen={pathname.split('/').filter(Boolean).at(-1) ?? 'home'}>
      <aside className="sidebar">
        {/* 2026-12-07 사용자 요청: 로고 = 서비스 소개(랜딩)로 돌아가기. 홈은 메뉴 '홈' · 탭바로 가요 */}
        <Link to="/about" className="sidebar__wordmark" aria-label="U:NAVI 서비스 소개">
          <BrandLogo />
        </Link>
        {isDesktop() && <DesktopUpdates />}
        <nav aria-label="주 메뉴">
          {sections.map(([caption, list]) => <div key={caption ?? 'main'} className={caption === '교사 기능' ? 'sidebar__section--teacher' : undefined}>{caption && <p className="sidebar__caption t-caption text-muted">{caption}</p>}{list.map((g) => {
            if (isSingle(g)) {
              const i = g.items[0];
              return (
                <Link key={g.label} to={i.path} className="sidebar-item sidebar-item--top" aria-current={current(i.path)}>
                  <Icon name={i.icon} size={20} />
                  <span>{i.label}</span>
                </Link>
              );
            }
            const isCurrent = g === group;
            const expanded = isCurrent || opened.has(g.label);
            return (
              <div key={g.label}>
                <button
                  type="button"
                  className={`sidebar-group${isCurrent ? ' sidebar-group--current' : ''}`}
                  aria-expanded={expanded}
                  onClick={() => !isCurrent && toggle(g.label)}
                >
                  <Icon name={g.icon} size={20} />
                  <span className="sidebar-group__label">{g.label}</span>
                  <Icon name={expanded ? 'chevron-down' : 'chevron-right'} size={20} className="sidebar-group__chevron" />
                </button>
                {expanded &&
                  g.items.map((i) => (
                    <Link key={i.path} to={i.path} className="sidebar-item" aria-current={current(i.path)}>
                      <Icon name={i.icon} size={20} />
                      <span>{i.label}</span>
                    </Link>
                  ))}
              </div>
            );
          })}</div>)}
        </nav>
        <footer className="sidebar__footer">{mode === 'student' && <PromoBanner closable variant="sidebar" />}<p className="t-caption text-muted">데이터 기준일 {dataAsOf}{mode === 'admin' && adminName && <><br />{adminName}{withRo(adminName)} 로그인</>}</p>{(mode === 'student' || desktopTeacher) && <Link to="/grade-input?backup=1" className="button-pill-soft"><Icon name="download" size={20} />{desktopTeacher ? '학생 기록 백업' : '백업'}</Link>}{mode === 'teacher' && <TeacherBackupButton />}<SampleReshowButton className="text-button" />
          {/* 2026-12-08 사용자 요청: 서비스 소개(랜딩)로 가는 행을 눈에 보이게(로고와 같은 곳) */}
          <Link to="/about" className="sidebar-item sidebar__about"><Icon name="info" size={20} /><span>서비스 소개</span></Link></footer>
      </aside>

      <div className="shell__main">
        {/* 샘플 띠는 맨 위 얇은 줄 — 머리·본문 간격(시안 48)을 차지하지 않게(2026-11-24 "답답함" 피드백) */}
        <SampleBanner />
        <header className="topbar">
          <div className={showBack ? 'topbar__heading topbar__heading--back' : 'topbar__heading'}>
            {showBack && <button type="button" className="icon-button topbar__back" aria-label="뒤로" onClick={back}><Icon name="chevron-left" size={24} /></button>}
            <p className="t-caption text-muted">{breadcrumb ?? title}</p>
            <h1 className="t-heading-3">{title}</h1>
          </div>
          <div className="topbar__actions"><div id="topbar-screen-actions" />{mode === 'teacher' && <span className="data-status-badge topbar__asof">데이터 기준일 {dataAsOf}</span>}{canSwitch && <ModeSwitch mode={mode} />}{modeOf(pathname) === 'teacher' && <TeacherLockButton />}{modeOf(pathname) === 'student' && <StudentLockButton />}</div>
        </header>

        <header className="appbar">
          {detail ? (
            <>
              <button type="button" className="appbar__back" aria-label="뒤로" onClick={() => navigate(-1)}>
                <Icon name="chevron-left" />
              </button>
              <h1 className="t-heading-4">{title}</h1>
            </>
          ) : (
            <Link to="/about" className="appbar__logo" aria-label="U:NAVI 서비스 소개"><BrandLogo /></Link>
          )}
          {/* 화면별 앱바 보조 동작 1개(design.md app-bar). 화면이 createPortal로 채워요. */}
          {isDesktop() && <div id="desktop-update-compact" />}
          <div id="appbar-actions" className="appbar__actions" />
        </header>
        {mobileTitle && <h1 className="appbar-title">{mobileTitle}</h1>}

        {group && !detail && !isSingle(group) && (
          <nav ref={subNav} className="sub-nav" aria-label={`${group.label} 소분류`}>
            {group.items.filter((i) => !i.desktopOnly).map((i) => (
              <Link key={i.path} to={i.path} state={{ tab: true }} className="sub-nav__tab" aria-current={current(i.path)}>
                {i.label}
              </Link>
            ))}
          </nav>
        )}

        <main className="shell__content">
          <Outlet />
        </main>
        {modeOf(pathname) === 'teacher' && <TeacherLockGate />}
        {modeOf(pathname) === 'student' && <StudentLockGate />}
      </div>

      <nav className="tab-bar-pill" aria-label="하단 탭">
        {tabs.map((t) => (
          <Link key={t.label} to={t.path} className="tab-bar-pill__tab" aria-current={t.on ? 'page' : undefined}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

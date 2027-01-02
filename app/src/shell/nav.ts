// 내비게이션 데이터 단일 출처. design.md App Shell(대분류-소분류)과 rules/design-rules.json screens slug를 따른다.
// 아이콘 이름은 work/design-system.json navigation/sidebar.icons 기준.
export type Mode = 'student' | 'teacher' | 'admin';

export interface NavItem {
  label: string;
  slug: string;
  path: string;
  icon: string;
  /** PC 사이드바에만(모바일 sub-nav 시안에 없는 탭) */
  desktopOnly?: true;
}

export interface NavGroup {
  label: string;
  icon: string;
  items: NavItem[];
}

export interface DetailScreen {
  label: string;
  slug: string;
  path: string;
  mode: Mode;
  group: string;
  /** 이 상세 화면을 여는 소분류 경로: 사이드바 선택 · 경로 글자가 그 소분류에 머물러요 */
  parent?: string;
  /** 소분류 안의 다른 탭(기존 주소 유지): 셸은 parent 소분류와 똑같이 그려요(제목 · sub-nav · 선택) */
  tab?: true;
}

const student = (label: string, slug: string, icon: string): NavItem => ({ label, slug, path: `/${slug}`, icon });
const teacher = (label: string, slug: string, icon: string, path = `/teacher/${slug}`): NavItem => ({
  label,
  slug,
  path,
  icon,
});

export const NAV: Record<Mode, NavGroup[]> = {
  student: [
    { label: '홈', icon: 'house', items: [student('홈', 'home', 'house')] },
    {
      label: '성적',
      icon: 'chart-column',
      items: [
        student('성적 입력', 'grade-input', 'plus'),
        student('성적 추이', 'score-trend', 'calendar'),
        student('5 to 9', 'five-to-nine', 'sliders-horizontal'),
        student('대학별 환산', 'univ-score', 'arrow-up-down'),
        student('모의고사', 'mock-score', 'check'),
      ],
    },
    {
      label: '대학 찾기',
      icon: 'search',
      items: [
        student('전형계획', 'admissions-list', 'file-text'),
        student('학과 검색', 'department-search', 'search'),
        student('대학 지도', 'univ-map', 'map'),
        student('수시 입결', 'admission-results', 'chart-column'),
        student('전국 배치표', 'national-placement', 'chart-scatter'),
        student('학과별 구간', 'dept-tier', 'layers'),
        student('계열 모아보기', 'special-tracks', 'folder'),
        student('될각', 'doelgak', 'target'),
        student('최저로 찾기', 'minimum-search', 'book-open'),
        student('전형 비교', 'compare', 'columns-2'),
        student('석차·성취도 반영점', 'achievement-points', 'grid-3x3'),
      ],
    },
    {
      label: '수시 전략',
      icon: 'layout-grid',
      items: [student('수시로', 'susiro', 'grip-vertical'), student('지원 준비', 'application-checklist', 'list-checks'), student('입시 일정', 'calendar', 'calendar'), student('상담 질문·할 일', 'counsel-tasks', 'message-square'), student('생기부 AI', 'saenggibu-ai', 'sparkles')],
    },
  ],
  teacher: [
    {
      label: '우리 반',
      icon: 'users',
      items: [
        teacher('우리 반 홈', 'teacher-dashboard', 'users'),
        teacher('학생 기록', 'student-record', 'user'),
        teacher('학생 상담', 'counsel', 'message-square'),
      ],
    },
    {
      label: '성적 관리',
      icon: 'chart-column',
      items: [
        // 2027-01 로드맵 6번: 성적표 등급(성적표 불러오기)과 학생이 보낸 가채점 원점수(학생 가채점 수합)를 이름으로 나눠요
        teacher('성적표 불러오기', 'score-import', 'download'),
        teacher('수능 최저 판정', 'minimum-board', 'book-open'),
        // 모의고사 수합은 별도 slug가 없다 — work/result-summary/02-spec.md에서 결과 집계 화면의 탭으로 정함
        teacher('학생 가채점 수합', 'result-summary', 'check', '/teacher/result-summary/mock'),
      ],
    },
    {
      label: '수합·집계',
      icon: 'layout-grid',
      items: [teacher('카드 수합', 'card-collect', 'upload'), teacher('우리 반 입시 일정', 'class-calendar', 'calendar-check'), teacher('수시 결과 집계', 'result-summary', 'chart-column')],
    },
  ],
  admin: [
    {
      label: '규칙 관리',
      icon: 'sliders-horizontal',
      // slug admin-rules 하나가 "규칙 편집기·검수·계열표·위키 요약·대학 위치·반영 범위·성취도 반영점"을 함께 맡는다
      items: [
        { label: '규칙 편집기', slug: 'admin-rules', path: '/admin/admin-rules', icon: 'file-text' },
        { label: '검수', slug: 'admin-rules', path: '/admin/admin-rules/review', icon: 'check' },
        { label: '계열표', slug: 'admin-rules', path: '/admin/admin-rules/fields', icon: 'layout-grid' },
        { label: '위키 요약', slug: 'admin-rules', path: '/admin/admin-rules/wiki', icon: 'book-open' },
        { label: '대학 위치', slug: 'admin-rules', path: '/admin/admin-rules/map', icon: 'map' },
        { label: '반영 범위', slug: 'admin-rules', path: '/admin/admin-rules/partial', icon: 'layers' }, // 2026-11-30 사용자 요청: 일부 과목 반영 확인 탭
        // 2026-12-02 사용자 요청: 석차등급·성취도 반영점 검수. PC 사이드바만 — 모바일 sub-nav는 6탭 한도라 시안이 없어 넣지 않아요
        { label: '성취도 반영점', slug: 'admin-rules', path: '/admin/achievement', icon: 'columns-2', desktopOnly: true },
      ],
    },
  ],
};

// 상세 화면: 소분류가 아니라 sub-nav 없이 뒤로가기로 들어간다
export const DETAILS: DetailScreen[] = [
  { label: '대학 상세', slug: 'univ-detail', path: '/univ-detail', mode: 'student', group: '대학 찾기' },
  // 대학 위키는 대학 상세와 다른 주소(2026-11-25 사용자 결정). 앱바 제목은 시안대로 '대학 상세'
  { label: '대학 상세', slug: 'univ-detail-wiki', path: '/univ-detail/wiki', mode: 'student', group: '대학 찾기' },
  { label: '전형 상세', slug: 'program-detail', path: '/program-detail', mode: 'student', group: '대학 찾기' },
  // 전형 성향 탐색은 메뉴에 없고 홈·전형계획 목록 promo-banner로만 들어간다(design.md App Shell 2026-11-24)
  { label: '전형 성향 탐색', slug: 'admission-style', path: '/admission-style', mode: 'student', group: '대학 찾기' },
  // 학생 기록은 PC에선 사이드바 소분류, 모바일은 상세 앱바("‹ 학생 기록", sub-nav 없음 · student-record v2 시안)
  { label: '학생 기록', slug: 'student-record', path: '/teacher/student-record', mode: 'teacher', group: '우리 반' },
  // 상담 처방전(2026-12-05 시안): 학생 상담에서 '처방전 만들기'로 들어가요. PC 사이드바는 '학생 상담' 선택 유지
  { label: '상담 처방전', slug: 'counsel-rx', path: '/teacher/counsel-rx', mode: 'teacher', group: '우리 반', parent: '/teacher/counsel' },
  // 지원 준비 = 자격 · 원서·서류 두 탭(2027-01 로드맵 5번). 자격 탭은 예전 주소 /eligibility-check 그대로
  { label: '지원 준비', slug: 'eligibility-check', path: '/eligibility-check', mode: 'student', group: '수시 전략', parent: '/application-checklist', tab: true },
  // 학생 쪽 상담 처방전(2026-12-05 시안 counsel-rx/390-student · 1440-student): 성적 입력 '선생님이 보낸 파일 열기'로 열어요. 사이드바는 '성적 입력' 선택 유지
  { label: '상담 처방전', slug: 'counsel-rx-student', path: '/counsel-rx', mode: 'student', group: '성적', parent: '/grade-input' },
];

export const MODE_HOME: Record<Mode, string> = {
  student: '/home',
  teacher: '/teacher/teacher-dashboard',
  admin: '/admin/admin-rules',
};

// 모바일 하단 탭바 "더보기"(교사 모드·설정·잠금)
export const MORE_PATH: Record<Mode, string> = { student: '/more', teacher: '/teacher/more', admin: '/admin/more' };

export function modeOf(pathname: string): Mode {
  if (pathname.startsWith('/teacher')) return 'teacher';
  if (pathname.startsWith('/admin')) return 'admin';
  return 'student';
}

export interface Location {
  mode: Mode;
  group?: NavGroup;
  item?: NavItem;
  detail?: DetailScreen;
}

export function locate(pathname: string): Location {
  const mode = modeOf(pathname);
  for (const group of NAV[mode]) {
    const item = group.items.find((i) => i.path === pathname);
    if (item) return { mode, group, item };
  }
  const detail = DETAILS.find((d) => d.path === pathname);
  if (detail?.tab) { const group = NAV[mode].find((g) => g.label === detail.group); return { mode, group, item: group?.items.find((i) => i.path === detail.parent) }; }
  if (detail) return { mode, group: NAV[mode].find((g) => g.label === detail.group), detail };
  return { mode };
}

export const allItems = (): NavItem[] => Object.values(NAV).flatMap((groups) => groups.flatMap((g) => g.items));

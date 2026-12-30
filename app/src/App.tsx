import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './shell/AppShell';
import { DETAILS, MODE_HOME, MORE_PATH, OUTSIDE, allItems, type Mode } from './shell/nav';
import { Placeholder } from './screens/Placeholder';
import { More } from './screens/More';
import { GradeInput } from './screens/GradeInput';
import { AdmissionStyle } from './screens/AdmissionStyle';
import { Preparation, CounselTasks } from './screens/Preparation';
import { AdmissionResults } from './screens/AdmissionResults';
import { AdmissionsList } from './screens/AdmissionsList';
import { DepartmentSearch } from './screens/DepartmentSearch';
import { NationalPlacement } from './screens/NationalPlacement';
import { DeptTier } from './screens/DeptTier';
import { SpecialTracks } from './screens/SpecialTracks';
import { UnivMap } from './screens/UnivMap';
import { InterestComparison } from './screens/InterestComparison';
import { AchievementPoints } from './screens/AchievementPoints';
import { ApplicationCalendar } from './screens/ApplicationCalendar';
import { FiveToNine, ScoreTrend, StudentHome } from './screens/Results';
import { UniversityScores } from './screens/UnivScore';
import { Doelgak } from './screens/Doelgak';
import { AdminReview } from './screens/AdminReview';
import { AdminFields } from './screens/AdminFields';
import { AdminWiki } from './screens/AdminWiki';
import { AdminMap } from './screens/AdminMap';
import { AdminPartial } from './screens/AdminPartial';
import { AdminAchievement } from './screens/AdminAchievement';
import { useDesktop } from './components/TeacherBoard';
import { ProgramDetail, UnivDetail } from './screens/UnivDetail';
import { UnivWiki } from './screens/UnivWiki';
import { Susiro } from './screens/Susiro';
import { MockScore } from './screens/MockScore';
import { SaenggibuAi } from './screens/SaenggibuAi';
import { TeacherDashboard } from './screens/TeacherDashboard';
import { CardCollect } from './screens/CardCollect';
import { Counsel } from './screens/Counsel';
import { CounselRx, StudentRx } from './screens/CounselRx';
import { ScoreImport } from './screens/ScoreImport';
import { MinimumBoard } from './screens/MinimumBoard';
import { MinimumSearch } from './screens/MinimumSearch';
import { StudentRecord } from './screens/StudentRecord';
import { ResultSummary } from './screens/ResultSummary';
import { ClassCalendar } from './screens/ClassCalendar';
import { Login, Signup } from './screens/Auth';
import { About, PublicNotice, TeacherOnDesktop } from './screens/About';
import { Guide } from './screens/Guide';
import { isDesktop, teacherAllowed } from './shell/desktop';
// 처음 온 사람(소개를 본 적 없는 기기)은 루트에서 서비스 소개로 보냄. 저장소가 막히면 소개를 다시 보여줘도 무해.
function seenAbout() { try { return localStorage.getItem('jinhak-navi-seen-about') === '1'; } catch { return false; } }
import { AdminRules as RuleEditorScreen } from './screens/AdminRules';
import './styles/student.css';
import './styles/workspace-layout.css';
import './styles/figma-alignment.css';

// slug admin-rules covers both the rule editor and review paths (nav.ts).
// 모바일은 편집 없이 조회·승인만이라 대분류 첫 화면이 '검수'(규칙 검수 목록, admin-rules 02-spec M2). sub-nav로 고른 '규칙 편집기'만 그대로 둬요.
function AdminRules() {
  const loc = useLocation(), p = loc.pathname, desktop = useDesktop();
  if (!desktop && p === '/admin/admin-rules' && !(loc.state as { tab?: boolean } | null)?.tab) return <Navigate to="/admin/admin-rules/review" replace />;
  return p.endsWith('/review') ? (desktop ? <AdminReview /> : <RuleEditorScreen />) : p.endsWith('/fields') ? <AdminFields /> : p.endsWith('/wiki') ? <AdminWiki /> : p.endsWith('/map') ? <AdminMap /> : p.endsWith('/partial') ? <AdminPartial /> : p === '/admin/achievement' ? <AdminAchievement /> : <RuleEditorScreen />;
}

const implemented: Record<string, React.ReactNode> = {
  'national-placement': <NationalPlacement />,
  'dept-tier': <DeptTier />, 'special-tracks': <SpecialTracks />, 'univ-map': <UnivMap />,
  compare: <InterestComparison />, 'achievement-points': <AchievementPoints />,
  calendar: <ApplicationCalendar />,
  'admissions-list': <AdmissionsList />,
  'department-search': <DepartmentSearch />,
  'admission-style': <AdmissionStyle />,
  'application-checklist': <Preparation view="checklist" />, 'eligibility-check': <Preparation view="eligibility" />,
  'counsel-tasks': <CounselTasks />, 'admission-results': <AdmissionResults />,
  home: <StudentHome />, 'grade-input': <GradeInput />, 'five-to-nine': <FiveToNine />,
  'admin-rules': <AdminRules />, 'univ-detail': <UnivDetail />, 'univ-detail-wiki': <UnivWiki />, 'program-detail': <ProgramDetail />, susiro: <Susiro />, 'mock-score': <MockScore />, 'saenggibu-ai': <SaenggibuAi />,
  'teacher-dashboard': <TeacherDashboard />, 'card-collect': <CardCollect />, counsel: <Counsel />, 'counsel-rx': <CounselRx />, 'counsel-rx-student': <StudentRx />, 'score-import': <ScoreImport />, 'minimum-board': <MinimumBoard />, 'minimum-search': <MinimumSearch />, 'student-record': <StudentRecord />, 'result-summary': <ResultSummary />, 'class-calendar': <ClassCalendar />,
  'univ-score': <UniversityScores />, doelgak: <Doelgak />, 'score-trend': <ScoreTrend />,
};

export function App() {
  const teacher = teacherAllowed();
  return (
    <Routes>
      {/* 로그인 전 화면에는 탭바·사이드바·sub-nav가 없다 */}
      {OUTSIDE.map((o) => (
        <Route key={o.path} path={o.path} element={o.slug === 'login' ? <Login /> : <Signup />} />
      ))}
      <Route path="/about" element={<About />} />
      <Route path="/privacy" element={<PublicNotice title="개인정보 처리방침" />} />
      <Route path="/guide" element={<Guide />} />
      {/* 2026-12-09 사용자 결정: 웹에서는 교사 화면 대신 PC 프로그램 안내 */}
      {!teacher && <Route path="/teacher/*" element={<TeacherOnDesktop />} />}
      <Route element={<AppShell />}>
        <Route path="/" element={<Navigate to={isDesktop() ? MODE_HOME.teacher : seenAbout() ? MODE_HOME.student : '/about'} replace />} />
        {teacher && <Route path="/teacher" element={<Navigate to={MODE_HOME.teacher} replace />} />}
        <Route path="/admin" element={<Navigate to={MODE_HOME.admin} replace />} />
        {[...allItems(), ...DETAILS.filter((d) => !allItems().some((i) => i.path === d.path))].filter((s) => teacher || !s.path.startsWith('/teacher')).map((s) => (
          <Route key={s.path} path={s.path} element={implemented[s.slug] ?? <Placeholder title={s.label} slug={s.slug} />} />
        ))}
        {(Object.keys(MORE_PATH) as Mode[]).filter((m) => teacher || m !== 'teacher').map((m) => (
          <Route key={m} path={MORE_PATH[m]} element={<More mode={m} />} />
        ))}
        <Route path="*" element={<Navigate to={isDesktop() ? MODE_HOME.teacher : MODE_HOME.student} replace />} />
      </Route>
    </Routes>
  );
}


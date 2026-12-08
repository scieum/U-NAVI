// 2026-12-09 사용자 결정: 교사 기능은 PC 프로그램(Electron, app:// 주소)에서만 써요. 웹은 학생 기능만.
export const isDesktop = () => typeof location !== 'undefined' && location.protocol === 'app:';
// 개발 서버·테스트·G5 빌드(VITE_TEACHER_WEB=1)에서는 시안 대조를 위해 웹에서도 교사 화면을 열어요.
export const teacherAllowed = () => isDesktop() || import.meta.env.DEV || import.meta.env.VITE_TEACHER_WEB === '1';

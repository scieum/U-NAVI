// 석차등급·성취도 반영점 샘플(가상 대학). 시안과 앱이 같은 값을 써요(work/_pending/achievement/brief.md '샘플 모드 고정값').
import { achievementKey, type AchievementDraft, type AchievementEntry, type AchievementScheme } from '../../domain/achievementReview';

const URL = 'https://admission.example.ac.kr/2028/plan.pdf';
const REVIEWERS = ['관리자 김하나', '관리자 이두리'];
const scheme = (s: Partial<AchievementScheme> & Pick<AchievementScheme, 'programs' | 'type' | 'pages'>): AchievementScheme =>
  ({ rank_points: null, achievement_points: null, blend: null, matrix: null, no_rank_subjects: 'unknown', no_rank_detail: '', subjects: '', summary: '', ev: [], ...s });

const SAMPLE: [string, AchievementScheme][] = [
  ['가람대학교', scheme({ programs: ['학생부교과(지역균형)'], type: 'matrix', pages: [15],
    matrix: { cell: '점수', rows: ['1', '2', '3', '4', '5'], cols: ['A', 'B', 'C', 'D', 'E'], points: null,
      cells: [[100, 100, 98, 96, 94], [98, 96, 94, 92, 90], [94, 92, 90, 88, 85], [88, 86, 84, 80, 76], [80, 78, 75, 72, 70]] },
    no_rank_subjects: 'achievement_convert', no_rank_detail: '진로선택은 성취도 A 100 · B 95 · C 90으로 바꿔 넣어요',
    subjects: '국어 · 수학 · 영어 · 사회 · 과학 교과', ev: ['석차등급과 성취도를 함께 반영하며, 과목별 석차등급과 성취도의 조합에 따라 아래 표의 점수를 부여함'] })],
  ['솔빛대학교', scheme({ programs: ['학생부교과'], type: 'blend', pages: [8],
    rank_points: { 1: 100, 2: 96, 3: 90, 4: 80, 5: 60 }, achievement_points: { A: 100, B: 95, C: 85, D: 70, E: 50 }, blend: '석차등급 점수 80% + 성취도 점수 20%' })],
  ['너울대학교', scheme({ programs: ['교과우수자'], type: 'rank_only', pages: [22],
    rank_points: { 1: 10, 2: 9.6, 3: 9, 4: 8, 5: 6 }, no_rank_subjects: 'exclude', no_rank_detail: '반영하지 않아요' })],
  ['다온대학교', scheme({ programs: ['교과추천'], type: 'achievement_separate', pages: [11],
    rank_points: { 1: 100, 2: 97, 3: 93, 4: 85, 5: 70 }, achievement_points: { A: 100, B: 90, C: 80 }, no_rank_subjects: 'bonus', no_rank_detail: '진로선택 상위 3과목 성취도를 따로 더해요' })],
];

/** 솔빛대학교 원문 발췌(가상) — 대학별 환산 검산 모드 근거 영역(work/univ-score/02-spec.md 1-1)이 같은 규칙으로 계산한 단계 6~10과 맞물려요.
 *  관리자 탭 초안(sampleAchievementDrafts) 시안은 발췌 없이 그려져 있어서 학생 화면 항목에만 붙여요. */
export const SOLBIT_EV = [
  '학생부 교과 성적은 석차등급 점수와 성취도 점수를 80:20으로 합산하여 반영함',
  '교과 성적 반영 점수 = 교과 평균 점수 × 9.5',
  '미인정 지각·조퇴·결과 3회는 미인정 결석 1일로 환산함',
];

/** 학생 화면 샘플: 4곳 모두 검수 완료 */
export const sampleAchievementEntries: AchievementEntry[] = SAMPLE.map(([university, s]) =>
  ({ ...s, ...(university === '솔빛대학교' ? { ev: [...SOLBIT_EV] } : {}), university, campus: '본교', source_url: URL, reviewers: [...REVIEWERS], reviewed_at: '2026-11-24' }));

/** 전형 상세 시안(성균관대학교 학생부교과(학교장추천) · data/sample/programDetail.ts)용: 값은 가람대학교 조합표와 같아요 */
export const sampleProgramAchievement: AchievementEntry = { ...sampleAchievementEntries[0], university: '성균관대학교', programs: ['학생부교과(학교장추천)'] };

/** 관리자 탭 샘플: 가람 검수 대기 · 솔빛 1인 승인 · 너울 검수 완료 · 다온 반려 */
const at = (t: string) => new Date(`2026-11-24T${t}:00+09:00`).toISOString();
export const sampleAchievementDrafts: (AchievementDraft & { sample: true })[] = SAMPLE.map(([university, s], i) => ({
  key: achievementKey(university, '본교', s.programs), university, campus: '본교', source_url: URL, note: '', scheme: s,
  approvals: [[], [{ reviewer: REVIEWERS[0], at: at('10:20') }], REVIEWERS.map((reviewer, j) => ({ reviewer, at: at(j ? '14:05' : '10:40') })), []][i],
  rejection: i === 3 ? { reviewer: REVIEWERS[1], reason: '원문 p.11과 석차 3등급 점수가 달라요', at: at('15:30') } : null,
  updated_at: at('15:30'), sample: true,
}));

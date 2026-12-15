// 대학별 환산 '내 환산' 샘플(가상 대학 · 가상 규칙). 시안(work/univ-score/02-spec.md 1-1)과 앱이 같은 값을 써요.
// 이 화면 전용이에요: 다른 화면(될각 · 홈 등)이 쓰는 관심 대학 6곳 샘플(public.ts)은 그대로 두고, 샘플 모드의 '내 환산'만 이 값으로 바꿔요.
// 계산 단계 · 결과값 · 근거는 모두 솔빛대학교 샘플 규칙 하나(석차등급 점수 80% + 성취도 점수 20%, 교과 평균 × 9.5)에서 나와요.
// 근거(쪽수 · 발췌 · 검수자 · 원문)는 대학별 반영점 샘플(achievement.ts) 솔빛 항목 그대로예요. 실제 대학 · 실제 근거는 쓰지 않아요.
import type { CheckEvidence, CheckStep } from '../../domain/scoreCheck';
import { sampleAchievementEntries } from './achievement';

export interface SampleScoreRow {
  university: string; program: string;
  value?: { grade: number; attendance: number; total: number; max: number; attendance_deduction: number; average_rank: number; assumptions?: string[] };
  steps?: CheckStep[]; evidence?: CheckEvidence; rule?: string; source?: string;
}

const solbit = sampleAchievementEntries.find(e => e.university === '솔빛대학교')!;
const RULE = '솔빛대학교 2028 학생부교과 규칙 v2';

/** 솔빛대학교 11단계. 검산: 9,089.6 ÷ 92 = 98.80 · 9,154.0 ÷ 92 = 99.50 · 98.80 × 0.8 + 99.50 × 0.2 = 98.94 · 98.94 × 9.5 = 939.93 · 939.93 + 49.00 = 988.93 */
const SOLBIT_STEPS: CheckStep[] = [
  { label: '적용 규칙', value: 'v2 · 검수 완료', formula: RULE },
  { label: '반영 학기', value: '5개 학기', formula: '1-1 ~ 3-1 · 학년 가중 없음' },
  { label: '반영 과목', value: '22과목', formula: '국어·수학·영어·사회·과학 · 학점 합 92' },
  { label: '제외한 과목', value: '2과목', formula: '융합선택 2과목(석차등급 미산출 → 규칙상 제외)' },
  { label: '과목별 적용 점수', value: '22과목', formula: '', lines: [
    '공통국어1 1등급 → 100점 × 4학점', '공통수학1 2등급 → 96점 × 4학점', '통합과학1 1등급 → 100점 × 3학점',
    '공통영어1 1등급 → 100점 × 4학점', '통합사회1 2등급 → 96점 × 3학점', '공통국어2 1등급 → 100점 × 4학점'] },
  { label: '석차등급 점수 학점 가중 평균', value: '98.80', formula: '9,089.6 ÷ 92' },
  { label: '성취도 점수 학점 가중 평균', value: '99.50', formula: '9,154.0 ÷ 92' },
  { label: '등급·성취도 반영', value: '98.94', formula: '98.80 × 0.8 + 99.50 × 0.2' },
  { label: '교과 환산 (만점 950)', value: '939.93', formula: '98.94 × 9.5' },
  { label: '출결', value: '49.00', formula: '미인정 지각 3회 → 결석 1일, 미인정 결석 1일\n→ 결석 2일 → 구간 2~3일 −1.00 → 50 − 1' },
  { label: '최종 합계', value: '988.93 / 1,000', formula: '939.93 + 49.00 · 소수 셋째 자리에서 반올림' },
];

/** 시안 순서: 솔빛 · 너울 · 가람(계산됨) · 미르(검수 전, 반영점 샘플에 없는 대학이라 '검수된 근거 없음'과 맞아요) */
export const sampleScoreRows: SampleScoreRow[] = [
  { university: '솔빛대학교', program: '학생부교과', rule: RULE, source: solbit.source_url, steps: SOLBIT_STEPS,
    value: { grade: 939.93, attendance: 49, total: 988.93, max: 1000, attendance_deduction: 1, average_rank: 1.81, assumptions: ['3-1 성적은 지금 성적이 그대로 이어진다고 가정했어요'] },
    evidence: { university: '솔빛대학교', year: 2028, doc: '모집요강', pages: [...solbit.pages], ev: [...solbit.ev], reviewers: [...solbit.reviewers], source_url: solbit.source_url } },
  // 너울 · 가람은 단계 값 · 근거를 지어내지 않아요(02-spec 1-1 5번): 합계만, 계산 과정은 비워 둬요
  { university: '너울대학교', program: '교과우수자', value: { grade: 276, attendance: 20, total: 296, max: 300, attendance_deduction: 0, average_rank: 1.75 } },
  { university: '가람대학교', program: '학생부교과(지역균형)', value: { grade: 383.2, attendance: 10, total: 393.2, max: 400, attendance_deduction: 0, average_rank: 1.62 } },
  { university: '미르대학교', program: '학생부교과(추천)' },
];

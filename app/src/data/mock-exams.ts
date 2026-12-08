import { isSampleMode } from './sample/mode';
import type { CutTable } from '../domain/mock';
import { sampleCutTables } from './sample/mockScore';
import approvedCuts from './mock-cuts.json';

/** 학생이 원점수를 넣을 수 있는 시험(오래된 순). 고1 · 고2 학평은 3 · 6 · 9 · 10월 4회예요(2025 · 2026 실제 시행, 11월 회차 없음 — 2026-12-08 조사). */
const g12 = (year: number, g: 1 | 2) => [3, 6, 9, 10].map(m => `${year}년 ${m}월 학력평가(고${g})`);
export const mockExams = [...g12(2025, 1), ...g12(2026, 1), ...g12(2026, 2), '2027년 3월 학력평가', '2027년 5월 학력평가', '2027년 6월 모의평가', '2027년 7월 학력평가', '2027년 9월 모의평가', '2027년 10월 학력평가', '2028학년도 수능'] as const;
/** 검수 끝난 학평 등급컷(2026-12-08 사용자 승인: 학평은 공식 없이 분석 · 예상, 블로그 출처 제외). app/tools/build_cuts.py가 만들어요. */
export const cutTables: readonly CutTable[] = approvedCuts as CutTable[];
/** 등급컷 표가 있는 시험(학생 시험 목록에 없는 지난 학년 회차 포함). */
export const cutExams = cutTables.map(t => t.exam);
/** 저장한 원점수가 없을 때 처음 여는 시험: 등급컷이 있는 가장 최근 고2 학평(2028 수능 학년). */
export const defaultExam = [...cutExams].reverse().find(e => e.includes('(고2)')) ?? mockExams[0];
/** 이 시험의 업체 표 묶음. 샘플 표는 샘플 모드에서만 보이고, 값은 검수된(또는 sample 표식) 표만 읽어요(NEVER-1). */
export function cutTableFor(exam: string): CutTable | undefined {
  // 샘플 모드에서 샘플 표가 있는 시험은 샘플만(실제 표와 가상 표를 섞지 않아요)
  const sample = isSampleMode() ? sampleCutTables.filter(t => t.exam === exam) : [];
  const tables = (sample.length ? sample : cutTables.filter(t => t.exam === exam)).flatMap(t => t.tables);
  return tables.length ? { exam, tables } : undefined;
}

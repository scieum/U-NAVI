import { isSampleMode } from './sample/mode';
import type { CutTable } from '../domain/mock';
import { sampleCutTables } from './sample/mockScore';
import approvedCuts from './mock-cuts.json';

export const mockExams = ['2026년 3월 학력평가(고2)', '2026년 6월 학력평가(고2)', '2026년 9월 학력평가(고2)', '2026년 10월 학력평가(고2)', '2026년 11월 학력평가(고2)', '2027년 3월 학력평가', '2027년 5월 학력평가', '2027년 6월 모의평가', '2027년 7월 학력평가', '2027년 9월 모의평가', '2027년 10월 학력평가', '2028학년도 수능'] as const;
/** 검수 끝난 학평 등급컷(2026-12-08 사용자 승인: EBSi 확정컷 = 공식, 블로그 출처 제외). app/tools/build_cuts.py가 만들어요. */
export const cutTables: readonly CutTable[] = approvedCuts as CutTable[];
/** 등급컷 표가 있는 시험(학생 시험 목록에 없는 지난 학년 회차 포함). */
export const cutExams = cutTables.map(t => t.exam);
/** 이 시험의 업체 표 묶음. 샘플 표는 샘플 모드에서만 보이고, 값은 검수된(또는 sample 표식) 표만 읽어요(NEVER-1). */
export function cutTableFor(exam: string): CutTable | undefined {
  // 샘플 모드에서 샘플 표가 있는 시험은 샘플만(실제 표와 가상 표를 섞지 않아요)
  const sample = isSampleMode() ? sampleCutTables.filter(t => t.exam === exam) : [];
  const tables = (sample.length ? sample : cutTables.filter(t => t.exam === exam)).flatMap(t => t.tables);
  return tables.length ? { exam, tables } : undefined;
}

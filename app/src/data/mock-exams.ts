import { isSampleMode } from './sample/mode';
import type { CutTable } from '../domain/mock';
import { sampleCutTables } from './sample/mockScore';

export const mockExams = ['2026년 3월 학력평가(고2)', '2026년 6월 학력평가(고2)', '2026년 9월 학력평가(고2)', '2026년 10월 학력평가(고2)', '2026년 11월 학력평가(고2)', '2027년 3월 학력평가', '2027년 5월 학력평가', '2027년 6월 모의평가', '2027년 7월 학력평가', '2027년 9월 모의평가', '2027년 10월 학력평가', '2028학년도 수능'] as const;
// Provider tables (source, as-of time, review) are added by the data release process. None is reviewed yet.
export const cutTables: readonly CutTable[] = [];
/** 이 시험의 업체 표 묶음. 샘플 표는 샘플 모드에서만 보이고, 값은 검수된(또는 sample 표식) 표만 읽어요(NEVER-1). */
export function cutTableFor(exam: string): CutTable | undefined {
  const sample = isSampleMode() ? sampleCutTables : [];
  const tables = [...cutTables, ...sample].filter(t => t.exam === exam).flatMap(t => t.tables);
  return tables.length ? { exam, tables } : undefined;
}

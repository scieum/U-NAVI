// 모의고사 샘플(mock-score 시안 346:140445 · 346:140564 데모). 원점수·업체 표·최저 기준은 모두 예시 값이에요. 실제 등급컷·모집요강이 아니에요.
// 3·6월 원점수는 성적 추이 샘플과 같이 저장돼요(teacher.ts 7번 하늘 3월 국3 수3 영2 탐3·4 / 6월 국2 수2 영2 탐3·3).
import type { CutRow, CutTable, MockScore, ProviderTable, ScoreRow, SubjectCuts } from '../../domain/mock';
import type { Criterion } from '../../domain/minimum';
import type { Provenance } from '../../engine/types';
import { SAMPLE_STAMP } from './student';

export const sampleMockScores: MockScore[] = [
  { exam: '2026년 3월 학력평가(고2)', raw: { 국어: 79, 수학: 76, 영어: 83, 탐구1: 39, 탐구2: 33 }, updated_at: SAMPLE_STAMP },
  { exam: '2026년 6월 학력평가(고2)', raw: { 국어: 88, 수학: 84, 영어: 86, 탐구1: 41, 탐구2: 40 }, updated_at: SAMPLE_STAMP },
];
/** 모의고사 화면에서 샘플 모드일 때만 덧붙여 보이는 11월 기록(02-spec 0번 · 고2 6영역). 저장하면 성적 추이 · 최저로 찾기 시안(3·6·9·10월)이 달라져서 저장하지 않아요. */
export const sampleScreenMocks: MockScore[] = [
  { exam: '2026년 11월 학력평가(고2)', raw: { 국어: 87, 수학: 84, 영어: 92, 한국사: 42, 통합사회: 43, 통합과학: 41 }, updated_at: SAMPLE_STAMP },
];

// ── 업체 표(02-spec 0번). 원점수 = 그 등급이 되는 가장 낮은 원점수, 9등급은 컷 없음(null).
type Extra = Record<number, [std: number, pct: number]>;
const rows = (raws: number[], extra: Extra = {}): CutRow[] => [...raws, null].map((raw, i) => ({ grade: i + 1, raw, std: extra[i + 1]?.[0] ?? null, pct: extra[i + 1]?.[1] ?? null }));
const shift = (raws: number[], d: number) => raws.map(r => r + d);
const rel = (raws: number[], extra?: Extra, scores?: ScoreRow[]): SubjectCuts => ({ absolute: false, rows: rows(raws, extra), ...(scores ? { scores } : {}) });
const at = (raw: number, std: number, pct: number): ScoreRow[] => [{ raw, std, pct }];
const ENGLISH: SubjectCuts = { absolute: true, rows: rows([90, 80, 70, 60, 50, 40, 30, 20]) };
const HISTORY: SubjectCuts = { absolute: true, rows: rows([40, 35, 30, 25, 20, 15, 10, 5]) };
const MATH = [88, 80, 72, 62, 50, 38, 27, 18], SOC = [46, 42, 38, 33, 27, 21, 15, 10], SCI = [47, 43, 39, 34, 28, 22, 16, 11];
const EXAM11 = '2026년 11월 학력평가(고2)';
const vendor = (provider: string, as_of: string, subjects: ProviderTable['subjects']): ProviderTable => ({
  id: `sample-cut-2026-11-${provider}`, source: `샘플 데이터(가상) · ${provider} 예상 등급컷`, review_status: 'draft', sample: true,
  provider, kind: 'expected', as_of, reviewed_at: '2026-11-20', subjects: { 영어: ENGLISH, 한국사: HISTORY, ...subjects },
});
const november: ProviderTable[] = [
  vendor('대성마이맥', '2026-11-18 21:00', {
    국어: rel([92, 85, 77, 68, 57, 45, 33, 22], { 1: [135, 96], 2: [128, 89], 3: [119, 77], 4: [109, 60], 5: [97, 40], 6: [85, 23], 7: [73, 11], 8: [62, 4] }, at(87, 130, 92)),
    수학: rel(MATH, { 2: [129, 89] }, at(84, 134, 92)), 통합사회: rel(SOC, { 2: [63, 89] }, at(43, 65, 88)), 통합과학: rel(SCI, { 2: [65, 89] }, at(41, 63, 83)),
  }),
  vendor('유웨이', '2026-11-18 22:00', {
    국어: rel([93, 86, 78, 69, 58, 46, 34, 23], { 2: [128, 89] }, at(87, 129, 90)),
    수학: rel(shift(MATH, 1), {}, at(84, 133, 91)), 통합사회: rel(shift(SOC, 1), {}, at(43, 64, 87)), 통합과학: rel(shift(SCI, 1), {}, at(41, 62, 81)),
  }),
  vendor('이투스', '2026-11-19 10:00', {
    국어: rel([91, 84, 76, 67, 56, 44, 32, 21], { 2: [127, 89] }, at(87, 131, 93)),
    수학: rel(shift(MATH, -1), {}, at(84, 135, 93)), 통합사회: rel(shift(SOC, -1), {}, at(43, 66, 90)), 통합과학: rel(shift(SCI, -1), {}, at(41, 63, 84)),
  }),
  vendor('종로학원', '2026-11-18 20:00', {
    국어: rel([94, 88, 80, 71, 60, 48, 36, 24], { 2: [129, 90] }, at(87, 128, 89)),
    수학: rel(shift(MATH, 2), {}, at(84, 133, 92)), 통합사회: rel(shift(SOC, 2), {}, at(43, 64, 87)), 통합과학: rel(shift(SCI, 2), {}, at(41, 62, 82)),
  }),
  vendor('EBSi', '2026-11-19 14:00', {
    국어: rel([92, 85, 77, 68, 57, 45, 33, 22], { 2: [128, 89] }, at(87, 130, 91)),
    수학: rel(MATH, {}, at(84, 134, 92)), 통합사회: rel(SOC, {}, at(43, 65, 89)), 통합과학: rel(SCI, {}, at(41, 63, 83)),
  }),
  // 검수 전 업체: sample 표식이 없어 샘플 모드에서도 값이 나가지 않아요(이름만 "준비 중").
  { id: 'sample-cut-2026-11-메가스터디', source: '샘플 데이터(가상) · 메가스터디 예상 등급컷', review_status: 'draft', provider: '메가스터디', kind: 'expected', as_of: '2026-11-18 23:00', subjects: {} },
];
// 3 · 6 · 9 · 10월 표(성적 추이 샘플이 읽어요): 예전 예시 컷 그대로, 업체 1곳.
const older = (m: number): CutTable => ({ exam: `2026년 ${m}월 학력평가(고2)`, tables: [{
  id: `sample-cut-2026-${m}`, source: '샘플 데이터(가상) · 강원진학지원센터 등록 예상 등급컷', review_status: 'draft', sample: true,
  provider: '강원진학지원센터', kind: 'expected', as_of: '2026-11-18', reviewed_at: '2026-11-18', subjects: {
    국어: rel([92, 85, 78, 70]), 수학: rel([90, 82, 74, 66]), 영어: { absolute: true, rows: rows([90, 80, 70, 60]) }, 탐구1: rel([47, 43, 38, 32]), 탐구2: rel([47, 43, 38, 32]),
  } }] });
export const sampleCutTables: CutTable[] = [...[3, 6, 9, 10].map(older), { exam: EXAM11, tables: november }];

/** 수시로 카드의 수능 최저 기준(예시). sample 표식 = 모집요강 반영(샘플 모드에서만 판정), 표식 없음 = 교사 입력 · 미검수(판정 안 함). */
export interface MinimumCriterion extends Provenance { university: string; scope: string; rule: string; extra: string; criterion: Criterion }
const all = ['국어', '수학', '영어', '탐구'] as Criterion['areas'];
export const sampleMinimums: MinimumCriterion[] = [
  { id: 'sample-min-khu', source: '샘플 데이터(가상) · 모집요강', review_status: 'draft', sample: true, university: '경희대학교',
    scope: '국·수·영·탐(1과목) 중', rule: '2개 합 3 이내', extra: '수학 포함', criterion: { areas: all, count: 2, sum: 3, required: '수학', history_max: null, tamgu: 'best' } },
  // 한국사 4 이내는 판정에 넣지 않아요: 성적 추이 샘플(3·6·9·10월)에는 한국사 원점수가 없어 그 화면 판정이 자료 부족으로 바뀌어서요.
  { id: 'sample-min-skku', source: '샘플 데이터(가상) · 모집요강', review_status: 'draft', sample: true, university: '성균관대학교',
    scope: '국·수·영·탐(1과목) 중', rule: '3개 합 7 이내', extra: '한국사 4 이내', criterion: { areas: all, count: 3, sum: 7, required: null, history_max: null, tamgu: 'best' } },
  { id: 'sample-min-dgu', source: '교사 입력', review_status: 'draft', university: '동국대학교',
    scope: '국·수·영·탐 중', rule: '2개 합 5 이내', extra: '', criterion: { areas: all, count: 2, sum: 5, required: null, history_max: null, tamgu: 'best' } },
];

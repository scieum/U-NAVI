import { passesReview, type Provenance } from '../engine/types';

/** PRD 8 MockScore areas. 제2외국어/한문은 고3(2028 수능 체제) 선택 영역이에요. */
export const AREAS = [
  { key: '국어', max: 100 }, { key: '수학', max: 100 }, { key: '영어', max: 100 },
  { key: '한국사', max: 50 }, { key: '통합사회', max: 50 }, { key: '통합과학', max: 50 },
  { key: '탐구1', max: 50 }, { key: '탐구2', max: 50 }, { key: '제2외국어/한문', max: 50 },
] as const;
export type Area = typeof AREAS[number]['key'];
export type AreaDef = typeof AREAS[number];
export const OPTIONAL_AREAS: readonly Area[] = ['제2외국어/한문'];
/** 시험 이름의 학년. "(고1)" · "(고2)"가 없으면 고3(수능 · 2027년 이후 학평 · 모평)으로 봐요. */
export const examGrade = (exam: string): 1 | 2 | 3 => /\(고1\)/.test(exam) ? 1 : /\(고2\)/.test(exam) ? 2 : 3;
/** 모의고사 화면이 받는 영역(02-spec 결정 6): 고1 · 고2 6개, 고3 6개 + 제2외국어/한문(선택). 탐구1 · 탐구2는 예전 기록을 읽을 때만 보여요. */
export function areasFor(exam: string): AreaDef[] {
  const keys: Area[] = ['국어', '수학', '영어', '한국사', '통합사회', '통합과학', ...(examGrade(exam) === 3 ? ['제2외국어/한문' as const] : [])];
  return AREAS.filter(a => keys.includes(a.key));
}
export interface MockScore { exam: string; raw: Partial<Record<Area, number>>; updated_at: string }

/** 업체 표의 등급 한 줄: raw = 그 등급이 되는 가장 낮은 원점수(9등급처럼 컷이 없으면 null). work/mock-score/cuts/*.json 형식과 같아요. */
export interface CutRow { grade: number; raw: number | null; std?: number | null; pct?: number | null }
/** 원점수 한 점의 행(원점수 → 표준점수 · 백분위). 표에 있는 점수만 읽고 사이값은 채우지 않아요(NEVER-1). */
export interface ScoreRow { raw: number; std: number | null; pct: number | null }
export interface SubjectCuts { absolute: boolean; rows: CutRow[]; scores?: ScoreRow[] }
/** 한 업체(또는 공식)의 한 시험 표. 검수 상태는 표마다 따로예요. */
export interface ProviderTable extends Provenance {
  provider: string; kind: 'official' | 'expected' | 'analysis'; // analysis = 성적 발표 뒤 업체 확정 분석(2026-12-08 사용자 결정) source_url?: string; source_title?: string;
  as_of: string | null; reviewed_at?: string; subjects: Partial<Record<Area, SubjectCuts>>;
}
export interface CutTable { exam: string; tables: ProviderTable[] }

const usable = (t: ProviderTable) => passesReview(t) && t.id.trim().length > 0 && t.source.trim().length > 0;
const english = (s: string) => /^[A-Za-z]/.test(s) ? 1 : 0;
/** 공식 → 업체 가나다순(영문은 뒤). */
export const providerOrder = (a: ProviderTable, b: ProviderTable) =>
  (a.kind === 'official' ? 0 : 1) - (b.kind === 'official' ? 0 : 1) || english(a.provider) - english(b.provider) || a.provider.localeCompare(b.provider, 'ko');
/** 표 열 순서: 공식 → 검수된 업체 → 검수 전 업체. */
export const orderedTables = (table: CutTable | undefined) => [...(table?.tables ?? [])].sort((a, b) => (usable(a) ? 0 : 1) - (usable(b) ? 0 : 1) || providerOrder(a, b));
export const reviewedTables = (table: CutTable | undefined) => orderedTables(table).filter(usable);
export const pendingTables = (table: CutTable | undefined) => orderedTables(table).filter(t => !usable(t));
export const isReviewed = usable;
/** 표 묶음 이름: "공식 · 분석 5곳 · 업체 예상 2곳"(있는 것만). 업체 예상만 있으면 예전 문구 "업체 예상 n곳" 그대로예요. */
export const tableKinds = (list: readonly ProviderTable[]) => {
  const n = (k: ProviderTable['kind']) => list.filter(t => t.kind === k).length;
  return [n('official') ? '공식' : '', n('analysis') ? `분석 ${n('analysis')}곳` : '', n('expected') ? `업체 예상 ${n('expected')}곳` : ''].filter(Boolean).join(' · ');
};

/** 한 업체 표에서 원점수가 들어가는 등급: 원점수 이상인 가장 낮은 컷의 등급. 컷보다 낮으면 컷 없는 다음 등급. */
export function cutGrade(raw: number, s: SubjectCuts): number {
  const rows = [...s.rows].sort((a, b) => a.grade - b.grade);
  const hit = rows.find(r => r.raw !== null && raw >= r.raw);
  if (hit) return hit.grade;
  const cutless = rows.find(r => r.raw === null);
  return cutless ? cutless.grade : rows[rows.length - 1].grade + 1;
}
export interface ProviderRead { table: ProviderTable; grade: number; std: number | null; pct: number | null }
/** 검수된 업체마다 내 원점수 행을 읽어요(계산이 아니라 표 읽기). */
export function readProviders(raw: number | undefined, area: Area, table: CutTable | undefined): ProviderRead[] {
  if (raw === undefined) return [];
  return reviewedTables(table).flatMap(t => {
    const s = t.subjects[area];
    if (!s?.rows.length) return [];
    const row = s.scores?.find(r => r.raw === raw) ?? s.rows.find(r => r.raw === raw);
    return [{ table: t, grade: cutGrade(raw, s), std: s.absolute ? null : row?.std ?? null, pct: s.absolute ? null : row?.pct ?? null }];
  });
}
export type Span = [number, number];
export type GradeRead = { status: 'ready'; min: number; max: number; absolute: boolean; official: boolean; std: Span | null; pct: Span | null; count: number } | { status: 'pending'; reason: string };
const span = (xs: (number | null)[]): Span | null => xs.length && xs.every((x): x is number => x !== null) ? [Math.min(...xs), Math.max(...xs)] : null;
/** 업체 간 범위(가장 작은 값~가장 큰 값). 검수 전 표는 읽지 않아요(NEVER-1). */
export function readGrade(raw: number | undefined, area: Area, table: CutTable | undefined): GradeRead {
  if (raw === undefined) return { status: 'pending', reason: '원점수를 입력해 주세요' };
  if (!reviewedTables(table).length) return { status: 'pending', reason: '등급컷 준비 중' };
  const all = readProviders(raw, area, table);
  if (!all.length) return { status: 'pending', reason: '이 영역 등급컷 준비 중' };
  const official = all.filter(r => r.table.kind === 'official'), reads = official.length ? official : all; // 공식이 나오면 공식 값 하나로(02-spec 3-21)
  const grades = reads.map(r => r.grade), absolute = reads.every(r => r.table.subjects[area]!.absolute);
  return { status: 'ready', min: Math.min(...grades), max: Math.max(...grades), absolute, official: official.length > 0, std: span(reads.map(r => r.std)), pct: span(reads.map(r => r.pct)), count: reads.length };
}
export const spanText = (s: Span) => s[0] === s[1] ? String(s[0]) : `${s[0]}~${s[1]}`;
export const gradeLabel = (g: GradeRead) => g.status !== 'ready' ? g.reason : `${g.absolute || g.official ? '' : '약 '}${spanText([g.min, g.max])}등급`;
/** 검수된 표의 가장 늦은 검수일. */
export const reviewedAt = (table: CutTable | undefined) => reviewedTables(table).map(t => t.reviewed_at ?? '').sort().at(-1) || null;

export function parseMocks(value: unknown): MockScore[] {
  const fail = (): never => { throw new Error('모의고사 기록 형식을 확인해 주세요.'); };
  if (!Array.isArray(value) || value.length > 50) return fail();
  const out = value.map((m: MockScore) => {
    if (!m || typeof m.exam !== 'string' || !m.exam.trim() || m.exam.length > 60 || typeof m.updated_at !== 'string' || !m.raw || typeof m.raw !== 'object') return fail();
    const raw: MockScore['raw'] = {};
    for (const [k, v] of Object.entries(m.raw)) { if (!AREAS.some(a => a.key === k) || typeof v !== 'number' || !validRaw(k as Area, v)) return fail(); raw[k as Area] = v; }
    return { exam: m.exam.trim(), raw, updated_at: m.updated_at };
  });
  if (new Set(out.map(m => m.exam)).size !== out.length) return fail();
  return out;
}
export function validRaw(area: Area, value: number) {
  const max = AREAS.find(a => a.key === area)!.max;
  return Number.isInteger(value) && value >= 0 && value <= max;
}

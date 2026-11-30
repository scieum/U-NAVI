import { referenceConversion } from './referenceConversion';
import { methodSubjects } from './results';
import type { RangeRule } from './partialSubjects';
import type { GradeRecord } from './student';

/**
 * 2026-11-30 사용자 결정('없는 대학은 이전 규칙대로'): 2028 5등급 점수표가 아직 없는 대학은 2027 수시모집요강(9등급)의
 * 교과 점수표로 '2027 규칙 기준 추정 범위'를 내요. 2028 환산점수가 아니에요.
 * 내 과목(2028 반영 범위가 확인됐으면 그 범위, 아니면 2027 범위)으로 5등급 평균 → 9등급 참고 범위(유리·엄격 두 가정) → 2027 표.
 * shortcut: 과목마다가 아니라 평균 등급을 표에 넣어요(등급 사이는 직선 보간). 점수표가 비선형이면 대학 산출과 다를 수 있어요.
 */
export interface Rule2027 extends RangeRule {
  program: string; label: string; grade_max_score: number; base_score: number;
  rank_grade_points_9?: Record<string, number>; average_table?: { max: number; points: number }[];
  source: string; checked_at: string;
}
export interface Estimate2027 { lo: number; hi: number; max: number; g9: [number, number]; count: number }

function scoreAt(r: Rule2027, g9: number): number | null {
  if (r.average_table?.length) return [...r.average_table].sort((a, b) => a.max - b.max).find(b => g9 <= b.max + 1e-9)?.points ?? null;
  const t = r.rank_grade_points_9;
  if (!t || [1, 2, 3, 4, 5, 6, 7, 8, 9].some(k => typeof t[k] !== 'number')) return null;
  const lo = Math.max(1, Math.min(9, Math.floor(g9))), hi = Math.min(9, lo + 1), f = Math.min(1, Math.max(0, g9 - lo));
  const p = t[lo] + (t[hi] - t[lo]) * f, pmax = Math.max(...Object.values(t));
  return r.base_score + (p / pmax) * (r.grade_max_score - r.base_score);
}

export function estimate2027(grades: readonly GradeRecord[], r: Rule2027, method?: RangeRule | null): Estimate2027 | null {
  const pick = method ?? r, chosen = methodSubjects(grades, pick);
  if (!chosen?.length) return null;
  const w = (g: GradeRecord) => pick.credit_weighted ? g.credits : 1;
  const g5 = chosen.reduce((s, g) => s + g.rank_grade! * w(g), 0) / chosen.reduce((s, g) => s + w(g), 0);
  const range = referenceConversion(g5, chosen.every(g => g.rank_grade === 1) ? 'exact_all_one' : 'rounded_average')?.grade9Range;
  if (!range) return null;
  const best = scoreAt(r, range[0]), worst = scoreAt(r, range[1]);
  if (best === null || worst === null) return null;
  const round1 = (v: number) => Math.round(v * 10) / 10;
  return { lo: round1(Math.min(best, worst)), hi: round1(Math.max(best, worst)), max: r.grade_max_score, g9: [range[0], range[1]], count: chosen.length };
}

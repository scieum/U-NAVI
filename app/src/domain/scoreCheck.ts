// 대학별 환산 "검산 모드"(work/univ-score/02-spec.md v3): 계산 단계 줄 · 모집요강 근거 · 복사 전용 신고 문구.
import type { ScoringRule } from '../engine/scoring';

/** 단계 줄 하나: 머리 줄(이름 · 그 단계 결과값) + 아래 폭 전체 수식 줄. lines = 과목별 줄(5단계) */
export interface CheckStep { label: string; value: string; formula: string; lines?: string[] }
/** 근거 영역: 계산에 쓴 그 규칙 하나의 근거만(다른 자료의 쪽수·발췌를 붙이지 않아요). doc = 원문 이름 */
export interface CheckEvidence { university: string; year: number; doc: '모집요강' | '시행계획'; pages: number[]; ev: string[]; reviewers: string[]; source_url: string }

/** 실제 규칙의 근거 = 그 규칙 자신의 원문 주소 · 대조 쪽수 · 대조한 사람. 규칙에 원문 발췌는 없어서 발췌는 비워요.
 *  sample 규칙(가상)에는 근거를 만들지 않아요(실제 근거를 가상 계산에 붙이지 않게). */
export function evidenceOfRule(rule: ScoringRule): CheckEvidence | null {
  if (rule.sample || rule.review_status !== 'verified' || !rule.source.startsWith('https://')) return null;
  const pub = rule.publication;
  return { university: rule.university, year: rule.admission_year, doc: '시행계획', pages: [...(pub?.pages ?? [])], ev: [],
    reviewers: pub?.checked_by ? [pub.checked_by] : [], source_url: rule.source };
}

export const pagesText = (pages: readonly number[]) => pages.length ? `${pages.join('·')}쪽` : '없음';

/** 복사 전용 신고 문구 9줄(서버로 보내지 않아요). 학생 이름 · 과목별 성적은 넣지 않고 앱이 계산한 단계 값만 담아요. */
export function reportText(r: { university: string; program: string; step: CheckStep; index: number; mine: string; evidence: CheckEvidence | null; rule: string; asOf: string }) {
  const formula = r.step.formula && !r.step.formula.includes('\n') ? ` (${r.step.formula})` : '';
  return [
    '[U:NAVI 환산 검산]',
    `대학: ${r.university}`,
    `전형: ${r.program}`,
    `단계: ${r.index + 1}. ${r.step.label}`,
    `앱 값: ${r.step.value}${formula}`,
    `내 값: ${r.mine.trim()}`,
    `${r.evidence?.doc ?? '모집요강'}: ${pagesText(r.evidence?.pages ?? [])}`,
    `규칙: ${r.rule}`,
    `데이터 기준일: ${r.asOf}`,
  ].join('\n');
}

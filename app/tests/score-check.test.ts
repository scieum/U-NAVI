import { describe, expect, it } from 'vitest';
import { evidenceOfRule, reportText } from '../src/domain/scoreCheck';
import { sampleScoreRows } from '../src/data/sample/univScore';
import { sampleAchievementEntries } from '../src/data/sample/achievement';
import type { ScoringRule } from '../src/engine/scoring';

const solbit = sampleScoreRows[0];

describe('검산 모드 신고 문구', () => {
  it('9줄을 시안 순서 그대로 만들고 이름·과목 성적은 넣지 않아요', () => {
    const text = reportText({ university: solbit.university, program: solbit.program, step: solbit.steps![8], index: 8, mine: ' 939.50 ', evidence: solbit.evidence!, rule: solbit.rule!, asOf: '2026-11-18' });
    expect(text.split('\n')).toEqual([
      '[U:NAVI 환산 검산]', '대학: 솔빛대학교', '전형: 학생부교과', '단계: 9. 교과 환산 (만점 950)', '앱 값: 939.93 (98.94 × 9.5)',
      '내 값: 939.50', '모집요강: 8쪽', '규칙: 솔빛대학교 2028 학생부교과 규칙 v2', '데이터 기준일: 2026-11-18']);
  });
  it('쪽수가 없으면 "없음", 여러 줄 수식은 괄호에 넣지 않아요', () => {
    const text = reportText({ university: 'A', program: 'B', step: solbit.steps![9], index: 9, mine: '48', evidence: { ...solbit.evidence!, pages: [] }, rule: 'r', asOf: 'd' });
    expect(text).toContain('앱 값: 49.00\n');
    expect(text).toContain('모집요강: 없음');
  });
});

describe('근거 선택', () => {
  const rule = { id: 'x', source: 'https://u.ac.kr/plan.pdf', review_status: 'verified', university: '가나대학교', admission_year: 2028,
    publication: { pages: [4, 6], checked_by: '관리자 A' } } as unknown as ScoringRule;
  it('계산에 쓴 그 규칙의 원문·쪽수·대조자만 써요(발췌는 규칙에 없어서 비움)', () => {
    expect(evidenceOfRule(rule)).toEqual({ university: '가나대학교', year: 2028, doc: '시행계획', pages: [4, 6], ev: [], reviewers: ['관리자 A'], source_url: 'https://u.ac.kr/plan.pdf' });
  });
  it('샘플(가상) · 검수 전 규칙에는 근거를 붙이지 않아요', () => {
    expect(evidenceOfRule({ ...rule, sample: true })).toBeNull();
    expect(evidenceOfRule({ ...rule, review_status: 'draft' })).toBeNull();
  });
});

describe('대학별 환산 샘플(가상 대학)', () => {
  it('솔빛 근거는 반영점 샘플 솔빛 항목 그대로예요', () => {
    const e = sampleAchievementEntries.find(x => x.university === '솔빛대학교')!;
    expect(solbit.evidence).toMatchObject({ pages: e.pages, ev: e.ev, reviewers: e.reviewers, source_url: e.source_url });
    expect(solbit.evidence!.ev).toHaveLength(3);
  });
  it('단계 값이 같은 규칙(80:20, × 9.5)으로 서로 맞아요', () => {
    const v = (i: number) => parseFloat(solbit.steps![i].value.replace(/,/g, ''));
    expect((9089.6 / 92).toFixed(2)).toBe(solbit.steps![5].value);
    expect((9154.0 / 92).toFixed(2)).toBe(solbit.steps![6].value);
    expect((v(5) * 0.8 + v(6) * 0.2).toFixed(2)).toBe(solbit.steps![7].value);
    expect((v(7) * 9.5).toFixed(2)).toBe(solbit.steps![8].value);
    expect((v(8) + v(9)).toFixed(2)).toBe(solbit.value!.total.toFixed(2));
    expect(solbit.value!.grade).toBe(v(8));
  });
  it('실제 대학 이름을 쓰지 않고, 검수 전 대학은 숫자가 없어요', () => {
    expect(sampleScoreRows.map(r => r.university)).toEqual(['솔빛대학교', '너울대학교', '가람대학교', '미르대학교']);
    expect(sampleScoreRows[3].value).toBeUndefined();
  });
});

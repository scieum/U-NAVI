import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import release from '../public/data/scoring-rules.json';
import { parseRuleRelease } from '../src/domain/ruleEditor';
import { scoreUniversity } from '../src/engine/scoring';
import { emptyAttendance } from '../src/domain/student';
import { scoringProgramFor } from '../src/domain/interestScoring';
import { withReleasedRules } from '../src/screens/Results';
import { subject } from './fixtures';

const rules = parseRuleRelease(release);
const attendance = [1, 2, 3].map(y => ({ ...emptyAttendance(y as 1 | 2 | 3), school_days: 190 }));
// 2026-11-28 대학별 원문 대조 결과(work/_data/scoring-rules/audit). 기대값은 원문 표로 손계산한 값이에요(엔진 출력 아님).
type AuditCase = { label: string; grades: Partial<Parameters<typeof subject>[0]>[]; attendance: 'clean' | 'none'; department?: string; expected_total: number; expected_max: number };
const AUDIT = '../work/_data/scoring-rules/audit/';
const audited = readdirSync(AUDIT).filter(f => f.endsWith('.json')).flatMap(f => {
  const a = JSON.parse(readFileSync(AUDIT + f, 'utf8')) as { entry: string; programs: { index: number; decision: string; cases: AuditCase[] }[] };
  return a.programs.filter(p => p.decision === 'publish').map(p => ({ id: `source-audit-2028-${a.entry}-${p.index}`, cases: p.cases }));
});
test('배포 파일은 원문 대조한 규칙만 담고 모두 형식 검사를 통과한다', () => {
  expect(rules).toHaveLength(audited.length);
  expect(rules).toHaveLength(release.rules.length);
  expect(rules.every(r => /^Claude/.test(r.publication?.checked_by ?? '') && r.publication!.source_sha256.length === 64)).toBe(true);
});
for (const { id, cases } of audited) describe(`원문 손계산 ${id}`, () => {
  const rule = rules.find(r => r.id === id)!;
  test('공개 파일에 있고 손계산 케이스가 3개 이상', () => { expect(rule).toBeTruthy(); expect(cases.length).toBeGreaterThanOrEqual(3); });
  test.each(cases.map(c => [c.label, c] as const))('%s', (_label, c) => {
    const grades = c.grades.map((g, i) => subject({ id: `s${i}`, ...g }));
    const result = scoreUniversity(grades, c.attendance === 'clean' ? attendance : [], rule, c.department);
    expect(result.status).toBe('ready');
    if (result.status === 'ready') { expect(result.value.total).toBeCloseTo(c.expected_total, 4); expect(result.value.max).toBe(c.expected_max); }
  });
});
test('강원 전형 변경은 원문에 명시된 이전 이름만 연결하고 다른 캠퍼스는 차단', () => {
  const all = withReleasedRules([], rules);
  const target = { university: '강원대학교(춘천)', program: '지역교과전형', department: '약학과' };
  expect(scoringProgramFor(target, all, 2028).program?.rule?.program).toBe('학생부교과(강원인재전형)');
  expect(scoringProgramFor({ ...target, university: '강원대학교(삼척)' }, all, 2028).program).toBeNull();
});
test('캠퍼스 없이 담은 가톨릭대·경기대는 학과로 캠퍼스 규칙을 골라요', () => {
  const all = withReleasedRules([], rules);
  const pick = (university: string, program: string, department?: string) => scoringProgramFor({ university, program, department }, all, 2028);
  expect(pick('가톨릭대학교', '지역균형전형', '간호학과').program?.rule?.university).toBe('가톨릭대학교(성의)');
  expect(pick('가톨릭대학교', '지역균형전형', '국어국문학과').program?.rule?.university).toBe('가톨릭대학교(성심)');
  expect(pick('가톨릭대학교', '농어촌학생전형 (수시 · 교과)', '신학과').program?.rule?.university).toBe('가톨릭대학교(성신)');
  expect(pick('경기대학교', '학교장추천전형', '미디어영상학과').program?.rule?.university).toBe('경기대학교(서울)');
  expect(pick('경기대학교', '학교장추천전형', '국어국문학과').program?.rule?.university).toBe('경기대학교');
  expect(pick('경기대', '교과성적우수자전형', '관광개발경영학과').program?.rule?.university).toBe('경기대학교(서울)');
  // 학과 없이 담으면 캠퍼스를 정하지 않고 학과를 고르게 해요. 수원 학과는 서울 규칙이 아니라 수원 규칙(2차 공개)으로 가요.
  expect(pick('가톨릭대학교', '지역균형전형')).toMatchObject({ program: null, reason: '학과를 고르면 해당 모집단위의 환산 규칙을 확인해요.' });
  expect(pick('경기대학교', '교과성적우수자전형', '국어국문학과').program?.rule?.university).toBe('경기대학교');
  // 캠퍼스 이름이 붙은 수집 자료 이름은 그대로 연결돼요.
  expect(pick('가톨릭대학교(성심)', '지역균형전형').program?.rule?.university).toBe('가톨릭대학교(성심)');
  expect(pick('강원대학교(삼척)', '학생부교과(일반전형)').program?.rule?.university).toBe('강원대학교(삼척)');
});
test('캠퍼스 없이 담은 강원대도 수집 입결 모집단위로 삼척·춘천 규칙을 골라요', () => {
  const all = withReleasedRules([], rules);
  const pick = (department?: string) => scoringProgramFor({ university: '강원대학교', program: '학생부교과(일반전형)', department }, all, 2028);
  expect(pick('멀티디자인학과').program?.rule?.university).toBe('강원대학교(삼척)');
  expect(pick('안경광학과').program?.rule?.university).toBe('강원대학교(삼척)');
  expect(pick('약학과').program?.rule?.university).toBe('강원대학교(춘천)');
  // 두 캠퍼스에 같은 이름 학과가 있으면 고르지 않아요
  expect(pick('간호학과')).toMatchObject({ program: null, reason: '같은 전형에 환산 규칙이 여러 개라 적용 규칙 확인이 필요해요.' });
  expect(pick().reason).toBe('학과를 고르면 해당 모집단위의 환산 규칙을 확인해요.');
});

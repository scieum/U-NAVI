import { expect, test } from 'vitest';
import { defaultPlacementFilters, isSpecialProgram, matchesPlacementQuery, smallSample, type NationalPlacementRow } from '../src/domain/nationalPlacement';

// 2026-12-01 사용자 결정(①·③): 특별전형은 기본 숨김(칩으로 켜기), 50%·70% 컷이 같으면 표본 적음
const row = (program: string, cut_50 = '', cut_70 = '3.1') => ({ university: '가대학교', round: '수시', admission_type: '교과', program, recruit_unit: '간호학과', metric: '교과등급', basis: '', cut_50, cut_70, grade_system: '9', id: 'x', sourceRow: 0, year: '2026' }) as NationalPlacementRow;

test('특별전형 이름을 알아봐요', () => {
  for (const p of ['특성화고동일계', '학생부교과(기회균형선발)', '고른기회', '농·어촌학생', '농어촌학생', '사회기여및배려자', '기초생활수급자 및 차상위계층']) expect(isSpecialProgram(p), p).toBe(true);
  for (const p of ['일반전형', '학생부교과(지역인재전형)', '금강인재추천전형', '논술우수자']) expect(isSpecialProgram(p), p).toBe(false);
});

test('특별전형은 기본으로 숨기고, 칩을 켜거나 검색어가 특별전형이면 보여요', () => {
  const r = row('특성화고동일계');
  expect(matchesPlacementQuery(r, defaultPlacementFilters)).toBe(false);
  expect(matchesPlacementQuery(r, { ...defaultPlacementFilters, special: true })).toBe(true);
  expect(matchesPlacementQuery(r, { ...defaultPlacementFilters, query: '특성화' })).toBe(true);
  expect(matchesPlacementQuery(row('일반전형'), defaultPlacementFilters)).toBe(true);
});

test('50%·70% 컷이 같으면 표본 적음', () => {
  expect(smallSample(row('금강인재추천', '1.0', '1.0'))).toBe(true);
  expect(smallSample(row('일반', '2.9', '3.1'))).toBe(false);
  expect(smallSample(row('일반', '', ''))).toBe(false);
});

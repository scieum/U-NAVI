import { expect, test } from 'vitest';
import { partialSubjectLabel } from './partialSubjects';

test('원문에 적힌 일부 과목 반영만 꼬리표로 읽어요', () => {
  expect(partialSubjectLabel('최종등록자 기준, 반영교과 상위 10과목 평균 등급 (반영교과: 국어, 수학, 사회, 과학, 영어, 한국사)')).toBe('상위 10과목');
  expect(partialSubjectLabel('원문 열: …; 평가에 반영된 교과목: 국, 영, 수, 사·과 중 상위 3개 교과')).toBe('상위 3개 교과');
  expect(partialSubjectLabel('국/영/수/사(과) 교과별 상위 5개과목의 단순평균값')).toBe('교과별 상위 5과목');
  expect(partialSubjectLabel('최종합격자', '국영수 상위6과목·사과한국사 상위3과목')).toBe('상위 6과목 · 상위 3과목');
  expect(partialSubjectLabel('최종등록자; 원문 기준', '국어, 수학, 영어, 탐구 교과 중 상위 10과목 성적의 평균')).toBe('상위 10과목');
});

test('진로선택·정시 설명과 전과목 값이 함께 적힌 행은 꼬리표를 달지 않아요', () => {
  expect(partialSubjectLabel('이수단위 가중평균, 진로선택 반영교과 상위 5과목 반영')).toBeNull();
  expect(partialSubjectLabel('2022년 이후 졸업(예정)자 진로선택 상위 3과목 등급 변환 반영')).toBeNull();
  expect(partialSubjectLabel('최종등록자; 수시 이수단위 포함 학생부등급; 정시 상위 3과목')).toBeNull();
  expect(partialSubjectLabel('학생부(전과목): 전 교과목 평균 등급 / 학생부(10과목): 반영교과 상위 10과목 평균 등급')).toBeNull();
  expect(partialSubjectLabel('수능 과목별 평균등급: 최종등록자(탐구는 상위 1과목)')).toBeNull();
  expect(partialSubjectLabel('최종등록자 교과성적 학생부등급 50%·70% cut')).toBeNull();
});

test('어디가 행에 범위가 없어도 같은 전형 입학처 원문의 상위 N과목을 물려받아 추정으로 표시해요', async () => {
  const { programPartial } = await import('./partialSubjects');
  const rows = [
    { university: '동국대학교(서울)', program: '학교장추천인재', basis: '학생부 환산등급 50%/70% (표 머리글 원문)', note: '' },
    { university: '동국대학교(서울)', program: '학교장추천인재', basis: '학생부(전과목): 전 교과목 평균 등급 / 학생부(10과목): 반영교과 상위 10과목 평균 등급', note: '' },
    { university: '동국대학교(서울)', program: '기회균형통합', basis: '최종등록자 기준, 전 교과목 평균 등급', note: '' },
    { university: '동국대학교(서울)', program: '논술', basis: '최종등록자 기준, 반영교과 상위 10과목 평균 등급', note: '' },
  ];
  expect(programPartial(rows, '동국대학교(서울)', '학교장추천인재')).toEqual({ label: '상위 10과목', inferred: true, source: 'result' });
  expect(programPartial(rows, '동국대학교(서울)', '논술')).toEqual({ label: '상위 10과목', inferred: false, source: 'result' });
  expect(programPartial(rows, '동국대학교(서울)', '기회균형통합')).toBeNull();
});

test('울산대처럼 원문이 일부 학과·전형만 전 과목으로 적으면 그 학과·전형은 꼬리표를 빼요', async () => {
  const { programPartials, partialFor } = await import('./partialSubjects');
  const note = '※ 성적산출 방법 안내 ※ - 전 모집단위(아래 별도) : 국어, 수학, 영어, 탐구(사회 및 과학) 교과 중 상위 10과목 성적의 평균 [성적산출식: ∑(상위 10개 과목 석차등급)/10] - 자율전공학부, 의예과, 간호학과 : 국어, 수학, 영어, 탐구(사회 및 과학) 이수단위를 반영한 전 과목 석차등급의 평균 - 특성화고교졸업자(정원외): 석차등급이 있는 전 과목의 평균 성적';
  const p = programPartials([{ university: '울산대학교', program: '일반교과전형', basis: '최종등록자; 원문 기준', note }]).get('울산대학교|일반교과전형');
  expect(p).toMatchObject({ label: '상위 10과목', inferred: false });
  expect(partialFor(p, { program: '일반교과전형', recruit_unit: 'ICT융합학부' })).toBe(p);
  expect(partialFor(p, { program: '일반교과전형', recruit_unit: '간호학과' })).toBeNull();
  expect(partialFor(p, { program: '특성화고교졸업자(정원외)전형', recruit_unit: 'ICT융합학부' })).toBeNull();
});

test('입결 원문에 범위가 없으면 2028 환산 규칙의 상위 N과목을 추정으로 물려받아요', async () => {
  const { programPartials, ruleProfiles, ruleSelectionLabel, universityProfiles } = await import('./partialSubjects');
  const rule = (university: string, selection: object, advanced?: object) => ({ university, selection, advanced }) as never;
  expect(ruleSelectionLabel(rule('선문대학교', { mode: 'top_n_total', n: 15 }))).toBe('상위 15과목');
  expect(ruleSelectionLabel(rule('상지대학교', { mode: 'top_n_per_group', n: 3 }))).toBe('교과별 상위 3과목');
  expect(ruleSelectionLabel(rule('동의대학교', { mode: 'all' }, { buckets: [{ groups: ['국어'], n: 15 }] }))).toBe('상위 15과목');
  expect(ruleSelectionLabel(rule('고려대학교', { mode: 'all' }))).toBeNull();
  const map = ruleProfiles([rule('선문대학교', { mode: 'top_n_total', n: 15 }), rule('동서대학교', { mode: 'top_n_total', n: 10 }), rule('동서대학교', { mode: 'top_n_total', n: 14 })]);
  expect(map.get('동서대학교')).toBe('일부 과목');
  const rules = [rule('선문대학교', { mode: 'top_n_total', n: 15 }), rule('경남대학교', { mode: 'top_n_total', n: 15 })];
  const rows = [{ university: '선문대학교', program: '일반학생', basis: '최종등록자' }, { university: '고려대학교', program: '학교추천', basis: '최종등록자' }, { university: '경남대학교', program: '교과', basis: '최종등록자' }];
  const out = programPartials(rows, universityProfiles(rules));
  expect(out.get('선문대학교|일반학생')).toEqual({ label: '상위 15과목', inferred: true, source: 'rule' });
  expect(out.get('고려대학교|학교추천')).toBeUndefined();
  // 관리자 확인이 추정보다 먼저: 일부 과목 확인은 확정, 전 과목 확인은 꼬리표를 지워요
  const reviewed = programPartials(rows, universityProfiles(rules, [{ university: '선문대학교', decision: '일부 과목', label: '상위 15과목' }, { university: '경남대학교', decision: '전 과목', label: '' }]));
  expect(reviewed.get('선문대학교|일반학생')).toEqual({ label: '상위 15과목', inferred: false, source: 'review' });
  expect(reviewed.get('경남대학교|교과')).toBeUndefined();
});

import { afterEach, expect, test } from 'vitest';
import {
  achievementStatus, approveAchievement, buildAchievementFile, expandSurvey, parseAchievementFile, rejectAchievement, ACHIEVEMENT_TYPE_NAMES,
} from '../src/domain/achievementReview';
import { achievementRulesFor, findAchievementRule, loadAchievementRules, resetAchievementRules } from '../src/data/achievementRules';
import { setSampleFlag } from '../src/data/sample/mode';
import { sampleAchievementDrafts, sampleAchievementEntries, sampleProgramAchievement } from '../src/data/sample/achievement';

const scheme = (programs: string[], extra = {}) => ({ programs, type: 'rank_only', rank_points: { 1: 10, 2: 9.6, 3: 9, 4: 8, 5: 6 }, achievement_points: null, blend: null, matrix: null,
  no_rank_subjects: 'exclude', no_rank_detail: '반영 안 함', subjects: '국영수사과', summary: '요약', pages: [9], ev: ['인용 1', '인용 2', '인용 3', '인용 4'], ...extra });
const survey = [
  { u: '가야대학교', campus: '본교', src: 'https://www.adiga.kr/x', note: '', schemes: [scheme(['일반']), scheme(['지역인재'], { type: 'blend', blend: '80% + 20%' })] },
  { u: '건국대학교(글로컬)', campus: '분교', src: 'https://www.adiga.kr/y', note: '', schemes: [scheme(['일반'], { type: 'unknown_type' })] },
  { campus: '본교', schemes: [] },
];
const done = () => approveAchievement(approveAchievement(expandSurvey(survey)[0], '관리자 A'), '관리자 B');

afterEach(() => { localStorage.clear(); resetAchievementRules(); });

test('조사 파일을 대학·캠퍼스 × scheme 하나씩 펼치고, 같은 내용이면 다시 불러와도 승인을 지키며, 내용이 바뀌면 지워요', () => {
  const drafts = expandSurvey(survey);
  expect(drafts.map(d => d.key)).toEqual(['가야대학교|본교|일반', '가야대학교|본교|지역인재']);
  expect(drafts.map(achievementStatus)).toEqual(['검수 대기', '검수 대기']);
  expect(ACHIEVEMENT_TYPE_NAMES[drafts[1].scheme.type]).toBe('석차등급 + 성취도 섞어 반영');
  const local = new Map([[done().key, done()]]);
  expect(achievementStatus(expandSurvey(survey, local)[0])).toBe('검수 완료');
  const changed = structuredClone(survey); changed[0].schemes[0].pages = [10];
  expect(achievementStatus(expandSurvey(changed, local)[0])).toBe('검수 대기');
  expect(() => expandSurvey({})).toThrow();
});

test('서로 다른 2명이 승인해야 검수 완료, 같은 사람은 두 번 승인 못 해요', () => {
  const one = approveAchievement(expandSurvey(survey)[0], '관리자 A');
  expect(achievementStatus(one)).toBe('1인 승인');
  expect(() => approveAchievement(one, ' 관리자 A ')).toThrow('이미 승인');
  expect(() => approveAchievement(one, ' ')).toThrow();
  expect(achievementStatus(approveAchievement(one, '관리자 B'))).toBe('검수 완료');
  expect(() => approveAchievement(done(), '관리자 C')).toThrow('이미 검수');
});

test('반려는 사유가 있어야 하고, 승인을 지우며, 반려된 항목은 승인할 수 없어요', () => {
  const one = approveAchievement(expandSurvey(survey)[0], '관리자 A');
  expect(() => rejectAchievement(one, '관리자 B', '  ')).toThrow('사유');
  const no = rejectAchievement(one, '관리자 B', '3등급 점수가 원문과 달라요');
  expect(achievementStatus(no)).toBe('반려');
  expect(no.approvals).toEqual([]);
  expect(() => approveAchievement(no, '관리자 C')).toThrow('반려');
});

test('공개 파일에는 검수 완료만(샘플 제외), 승인자·날짜와 함께 들어가고 다시 읽혀요', () => {
  const [, pending] = expandSurvey(survey);
  const broken = { ...done(), key: '깨진', scheme: { ...done().scheme, type: 'matrix' as const, matrix: { cell: '점수' as const, rows: ['1', '2', '3', '4', '5'], cols: ['A', 'B', 'C', 'D', 'E'], cells: null as unknown as number[][], points: null } } };
  const { file, count, skipped } = buildAchievementFile([done(), pending, broken, ...sampleAchievementDrafts]);
  expect(count).toBe(1);
  expect(skipped).toEqual(['깨진']);
  expect(file.format).toBe('jinhak-navi-achievement');
  const [e] = parseAchievementFile(JSON.parse(JSON.stringify(file)));
  expect(e).toMatchObject({ university: '가야대학교', programs: ['일반'], reviewers: ['관리자 A', '관리자 B'], source_url: 'https://www.adiga.kr/x' });
  expect(e.reviewed_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(e.ev).toHaveLength(3);
  expect(() => buildAchievementFile([pending])).toThrow();
});

test('공개 파일 신뢰 경계: 숫자 범위·5×5·https·승인자 2명이 아니면 그 항목만 버려요', () => {
  const good = sampleAchievementEntries[0];
  const bad = [
    { ...good, source_url: 'http://x.kr' },
    { ...good, rank_points: { 1: -1 } },
    { ...good, rank_points: { 6: 10 } },
    { ...good, achievement_points: { A: 1e9 } },
    { ...good, matrix: { ...good.matrix!, rows: ['1', '2', '3', '4'] } },
    { ...good, matrix: { ...good.matrix!, cells: good.matrix!.cells.slice(0, 4) } },
    { ...good, matrix: { ...good.matrix!, cells: [[1, 2, 3, 4, '5'], ...good.matrix!.cells.slice(1)] } },
    { ...good, matrix: { ...good.matrix!, cell: '영역', points: null } },
    { ...good, reviewers: ['관리자 김하나', '관리자 김하나'] },
    { ...good, type: 'guess' },
    { ...good, pages: ['15'] },
  ];
  expect(parseAchievementFile({ format: 'jinhak-navi-achievement', version: 1, entries: [good, ...bad, null] })).toEqual([good]);
  expect(parseAchievementFile({ format: 'x', version: 1, entries: [good] })).toEqual([]);
  expect(parseAchievementFile({ format: 'jinhak-navi-achievement', version: 2, entries: [good] })).toEqual([]);
  expect(parseAchievementFile(null)).toEqual([]);
});

test('샘플 고정값은 공개 파일 검증을 통과하고, 샘플 모드에서는 파일 대신 샘플을 돌려요', async () => {
  const file = { format: 'jinhak-navi-achievement', version: 1, entries: sampleAchievementEntries };
  expect(parseAchievementFile(JSON.parse(JSON.stringify(file)))).toHaveLength(4);
  expect(sampleAchievementDrafts.map(achievementStatus)).toEqual(['검수 대기', '1인 승인', '검수 완료', '반려']);
  setSampleFlag('on');
  const list = await loadAchievementRules(async () => { throw new Error('파일을 읽으면 안 돼요'); });
  expect(findAchievementRule(list, '솔빛대학교', '학생부교과')?.type).toBe('blend');
  expect(achievementRulesFor(list, ['다온대학교', '없는대학교', '가람대학교']).map(e => e.university)).toEqual(['다온대학교', '가람대학교']);
  setSampleFlag('off');
  expect(await loadAchievementRules(async () => new Response('', { status: 404 }))).toEqual([]);
});

test('전형 상세 이름 맞추기: 그대로 같은 것 먼저, 공백 차이·모집 시기 괄호 설명은 맞추고, 다른 전형 괄호는 맞추지 않아요', () => {
  const base = sampleAchievementEntries[1];
  const entries = [{ ...base, university: '가야대학교', programs: ['일반 (수시 · 학생부교과)'] }, { ...base, university: '가야대학교', programs: ['학생부교과 (학교장 추천)'], type: 'matrix' as const }];
  expect(findAchievementRule(entries, '가야대학교', '일반')?.programs).toEqual(['일반 (수시 · 학생부교과)']);
  expect(findAchievementRule(entries, '가야대학교', '학생부교과(학교장추천)')?.type).toBe('matrix');
  expect(findAchievementRule(entries, '가야대학교', '학생부교과')).toBeUndefined(); // (학교장 추천)은 전형 이름이라 떼지 않아요
  expect(findAchievementRule(entries, '다른대학교', '일반')).toBeUndefined();
  expect(findAchievementRule([...entries, sampleProgramAchievement], '성균관대학교', '학생부교과(학교장추천)')?.matrix?.cells[0]).toEqual([100, 100, 98, 96, 94]);
});

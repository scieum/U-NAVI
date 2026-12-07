import { describe, expect, it } from 'vitest';
import { newApplication, type ApplicationPlan, type ChecklistStep } from './planner';
import { newBoard, type Board } from './board';
import { boardChecks, examSchedule, planStatus, stepLines } from './susiroSummary';

// 샘플 오늘(SAMPLE_TODAY 2026-11-24) 10:00 KST — G5 시계와 같아요
const NOW = new Date('2026-11-24T10:00:00+09:00');
const step = (status: ChecklistStep['status'], due_at: string | null, title = '항목'): ChecklistStep => ({ id: crypto.randomUUID(), title, status, due_at, note: '', source_url: '', checked_at: status === 'pending' ? null : '2026-11-01T00:00:00Z' });
const plan = (steps: ChecklistStep[], over: Partial<ApplicationPlan> = {}): ApplicationPlan => ({ ...newApplication(), university: '가대', program: '학생부교과', steps, ...over });

describe('칸 마감 값(1-1 ①~⑥)', () => {
  it('① 기한 지남(+ 오늘 마감)', () => {
    expect(planStatus(plan([step('progress', '2026-11-18T18:00'), step('pending', '2026-11-24T18:00')]), NOW).deadline).toBe('기한 지남 1 · 오늘 마감 1');
    expect(planStatus(plan([step('pending', '2026-11-13T17:00'), step('pending', null)]), NOW)).toMatchObject({ deadline: '기한 지남 1', deadlineStrong: true });
  });
  it('② 오늘 마감 HH:MM', () => expect(planStatus(plan([step('pending', '2026-11-24T18:00'), step('pending', '2026-11-25T09:00')]), NOW).deadline).toBe('오늘 마감 18:00'));
  it('③ 가장 이른 마감', () => expect(planStatus(plan([step('pending', '2027-09-15T18:00'), step('pending', '2026-11-27T17:00'), step('done', '2026-11-25T10:00')]), NOW)).toMatchObject({ deadline: '11.27(금) 17:00', deadlineStrong: false }));
  it('④ 마감 미정', () => expect(planStatus(plan([step('pending', null), step('done', '2026-11-01T10:00')]), NOW).deadline).toBe('마감 미정'));
  it('⑤ 모두 처리', () => expect(planStatus(plan([step('done', null), step('na', '2026-11-01T10:00')]), NOW).deadline).toBe('모두 처리했어요'));
  it('⑥ 단계 없음 + 자격 없음', () => expect(planStatus(plan([], { eligibility: [] }), NOW)).toMatchObject({ deadline: '체크리스트 항목 없음', eligibility: '확인 항목 없음', empty: true }));
  it('완료 n / m은 해당 없음을 빼고 세요', () => expect(planStatus(plan([step('done', null), step('na', null), step('pending', null)]), NOW)).toMatchObject({ done: 1, total: 2 }));
});

describe('보드 점검', () => {
  const board = (ids: string[]): Board => ({ ...newBoard('A안'), slots: ids.map(application_id => ({ application_id, exam_kind: '면접', exam_date: null, csat: 'check', memo: '' })) });
  it('7일 안 = 내일부터 7일 뒤까지(오늘 · 8일 뒤 · 지난 것은 빼요)', () => {
    const p = plan([step('pending', '2026-11-24T23:00'), step('pending', '2026-11-25T00:00'), step('pending', '2026-12-01T23:59'), step('pending', '2026-12-02T00:00'), step('pending', '2026-11-20T10:00'), step('done', '2026-11-26T10:00')]);
    expect(boardChecks(board([p.id]), id => (id === p.id ? p : undefined), NOW)).toMatchObject({ late: 1, today: 1, week: 2 });
  });
  it('항목 없는 전형은 따로 세고 자격 셈에서 빼요', () => {
    const a = plan([step('pending', null)]), b = plan([], { eligibility: [] });
    const c = boardChecks(board([a.id, b.id]), id => [a, b].find(x => x.id === id), NOW);
    expect([c.noItems, c.unknown, c.unmet, c.csatCheck, c.undated]).toEqual([1, 1, 0, 2, 2]);
  });
  it('고사 일정: 날짜순, 같은 날 겹침, 지난 날짜, 미정은 끝', () => {
    const b = board(['x', 'y', 'z', 'w']);
    b.slots[0].exam_date = '2026-11-28'; b.slots[1].exam_date = '2026-11-21'; b.slots[2].exam_date = '2026-11-21'; b.slots[2].exam_kind = '논술';
    expect(examSchedule(b, NOW).map(r => [r.date, r.past, r.overlap, r.items.map(i => i.rank)])).toEqual([['2026-11-21', true, 2, [2, 3]], ['2026-11-28', false, 0, [1]], [null, false, 0, [4]]]);
  });
  it('칸 상세 남은 항목 순서', () => {
    const p = plan([step('pending', '2027-09-15T18:00', 'c'), step('pending', null, 'd'), step('pending', '2026-11-24T18:00', 'b'), step('progress', '2026-11-18T18:00', 'a')]);
    expect(stepLines(p, NOW).map(l => `${l.title} · ${l.status} · ${l.due}`)).toEqual(['a · 진행 중 · 기한 지남 11.18 18:00', 'b · 확인 전 · 오늘 마감 18:00', 'c · 확인 전 · 2027.09.15 18:00', 'd · 확인 전 · 마감 미정']);
  });
});

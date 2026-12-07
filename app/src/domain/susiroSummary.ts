import { boardWarnings, type Board, type BoardSlot } from './board';
import { eligibilitySummary, seoulDate, stepDeadline, type ApplicationPlan, type ChecklistStep } from './planner';

/** 수시로 새 양식(work/susiro/02-spec.md 1-1): 칸 · 보드 점검 값은 원서·서류 체크리스트 기록을 읽기만 해요. */
const DAYS = '일월화수목금토';
const md = (d: string) => `${d.slice(5, 7)}.${d.slice(8, 10)}`;
/** 'YYYY-MM-DD' → '11.21(토)' */
export const dayText = (d: string) => `${md(d)}(${DAYS[new Date(`${d.slice(0, 10)}T00:00:00Z`).getUTCDay()]})`;
const open = (s: ChecklistStep) => s.status === 'pending' || s.status === 'progress';
const byDue = (a: ChecklistStep, b: ChecklistStep) => (a.due_at ?? '9').localeCompare(b.due_at ?? '9');

export interface PlanStatus { remaining: ChecklistStep[]; done: number; total: number; deadline: string; deadlineStrong: boolean; eligibility: string; eligibilityStrong: boolean; empty: boolean }

/** 칸 하나의 마감 · 자격 · 준비 값. 마감은 위에서 첫 번째로 맞는 것 하나(1-1 ①~⑥). */
export function planStatus(plan: ApplicationPlan, now = new Date()): PlanStatus {
  const remaining = plan.steps.filter(open).sort(byDue);
  const label = (s: ChecklistStep) => stepDeadline(s, now);
  const late = remaining.filter(s => label(s) === '기한 지남').length, today = remaining.filter(s => label(s) === '오늘 마감');
  const next = remaining.find(s => s.due_at);
  const deadline = !plan.steps.length ? '체크리스트 항목 없음'
    : late ? `기한 지남 ${late}${today.length ? ` · 오늘 마감 ${today.length}` : ''}`
    : today.length ? `오늘 마감 ${today[0].due_at!.slice(11)}`
    : next ? `${dayText(next.due_at!)} ${next.due_at!.slice(11)}`
    : remaining.length ? '마감 미정' : '모두 처리했어요';
  const eligibility = eligibilitySummary(plan.eligibility);
  return { remaining, done: plan.steps.filter(s => s.status === 'done').length, total: plan.steps.filter(s => s.status !== 'na').length,
    deadline, deadlineStrong: late > 0 || today.length > 0, eligibility, eligibilityStrong: eligibility === '미충족 기록 있음', empty: !plan.steps.length && !plan.eligibility.length };
}

/** 칸 상세 "원서·서류 준비"의 남은 항목 순서와 마감 라벨: 기한 지남 → 오늘 → 마감 이른 순 → 마감 미정. */
export function stepLines(plan: ApplicationPlan, now = new Date()) {
  const rank = { '기한 지남': 0, '오늘 마감': 1, '예정': 2, '마감 미정': 3 } as Record<string, number>;
  return plan.steps.filter(open).map(s => ({ s, label: stepDeadline(s, now) })).sort((a, b) => rank[a.label] - rank[b.label] || byDue(a.s, b.s))
    .map(({ s, label }) => ({ id: s.id, title: s.title, status: s.status === 'progress' ? '진행 중' : '확인 전',
      due: label === '기한 지남' ? `기한 지남 ${md(s.due_at!)} ${s.due_at!.slice(11)}` : label === '오늘 마감' ? `오늘 마감 ${s.due_at!.slice(11)}`
        : label === '예정' ? `${s.due_at!.slice(0, 10).replace(/-/g, '.')} ${s.due_at!.slice(11)}` : '마감 미정' }));
}

const cards = (b: Board) => [...b.slots, ...b.exempt];
const overlaps = (b: Board) => boardWarnings(b, () => '').filter(w => w.code === 'R-CARD-002');

/** 보드 전체 점검 행(고사 일정 · 수능 최저 · 원서·서류 마감 · 지원 자격)의 숫자. 체크리스트 항목이 없는 전형은 마감 · 자격 셈에서 빼요. */
export function boardChecks(board: Board, plan: (id: string) => ApplicationPlan | undefined, now = new Date()) {
  const all = cards(board), plans = all.map(s => plan(s.application_id)).filter((p): p is ApplicationPlan => !!p);
  const today = seoulDate(now), week = seoulDate(new Date(now.getTime() + 7 * 86_400_000));
  const steps = plans.flatMap(p => p.steps.filter(open));
  const elig = plans.filter(p => p.eligibility.length).map(p => eligibilitySummary(p.eligibility));
  return {
    overlap: overlaps(board).length,
    undated: all.filter(s => s.exam_kind !== 'none' && !s.exam_date).length,
    csatHas: all.filter(s => s.csat === 'has').length, csatCheck: all.filter(s => s.csat === 'check').length,
    late: steps.filter(s => stepDeadline(s, now) === '기한 지남').length,
    today: steps.filter(s => stepDeadline(s, now) === '오늘 마감').length,
    // 7일 안 = 내일부터 7일 뒤까지 마감인 남은 항목
    week: steps.filter(s => s.due_at && s.due_at.slice(0, 10) > today && s.due_at.slice(0, 10) <= week).length,
    noItems: plans.filter(p => !p.steps.length && !p.eligibility.length).length,
    unmet: elig.filter(e => e === '미충족 기록 있음').length, unknown: elig.filter(e => e === '확인 필요').length,
  };
}

/** 같은 날 면접 · 논술이 겹친 칸(R-CARD-002, 카드 ▲ 표시용) */
export const overlapSlots = (board: Board) => new Set(overlaps(board).flatMap(w => w.slots));

export interface ScheduleRow { date: string | null; past: boolean; items: { slot: BoardSlot; rank: number | null }[]; overlap: number }
/** 고사 일정 묶음: 날짜순, 같은 날 면접 · 논술 2곳 이상이면 겹침 수, 지난 날짜 표시, 날짜 없는 칸은 맨 끝 "일정 미정". */
export function examSchedule(board: Board, now = new Date()): ScheduleRow[] {
  const today = seoulDate(now), rows = new Map<string | null, ScheduleRow['items']>();
  const items = [...board.slots.map((slot, i) => ({ slot, rank: i + 1 as number | null })), ...board.exempt.map(slot => ({ slot, rank: null }))].filter(x => x.slot.exam_kind !== 'none');
  for (const x of items) rows.set(x.slot.exam_date, [...(rows.get(x.slot.exam_date) ?? []), x]);
  return [...rows].sort(([a], [b]) => (a ?? '9').localeCompare(b ?? '9')).map(([date, list]) => {
    const clash = list.filter(x => x.slot.exam_kind === '면접' || x.slot.exam_kind === '논술').length;
    return { date, past: !!date && date < today, items: list, overlap: date && clash >= 2 ? clash : 0 };
  });
}

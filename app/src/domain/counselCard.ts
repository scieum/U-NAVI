import { boardWarnings, type Board, type BoardSlot } from './board';
import { MAX_CARD_TASK_LABEL, MAX_CARD_TASKS, MAX_CARD_UNIVERSITY, type CardTask, type CounselPayload } from './classroom';
import type { ApplicationPlan, CounselTask } from './planner';

export type TaskScope = 'current' | 'common' | 'other';
interface Choice { key: string; task: CardTask; checked: boolean }

/** 미리보기와 실제 전송에 같은 항목을 쓴다. 선택 정보와 개인 메모는 교환 파일에 넣지 않는다. */
export function previewCounselCard(board: Board, apps: readonly ApplicationPlan[], tasks: readonly CounselTask[], selection?: ReadonlySet<string>) {
  const byId = new Map(apps.map(a => [a.id, a]));
  const inBoard = new Set([...board.slots, ...board.exempt].map(s => s.application_id));
  const groups: Record<TaskScope, Choice[]> = { current: [], common: [], other: [] };
  for (const t of tasks) {
    if (t.done) continue;
    const scope = t.application_id === null ? 'common' : inBoard.has(t.application_id) ? 'current' : 'other';
    // 창이 열린 동안 다른 안으로 옮겨진 항목에 이전 선택을 적용하지 않는다.
    const key = `${scope}:${t.id}`;
    const app = t.application_id && byId.get(t.application_id);
    const label = app ? `${app.university} ${app.department}`.trim() : '';
    const task: CardTask = { kind: t.kind, title: t.title, label, session_date: t.session_date, due_date: t.due_date };
    groups[scope].push({ key, task, checked: selection ? selection.has(key) : scope !== 'other' });
  }

  const slot = (s: BoardSlot) => {
    const a = byId.get(s.application_id)!;
    return { university: a.university, program: a.program, department: a.department, year: a.year,
      exam_kind: s.exam_kind, exam_date: s.exam_date, csat: s.csat, memo: s.memo };
  };
  const selected = Object.values(groups).flat().filter(c => c.checked).map(c => c.task);
  const card = {
    scenario: board.name,
    slots: board.slots.map((s, i) => ({ priority: i + 1, ...slot(s), judgment: null })),
    exempt: board.exempt.map(slot),
    warnings: boardWarnings(board, id => byId.get(id)?.university ?? '지운 전형').map(({ code, title, message }) => ({ code, title, message })),
    tasks: selected,
  } satisfies CounselPayload;
  let error = '';
  if (selected.length > MAX_CARD_TASKS) error = `질문·할 일은 최대 ${MAX_CARD_TASKS}개까지 보낼 수 있어요. ${selected.length - MAX_CARD_TASKS}개 이상 선택을 해제해 주세요.`;
  else if ([...card.slots, ...card.exempt].some(s => s.university.length > MAX_CARD_UNIVERSITY))
    error = `지원 준비에서 대학 이름을 ${MAX_CARD_UNIVERSITY}자 이내로 줄여 주세요.`;
  else if (selected.some(t => t.label.length > MAX_CARD_TASK_LABEL))
    error = `대학과 학과 이름을 합쳐 ${MAX_CARD_TASK_LABEL}자가 넘는 항목이 있어요. 이름을 줄이거나 선택을 해제해 주세요.`;
  return { groups, card, error };
}

export const cardTaskInfo = (t: CardTask) => [
  t.kind === 'question' ? '질문' : '할 일', t.label, t.session_date && `상담일 ${t.session_date}`, t.due_date && `기한 ${t.due_date}`,
].filter(Boolean).join(' · ');

// 상담 처방전(counsel-rx 02-spec · 2026-12-05 승인 시안). 새 계산 없이 학생 상담이 쓰는 카드 · 메모 · 최저 판정을 종이 한 장 모양으로 묶어요.
import type { CardSlot, CardTask, Memo } from './classroom';
import { CORE, judgeMinimum, minimumPick, requiredAreas, type Core, type Criterion, type Verdict } from './minimum';
import type { MockGrades } from './scoreImport';

/** 할 일 · 질문은 넘침 줄까지 합쳐 최대 3줄: 3개 이하면 그대로, 4개 이상이면 2개 + "외 n개는 학생 상담에서 봐요"(A4 1장). */
export function fold<T>(items: readonly T[]): { shown: T[]; more: number } {
  return items.length <= 3 ? { shown: [...items], more: 0 } : { shown: items.slice(0, 2), more: items.length - 2 };
}

/** '학생부교과(지역균형)' → '지역균형'. 괄호가 없으면 그대로. */
export const shortProgram = (p = '') => p.match(/\(([^)]+)\)/)?.[1] ?? p;
const INITIAL: Record<Core, string> = { 국어: '국', 수학: '수', 영어: '영', 탐구: '탐' };
const initials = (areas: readonly Core[]) => areas.map(a => INITIAL[a]).join('·');

/** "국·수·영·탐 3개 합 6", 필수 영역이 있으면 "국·수·영 2개 + 탐 합 6". */
export function criterionText(c: Criterion) {
  const must = requiredAreas(c), rest = c.areas.filter(a => !must.includes(a)), free = c.count - must.length;
  const base = !must.length ? `${initials(rest)} ${c.count}개` : free > 0 ? `${initials(rest)} ${free}개 + ${initials(must)}` : initials(must);
  return `${base} 합 ${c.sum}${c.history_max ? ` · 한국사 ${c.history_max} 이내` : ''}`;
}

/** 받침 있으면 '은', 없으면 '는'(대학 이름 뒤). */
export const topic = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? '은' : '는'; };

export interface MinimumRow { slot: CardSlot; criterion: Criterion | null; verdict: Verdict; sum: string; gap: string; short: boolean }
/** ② 수능 최저 차이: 최저가 있는(없음이 아닌) 카드 칸마다 교사 입력 기준으로 판정해요(minimum.judgeMinimum 그대로). */
export function minimumRows(slots: readonly CardSlot[], criterionOf: (s: CardSlot) => Criterion | null, mock: MockGrades | undefined, exam: string): MinimumRow[] {
  return slots.filter(s => s.csat !== 'none').map(slot => {
    const criterion = criterionOf(slot), judged = judgeMinimum(exam, mock, criterion), v = judged.values;
    const picked = criterion && minimumPick(v, criterion);
    if (!criterion || !picked) return { slot, criterion, verdict: judged.verdict, sum: '–', gap: '–', short: false };
    const total = picked.reduce((a, x) => a + v[x]!, 0), diff = total - criterion.sum;
    const shown = [...picked].sort((a, b) => v[a]! - v[b]! || CORE.indexOf(a) - CORE.indexOf(b));
    return { slot, criterion, verdict: judged.verdict, sum: `${total} (${shown.map(a => `${INITIAL[a]}${v[a]}`).join('·')})`,
      gap: diff > 0 ? `${diff}등급 부족` : diff === 0 ? '여유 없음' : `${-diff}등급 여유`, short: diff > 0 };
  });
}

/** ③ 처방: 할 일은 기한 빠른 순(기한 없음은 뒤), 질문은 학생이 적은 순서. 끝난 것은 카드에 실리지 않아요. */
export function prescription(tasks: readonly CardTask[] = []) {
  const actions = tasks.filter(t => t.kind === 'action').sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'));
  return { actions, questions: tasks.filter(t => t.kind === 'question') };
}

/** 상담일 = 오늘까지 가장 최근 상담(메모 날짜 · 상담 후 할 일을 정한 날). 없으면 null. */
export function counselDate(memos: readonly Memo[], tasks: readonly CardTask[] = [], today: string): string | null {
  const days = [...memos.map(m => m.date), ...tasks.filter(t => t.kind === 'action').map(t => t.session_date ?? '')].filter(d => d && d <= today).sort();
  return days.at(-1) ?? null;
}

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

/** 처방전 종이에 그린 값 그대로(02-spec A0 E3). 교사가 만든 이 값을 학생에게 보내는 파일(.jnavi counsel_rx)에도 그대로 싣고,
 *  학생 기기는 다시 계산하지 않고 이 값만 그려요(NEVER-1). 할 일 · 질문은 접은 뒤(fold) 값이에요. */
export interface RxList { items: { title: string; meta: string }[]; more: number }
export interface RxSheet {
  school: string; who: string; date: string | null; printed: string; asOf: string; sample: boolean;
  /** count = 계산에 들어간 학기 수(2026-12-07부터). 없으면 예전 파일이라 주의 줄을 그리지 않아요. */
  position: { range: string; g5: string; semesters: string; count?: number; weighted: boolean } | null;
  slots: { label: string; program: string; judgment: string | null }[];
  exam: string | null;
  minimum: { name: string; criterion: string; sum: string; verdict: Verdict; gap: string; short: boolean }[];
  near: string[]; none: string[];
  actions: RxList; questions: RxList; due: string | null;
}
const JUDGMENTS = ['안정', '적정', '소신', '위험', '경계'], VERDICTS: Verdict[] = ['충족', '근접', '미충족', '자료 부족', '판정 불가'];
const DAY = /^\d{4}-\d\d-\d\d$/;

/** 받는 쪽(파일 경계) 모양 검사: 관심 전형 6행 이하, 할 일 · 질문 각 5줄 이하 + 넘침 수, 글자 길이 상한, 판정 이름은 정해진 값만. */
export function isRxSheet(p: unknown): p is RxSheet {
  const str = (v: unknown, max = 120) => typeof v === 'string' && v.length <= max;
  const day = (v: unknown) => typeof v === 'string' && DAY.test(v), dayOrNull = (v: unknown) => v === null || day(v);
  const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
  const arr = (v: unknown, max: number, ok: (x: unknown) => boolean) => Array.isArray(v) && v.length <= max && v.every(ok);
  const list = (v: unknown) => obj(v) && arr(v.items, 5, x => obj(x) && str(x.title, 200) && str(x.meta, 120)) && Number.isInteger(v.more) && (v.more as number) >= 0 && (v.more as number) < 1000;
  if (!obj(p)) return false;
  const pos = p.position;
  return str(p.school, 40) && str(p.who, 20) && dayOrNull(p.date) && day(p.printed) && day(p.asOf) && typeof p.sample === 'boolean'
    && (pos === null || (obj(pos) && str(pos.range, 40) && str(pos.g5, 10) && str(pos.semesters, 20) && (pos.count === undefined || (Number.isInteger(pos.count) && (pos.count as number) >= 1 && (pos.count as number) < 100)) && typeof pos.weighted === 'boolean'))
    && arr(p.slots, 6, x => obj(x) && str(x.label) && str(x.program, 60) && (x.judgment === null || JUDGMENTS.includes(x.judgment as string)))
    && (p.exam === null || str(p.exam, 40))
    && arr(p.minimum, 6, x => obj(x) && str(x.name) && str(x.criterion, 80) && str(x.sum, 40) && VERDICTS.includes(x.verdict as Verdict) && str(x.gap, 20) && typeof x.short === 'boolean')
    && arr(p.near, 6, x => str(x, 60)) && arr(p.none, 6, x => str(x, 60))
    && list(p.actions) && list(p.questions) && dayOrNull(p.due);
}

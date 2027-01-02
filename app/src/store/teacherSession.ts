import { MEMO_AREAS, type MemoArea } from '../domain/classroom';

// 학생 기록 · 학생 상담 · 처방전을 오가는 동안만 기억해요(sessionStorage: 창을 닫으면 지워져요).
const studentKey = (code: string) => `unavi.teacher.student:${code}`;
const draftKey = (code: string, number: string) => `unavi.teacher.memo-draft:${code}:${number}`;

/** 마지막으로 연 학생 번호. 주소에 번호가 없을 때 같은 학생을 다시 열어요. */
export function lastStudent(code: string): string | null {
  try { return sessionStorage.getItem(studentKey(code)); } catch { return null; }
}
export function rememberStudent(code: string, number: string) {
  try { sessionStorage.setItem(studentKey(code), number); } catch { /* 저장할 수 없는 환경 */ }
}

export interface MemoDraft { area: MemoArea; text: string; next: string }
const EMPTY: MemoDraft = { area: '수시로', text: '', next: '' };

/** 저장하지 않은 상담 메모(학생별). 처방전 · 학생 기록에 다녀와도 그대로 남아요. */
export function readDraft(code: string, number: string): MemoDraft {
  try {
    const d = JSON.parse(sessionStorage.getItem(draftKey(code, number)) ?? 'null');
    return d && typeof d.text === 'string' && typeof d.next === 'string' && MEMO_AREAS.includes(d.area) ? { area: d.area, text: d.text, next: d.next } : EMPTY;
  } catch { return EMPTY; }
}
export function writeDraft(code: string, number: string, d: MemoDraft) {
  try {
    if (d.text || d.next) sessionStorage.setItem(draftKey(code, number), JSON.stringify(d));
    else sessionStorage.removeItem(draftKey(code, number));
  } catch { /* 저장할 수 없는 환경: 화면 안에서만 유지 */ }
}

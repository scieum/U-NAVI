import type { Board } from '../domain/board';

// 수시로에서 마지막으로 본 안. 모의고사 '수능 최저 충족 현황'이 같은 안을 봐서 다시 고르지 않아요.
const KEY = 'unavi.susiro.board';
export function rememberBoard(id: string) { try { localStorage.setItem(KEY, id); } catch { /* 이 화면에서만 유지 */ } }
/** 지금 보는 안: 마지막으로 본 안, 없으면 이름순 첫 안(수시로 첫 탭과 같아요). */
export function currentBoard(boards: readonly Board[]): Board | undefined {
  let last: string | null = null;
  try { last = localStorage.getItem(KEY); } catch { /* 없음 */ }
  return boards.find(b => b.id === last) ?? [...boards].sort((a, b) => a.name.localeCompare(b.name, 'ko'))[0];
}
export function lastBoardId(): string { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } }

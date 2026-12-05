import { normalizeNumber, readExchange, type Exchange, type Sender } from '../io/exchange';
import { isRxSheet, type RxSheet } from './counselRx';

/** 선생님 응답 파일(PRD 6-10 "교사 코멘트 → 학생에게 돌려줄 응답 파일"). 받는 학생의 학급 코드·번호·별칭이 이름표예요. */
export interface TeacherReply { comment: string; scenario: string; card_created_at: string; slots: { priority: number; university: string }[] }
export const REPLY_MAX = 1000;
export const TEACHER_FILE_MAX = 1_000_000;

export function makeReply(comment: string, card: { scenario: string; created_at: string; slots: { university: string }[] }): TeacherReply {
  const text = comment.trim();
  if (!text) throw new Error('학생에게 남길 말을 적어 주세요.');
  if (text.length > REPLY_MAX) throw new Error(`${REPLY_MAX}자 안으로 적어 주세요.`);
  return { comment: text, scenario: card.scenario, card_created_at: card.created_at, slots: card.slots.map((s, i) => ({ priority: i + 1, university: s.university })) };
}

// '하늘이에요' · '바다예요'
const copula = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? '이에요' : '예요'; };
const named = (s: { number: string; alias: string }) => `${Number(s.number)}번 ${s.alias}`;

export type TeacherFile = { kind: 'reply'; file: Exchange<TeacherReply> } | { kind: 'rx'; file: Exchange<RxSheet> };
/** 학생 쪽 '선생님이 보낸 파일 열기'(답장 · 상담 처방전). 파일 경계라 모양을 다시 확인해요(counsel-rx 02-spec A4).
 *  처방전은 이름표의 번호 · 별칭을 이 기기 번호 · 별칭(상담카드 보낼 때 적은 값)과 맞춰 보고, 이 기기 값이 없으면 열어 줘요. */
export async function openTeacherFile(text: string, device: Partial<Sender>): Promise<TeacherFile> {
  let e;
  try { e = await readExchange(text); } catch { throw new Error('파일이 깨졌거나 U:NAVI 파일이 아니에요. 선생님께 다시 받아 주세요.'); }
  if (e.kind === 'teacher_reply') {
    const p = e.payload as TeacherReply;
    if (!p || typeof p.comment !== 'string' || !p.comment.trim() || p.comment.length > REPLY_MAX || typeof p.scenario !== 'string' || !Array.isArray(p.slots)
      || p.slots.length > 6 || p.slots.some(s => !s || typeof s.university !== 'string' || !Number.isInteger(s.priority))) throw new Error('답장 파일 모양이 맞지 않아요. 선생님께 다시 받아 주세요.');
    return { kind: 'reply', file: e as Exchange<TeacherReply> };
  }
  if (e.kind !== 'counsel_rx') throw new Error('선생님이 보낸 답장 · 처방전 파일이 아니에요. 다른 파일은 해당 화면에서 열어 주세요.');
  const number = normalizeNumber(device.number ?? ''), alias = (device.alias ?? '').trim();
  if (number && alias && (number !== e.number || alias !== e.alias))
    throw new Error(`${named(e)}에게 보낸 처방전이에요. 이 기기의 학생은 ${named({ number, alias })}${copula(alias)}. 내 파일이 맞는지 선생님께 확인해 주세요.`);
  if (!isRxSheet(e.payload)) throw new Error('처방전 파일 모양이 맞지 않아요. 선생님께 다시 받아 주세요.');
  return { kind: 'rx', file: e as Exchange<RxSheet> };
}

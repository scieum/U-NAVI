import { COMPETENCIES, ITEM_NAMES, competencyOf } from '../data/competency-items';

export const RECORD_AREAS = ['교과 세특', '창체 자율', '창체 동아리', '창체 진로', '행동특성 및 종합의견'] as const;
export type RecordArea = typeof RECORD_AREAS[number];
export const AREA_MAX = 1500;
export const MASK = '■■■';
/** label: 화면에 보일 영역 이름(예: "2학년 화학Ⅰ 세특"). 없으면 area를 써요. */
export interface Sentence { index: number; area: RecordArea; text: string; label?: string }
export interface Classified extends Sentence { item: string | null }
export interface InterviewQuestion { question: string; intent: string; quote: string }
/** 보완점. item = 관련 평가항목(모를 때 null). */
export interface Gap { text: string; item: string | null }
export interface Analysis { mode: 'ai' | 'auto'; sentences: Classified[]; questions: InterviewQuestion[]; gaps: Gap[]; unread?: number }

/** Patterns hidden before anything leaves the device (PRD 6-8). Names cannot be detected reliably, so the student also lists words. */
const AUTO_PATTERNS = [
  /[가-힣]{1,10}(?:여자|남자)?(?:고등학교|중학교|초등학교|고교)/g,
  /[가-힣]{2,4}(?=\s?(?:교사|선생님|담임))/g,
  /\d{2,3}-\d{3,4}-\d{4}/g,
  /[\w.+-]+@[\w-]+\.[\w.]+/g,
];
export function autoMaskWords(text: string): string[] {
  return [...new Set(AUTO_PATTERNS.flatMap(p => text.match(p) ?? []))];
}
export function applyMask(text: string, words: readonly string[]): string {
  const list = [...new Set(words.map(w => w.trim()).filter(Boolean))].sort((a, b) => b.length - a.length);
  return list.reduce((t, w) => t.split(w).join(MASK), text);
}

export function splitSentences(areas: Partial<Record<RecordArea, string>>): Sentence[] {
  const out: Sentence[] = [];
  for (const area of RECORD_AREAS) {
    // Records end sentences with "함." "음." etc.; split after a period followed by space/newline, or on blank lines.
    for (const text of (areas[area] ?? '').split(/(?<=\.)\s+|\n+/).map(s => s.trim()).filter(s => s.length > 1)) out.push({ index: out.length, area, text });
  }
  return out;
}

/** Local fallback: keyword hits per item; ties go 학업 > 진로 > 공동체 (spec order). */
export function keywordClassify(sentences: readonly Sentence[]): Analysis {
  const items = COMPETENCIES.flatMap(c => c.items);
  return { mode: 'auto', questions: [], gaps: [], sentences: sentences.map(s => {
    let best: string | null = null, score = 0;
    for (const i of items) { const n = i.keywords.filter(k => s.text.includes(k)).length; if (n > score) { best = i.name; score = n; } }
    return { ...s, item: best };
  }) };
}

export function summary(a: Analysis) {
  const counts = COMPETENCIES.map(c => ({ key: c.key, name: c.name, total: a.sentences.filter(s => s.item && competencyOf(s.item).key === c.key).length,
    items: c.items.map(i => ({ name: i.name, count: a.sentences.filter(s => s.item === i.name).length })) }));
  const missing = counts.flatMap(c => c.items.filter(i => !i.count).map(i => i.name));
  return { counts, missing, missingLabel: !missing.length ? '' : missing.length <= 2 ? `${missing.join('·')} 문장이 없어요` : `${missing.slice(0, 2).join('·')} 외 ${missing.length - 2}개 문장이 없어요` };
}


/*
 * 내 AI에 붙여넣기(BYO, docs/04_prd.md 안 만들 것 2 · 지킬 것 3): 앱은 요청문을 만들어 클립보드로만 넘기고,
 * 학생이 자기 Claude·ChatGPT에서 받은 답을 붙여넣으면 여기서 형식을 검사해요. 네트워크로 아무것도 보내지 않아요.
 */
const MASK_TEXT = '[가림]';
const sid = (i: number) => `S${i + 1}`;
/** 복사할 문장 한 줄: "[S1] …", 화면의 가림 블록은 글자 [가림]으로. */
export const numbered = (s: Sentence) => `[${sid(s.index)}] ${s.text.split(MASK).join(MASK_TEXT)}`;

export const REQUEST_HEAD = '[분석 요청] 아래 생기부 문장을 대교협 공통 평가요소 10개 중 하나로 나눠 주세요.';
const REQUEST = [
  REQUEST_HEAD,
  `평가요소: ${ITEM_NAMES.join(', ')}`,
  '- 문장마다 가장 가까운 평가요소 하나를 골라 주세요. 문장은 [S1] 같은 번호로만 가리키고 다시 쓰지 마세요.',
  '- 면접 예상 질문 10개를 만들어 주세요. 질문마다 질문 의도와 연결된 문장 번호 하나를 적어 주세요.',
  '- 남은 학기에 해볼 수 있는 활동 3~5개를 적어 주세요. 생기부 문장을 고쳐 쓰라는 말은 하지 마세요.',
  '- 점수·등급·순위를 매기거나 대학 입학 결과를 점치는 말은 쓰지 마세요.',
  `- ${MASK_TEXT}은 가린 낱말이에요. 무엇인지 짐작하지 마세요.`,
  '- 답은 아래 형식의 JSON 코드 블록 하나로만 써 주세요. 앞뒤 설명은 쓰지 마세요.',
  '```json',
  '{"version": 1, "sentences": [{"id": "S1", "item": "탐구력"}], "questions": [{"q": "질문", "intent": "질문 의도", "id": "S1"}], "gaps": [{"text": "해볼 활동", "item": "리더십"}]}',
  '```',
].join('\n');
const ANSWER_NOW = '위 형식으로만 답해 주세요.';
const areasOf = (sentences: readonly Sentence[]) => RECORD_AREAS.filter(a => sentences.some(s => s.area === a));
const areaBlock = (sentences: readonly Sentence[], area: RecordArea) => [`## ${area}`, ...sentences.filter(s => s.area === area).map(numbered)].join('\n');

/** 한 번에 보낼 글 전체: 분석 요청 → 희망 학과 → 영역별 번호 문장 → 끝 요청. */
export function buildPrompt(major: string, sentences: readonly Sentence[]): string {
  return [REQUEST, `희망 학과: ${major}`, ...areasOf(sentences).map(a => areaBlock(sentences, a)), ANSWER_NOW].join('\n\n');
}

export interface Piece { label: string; text: string }
/** 나눠 보내기: 영역마다 한 조각. 1번에 분석 요청, 마지막에 답 요청. 문장 번호는 조각을 넘어 이어져요. */
export function splitPrompt(major: string, sentences: readonly Sentence[]): Piece[] {
  const areas = areasOf(sentences), n = areas.length;
  return areas.map((area, k) => {
    const first = k === 0, last = k === n - 1;
    const head = first ? [REQUEST, `글이 길어 조각 ${n}개로 나눠 보내요. 조각 ${n}개를 다 받은 뒤 답해 주세요.`, `희망 학과: ${major}`] : [];
    const tail = last ? `이제 답해 주세요. ${ANSWER_NOW}` : '아직 답하지 말고 다음 조각을 기다려 주세요.';
    const label = `${k + 1}/${n} ${area}${first ? ' + 분석 요청' : last ? ' + 답 요청' : ''}`;
    return { label, text: [`[조각 ${k + 1}/${n}]`, ...head, areaBlock(sentences, area), tail].join('\n\n') };
  });
}

/** 형식이 틀렸을 때 같은 대화창에 다시 보낼 문장(02-spec 9장). echo는 다시 보낼 문장이 없어요. */
export const RESEND = {
  format: '방금 답을 위에서 정한 JSON 형식 하나로만 다시 써 주세요. 설명 문장은 빼 주세요.',
  truncated: '답이 중간에 끊겼어요. 처음부터 JSON 블록 하나로 끝까지 다시 써 주세요.',
} as const;
export type ReplyError = 'format' | 'truncated' | 'echo';

/** 첫 '{'부터 짝이 맞는 '}'까지(문자열 안 괄호는 무시). 끝까지 짝이 안 맞으면 -1 = 답이 끊김. */
function objectEnd(s: string, from: number): number {
  let depth = 0, str = false, esc = false;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
    if (c === '"') str = true;
    else if (c === '{' || c === '[') depth++;
    else if ((c === '}' || c === ']') && --depth === 0) return i + 1;
  }
  return -1;
}

/** R-AI-004: 입학 결과를 점치는 말은 AI 답에서 버려요. */
const PREDICTION = /합격|불합격|확률|가능성|붙을|떨어질/;
const str = (v: unknown) => typeof v === 'string' ? v.trim() : '';

/**
 * 붙여넣은 AI 답 검사(R-AI-002~004). 첫 JSON 블록만 읽고 앞뒤 설명은 무시해요.
 * 문장 번호가 없거나 평가항목이 10개 밖이면 그 문장만 빼요(unread). 근거 인용은 AI 글이 아니라 앱이 가진 원문 문장이에요(R-AI-003).
 */
export function parseReply(reply: string, sentences: readonly Sentence[]): Analysis | ReplyError {
  if (reply.includes(REQUEST_HEAD) || /^\[조각 \d+\/\d+\]/.test(reply.trim())) return 'echo';
  const fence = reply.indexOf('```'), start = reply.indexOf('{', Math.max(fence, 0));
  if (start < 0) return 'format';
  const end = objectEnd(reply, start);
  if (end < 0) return 'truncated';
  let v: { sentences?: unknown; questions?: unknown; gaps?: unknown };
  try { v = JSON.parse(reply.slice(start, end)); } catch { return 'format'; }
  if (!v || typeof v !== 'object' || !Array.isArray(v.sentences)) return 'format';
  const byId = new Map(sentences.map(s => [sid(s.index), s]));
  const find = (id: unknown) => byId.get(str([id].flat()[0]).replace(/^\[|\]$/g, '').toUpperCase());
  const items = new Map<number, string>();
  for (const e of v.sentences as { id?: unknown; item?: unknown }[]) {
    const s = find(e?.id), item = str(e?.item);
    if (s && ITEM_NAMES.includes(item)) items.set(s.index, item);
  }
  if (!items.size) return 'format';
  const list = (x: unknown) => (Array.isArray(x) ? x : []) as Record<string, unknown>[];
  const questions = list(v.questions).flatMap(q => {
    const s = find(q?.id), question = str(q?.q), intent = str(q?.intent);
    return s && question && intent && !PREDICTION.test(question + intent) ? [{ question, intent, quote: s.text }] : [];
  }).slice(0, 10);
  const gaps = list(v.gaps).flatMap(g => {
    const text = str(g?.text), item = str(g?.item);
    return text && !PREDICTION.test(text) ? [{ text, item: ITEM_NAMES.includes(item) ? item : null }] : [];
  }).slice(0, 5);
  return { mode: 'ai', questions, gaps, unread: sentences.length - items.size, sentences: sentences.map(s => ({ ...s, item: items.get(s.index) ?? null })) };
}

/**
 * 2026-11-30 사용자 요청: 일부 과목만 반영한 입결 등급(예: 동국대 "반영교과 상위 10과목 평균")은
 * 전 과목 평균보다 높아 보여서, 원문 산출 기준(basis · note)에 적힌 범위를 꼬리표로 보여 줘요.
 * 원문에 적힌 것만 읽고 추정하지 않아요(같은 전형에서 물려받은 것은 inferred로 따로 표시).
 */
const TOP = /(교과별\s*)?상위\s*(\d+)\s*(개\s*)?(과목|교과)/g;
// 진로선택만 상위 N과목을 더하는 경우(숙명여대·아주대), 정시 설명(공주대), 수능 탐구 설명(건국대)은 교과 평균 범위가 아니라 제외해요.
const EXCLUDED_BEFORE = /(진로선택(\s*반영교과)?|정시|탐구[은는]?)\s*$/;
// 전과목 값과 상위 N과목 값을 함께 적은 행(동국대 일부)은 값마다 이름이 붙어 있어 그 행에는 꼬리표를 달지 않아요.
const BOTH = /전\s*과목|전\s*교과목/;

function topLabels(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(TOP)) {
    if (EXCLUDED_BEFORE.test(text.slice(Math.max(0, m.index! - 12), m.index))) continue;
    const label = `${m[1] ? '교과별 ' : ''}상위 ${m[2]}${m[4] === '교과' ? '개 교과' : '과목'}`;
    if (!found.includes(label)) found.push(label);
  }
  return found;
}

export function partialSubjectLabel(basis: string, note = ''): string | null {
  const text = `${basis} ${note}`;
  if (BOTH.test(text)) return null;
  const found = topLabels(text);
  return found.length ? found.join(' · ') : null;
}

type Row = { university: string; program: string; basis: string; note?: string };
export type ProgramPartial = { label: string; inferred: boolean };
/**
 * 2026-11-30 사용자 결정(같은 전형 문구 물려받기 + 관리자 확인): 어디가 70% 컷 행에는 산출 범위가 안 적혀 있어요.
 * 같은 대학·전형의 다른 행(입학처 원문)에 "상위 N과목"이 있으면 그 전형 전체를 일부 과목 반영으로 보고 inferred로 표시해요.
 */
export function programPartial(rows: readonly Row[], university: string, program: string): ProgramPartial | null {
  return programPartials(rows.filter(r => r.university === university && r.program === program)).get(`${university}|${program}`) ?? null;
}
/** 전국 배치표처럼 행이 많을 때: 대학|전형마다 한 번만 판단해요. */
export function programPartials(rows: readonly Row[]): Map<string, ProgramPartial> {
  const own = new Map<string, string>(), inherited = new Map<string, Set<string>>();
  for (const r of rows) {
    const key = `${r.university}|${r.program}`, text = `${r.basis} ${r.note ?? ''}`;
    if (!TOP_HINT.test(text)) continue;
    const label = partialSubjectLabel(r.basis, r.note);
    if (label && !own.has(key)) own.set(key, label);
    for (const l of topLabels(text)) (inherited.get(key) ?? inherited.set(key, new Set()).get(key)!).add(l);
  }
  const out = new Map<string, ProgramPartial>();
  for (const [key, labels] of inherited) out.set(key, own.has(key) ? { label: own.get(key)!, inferred: false } : { label: [...labels].join(' · '), inferred: true });
  return out;
}
const TOP_HINT = /상위/;

export const PARTIAL_SUBJECT_NOTE = '일부 과목만 반영한 평균이라 전 과목 평균보다 높게 보일 수 있어요.';

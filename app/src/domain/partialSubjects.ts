import type { ScoringRule } from '../engine/scoring';
/** 반영 범위만 담은 규칙(환산 규칙 또는 원문 대조한 반영 범위 selection-profiles) */
export type RangeRule = Pick<ScoringRule, 'university' | 'semesters' | 'subject_groups' | 'selection' | 'credit_weighted' | 'advanced'>;
import { currentUniversityName } from './universityIdentity';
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
/** inferred = 이 행에 안 적혀 있어 물려받은 것(관리자 확인 전). source 'rule' = 2028 환산 규칙에서 추정. except = 원문이 전 과목으로 따로 적은 모집단위·전형. */
export type ProgramPartial = { label: string; inferred: boolean; source?: 'result' | 'rule' | 'review'; except?: string[] };
/**
 * 2026-11-30 사용자 결정(같은 전형 문구 물려받기 + 관리자 확인): 어디가 70% 컷 행에는 산출 범위가 안 적혀 있어요.
 * 같은 대학·전형의 다른 행(입학처 원문)에 "상위 N과목"이 있으면 그 전형 전체를 일부 과목 반영으로 보고 inferred로 표시해요.
 */
export function programPartial(rows: readonly Row[], university: string, program: string, profiles?: Map<string, ProgramPartial | null>): ProgramPartial | null {
  return programPartials(rows.filter(r => r.university === university && r.program === program), profiles).get(`${university}|${program}`) ?? null;
}
/** 전국 배치표처럼 행이 많을 때: 대학|전형마다 한 번만 판단해요. profiles = universityProfiles() 결과(행 원문에 범위가 없을 때 씀). */
export function programPartials(rows: readonly Row[], profiles?: Map<string, ProgramPartial | null>): Map<string, ProgramPartial> {
  const own = new Map<string, string>(), inherited = new Map<string, Set<string>>(), except = new Map<string, string[]>();
  const out = new Map<string, ProgramPartial>();
  for (const r of rows) {
    const key = `${r.university}|${r.program}`, text = `${r.basis} ${r.note ?? ''}`;
    if (!TOP_HINT.test(text)) {
      const profile = profiles?.get(currentUniversityName(r.university));
      if (profile && !out.has(key)) out.set(key, profile);
      continue;
    }
    const label = partialSubjectLabel(r.basis, r.note);
    if (label && !own.has(key)) own.set(key, label);
    for (const l of topLabels(text)) (inherited.get(key) ?? inherited.set(key, new Set()).get(key)!).add(l);
    if (!except.has(key)) { const units = allSubjectUnits(text); if (units.length) except.set(key, units); }
  }
  for (const [key, labels] of inherited) {
    const units = except.get(key);
    // 울산대처럼 "전 모집단위 상위 10과목 / 자율전공학부·의예과·간호학과는 전 과목"이 원문에 함께 적혀 있으면 원문 기준(추정 아님)이에요
    const profile = profiles?.get(currentUniversityName(key.slice(0, key.indexOf('|'))));
    out.set(key, own.has(key) ? { label: own.get(key)!, inferred: false, source: 'result' } : units ? { label: [...labels].join(' · '), inferred: false, source: 'result', except: units }
      : profile?.source === 'review' ? profile : { label: [...labels].join(' · '), inferred: true, source: 'result' });
  }
  // 관리자가 '전 과목'으로 확인한 대학은 물려받은·규칙 추정 꼬리표를 지워요
  if (profiles) for (const [key, p] of out) if (p.inferred && profiles.get(currentUniversityName(key.slice(0, key.indexOf('|')))) === null) out.delete(key);
  return out;
}
const TOP_HINT = /상위/;
/** "- 자율전공학부, 의예과, 간호학과 : … 전 과목 …" 처럼 원문이 전 과목으로 따로 적은 이름들 */
function allSubjectUnits(text: string): string[] {
  const names: string[] = [];
  for (const m of text.matchAll(/-\s*([^:\-\[\]]+?)\s*:\s*([^\-]*)/g)) if (/전\s*과목|전\s*교과목/.test(m[2]) && !/상위/.test(m[2])) names.push(...m[1].split(',').map(x => x.trim()).filter(Boolean));
  return names;
}
/** 그 행(모집단위·전형)이 원문에서 전 과목으로 따로 적혀 있으면 꼬리표를 달지 않아요. */
export function partialFor(p: ProgramPartial | null | undefined, row: { program: string; recruit_unit?: string }): ProgramPartial | null {
  if (!p) return null;
  return p.except?.some(x => row.recruit_unit?.trim() === x || row.program.includes(x)) ? null : p;
}

/**
 * 2026-11-30 사용자 결정: 지난 입결 원문에 범위가 없어도 2028 환산 규칙(검수 완료)이 '상위 N과목'이면 그 대학 입결에 '추정' 꼬리표를 달아요.
 * 연도마다 방식이 바뀌었을 수 있어 확정으로 쓰지 않아요(관리자 확인 전). 대학 안에서 전형마다 다르면 '일부 과목'으로만 적어요.
 */
export function ruleSelectionLabel(rule: Pick<ScoringRule, 'selection' | 'advanced'>): string | null {
  const adv = rule.advanced ?? {}, s = rule.selection;
  if (s.mode === 'top_n_total') return `상위 ${s.n}과목`;
  if (s.mode === 'top_n_per_group') return `교과별 상위 ${s.n}과목`;
  const buckets = [...(adv.buckets ?? []), ...(adv.tracks ?? []).flatMap(t => t.buckets ?? [])].filter(b => b.n);
  if (buckets.length === 1) return `상위 ${buckets[0].n}과목`;
  if (buckets.length) return '일부 과목';
  if (adv.top_groups || adv.tracks?.some(t => t.top_groups)) return `상위 ${adv.top_groups ?? adv.tracks!.find(t => t.top_groups)!.top_groups}개 교과`;
  return null;
}
/**
 * 대학별 판단: 관리자 확인(partial-subjects.json)이 2028 규칙 추정보다 먼저예요.
 * 값이 null이면 관리자가 '전 과목'으로 확인한 대학이라 추정 꼬리표를 지워요(행 원문에 적힌 것은 그대로).
 */
export function universityProfiles(rules: readonly RangeRule[], reviewed: readonly { university: string; decision: '일부 과목' | '전 과목'; label: string }[] = []): Map<string, ProgramPartial | null> {
  const out = new Map<string, ProgramPartial | null>([...ruleProfiles(rules)].map(([u, label]) => [u, { label, inferred: true, source: 'rule' as const }]));
  for (const r of reviewed) out.set(currentUniversityName(r.university), r.decision === '전 과목' ? null : { label: r.label, inferred: false, source: 'review' });
  return out;
}
export function ruleProfiles(rules: readonly RangeRule[]): Map<string, string> {
  const by = new Map<string, Set<string>>();
  for (const r of rules) { const l = ruleSelectionLabel(r); if (l) { const u = currentUniversityName(r.university); (by.get(u) ?? by.set(u, new Set()).get(u)!).add(l); } }
  return new Map([...by].map(([u, ls]) => [u, ls.size === 1 ? [...ls][0] : '일부 과목']));
}

export const PARTIAL_SUBJECT_NOTE = '일부 과목만 반영한 평균이라 전 과목 평균보다 높게 보일 수 있어요.';
/** 대학마다 다시 계산에 쓸 규칙 하나(대학 안 '상위 N과목' 규칙이 모두 같은 범위일 때만). */
export function partialRules<R extends RangeRule>(rules: readonly R[]): Map<string, R> {
  const profiles = ruleProfiles(rules), out = new Map<string, R>();
  for (const r of rules) { const u = currentUniversityName(r.university), l = ruleSelectionLabel(r); if (l && l === profiles.get(u) && !out.has(u)) out.set(u, r); }
  return out;
}

/**
 * 2026-11-30 ① 대학 방식 참고 등급: 환산 규칙이 없는 대학의 원문 반영 범위(selection-profiles) 중
 * 대학 안 전형들이 모두 같은 범위일 때만 대학 하나의 범위로 써요(다르면 어느 전형인지 몰라 쓰지 않아요).
 */
export function methodProfiles<R extends RangeRule & { label: string }>(released: readonly RangeRule[], profiles: readonly R[]): Map<string, R> {
  const has = new Set(released.map(r => currentUniversityName(r.university))), by = new Map<string, R[]>();
  for (const p of profiles) { const u = currentUniversityName(p.university); if (!has.has(u)) (by.get(u) ?? by.set(u, []).get(u)!).push(p); }
  return new Map([...by].filter(([, ps]) => new Set(ps.map(p => p.label)).size === 1).map(([u, ps]) => [u, ps[0]]));
}

/** 될각: 관심 전형에 맞는 반영 범위 — 같은 대학 같은 전형 이름이 먼저, 없으면 대학 안 범위가 하나일 때만. 환산 규칙이 있는 대학은 null. */
export function methodFor<R extends RangeRule & { label: string; program: string }>(i: { university: string; program: string }, released: readonly RangeRule[], profiles: readonly R[]): R | null {
  const u = currentUniversityName(i.university);
  if (released.some(r => currentUniversityName(r.university) === u)) return null;
  const mine = profiles.filter(p => currentUniversityName(p.university) === u);
  return mine.find(p => p.program.replace(/\s/g, '') === i.program.replace(/\s/g, '')) ?? (new Set(mine.map(p => p.label)).size === 1 ? mine[0] : null);
}

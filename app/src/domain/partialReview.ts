// 2026-11-30 사용자 요청: 일부 과목 반영 '추정' 꼬리표를 관리자가 확인하는 탭(관리자 규칙 편집기 안).
// 대학마다 관리자 2명이 승인한 판단만 partial-subjects.json으로 나가요. 앱은 그 판단으로 추정을 확정하거나 지워요.
import { REQUIRED_APPROVALS, type Approval } from './resultReview';
import { https } from './univWiki';
import type { FieldStatus } from './fieldReview';

export type PartialDecision = '일부 과목' | '전 과목';
export interface PartialDraft { key: string; university: string; decision: PartialDecision; label: string; source_label: string; source_url: string; approvals: Approval[]; updated_at: string; sample?: true }
type Fields = Pick<PartialDraft, 'decision' | 'label' | 'source_label' | 'source_url'>;

export const newPartialDraft = (university: string, label = ''): PartialDraft =>
  ({ key: university.trim(), university: university.trim(), decision: '일부 과목', label, source_label: '', source_url: '', approvals: [], updated_at: '' });
export const partialStatus = (d: PartialDraft): FieldStatus =>
  d.approvals.length >= REQUIRED_APPROVALS ? '검수 완료' : d.approvals.length === 1 ? '1인 승인' : '검수 대기';

export function partialProblems(d: Fields): string[] {
  const out: string[] = [];
  if (d.decision === '일부 과목' && !/상위|일부/.test(d.label)) out.push('반영 범위를 적어 주세요(예: 상위 15과목)');
  if (!d.source_label.trim()) out.push('출처 이름이 비어 있어요');
  if (!https(d.source_url.trim())) out.push('출처 주소는 https://로 시작해야 해요');
  return out;
}
/** 내용이 바뀌면 승인을 모두 지워요(다시 검수). */
export function editPartial(d: PartialDraft, f: Fields, now = new Date()): PartialDraft {
  return { ...d, decision: f.decision, label: f.decision === '전 과목' ? '' : f.label.trim(), source_label: f.source_label.trim(), source_url: f.source_url.trim(), approvals: [], updated_at: now.toISOString() };
}
export function approvePartial(d: PartialDraft, reviewer: string, now = new Date()): PartialDraft {
  const name = reviewer.trim();
  if (!name) throw new Error('검수자 이름을 먼저 적어 주세요.');
  const problems = partialProblems(d);
  if (problems.length) throw new Error(`${problems[0]} · 고친 뒤 승인해 주세요.`);
  if (d.approvals.some(a => a.reviewer === name)) throw new Error('이미 승인했어요. 다른 검수자가 확인해야 해요.');
  if (partialStatus(d) === '검수 완료') throw new Error('이미 검수가 끝났어요.');
  return { ...d, approvals: [...d.approvals, { reviewer: name, at: now.toISOString() }], updated_at: now.toISOString() };
}

export const partialRecordFile = (drafts: readonly PartialDraft[]) => ({ format: 'jinhak-navi-partial-review', drafts });
/** 다른 검수자의 기록. 같은 판단이면 승인을 합치고, 판단이 다른 것은 conflicts로 돌려 화면이 덮어쓸지 물어요. */
export function mergePartialRecords(local: ReadonlyMap<string, PartialDraft>, incoming: unknown) {
  const f = incoming as { format?: string; drafts?: unknown };
  if (f?.format !== 'jinhak-navi-partial-review' || !Array.isArray(f.drafts)) throw new Error('반영 범위 검수 기록 파일이 아니에요.');
  const merged: PartialDraft[] = [], conflicts: PartialDraft[] = [];
  for (const raw of f.drafts as PartialDraft[]) {
    if (typeof raw?.university !== 'string' || !raw.university.trim() || (raw.decision !== '일부 과목' && raw.decision !== '전 과목') || !Array.isArray(raw.approvals)) continue;
    const approvals = raw.approvals.filter(a => typeof a?.reviewer === 'string' && a.reviewer.trim() && typeof a?.at === 'string').map(a => ({ reviewer: a.reviewer, at: a.at }));
    const d: PartialDraft = { ...editPartial(newPartialDraft(raw.university), { decision: raw.decision, label: String(raw.label ?? ''), source_label: String(raw.source_label ?? ''), source_url: String(raw.source_url ?? '') }), approvals: approvals.slice(0, REQUIRED_APPROVALS), updated_at: String(raw.updated_at ?? '') };
    const mine = local.get(d.key), same = (a: PartialDraft, b: PartialDraft) => a.decision === b.decision && a.label === b.label && a.source_url === b.source_url && a.source_label === b.source_label;
    if (!mine) merged.push(d);
    else if (!same(mine, d)) conflicts.push(d);
    else {
      const all = [...mine.approvals];
      for (const a of d.approvals) if (!all.some(x => x.reviewer === a.reviewer)) all.push(a);
      merged.push({ ...mine, approvals: all.slice(0, REQUIRED_APPROVALS) });
    }
  }
  return { merged, conflicts };
}

export interface PartialEntry { university: string; decision: PartialDecision; label: string; source_label: string; source_url: string; reviewed_at: string }
/** 지금 공개 파일의 다른 대학은 그대로 두고, 검수 완료된 대학만 덮어써요. 샘플은 넣지 않아요. */
export function buildPartialFile(current: unknown, drafts: readonly PartialDraft[]) {
  const done = drafts.filter(d => !d.sample && partialStatus(d) === '검수 완료' && !partialProblems(d).length);
  if (!done.length) throw new Error(`검수자 ${REQUIRED_APPROVALS}명이 승인한 대학이 아직 없어요.`);
  const entries = new Map(parsePartialFile(current).map(e => [e.university, e]));
  for (const d of done) entries.set(d.university, { university: d.university, decision: d.decision, label: d.label, source_label: d.source_label, source_url: d.source_url,
    reviewed_at: new Date(d.approvals.map(a => a.at).sort().pop()!).toLocaleDateString('sv-SE') });
  return { file: { format: 'jinhak-navi-partial-subjects', version: 1, entries: [...entries.values()].sort((a, b) => a.university.localeCompare(b.university, 'ko')) }, count: done.length };
}
/** 공개 파일 읽기(형식이 다르면 빈 목록). 앱 화면과 내보내기가 같이 써요. */
export function parsePartialFile(raw: unknown): PartialEntry[] {
  const f = raw as { format?: string; entries?: unknown };
  if (f?.format !== 'jinhak-navi-partial-subjects' || !Array.isArray(f.entries)) return [];
  return (f.entries as PartialEntry[]).filter(e => typeof e?.university === 'string' && (e.decision === '일부 과목' || e.decision === '전 과목') && https(String(e.source_url ?? '')))
    .map(e => ({ university: e.university, decision: e.decision, label: String(e.label ?? ''), source_label: String(e.source_label ?? ''), source_url: String(e.source_url), reviewed_at: String(e.reviewed_at ?? '') }));
}

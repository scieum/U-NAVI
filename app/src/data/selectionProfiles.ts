import { useEffect, useState } from 'react';
import type { RangeRule } from '../domain/partialSubjects';

/**
 * 2026-11-30 사용자 결정(①): 5등급 점수표는 없지만 시행계획에 반영 범위(학기·교과·상위 N과목)가 있는 전형.
 * 원문 대조(AI, 관리자 승인 전)한 범위만 public/data/selection-profiles.json(app/tools/build_selection_profiles.py)에 있어요.
 * 대학 환산 점수가 아니라 '그 대학 방식으로 고른 내 과목의 5등급 평균 → 9등급 참고 범위'에만 써요.
 */
export interface SelectionProfile extends RangeRule { program: string; label: string; source: string; checked_at: string }
const KEYS = ['group_alias', 'buckets', 'top_groups', 'tracks'] as const;
export function parseSelectionProfiles(raw: unknown): SelectionProfile[] {
  const f = raw as { format?: string; entries?: Record<string, unknown>[] };
  if (f?.format !== 'jinhak-navi-selection-profiles' || !Array.isArray(f.entries)) return [];
  return f.entries.filter(e => typeof e.university === 'string' && typeof e.label === 'string' && Array.isArray(e.semesters) && Array.isArray(e.subject_groups)
    && ['all', 'top_n_total', 'top_n_per_group'].includes((e.selection as { mode?: string })?.mode ?? ''))
    .map(e => ({ university: e.university as string, program: String(e.program ?? ''), label: e.label as string, source: String(e.source ?? ''), checked_at: String(e.checked_at ?? ''),
      semesters: e.semesters as RangeRule['semesters'], subject_groups: e.subject_groups as string[], selection: e.selection as RangeRule['selection'], credit_weighted: e.credit_weighted !== false,
      advanced: Object.fromEntries(KEYS.filter(k => e[k] !== undefined).map(k => [k, e[k]])) as RangeRule['advanced'] }));
}
let cache: Promise<SelectionProfile[]> | null = null;
export function loadSelectionProfiles(fetcher: typeof fetch = fetch): Promise<SelectionProfile[]> {
  return cache ??= fetcher(`${import.meta.env.BASE_URL}data/selection-profiles.json`).then(r => r.ok ? r.json() : null).then(parseSelectionProfiles).catch(() => []);
}
export function useSelectionProfiles() {
  const [list, setList] = useState<SelectionProfile[]>([]);
  useEffect(() => { let live = true; loadSelectionProfiles().then(l => { if (live) setList(l); }); return () => { live = false; }; }, []);
  return list;
}

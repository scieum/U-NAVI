import { useEffect, useState } from 'react';
import type { Rule2027 } from '../domain/estimate2027';

/** public/data/scoring-2027-estimates.json(app/tools/build_rules2027.py): 2027 모집요강 교과 점수표(AI 원문 대조 · 관리자 승인 전). 없으면 빈 목록. */
export function parseRules2027(raw: unknown): Rule2027[] {
  const f = raw as { format?: string; entries?: Rule2027[] };
  if (f?.format !== 'jinhak-navi-scoring-2027' || !Array.isArray(f.entries)) return [];
  return f.entries.filter(e => typeof e?.university === 'string' && typeof e.label === 'string' && Array.isArray(e.semesters) && Array.isArray(e.subject_groups)
    && Number.isFinite(e.grade_max_score) && e.grade_max_score > 0 && (e.rank_grade_points_9 || e.average_table?.length)
    && ['all', 'top_n_total', 'top_n_per_group'].includes(e.selection?.mode))
    // 공개 파일은 group_alias·buckets를 최상위에 둬요 → 과목 고르기(methodSubjects)가 읽는 advanced로 옮겨요
    .map(e => { const x = e as Rule2027 & { group_alias?: Record<string, string>; buckets?: unknown[] };
      return { ...e, advanced: { ...(x.group_alias ? { group_alias: x.group_alias } : {}), ...(x.buckets ? { buckets: x.buckets } : {}) } as Rule2027['advanced'] }; });
}
let cache: Promise<Rule2027[]> | null = null;
export function loadRules2027(fetcher: typeof fetch = fetch): Promise<Rule2027[]> {
  return cache ??= fetcher(`${import.meta.env.BASE_URL}data/scoring-2027-estimates.json`).then(r => r.ok ? r.json() : null).then(parseRules2027).catch(() => []);
}
export function useRules2027() {
  const [list, setList] = useState<Rule2027[]>([]);
  useEffect(() => { let live = true; loadRules2027().then(l => { if (live) setList(l); }); return () => { live = false; }; }, []);
  return list;
}

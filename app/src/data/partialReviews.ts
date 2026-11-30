import { useEffect, useMemo, useState } from 'react';
import { useReleasedRules } from './releasedRules';
import { methodProfiles, universityProfiles } from '../domain/partialSubjects';
import { useSelectionProfiles } from './selectionProfiles';
import { parsePartialFile, type PartialEntry } from '../domain/partialReview';

/** public/data/partial-subjects.json: 관리자 2명이 확인한 대학별 반영 범위(관리자 규칙 편집기 '반영 범위' 탭에서 내보내요). 없으면 빈 목록. */
let cache: Promise<PartialEntry[]> | null = null;
export function loadPartialReviews(fetcher: typeof fetch = fetch): Promise<PartialEntry[]> {
  return cache ??= fetcher(`${import.meta.env.BASE_URL}data/partial-subjects.json`)
    .then(r => r.ok ? r.json() : null).then(parsePartialFile).catch(() => []);
}
export function resetPartialReviews() { cache = null; }
export function usePartialReviews() {
  const [list, setList] = useState<PartialEntry[]>([]);
  useEffect(() => { let live = true; loadPartialReviews().then(l => { if (live) setList(l); }); return () => { live = false; }; }, []);
  return list;
}
/** 화면용: 관리자 확인 + 2028 규칙 추정을 합친 대학별 반영 범위 */
export function usePartialProfiles() {
  const rules = useReleasedRules(), reviewed = usePartialReviews(), selection = useSelectionProfiles();
  // 환산 규칙이 없는 대학은 원문 대조한 반영 범위(상위 N과목)로도 '추정' 꼬리표를 달아요
  return useMemo(() => universityProfiles([...rules, ...methodProfiles(rules, selection).values()], reviewed), [rules, reviewed, selection]);
}

import { useEffect, useState } from 'react';
import { parseAchievementFile, type AchievementEntry } from '../domain/achievementReview';
import { isSampleMode, useSampleMode } from './sample/mode';
import { sampleAchievementEntries, sampleProgramAchievement } from './sample/achievement';

/** public/data/achievement-rules.json: 관리자 2명이 원문과 대조한 석차등급·성취도 반영점(관리자 '성취도 반영점' 탭에서 내보내요). 없으면 빈 목록. */
let cache: Promise<AchievementEntry[]> | null = null;
export function loadAchievementRules(fetcher: typeof fetch = fetch): Promise<AchievementEntry[]> {
  if (isSampleMode()) return Promise.resolve([...sampleAchievementEntries, sampleProgramAchievement]); // 샘플 모드: 가상 대학 4곳 + 전형 상세 시안 전형
  return cache ??= fetcher(`${import.meta.env.BASE_URL}data/achievement-rules.json`)
    .then(r => r.ok ? r.json() : null).then(parseAchievementFile).then(mergeSamePrograms).catch(() => []);
}

/** 같은 대학·캠퍼스·전형·방식이 과목별로 여러 항목(공통과목 · 선택과목 표)이면 카드 하나로: 첫 항목에 parts · 쪽 합치기 */
export type MergedAchievement = AchievementEntry & { parts?: AchievementEntry[] };
export function mergeSamePrograms(entries: readonly AchievementEntry[]): MergedAchievement[] {
  const groups = new Map<string, AchievementEntry[]>();
  for (const e of entries) {
    const k = [e.university, e.campus, e.programs.join('·'), e.type].join('|');
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  return [...groups.values()].map(g => g.length === 1 ? g[0]
    : { ...g[0], pages: [...new Set(g.flatMap(e => e.pages))].sort((a, b) => a - b), parts: g });
}
export function resetAchievementRules() { cache = null; }
export function useAchievementRules() {
  const sample = useSampleMode(); // 샘플을 켜고 끄면 다시 읽어요
  const [list, setList] = useState<AchievementEntry[]>([]);
  useEffect(() => { let live = true; loadAchievementRules().then(l => { if (live) setList(l); }); return () => { live = false; }; }, [sample]);
  return list;
}

// 조사 파일의 전형 표기는 전형 상세 이름과 다를 수 있어요("학생부교과 (학교장 추천)" · "일반 (수시 · 학생부교과)") → 공백을 빼고 맞춰 봐요.
// 괄호 꼬리는 '(수시 · 학생부교과)'처럼 모집 시기를 적은 설명일 때만 떼요("학생부교과(지역균형)"의 괄호는 전형 이름이라 떼지 않아요)
const squash = (s: string) => s.normalize('NFKC').replace(/\s+/g, '');
const names = (s: string) => { const a = squash(s), head = a.replace(/\([^()]*(수시|정시)[^()]*\)$/, ''); return head && head !== a ? [a, head] : [a]; };
/** 전형 상세: 그 대학·그 전형 항목 하나. 이름이 그대로 같은 것을 먼저, 없으면 공백·괄호를 정리해 같은 것 */
export function findAchievementRule(entries: readonly AchievementEntry[], university: string, program: string) {
  const mine = entries.filter(e => e.university === university.trim());
  const exact = mine.find(e => e.programs.includes(program.trim()));
  if (exact) return exact;
  const want = squash(program);
  if (!want) return undefined;
  return mine.find(e => e.programs.some(p => squash(p) === want))
    ?? mine.find(e => e.programs.some(p => names(p).includes(want) || names(program).includes(squash(p))));
}
/** 관심 대학: 그 대학들의 항목만, 목록 순서대로 */
export const achievementRulesFor = (entries: readonly AchievementEntry[], universities: readonly string[]) =>
  universities.flatMap(u => entries.filter(e => e.university === u));

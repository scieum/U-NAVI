import { useMemo } from 'react';
import { useReferenceCuts } from './referenceCuts';
import { useReleasedRulesState } from './releasedRules';
import { admissionYear, programs } from './catalog';
import { scoringProgramFor } from '../domain/interestScoring';
import { referenceAssessment, type ReferenceAssessment } from '../domain/doelgakAssessment';
import { scoreUniversity, type ScoringRule } from '../engine/scoring';
import { newApplication } from '../domain/planner';
import { studentDb } from '../store/studentDb';
import { withReleasedRules } from '../screens/Results';
import { useSelectionProfiles } from './selectionProfiles';
import { methodFor } from '../domain/partialSubjects';
import type { Interest } from '../domain/interests';
import type { StudentBackup } from '../domain/student';

/**
 * 2026-11-30 사용자 요청: 수시로 ↔ 관심 전형 ↔ 될각 연계.
 * 관심 전형을 수시로 안에 담아요. 지원 준비(원서·서류 체크리스트)에 없으면 먼저 등록해요(같은 전형이면 기존 것을 써요).
 */
export async function addInterestToBoard(i: Pick<Interest, 'university' | 'program' | 'department'>, boardId: string, create: boolean | string = false) {
  const { id } = await studentDb.addApplication({ ...newApplication(admissionYear), university: i.university, program: i.program, department: i.department ?? '' });
  return studentDb.changeBoard(boardId, { kind: 'add', application_id: id }, create);
}

export type DoelgakResult = { rule: ScoringRule | null; assessment: ReferenceAssessment };
/** 될각 카드와 같은 계산(환산 규칙 + 과거 입결 참고 판정)을 관심 전형마다 — 수시로 칸에 보여 줘요. */
export function useDoelgakResults(grades: StudentBackup['grades'], attendance: StudentBackup['attendance'], interests: readonly Interest[]): Map<string, DoelgakResult> {
  const released = useReleasedRulesState();
  const { cuts } = useReferenceCuts(interests);
  const selection = useSelectionProfiles();
  return useMemo(() => {
    const all = withReleasedRules(programs, released.rules);
    return new Map(interests.map(i => {
      const rule = scoringProgramFor(i, all, admissionYear).program?.rule ?? null;
      const score = rule && grades.length ? scoreUniversity(grades, attendance, rule, i.department, { keepCurrent: true }) : null;
      const method = methodFor(i, released.rules, selection);
      return [i.id, { rule, assessment: referenceAssessment(grades, i, cuts[i.id], rule, score, method && { label: method.label, rule: method }) }];
    }));
  }, [interests, released.rules, cuts, grades, attendance, selection]);
}

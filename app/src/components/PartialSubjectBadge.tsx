import { partialSubjectLabel, PARTIAL_SUBJECT_NOTE, type ProgramPartial } from '../domain/partialSubjects';

/**
 * 일부 과목만 반영한 입결 등급 꼬리표(design.md data-status-badge 변형 fact). 원문 산출 기준에 적힌 범위만 보여 줘요.
 * 이 행에 적혀 있지 않아도 같은 전형 원문에서 물려받은 것(program.inferred)은 "추정"을 붙여요(관리자 확인 전).
 */
export function PartialSubjectBadge({ basis, note, program }: { basis: string; note?: string; program?: ProgramPartial | null }) {
  const own = partialSubjectLabel(basis, note);
  const label = own ?? (program ? `${program.label}${program.inferred ? ' 추정' : ''}` : null);
  if (!label) return null;
  const why = own ? `원문: ${basis}` : program?.source === 'review' ? '관리자 확인' : program?.source === 'rule' ? '2028 환산 규칙 기준 · 관리자 확인 전' : program?.inferred ? '같은 전형 입학처 원문 기준 · 관리자 확인 전' : '같은 전형 입학처 원문 기준';
  return <span className="data-status-badge data-status-badge--fact" title={`${PARTIAL_SUBJECT_NOTE} ${why}`} aria-label={`${label} · ${PARTIAL_SUBJECT_NOTE} ${why}`}>{label}</span>;
}

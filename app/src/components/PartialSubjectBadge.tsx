import { partialSubjectLabel, PARTIAL_SUBJECT_NOTE } from '../domain/partialSubjects';

/** 일부 과목만 반영한 입결 등급 꼬리표(design.md data-status-badge 변형 fact). 원문 산출 기준에 적힌 범위만 보여 줘요. */
export function PartialSubjectBadge({ basis, note }: { basis: string; note?: string }) {
  const label = partialSubjectLabel(basis, note);
  if (!label) return null;
  return <span className="data-status-badge data-status-badge--fact" title={`${PARTIAL_SUBJECT_NOTE} 원문: ${basis}`} aria-label={`${label} · ${PARTIAL_SUBJECT_NOTE}`}>{label}</span>;
}

import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { PartialSubjectBadge } from '../src/components/PartialSubjectBadge';

test('일부 과목 반영 등급에만 꼬리표를 붙이고 이유를 읽어 줘요', () => {
  const { container } = render(<><PartialSubjectBadge basis="반영교과 상위 10과목 평균 등급" /><PartialSubjectBadge basis="최종등록자 교과성적 학생부등급" /></>);
  expect(screen.getByText('상위 10과목').getAttribute('aria-label')).toContain('전 과목 평균보다 높게 보일 수 있어요');
  expect(container.querySelectorAll('.data-status-badge--fact')).toHaveLength(1);
});

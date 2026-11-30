import { expect, test } from 'vitest';
import { approvePartial, buildPartialFile, editPartial, mergePartialRecords, newPartialDraft, parsePartialFile, partialProblems, partialStatus } from './partialReview';

const filled = () => editPartial(newPartialDraft('선문대학교'), { decision: '일부 과목', label: '상위 15과목', source_label: '2026 입결 공지', source_url: 'https://ipsi.sunmoon.ac.kr/x' });

test('반영 범위·https 출처가 없으면 승인을 막고, 2명이 승인해야 검수 완료예요', () => {
  expect(partialProblems(newPartialDraft('선문대학교'))).toHaveLength(3);
  expect(partialProblems({ ...filled(), decision: '전 과목', label: '' })).toEqual([]);
  expect(() => approvePartial(newPartialDraft('선문대학교'), 'A')).toThrow();
  const one = approvePartial(filled(), 'A');
  expect(partialStatus(one)).toBe('1인 승인');
  expect(() => approvePartial(one, 'A')).toThrow('이미 승인');
  const two = approvePartial(one, 'B');
  expect(partialStatus(two)).toBe('검수 완료');
  expect(editPartial(two, { ...two, label: '상위 12과목' }).approvals).toEqual([]);
});

test('공개 파일은 검수 완료만 넣고, 다른 대학은 그대로 두며, 샘플은 빼요', () => {
  const done = approvePartial(approvePartial(filled(), 'A'), 'B');
  const current = { format: 'jinhak-navi-partial-subjects', version: 1, entries: [{ university: '경남대학교', decision: '전 과목', label: '', source_label: '공지', source_url: 'https://k.ac.kr', reviewed_at: '2026-11-01' }] };
  const { file, count } = buildPartialFile(current, [done, { ...done, key: '샘플대', university: '샘플대', sample: true }, filled()]);
  expect(count).toBe(1);
  expect(parsePartialFile(file).map(e => e.university)).toEqual(['경남대학교', '선문대학교']);
  expect(() => buildPartialFile(null, [filled()])).toThrow();
  expect(parsePartialFile({ format: 'x' })).toEqual([]);
});

test('다른 검수자 기록: 같은 판단이면 승인을 합치고 다르면 충돌로 돌려요', () => {
  const mine = approvePartial(filled(), 'A');
  const theirs = approvePartial(filled(), 'B');
  const { merged, conflicts } = mergePartialRecords(new Map([[mine.key, mine]]), { format: 'jinhak-navi-partial-review', drafts: [theirs, { ...theirs, key: '백석대학교', university: '백석대학교' }] });
  expect(merged.find(d => d.university === '선문대학교')!.approvals.map(a => a.reviewer)).toEqual(['A', 'B']);
  expect(conflicts).toEqual([]);
  const diff = mergePartialRecords(new Map([[mine.key, mine]]), { format: 'jinhak-navi-partial-review', drafts: [{ ...theirs, label: '상위 12과목' }] });
  expect(diff.conflicts).toHaveLength(1);
  expect(() => mergePartialRecords(new Map(), {})).toThrow();
});

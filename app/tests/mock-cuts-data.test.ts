import { describe, expect, it } from 'vitest';
import { cutTableFor, cutTables } from '../src/data/mock-exams';
import { readGrade, reviewedTables } from '../src/domain/mock';

// 2026-12-08 사용자 승인 학평 등급컷(app/tools/build_cuts.py가 만든 mock-cuts.json)
describe('승인된 학평 등급컷', () => {
  it('시험마다 공식은 EBSi 하나뿐이고 모든 표가 검수됨', () => {
    expect(cutTables.length).toBeGreaterThan(0);
    for (const c of cutTables) {
      const official = c.tables.filter(t => t.kind === 'official');
      expect(official.length).toBeLessThanOrEqual(1);
      official.forEach(t => expect(t.provider).toBe('EBSi'));
      expect(reviewedTables(c)).toHaveLength(c.tables.length);
      c.tables.forEach(t => expect(t.provider).not.toMatch(/기타|블로그/));
    }
  });
  it('샘플 모드가 아니면 실제 표를 읽고, 공식 표 기준으로 등급이 나옴', () => {
    const t = cutTableFor('2026년 3월 학력평가(고2)');
    expect(t?.tables.some(x => x.kind === 'official')).toBe(true);
    const cut1 = t!.tables.find(x => x.kind === 'official')!.subjects['국어']!.rows.find(r => r.grade === 1)!.raw!;
    const read = readGrade(cut1, '국어', t);
    expect(read.status).toBe('ready');
    if (read.status === 'ready') expect([read.min, read.max]).toEqual([1, 1]);
  });
});

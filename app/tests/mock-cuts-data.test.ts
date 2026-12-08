import { describe, expect, it } from 'vitest';
import { cutExams, cutTableFor, cutTables, defaultExam, mockExams } from '../src/data/mock-exams';
import { readGrade, reviewedTables, tableKinds } from '../src/domain/mock';
import { examsByRecent } from '../src/domain/minimum';

// 2026-12-08 사용자 승인 학평 등급컷(app/tools/build_cuts.py가 만든 mock-cuts.json)
describe('승인된 학평 등급컷', () => {
  it('학평엔 공식 표가 없고(2026-12-08 사용자 확인) 모든 표가 검수됨', () => {
    expect(cutTables.length).toBeGreaterThan(0);
    for (const c of cutTables) {
      expect(c.tables.filter(t => t.kind === 'official')).toHaveLength(0);
      expect(reviewedTables(c)).toHaveLength(c.tables.length);
      c.tables.forEach(t => expect(t.provider).not.toMatch(/기타|블로그/));
    }
  });
  it('샘플 모드가 아니면 실제 표를 읽고, EBSi 1등급 컷 점수는 1등급 범위에 들어감', () => {
    const t = cutTableFor('2026년 3월 학력평가(고2)');
    const cut1 = t!.tables.find(x => x.provider === 'EBSi')!.subjects['국어']!.rows.find(r => r.grade === 1)!.raw!;
    const read = readGrade(cut1, '국어', t);
    expect(read.status).toBe('ready');
    if (read.status === 'ready') expect(read.min).toBe(1);
  });
  it('표 묶음 이름은 종류대로(공식 · 분석 · 업체 예상)', () => {
    expect(tableKinds(reviewedTables(cutTableFor('2026년 3월 학력평가(고2)')))).toBe('분석 6곳');
    expect(tableKinds(reviewedTables(cutTableFor('2025년 3월 학력평가(고1)')))).toBe('분석 2곳 · 업체 예상 1곳');
  });
  it('학생 시험 목록 = 실제 학평(고1 · 고2는 11월 없음), 등급컷 있는 시험은 모두 고를 수 있음', () => {
    expect(mockExams.filter(e => /11월 학력평가\(고[12]\)/.test(e))).toEqual([]);
    cutExams.forEach(e => expect(mockExams).toContain(e));
    expect(defaultExam).toBe('2026년 10월 학력평가(고2)');
  });
  it('수능은 최근 순 목록에서 그해 학평보다 위(2028학년도 수능 = 2027년 11월)', () => {
    expect(examsByRecent([...mockExams])[0]).toBe('2028학년도 수능');
  });
});

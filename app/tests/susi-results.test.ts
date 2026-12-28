// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { findDepartments, parseSusiIndex, parseSusiRows, susiIssues } from '../src/domain/susiResults';
import { loadSusiRows } from '../src/data/susiResults';
import { gradeCut } from '../src/domain/universityResultPlot';
const root = resolve('public/data/susi-results');
const indexValue = JSON.parse(readFileSync(resolve(root, 'index.json'), 'utf8'));

describe('실제 수시 앱 데이터', () => {
  it('227개 묶음의 전체 행과 확인 항목을 검증하고 대조 대상은 좌표에 찍지 않는다', () => {
    const index = parseSusiIndex(indexValue);
    let count = 0, flagged = 0;
    for (const entry of index.universities) {
      const bytes = readFileSync(resolve(root, entry.file));
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256);
      const rows = parseSusiRows(JSON.parse(bytes.toString('utf8')), entry);
      count += rows.length;
      for (const row of rows) if (susiIssues(row).length) {
        flagged++;
        expect(gradeCut(row)).toBeNull(); expect(gradeCut(row, 'cut_50')).toBeNull();
        expect(row.source_page).toBeTruthy();
      }
    }
    expect(count).toBe(110116); // 2026-11-27 한국교원대 73행 + 컷 없던 30개 대학 어디가 50·70% 컷 8,637행
    expect(flagged).toBe(3268); // 2026-11-27 어디가 보충 뒤 원문 확인 행
  });
  it('잘못된 시기·확인 항목·해시·경로를 받아들이지 않는다', async () => {
    const index = parseSusiIndex(indexValue), entry = index.universities[0];
    const raw = readFileSync(resolve(root, entry.file));
    const payload = JSON.parse(raw.toString('utf8'));
    expect(() => parseSusiIndex({ ...indexValue, dataset: 'all-results' })).toThrow();
    expect(() => parseSusiRows({ ...payload, review_flags: [] }, entry)).toThrow();
    const broken = structuredClone(payload); broken.review_flags[0] = [9999];
    expect(() => parseSusiRows(broken, entry)).toThrow();
    const mixed = structuredClone(payload); mixed.strings[mixed.rows[0][2]] = '정시';
    expect(() => parseSusiRows(mixed, entry)).toThrow();
    const fetcher = (async () => new Response(raw.toString('utf8'))) as typeof fetch;
    expect(await loadSusiRows(entry, fetcher)).toHaveLength(entry.rows);
    await expect(loadSusiRows({ ...entry, bytes: entry.bytes+1 }, fetcher)).rejects.toThrow('일치');
    await expect(loadSusiRows({ ...entry, file: '../index.json' }, fetcher)).rejects.toThrow('경로');
  });
});

describe('학과 이름 검색(findDepartments)', () => {
  const units = { '강원대학교(춘천)': ['간호학과', '수학교육과'], '가천대': ['간호학과', 'AI·소프트웨어학부'], '없는대': ['간호학과'] };
  const names = ['가천대', '강원대학교(춘천)'];
  const uni = (name: string, word: string) => name.includes(word);
  it('학과 이름만 적어도 그 학과가 있는 대학을 목록 순서로 찾아요(목록에 없는 대학은 빼요)', () => {
    expect(findDepartments(units, names, '간호', uni)).toEqual([{ university: '가천대', unit: '간호학과' }, { university: '강원대학교(춘천)', unit: '간호학과' }]);
  });
  it('대학 이름과 함께 적으면 좁혀지고, 대학 이름만으로는 학과를 쏟아내지 않아요', () => {
    expect(findDepartments(units, names, '강원 간호', uni)).toEqual([{ university: '강원대학교(춘천)', unit: '간호학과' }]);
    expect(findDepartments(units, names, '강원', uni)).toEqual([]);
  });
  it('띄어쓰기 · 가운뎃점 · 대소문자는 무시해요', () => {
    expect(findDepartments(units, names, 'ai소프트', uni)).toEqual([{ university: '가천대', unit: 'AI·소프트웨어학부' }]);
    expect(findDepartments(units, names, '  ', uni)).toEqual([]);
  });
});

it('학과 목록(units.json)이 지금 수시 목록과 같은 자료에서 나왔어요(아니면 tools/build_susi_units.py)', () => {
  const folder = resolve(__dirname, '../public/data/susi-results');
  const index = JSON.parse(readFileSync(resolve(folder, 'index.json'), 'utf8'));
  const units = JSON.parse(readFileSync(resolve(folder, 'units.json'), 'utf8'));
  expect(units.source_sha256).toBe(index.source_sha256);
  expect(Object.keys(units.universities).sort()).toEqual(index.universities.map((e: { university: string }) => e.university).sort());
});

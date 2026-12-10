import { describe, expect, it } from 'vitest';
import { pdfTableRows, type PdfCellToken } from '../src/io/grades';

// 반별 모의고사 성적표 PDF를 흉내 낸 가짜 글자 조각(실제 학생 정보 없음). 열 가운데 x: 번호 50 · 이름 120 · 국어 200 · 수학 260
const t = (text: string, x: number, y: number, w = 20): PdfCellToken => ({ text, x: x - w / 2, y, w });
const head = (y: number) => [t('번호', 50, y), t('이름', 120, y), t('국어', 200, y), t('수학', 260, y)];

describe('pdfTableRows', () => {
  it('머리글 칸 위치로 열을 나누고, 빈 칸은 비우고, 학생 행만 남겨요', () => {
    const page1 = [t('2026 10월 학평 3반', 120, 800, 120), ...head(760),
      t('1', 50, 740), t('가람', 120, 740), t('2', 200, 740), t('3', 260, 740),
      t('2', 50, 720), t('나래', 120, 720), t('4', 260, 720), // 국어 결시
      t('쪽 1/2', 150, 40)];
    const page2 = [...head(760), t('3', 50, 740), t('다온', 120, 740), t('1', 200, 740), t('1', 260, 740)];
    expect(pdfTableRows([page1, page2])).toEqual([
      ['번호', '이름', '국어', '수학'], ['1', '가람', '2', '3'], ['2', '나래', '', '4'], ['3', '다온', '1', '1']]);
  });
  it('붙어 있는 조각은 한 칸으로 합쳐요', () => {
    const rows = pdfTableRows([[...head(760), t('1', 50, 740), { text: '가', x: 112, y: 740, w: 8 }, { text: '람', x: 120, y: 740, w: 8 }]]);
    expect(rows[1]).toEqual(['1', '가람', '', '']);
  });
  it('번호 머리글이 없으면 알려 줘요', () => {
    expect(() => pdfTableRows([[t('이름', 120, 760)]])).toThrow(/번호/);
  });
});

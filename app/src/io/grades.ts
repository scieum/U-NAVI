import { MOCK_AREAS } from '../domain/scoreImport';
import { newGrade, semesters, subjectTypes, validateGrade, type GradeRecord, type Semester } from '../domain/student';
import { subjectCatalog } from '../data/subject-catalog';

export const gradeHeaders = ['학기', '교과', '과목', '유형', '학점', '원점수', '과목평균', '성취도', 'A', 'B', 'C', 'D', 'E', '수강자수', '석차등급', '분할점수', '공동교육과정'];
const escapeCsv = (v: unknown) => {
  const safe = typeof v === 'string' && /^[=+@-]/.test(v) ? `'${v}` : String(v ?? '');
  return `"${safe.replace(/"/g, '""')}"`;
};
export function gradeRows(grades: readonly GradeRecord[]): unknown[][] {
  return grades.map(g => [g.semester, g.subject_group, g.name, g.type, g.credits, g.raw_score, g.subject_mean, g.achievement,
    ...(g.achievement_distribution ?? ['', '', '', '', '']), g.enrolled_count, g.rank_grade, g.division === 'fixed' ? '고정' : g.division === 'estimated' ? '추정' : '미상', g.is_joint ? '예' : '아니오']);
}
export const gradesCsv = (grades: readonly GradeRecord[]) => '\uFEFF' + [gradeHeaders, ...gradeRows(grades)].map(r => r.map(escapeCsv).join(',')).join('\r\n');
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, '');
  // Slices instead of per-character concatenation: the 100MB admission CSV must fit in memory.
  const rows: string[][] = [], n = text.length, delim = (c: string) => c === ',' || c === '\t' || c === '\n' || c === '\r';
  let row: string[] = [], i = 0;
  const end = (from: number) => { let e = from; while (e < n && !delim(text[e])) e++; return e; };
  while (i < n) {
    let value = '';
    if (text[i] === '"') {
      let s = ++i;
      for (;;) {
        const q = text.indexOf('"', i);
        if (q < 0) throw new Error('CSV의 따옴표가 닫히지 않았어요.');
        if (text[q + 1] === '"') { value += text.slice(s, q + 1); i = s = q + 2; } else { value += text.slice(s, q); i = q + 1; break; }
      }
    }
    const e = end(i); value += text.slice(i, e); i = e;
    row.push(value);
    if (i >= n) break;
    if (text[i] === ',' || text[i] === '\t') { if (++i === n) row.push(''); continue; }
    if (text[i] === '\r' && text[i + 1] === '\n') i++;
    i++;
    if (row.some(v => v.trim())) rows.push(row);
    row = [];
  }
  if (row.some(v => v.trim())) rows.push(row);
  return rows;
}
export interface ImportPreview { grades: GradeRecord[]; warnings: string[] }
export function rowsToGrades(rows: unknown[][]): ImportPreview {
  if (!rows.length || rows.length > 1001) throw new Error('성적은 한 번에 1~1,000개 과목을 불러올 수 있어요.');
  const headers = rows[0].map(v => String(v ?? '').replace(/^\uFEFF/, '').trim());
  if (['학기', '교과', '과목', '유형', '학점'].some(h => !headers.includes(h))) throw new Error('학기·교과·과목·유형·학점 열이 필요해요. 템플릿을 확인해 주세요.');
  const grades: GradeRecord[] = [], warnings: string[] = [];
  rows.slice(1).forEach((row, i) => {
    if (!row.some(v => v !== null && v !== undefined && String(v).trim())) return;
    const get = (h: string) => String(row[headers.indexOf(h)] ?? '').trim();
    const number = (h: string) => get(h) === '' || get(h) === '미산출' || get(h) === '—' ? undefined : Number(get(h));
    const semester = get('학기') as Semester;
    if (!semesters.includes(semester)) { warnings.push(`${i + 2}행: 학기를 읽지 못해 제외했어요.`); return; }
    if (!subjectTypes.includes(get('유형') as GradeRecord['type'])) { warnings.push(`${i + 2}행: 과목 유형을 읽지 못해 제외했어요.`); return; }
    const d = ['A', 'B', 'C', 'D', 'E'].map(number);
    const g: GradeRecord = { ...newGrade(semester), name: get('과목'), subject_group: get('교과'), type: get('유형') as GradeRecord['type'], credits: number('학점') ?? 0,
      rank_grade: number('석차등급') ?? null, raw_score: number('원점수'), subject_mean: number('과목평균'), enrolled_count: number('수강자수'),
      achievement: (get('성취도') || undefined) as GradeRecord['achievement'],
      achievement_distribution: d.every(v => v === undefined) ? undefined : d.map(v => v ?? 0) as [number, number, number, number, number],
      division: get('분할점수') === '고정' ? 'fixed' : get('분할점수') === '추정' ? 'estimated' : 'unknown', is_joint: get('공동교육과정') === '예' };
    const errors = validateGrade(g);
    if ([g.credits, g.rank_grade, g.raw_score, g.subject_mean, g.enrolled_count, ...g.achievement_distribution ?? []].some(v => v !== null && v !== undefined && !Number.isFinite(v))) {
      warnings.push(`${i + 2}행: 숫자로 읽을 수 없는 값이 있어 제외했어요.`); return;
    }
    if (errors.length) warnings.push(`${i + 2}행 ${g.name}: ${errors.join(' ')}`);
    grades.push(g);
  });
  return { grades, warnings };
}
/** 첫 시트(또는 CSV)를 값 표로 읽어요. 수식·큰 표는 막아요. */
export async function readSheetRows(file: File): Promise<unknown[][]> {
  if (file.size > 10_000_000) throw new Error('10MB 이하 파일을 선택해 주세요.');
  if (/.csv$/i.test(file.name)) return parseCsv(await file.text());
  if (/.pdf$/i.test(file.name)) return readPdfTable(file);
  if (!/.xlsx$/i.test(file.name)) throw new Error('CSV · XLSX · PDF 파일을 선택해 주세요.');
  const { Workbook } = await import('exceljs');
  const workbook = new Workbook(); await workbook.xlsx.load(await file.arrayBuffer());
  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount > 1001 || sheet.columnCount > 100) throw new Error('첫 시트의 표 크기를 확인해 주세요.');
  const rows: unknown[][] = [];
  sheet.eachRow(row => { const values: unknown[] = []; for (let col = 1; col <= sheet.columnCount; col++) {
    const cell = row.getCell(col);
    if (cell.formula) throw new Error('수식 대신 값을 붙여넣은 파일을 사용해 주세요.');
    values.push(cell.text);
  } rows.push(values); });
  return rows;
}
export async function readSpreadsheet(file: File): Promise<ImportPreview> { return rowsToGrades(await readSheetRows(file)); }
export async function xlsxOf(sheetName: string, headers: readonly string[], rows: readonly (string | number | null)[][]): Promise<ArrayBuffer> {
  const { Workbook } = await import('exceljs');
  const workbook = new Workbook(), sheet = workbook.addWorksheet(sheetName);
  sheet.addRow([...headers]); rows.forEach(r => sheet.addRow([...r])); sheet.columns.forEach(c => { c.width = 16; });
  return await workbook.xlsx.writeBuffer() as ArrayBuffer;
}
export const templateXlsx = () => xlsxOf('성적', gradeHeaders, []);

export interface PdfCellToken extends PdfToken { w: number }
/** 한 쪽의 글자 조각을 표로: '번호'(또는 '번') 칸이 있는 줄이 머리글, 그 아래 번호가 숫자인 줄만 학생 행.
 *  값은 머리글 칸 가운데에 가장 가까운 열로 넣어서 빈 칸(결시)이 있어도 열이 밀리지 않아요. 머리글이 없는 쪽은 앞 쪽 머리글을 이어 써요.
 *  shortcut: 머리글이 두 줄로 나뉜 표(위 '탐구', 아래 '1 · 2')는 아래 줄만 머리글로 읽어요. 그런 성적표가 실제로 오면 여러 줄 머리글 합치기 추가 */
export function pdfTableRows(pages: PdfCellToken[][]): string[][] {
  let header: { text: string; center: number }[] | null = null, numberCol = -1;
  const rows: string[][] = [];
  for (const tokens of pages) {
    const lines: { y: number; tokens: PdfCellToken[] }[] = [];
    for (const t of tokens.filter(t => t.text.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) {
      let line = lines.find(l => Math.abs(l.y - t.y) < 3);
      if (!line) { line = { y: t.y, tokens: [] }; lines.push(line); }
      line.tokens.push(t);
    }
    for (const line of lines) {
      const cells: { text: string; x: number; end: number }[] = [];
      for (const t of line.tokens.sort((a, b) => a.x - b.x)) {
        const last = cells[cells.length - 1], gap = last ? t.x - last.end : Infinity;
        if (gap < 4) { last.text += (gap < 1.5 ? '' : ' ') + t.text.trim(); last.end = t.x + t.w; }
        else cells.push({ text: t.text.trim(), x: t.x, end: t.x + t.w });
      }
      const n = cells.findIndex(c => /^번호?$/.test(c.text.replace(/\s/g, '')));
      if (n >= 0) {
        const next = cells.map(c => ({ text: c.text, center: (c.x + c.end) / 2 }));
        if (!header) rows.push(next.map(c => c.text));
        else if (next.length !== header.length) throw new Error('쪽마다 표 머리글이 달라요. 엑셀로 내보낸 파일을 이용해 주세요.');
        header = next; numberCol = n; continue;
      }
      if (!header) continue;
      const row = header.map(() => '');
      for (const c of cells) {
        const center = (c.x + c.end) / 2;
        const col = header.reduce((best, h, i) => Math.abs(h.center - center) < Math.abs(header![best].center - center) ? i : best, 0);
        row[col] = row[col] ? `${row[col]} ${c.text}` : c.text;
      }
      if (/^\d+$/.test(row[numberCol])) rows.push(row);
    }
  }
  if (!header) throw new Error("PDF에서 '번호' 머리글이 있는 표를 찾지 못했어요. 엑셀·CSV로 내보낸 파일을 이용해 주세요.");
  return rows;
}
/** 전국연합학력평가 '성적일람표(학급별)' PDF: 학생 줄 = 번호 · 성명 · 값 24칸
 *  (국어 표준·석차·백분위·등급 | 수학 4칸 | 영어 등급 | 한국사 등급 | 사탐 4칸 | 과탐 4칸 | 직탐 4칸 | 제2외국어 선택과목·등급).
 *  등급만 골라 번호 · 국어 · 수학 · 영어 · 한국사 · 탐구1 · 탐구2 표로 바꿔요. 실명은 앱에 들이지 않아요(명단은 별칭, 번호로만 맞춰요).
 *  탐구1·2 = 사탐 · 과탐 · 직탐 중 값이 있는 앞의 두 영역. 미응시 칸 '-'는 빈 칸(결시). */
export function mockSheetRows(lines: string[]): string[][] {
  const rows: string[][] = [['번호', ...MOCK_AREAS]];
  for (const line of lines) {
    const t = line.trim().split(/\s+/), values = t.slice(-24);
    if (!/^\d{1,2}$/.test(t[0]) || t.length < 26 || !values.every(v => /^(-|\d+(\.\d+)?)$/.test(v))) continue;
    const grade = (i: number) => values[i] === '-' ? '' : values[i];
    const inquiry = [13, 17, 21].map(grade).filter(Boolean);
    rows.push([t[0], grade(3), grade(7), grade(8), grade(9), inquiry[0] ?? '', inquiry[1] ?? '']);
  }
  if (rows.length < 2) throw new Error('성적일람표에서 학생 줄을 찾지 못했어요. 엑셀·CSV로 내보낸 파일을 이용해 주세요.');
  return rows;
}
async function readPdfTable(file: File): Promise<string[][]> {
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await task.promise;
    if (doc.numPages > 60) throw new Error('60쪽 이하 PDF를 선택해 주세요.');
    const pages: PdfCellToken[][] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), content = await page.getTextContent();
      pages.push(content.items.flatMap(i => 'str' in i ? [{ text: i.str, x: i.transform[4], y: i.transform[5], w: i.width }] : []));
      page.cleanup();
    }
    if (!pages.flat().some(t => t.text.trim())) throw new Error('글자 층이 없는 스캔 PDF예요. 엑셀·CSV로 내보낸 파일을 이용해 주세요.');
    const lines = pages.flatMap(p => pdfLines(p));
    if (lines.some(l => l.replace(/\s/g, '').includes('성적일람표'))) return mockSheetRows(lines);
    return pdfTableRows(pages);
  } finally { await task.destroy(); }
}

export interface PdfToken { text: string; x: number; y: number }
export function pdfLines(tokens: PdfToken[]): string[] {
  const lines: { y: number; tokens: PdfToken[] }[] = [];
  for (const token of tokens.filter(t => t.text.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) {
    let line = lines.find(l => Math.abs(l.y - token.y) < 3);
    if (!line) { line = { y: token.y, tokens: [] }; lines.push(line); }
    line.tokens.push(token);
  }
  return lines.map(l => l.tokens.sort((a, b) => a.x - b.x).map(t => t.text).join(' '));
}
// Conservative supported text-table layout. Ambiguous lines never become saved grades automatically.
export function parsePdfGradeLines(lines: string[], fallback: Semester): ImportPreview {
  const grades: GradeRecord[] = [], warnings: string[] = [];
  let semester = fallback;
  for (const line of lines) {
    const term = line.match(/([123])\s*학년\s*([12])\s*학기/);
    if (term) semester = `${term[1]}-${term[2]}` as Semester;
    // 교과 과목 학점 원점수/평균 성취도(수강자수) 석차등급
    const match = line.match(/^(국어|수학|영어|한국사|사회|과학)\s+(.+?)\s+(\d+)\s+(\d+(?:\.\d+)?)\s*[/／]\s*(\d+(?:\.\d+)?)\s+([ABCDE])\s*\(\s*(\d+)\s*\)\s+([1-5]|미산출|[-—])(?:\s|$)/);
    if (!match) continue;
    const [, group, name, credits, raw, mean, achievement, enrolled, rank] = match;
    const known = subjectCatalog.find(s => s.name === name.trim());
    if (!known) { warnings.push(`${name}: 과목 유형을 확인할 수 없어 직접 입력이 필요해요.`); continue; }
    const g: GradeRecord = { ...newGrade(semester), name: name.trim(), subject_group: group, type: known.type, credits: Number(credits), raw_score: Number(raw), subject_mean: Number(mean),
      achievement: achievement as GradeRecord['achievement'], enrolled_count: Number(enrolled), rank_grade: /^[1-5]$/.test(rank) ? Number(rank) : null };
    warnings.push(...validateGrade(g).map(e => `${g.name}: ${e}`)); grades.push(g);
  }
  warnings.push('분포비율과 분할점수는 자동으로 추정하지 않아요. 성적표와 대조해 입력해 주세요.');
  return { grades, warnings };
}
// NEIS 학교생활기록부Ⅱ '7. 교과학습발달상황'(2026-11-26). PDF 글자를 문서에 쓰인 순서대로 이은 문자열을 읽어요.
// 학기 칸은 여러 줄을 합친 칸이라 각 학기 첫 과목 앞에 한 번만 나와요. 교과 · 과목 이름은 두 줄로 꺾이기도 해요.
const NEIS_GROUP = String.raw`국어|수학|영어|한국사|사회\s*\(\s*역사\s*/\s*도덕\s*포함\s*\)|사회|과학|기술\s*[·・]\s*가정|정보|제2외국어|한문`;
const NEIS_MAIN = new RegExp(String.raw`(?:(?<![\d.])([12])\s+)?(${NEIS_GROUP})\s+([^<>[\]]{1,30}?)\s+(\d)\s+(\d{1,3}(?:\.\d+)?)\s*/\s*(\d{1,3}(?:\.\d+)?)\s+([A-E])\s+A\s*\(\s*([\d.]+)\s*\)\s*B\s*\(\s*([\d.]+)\s*\)\s*C\s*\(\s*([\d.]+)\s*\)\s*D\s*\(\s*([\d.]+)\s*\)\s*E\s*\(\s*([\d.]+)\s*\)\s+(?:([1-9])\s+)?(\d{1,4})(?![\d.])`, 'g'); // 석차등급이 없는 과목은 수강자수만, 그 뒤에 다음 학기 숫자가 올 수 있어요
const NEIS_ART = /(?:(?<![\d.])([12])\s+)?(과학|체육|예술)\s+([^<>/[\]]{1,30}?)\s+(\d)\s+([ABC])(?=\s|$)/g; // 과목 이름에 표 머리글 기호(< > /)가 끼면 안 돼요
const NEIS_LIBERAL = /(?:(?<![\d.])([12])\s+)?(교양)\s+([^<>/[\]]{1,30}?)\s+(\d)\s+([PF])(?=\s|$)/g;
export function parseNeisRecordText(text: string): ImportPreview {
  const grades: GradeRecord[] = [], warnings: string[] = [];
  const flat = text.replace(/\s+/g, ' ');
  const years = [...flat.matchAll(/\[\s*([123])\s*학년\s*\]/g)];
  years.forEach((m, i) => {
    const year = m[1], body = flat.slice(m.index! + m[0].length, years[i + 1]?.index ?? flat.length);
    const sections = { main: body, art: '', liberal: '' };
    const art = body.indexOf('<체육'), lib = body.indexOf('<교양');
    if (art >= 0) { sections.main = body.slice(0, art); sections.art = body.slice(art, lib > art ? lib : undefined); }
    if (lib >= 0) sections.liberal = body.slice(lib);
    const scan = (part: string, re: RegExp, make: (m: RegExpMatchArray, semester: Semester) => GradeRecord | null) => {
      let sem = '1';
      for (const r of part.matchAll(re)) {
        if (r[1]) sem = r[1];
        const g = make(r, `${year}-${sem}` as Semester);
        if (g) { warnings.push(...validateGrade(g).map(e => `${g.name}: ${e}`)); grades.push(g); }
      }
    };
    const known = (name: string) => subjectCatalog.find(s => s.name.replace(/\s/g, '') === name.replace(/\s/g, ''));
    scan(sections.main, NEIS_MAIN, (r, semester) => {
      const name = r[3].trim(), k = known(name);
      if (!k) { warnings.push(`${name}: 과목 유형을 확인할 수 없어 직접 입력이 필요해요.`); return null; }
      return { ...newGrade(semester), name: k.name, subject_group: k.group, type: k.type, credits: Number(r[4]), raw_score: Number(r[5]), subject_mean: Number(r[6]),
        achievement: r[7] as GradeRecord['achievement'], achievement_distribution: [8, 9, 10, 11, 12].map(i => Number(r[i])) as [number, number, number, number, number],
        rank_grade: r[13] ? Number(r[13]) : null, enrolled_count: Number(r[14]) };
    });
    scan(sections.art, NEIS_ART, (r, semester) => {
      const name = r[3].trim(), k = known(name);
      if (!k) { warnings.push(`${name}: 과목 유형을 확인할 수 없어 직접 입력이 필요해요.`); return null; }
      return { ...newGrade(semester), name: k.name, subject_group: k.group, type: k.type, credits: Number(r[4]), achievement: r[5] as GradeRecord['achievement'], rank_grade: null };
    });
    scan(sections.liberal, NEIS_LIBERAL, (r, semester) => ({ ...newGrade(semester), name: r[3].trim(), subject_group: '교양', type: '교양', credits: Number(r[4]),
      achievement: r[5] as GradeRecord['achievement'], rank_grade: null }));
  });
  return { grades, warnings };
}
export async function readGradePdf(file: File, fallback: Semester): Promise<ImportPreview> {
  if (file.size > 20_000_000) throw new Error('20MB 이하 PDF를 선택해 주세요.');
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await task.promise;
    if (doc.numPages > 60) throw new Error('60쪽 이하 PDF를 선택해 주세요.');
    const lines: string[] = [], stream: string[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), content = await page.getTextContent();
      const items = content.items.flatMap(item => 'str' in item ? [item] : []);
      stream.push(...items.map(i => i.str)); // 문서에 쓰인 순서(병합된 학기 칸이 학기 첫 과목 앞에 와요)
      lines.push(...pdfLines(items.map(item => ({ text: item.str, x: item.transform[4], y: item.transform[5] }))));
      page.cleanup();
    }
    if (!lines.join('').trim()) throw new Error('글자 층이 없는 스캔 PDF예요. 직접 입력하거나 엑셀을 이용해 주세요.');
    // 학교생활기록부Ⅱ 형식을 먼저 읽고, 없으면 예전 성적표 형식
    const neis = parseNeisRecordText(stream.join(' '));
    const result = neis.grades.length ? neis : parsePdfGradeLines(lines, fallback);
    if (!result.grades.length) throw new Error('지원하는 성적 표를 찾지 못했어요. CSV·엑셀 또는 직접 입력을 이용해 주세요.');
    return result;
  } finally { await task.destroy(); }
}

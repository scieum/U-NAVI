import type { CollectedIndex } from './collectedResults';
import { sortNumber } from './tableSort';
import { currentUniversityName, matchesUniversityIdentity } from './universityIdentity';

export const PLACEMENT_FIELDS = ['university', 'round', 'admission_type', 'program', 'recruit_unit', 'metric', 'basis', 'cut_50', 'cut_70', 'grade_system'] as const;
export const STATISTIC_LABELS = { cut_70: '70% 컷', cut_50: '50% 컷', cut_75: '75% 컷', cut_80: '80% 컷', cut_85: '85% 컷', cut_90: '90% 컷', cut_100: '100% 컷', mean: '평균', mean_university: '평균 · 대학 반영/환산', mean_all: '평균 · 전과목', mean_top9: '평균 · 상위 9과목', mean_main: '평균 · 국영수사과' } as const;
export type CutField = keyof typeof STATISTIC_LABELS;
export type ExtraStatistic = Exclude<CutField, 'cut_50' | 'cut_70'>;
export type PlacementStatistic = { value: string; population: string; evidence: string };
export type NationalPlacementRow = Record<typeof PLACEMENT_FIELDS[number], string> & { id: string; sourceRow: number; year: string; statistics?: Partial<Record<ExtraStatistic, PlacementStatistic>> };
export interface PlacementYear { year: string; file: string; sha256: string; bytes: number; rows: number; universities: number }
export interface NationalPlacementIndex {
  format: 'jinhak-national-placement-index'; version: 2; status: 'draft'; collection_sha256: string;
  collection_rows: number; collection_universities: number; years: PlacementYear[];
}
export type PlacementFilters = { round: string; type: string; university: string; query: string; metric: string; cut: CutField; min: string; max: string; special?: boolean };
export const defaultPlacementFilters: PlacementFilters = { round: '수시', type: '전체', university: '', query: '', metric: '교과등급', cut: 'cut_70', min: '1', max: '9' };
export const gradeCoordinate = (value: string) => { const n = sortNumber(value); return n !== null && n >= 1 && n <= 9 ? n : null; };
const hash = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const count = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
const invalid = () => new Error('배치표 자료 형식이 올바르지 않아요. 자료를 다시 생성해 주세요.');

export function parseNationalIndex(value: unknown, collection: CollectedIndex): NationalPlacementIndex {
  const v = value as NationalPlacementIndex;
  if (v?.format !== 'jinhak-national-placement-index' || v.version !== 2 || v.status !== 'draft'
    || !hash(v.collection_sha256) || v.collection_sha256 !== collection.source_sha256
    || v.collection_rows !== collection.rows || v.collection_universities !== collection.universities.length
    || !Array.isArray(v.years) || !v.years.length || v.years.some(y => !y || typeof y !== 'object')
    || new Set(v.years.map(y => y.year)).size !== v.years.length) throw invalid();
  for (const y of v.years) if (!/^20\d\d$/.test(y.year) || !hash(y.sha256) || y.file !== `${y.sha256}.json`
    || !count(y.rows) || !count(y.bytes) || !count(y.universities)) throw invalid();
  if (v.years.reduce((sum, year) => sum + year.rows, 0) !== collection.rows) throw invalid();
  return v;
}

export function parseNationalRows(value: unknown, year: PlacementYear, collection: CollectedIndex): NationalPlacementRow[] {
  const v = value as { format: string; version: number; status: string; year: string; columns: string[]; strings: string[]; rows: number[][]; sources: Record<string, string>; statistics: [number, ExtraStatistic, number, number, number][] };
  if (v?.format !== 'jinhak-national-placement' || v.version !== 2 || v.status !== 'draft' || v.year !== year.year
    || !Array.isArray(v.columns) || v.columns.length !== PLACEMENT_FIELDS.length || v.columns.some((c, i) => c !== PLACEMENT_FIELDS[i])
    || !Array.isArray(v.strings) || !v.strings.every(s => typeof s === 'string') || !Array.isArray(v.rows) || v.rows.length !== year.rows || !v.sources || !Array.isArray(v.statistics)) throw invalid();
  const entries = new Map(collection.universities.map(e => [e.university, e])), seen = new Set<string>();
  const rows: NationalPlacementRow[] = v.rows.map(cells => {
    if (!Array.isArray(cells) || cells.length !== PLACEMENT_FIELDS.length + 1 || !Number.isSafeInteger(cells[0]) || cells[0] < 0
      || !cells.slice(1).every(id => Number.isSafeInteger(id) && id >= 0 && id < v.strings.length)) throw invalid();
    const row = Object.fromEntries(PLACEMENT_FIELDS.map((f, i) => [f, v.strings[cells[i + 1]]])) as Record<typeof PLACEMENT_FIELDS[number], string>;
    const raw = row.university;
    row.university = currentUniversityName(raw); // 수집 목록과 같게 풀네임(parseCollectedIndex)
    const source = entries.get(row.university), id = `${row.university}:${cells[0]}`;
    if (!source || v.sources[raw] !== source.sha256 || cells[0] >= source.rows || seen.has(id) || !source.years.includes(year.year)) throw invalid();
    seen.add(id);
    return { ...row, id, sourceRow: cells[0], year: year.year };
  });
  for (const stat of v.statistics) {
    if (!Array.isArray(stat) || stat.length !== 5 || !Number.isSafeInteger(stat[0]) || stat[0] < 0 || stat[0] >= rows.length
      || !Object.hasOwn(STATISTIC_LABELS, stat[1]) || ['cut_50', 'cut_70'].includes(stat[1])
      || !stat.slice(2).every(id => typeof id === 'number' && Number.isSafeInteger(id) && id >= 0 && id < v.strings.length)) throw invalid();
    const row = rows[stat[0]], [value, population, evidence] = stat.slice(2).map(id => v.strings[id as number]);
    if (row.grade_system !== '9' || !['교과등급', '수능등급'].includes(row.metric) || gradeCoordinate(value) === null || !population || !evidence || row.statistics?.[stat[1]]) throw invalid();
    (row.statistics ??= {})[stat[1]] = { value, population, evidence };
  }
  if (new Set(rows.map(r => r.university)).size !== year.universities) throw invalid();
  return rows;
}

export function statisticValue(row: NationalPlacementRow, cut: CutField): string {
  return cut === 'cut_50' || cut === 'cut_70' ? row[cut] : row.statistics?.[cut]?.value ?? '';
}
export function statisticDetail(row: NationalPlacementRow, cut: CutField) {
  return cut === 'cut_50' || cut === 'cut_70' ? row.basis : row.statistics?.[cut] ? `${row.statistics[cut]!.population} · ${row.statistics[cut]!.evidence}` : '';
}

/** 시안 전형 유형 탭(교과 · 종합 · 논술 · 기타): 실기 등 나머지 유형은 '기타'로 묶어요. */
export const PLACEMENT_TYPES = ['교과', '종합', '논술', '기타'] as const;
export const typeBucket = (type: string) => (PLACEMENT_TYPES as readonly string[]).includes(type) ? type : '기타';
// 2026-12-01 사용자 결정(③): 특성화고·기회균형·농어촌 같은 지원 자격 특별전형은 모집이 1~2명이라 극단값이 많아요. 기본은 숨기고 칩으로 켜요.
export const SPECIAL_PROGRAM = /특성화|기회균|고른\s*기회|농\W?어촌|특수\s*교육|저소득|기초\s*생활|차상위|장애|북한\s*이탈|새터민|재외국민|외국인|재직자|서해|만학|보훈|국가\s*유공|다문화|배려|사회\s*통합|평생|성인\s*학습|군위탁|자립|교육\s*기회|한부모|아동\s*복지|소년소녀|다자녀/;
export const isSpecialProgram = (program: string) => SPECIAL_PROGRAM.test(program);
// 12-01 사용자 결정(①): 50%·70% 컷이 같으면 합격자가 아주 적었을 수 있어요(표본 적음) — 지우지 않고 흐리게
export const smallSample = (row: NationalPlacementRow) => !!row.cut_50 && gradeCoordinate(row.cut_50) !== null && row.cut_50 === row.cut_70;
export function matchesPlacementQuery(row: NationalPlacementRow, filters: PlacementFilters) {
  // 학과·전형 검색어가 특별전형 이름이면(예: 농어촌) 칩을 꺼도 보여 줘요
  return (filters.special || !isSpecialProgram(row.program) || isSpecialProgram(filters.query)) && (filters.round === '전체' || row.round === filters.round) && (filters.type === '전체' || typeBucket(row.admission_type) === filters.type)
    && matchesUniversity(row.university, filters.university)
    && (!filters.query.trim() || `${row.program} ${row.recruit_unit}`.includes(filters.query.trim()));
}

export function matchesUniversity(name: string, query: string) {
  return matchesUniversityIdentity(name, query);
}

/** Account for every collected campus, including those absent from the selected year. */
export function placementCoverage(collection: CollectedIndex, rows: readonly NationalPlacementRow[], filters: PlacementFilters) {
  const byUniversity = new Map<string, NationalPlacementRow[]>();
  for (const row of rows) {
    const group = byUniversity.get(row.university) ?? [];
    group.push(row); byUniversity.set(row.university, group);
  }
  return collection.universities.filter(entry => matchesUniversity(entry.university, filters.university)).map(entry => {
    const source = byUniversity.get(entry.university) ?? [];
    const queried = source.filter(row => matchesPlacementQuery(row, filters));
    const metricRows = queried.filter(row => row.metric === filters.metric);
    const grades = metricRows.filter(row => row.grade_system === '9');
    const available = (Object.keys(STATISTIC_LABELS) as CutField[]).map(cut => ({ cut, count: grades.filter(row => gradeCoordinate(statisticValue(row, cut)) !== null).length })).filter(item => item.count > 0);
    const visible = filterNationalRows(queried, filters).length;
    const reason = visible ? '좌표 표시 가능' : !source.length ? '선택 학년도 수집 자료 없음' : !queried.length ? '모집시기·전형·학과 조건에 맞는 행 없음'
      : !metricRows.length ? '선택 지표 없음 · 다른 지표 원문 확인' : !grades.length ? '9등급제 확인 필요'
        : !available.length ? '표시 가능한 단일 수치 없음 · 다른 통계·기준 원문 확인'
          : !available.some(item => item.cut === filters.cut) ? '선택 통계 없음 · 다른 통계로 조회 가능' : '입력한 등급 범위 밖';
    return { ...entry, yearRows: source.length, visible, available, reason };
  });
}

export function placementBounds(filters: PlacementFilters): { min: number; max: number } | null {
  const min = gradeCoordinate(filters.min), max = gradeCoordinate(filters.max);
  return min !== null && max !== null && min <= max ? { min, max } : null;
}
export function filterNationalRows(rows: readonly NationalPlacementRow[], filters: PlacementFilters) {
  const bounds = placementBounds(filters);
  if (!bounds) return [];
  return rows.filter(r => {
    const value = gradeCoordinate(statisticValue(r, filters.cut));
    return r.grade_system === '9' && value !== null && value >= bounds.min && value <= bounds.max && r.metric === filters.metric && matchesPlacementQuery(r, filters);
  });
}

/** Same university + exact numeric coordinate share a selectable point; every source row is retained. */
export function universityPoints(rows: readonly NationalPlacementRow[], cut: CutField) {
  const map = new Map<string, Map<number, NationalPlacementRow[]>>();
  for (const row of rows) {
    const value = gradeCoordinate(statisticValue(row, cut)); if (value === null) continue;
    if (!map.has(row.university)) map.set(row.university, new Map());
    const points = map.get(row.university)!;
    points.set(value, [...points.get(value) ?? [], row]);
  }
  return [...map].sort(([a], [b]) => a.localeCompare(b, 'ko')).map(([university, values]) => ({ university,
    points: [...values].sort(([a], [b]) => a - b).map(([value, records]) => ({ value, records })) }));
}

// 2026-11-29 사용자 요청: 검색하면 내 위치에 가까운 대학부터, 등급 높은순(1에 가까운 순)·낮은순으로도 정렬해요.
// '추천'이 아니라 발표 등급과 내 참고 범위의 거리만 봐요(NEVER-2: 결과 예측이 아님).
export type PlacementOrder = 'near' | 'high' | 'low' | 'name';
export const PLACEMENT_ORDERS: [PlacementOrder, string][] = [['near', '내 위치 가까운 순'], ['high', '등급 높은순'], ['low', '등급 낮은순'], ['name', '가나다순']];
export type MyRange = { lo: number; hi: number };
export const rangeDistance = (value: number, mine: MyRange) => value < mine.lo ? mine.lo - value : value > mine.hi ? value - mine.hi : 0;
/** 대학 묶음 정렬: 가까운 순 = 가장 가까운 점의 거리, 높은순 = 가장 좋은(작은) 등급, 낮은순 = 가장 큰 등급. 같으면 가나다순. */
// 2026-11-30: 일부 과목 반영 행은 내 전 과목 평균과 잣대가 달라요. rangeOf가 그 행에 맞는 내 범위(2안: 대학 방식 다시 계산)를 주고,
// null이면 비교할 범위가 없어 '가까운 순'에서 뒤로 보내요. rangeOf가 없으면 모든 행을 mine으로 재요.
export type RangeOf = (r: NationalPlacementRow) => MyRange | null;
export function orderUniversities<T extends { university: string; points: { value: number; records?: NationalPlacementRow[] }[] }>(groups: readonly T[], order: PlacementOrder, mine: MyRange | null, rangeOf?: RangeOf): T[] {
  const key = (g: T) => { const v = g.points.map(p => p.value);
    if (order === 'near' && mine) {
      const near = g.points.flatMap(p => { const m = !rangeOf || !p.records?.length ? mine : p.records.map(rangeOf).find(Boolean); return m ? [rangeDistance(p.value, m)] : []; });
      return near.length ? Math.min(...near) : Infinity;
    }
    return order === 'high' ? Math.min(...v) : order === 'low' ? -Math.max(...v) : 0; };
  return [...groups].sort((a, b) => key(a) - key(b) || a.university.localeCompare(b.university, 'ko'));
}
/** 목록 행 정렬(좌표 없는 행은 뒤로). */
export function orderRows(rows: readonly NationalPlacementRow[], order: PlacementOrder, mine: MyRange | null, cut: CutField, rangeOf?: RangeOf): NationalPlacementRow[] {
  if (order === 'name' || (order === 'near' && !mine)) return [...rows];
  const key = (r: NationalPlacementRow) => { const v = gradeCoordinate(statisticValue(r, cut)); if (v === null) return Infinity;
    if (order !== 'near') return order === 'high' ? v : -v;
    const m = rangeOf ? rangeOf(r) : mine; return m ? rangeDistance(v, m) : Number.MAX_VALUE; };
  return [...rows].sort((a, b) => key(a) - key(b));
}

/** Move overlapping points only vertically; horizontal coordinates always stay exact. */
export const placementX = (grade: number, trackWidth = 720) => 16 + (grade - 1) / 8 * (trackWidth - 32);
export function pointLanes(points: ReturnType<typeof universityPoints>[number]['points'], trackWidth = 720) {
  const ends: number[] = [];
  return points.map(point => {
    const x = placementX(point.value, trackWidth);
    let lane = ends.findIndex(end => x - end >= 24);
    if (lane === -1) lane = ends.length;
    ends[lane] = x;
    return { ...point, x, lane };
  });
}

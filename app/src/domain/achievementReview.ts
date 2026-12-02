// 2026-12-02 사용자 요청: 석차등급·성취도 반영점(work/_pending/achievement/brief.md).
// AI 조사 결과(survey.json)는 관리자 화면에서만 불러와요. 관리자 2명이 원문과 대조해 승인한 항목만 achievement-rules.json으로 나가요(NEVER-1).
import { REQUIRED_APPROVALS, type Approval } from './resultReview';
import { https } from './univWiki';
import type { FieldStatus } from './fieldReview';

export type AchievementType = 'rank_only' | 'achievement_separate' | 'blend' | 'matrix' | 'achievement_bonus' | 'qualitative' | 'not_published';
/** 화면 문구(고정) */
export const ACHIEVEMENT_TYPE_NAMES: Record<AchievementType, string> = {
  rank_only: '석차등급만 반영',
  achievement_separate: '성취도 따로 반영',
  blend: '석차등급 + 성취도 섞어 반영',
  matrix: '석차등급 × 성취도 조합표',
  achievement_bonus: '성취도 가산점',
  qualitative: '정성 평가',
  not_published: '점수표 미공개',
};
export type NoRankPolicy = 'exclude' | 'achievement_convert' | 'bonus' | 'unknown';
export type Points = Record<string, number | null>;
export interface AchievementMatrix { cell: '점수' | '영역' | '환산등급'; rows: string[]; cols: string[]; cells: number[][]; points: Points | null }
/** survey.json 의 scheme 하나 */
export interface AchievementScheme {
  programs: string[]; type: AchievementType; rank_points: Points | null; achievement_points: Points | null; blend: string | null; matrix: AchievementMatrix | null;
  no_rank_subjects: NoRankPolicy; no_rank_detail: string; subjects: string; summary: string; pages: number[]; ev: string[];
}
export type AchievementStatus = FieldStatus | '반려';
export interface Rejection { reviewer: string; reason: string; at: string }
export interface AchievementDraft {
  key: string; university: string; campus: string; source_url: string; note: string; scheme: AchievementScheme;
  approvals: Approval[]; rejection: Rejection | null; updated_at: string; sample?: true;
}
export const ACHIEVEMENT_STATUSES: AchievementStatus[] = ['검수 대기', '1인 승인', '검수 완료', '반려'];

const TYPES = Object.keys(ACHIEVEMENT_TYPE_NAMES) as AchievementType[];
const POLICIES: NoRankPolicy[] = ['exclude', 'achievement_convert', 'bonus', 'unknown'];
const RANKS = ['1', '2', '3', '4', '5'], GRADES = ['A', 'B', 'C', 'D', 'E'];
const str = (v: unknown) => typeof v === 'string' ? v : v == null ? '' : String(v);
// 원문 숫자 범위: 반영점은 0~10,000점 안이에요(조사 결과 최대 1,000)
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 10000;

export const achievementKey = (university: string, campus: string, programs: readonly string[]) => `${university}|${campus}|${programs.join('·')}`;
export const achievementStatus = (d: AchievementDraft): AchievementStatus =>
  d.rejection ? '반려' : d.approvals.length >= REQUIRED_APPROVALS ? '검수 완료' : d.approvals.length === 1 ? '1인 승인' : '검수 대기';

/** survey.json 을 검수 항목(대학·캠퍼스 × scheme 하나)으로 펼쳐요. local 에 같은 키·같은 내용이 있으면 승인·반려를 그대로 둬요. */
export function expandSurvey(raw: unknown, local: ReadonlyMap<string, AchievementDraft> = new Map(), now = new Date()): AchievementDraft[] {
  if (!Array.isArray(raw)) throw new Error('성취도 반영점 조사 파일이 아니에요.');
  const out: AchievementDraft[] = [], seen = new Set<string>();
  for (const item of raw as { u?: unknown; campus?: unknown; src?: unknown; note?: unknown; schemes?: unknown }[]) {
    if (typeof item?.u !== 'string' || !item.u.trim() || !Array.isArray(item.schemes)) continue;
    const university = item.u.trim(), campus = str(item.campus).trim();
    for (const s of item.schemes as AchievementScheme[]) {
      if (!s || !TYPES.includes(s.type) || !Array.isArray(s.programs)) continue;
      let key = achievementKey(university, campus, s.programs);
      for (let i = 2; seen.has(key); i++) key = `${achievementKey(university, campus, s.programs)}#${i}`;
      seen.add(key);
      const d: AchievementDraft = { key, university, campus, source_url: str(item.src), note: str(item.note), scheme: s, approvals: [], rejection: null, updated_at: now.toISOString() };
      const mine = local.get(key);
      out.push(mine && JSON.stringify([mine.scheme, mine.source_url]) === JSON.stringify([s, d.source_url]) ? mine : d);
    }
  }
  return out;
}

/** "원문과 같아요" */
export function approveAchievement(d: AchievementDraft, reviewer: string, now = new Date()): AchievementDraft {
  const name = reviewer.trim();
  if (!name) throw new Error('검수자 이름을 먼저 적어 주세요.');
  if (d.rejection) throw new Error('반려된 항목이에요. 조사 파일을 고쳐 다시 불러와 주세요.');
  if (d.approvals.some(a => a.reviewer === name)) throw new Error('이미 승인했어요. 다른 검수자가 확인해야 해요.');
  if (achievementStatus(d) === '검수 완료') throw new Error('이미 검수가 끝났어요.');
  return { ...d, approvals: [...d.approvals, { reviewer: name, at: now.toISOString() }], updated_at: now.toISOString() };
}
/** "달라요": 사유 필수. 승인은 모두 지워요. */
export function rejectAchievement(d: AchievementDraft, reviewer: string, reason: string, now = new Date()): AchievementDraft {
  const name = reviewer.trim(), why = reason.trim();
  if (!name) throw new Error('검수자 이름을 먼저 적어 주세요.');
  if (!why) throw new Error('원문과 어디가 다른지 사유를 적어 주세요.');
  return { ...d, approvals: [], rejection: { reviewer: name, reason: why, at: now.toISOString() }, updated_at: now.toISOString() };
}

export interface AchievementEntry extends Omit<AchievementScheme, 'programs'> {
  university: string; campus: string; programs: string[]; source_url: string; reviewers: string[]; reviewed_at: string;
}
/** 검수 완료만 공개 파일로(샘플 제외). 공개 파일 검증을 통과하지 못하는 항목은 skipped 로 돌려요. */
export function buildAchievementFile(drafts: readonly AchievementDraft[]) {
  const done = drafts.filter(d => !d.sample && achievementStatus(d) === '검수 완료');
  if (!done.length) throw new Error(`검수자 ${REQUIRED_APPROVALS}명이 승인한 항목이 아직 없어요.`);
  const entries: AchievementEntry[] = [], skipped: string[] = [];
  for (const d of done) {
    const e = parseEntry({ ...d.scheme, university: d.university, campus: d.campus, source_url: d.source_url,
      reviewers: d.approvals.map(a => a.reviewer), reviewed_at: new Date(d.approvals.map(a => a.at).sort().pop()!).toLocaleDateString('sv-SE') });
    if (e) entries.push(e); else skipped.push(d.key);
  }
  entries.sort((a, b) => a.university.localeCompare(b.university, 'ko') || a.campus.localeCompare(b.campus, 'ko'));
  return { file: { format: 'jinhak-navi-achievement', version: 1, entries }, count: entries.length, skipped };
}

/** 공개 파일 읽기(신뢰 경계). 형식이 다르면 빈 목록, 이상한 항목은 버려요. */
export function parseAchievementFile(raw: unknown): AchievementEntry[] {
  const f = raw as { format?: unknown; version?: unknown; entries?: unknown };
  if (f?.format !== 'jinhak-navi-achievement' || f.version !== 1 || !Array.isArray(f.entries)) return [];
  return f.entries.map(parseEntry).filter((e): e is AchievementEntry => e !== null);
}

const points = (v: unknown, keys: string[]): Points | null | undefined => {
  if (v === null) return null;
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>, out: Points = {};
  for (const k of Object.keys(o)) {
    if (!keys.includes(k) || (o[k] !== null && !num(o[k]))) return undefined;
    out[k] = o[k] as number | null;
  }
  return out;
};
const five = (v: unknown, want: string[]) => Array.isArray(v) && v.length === 5 && v.every((x, i) => String(x) === want[i]);
function matrix(v: unknown): AchievementMatrix | null | undefined {
  if (v === null) return null;
  const m = v as AchievementMatrix;
  if (!m || !['점수', '영역', '환산등급'].includes(m.cell) || !five(m.rows, RANKS) || !five(m.cols, GRADES)) return undefined;
  if (!Array.isArray(m.cells) || m.cells.length !== 5 || !m.cells.every(r => Array.isArray(r) && r.length === 5 && r.every(num))) return undefined;
  const p = points(m.points, ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
  if (p === undefined || (m.cell !== '점수' && !p)) return undefined; // 영역·환산등급 표는 영역별 점수가 있어야 읽혀요
  return { cell: m.cell, rows: [...RANKS], cols: [...GRADES], cells: m.cells.map(r => [...r]), points: p };
}
function parseEntry(raw: unknown): AchievementEntry | null {
  const e = raw as Record<string, unknown>;
  if (!e || typeof e !== 'object') return null;
  const university = str(e.university).trim(), campus = str(e.campus).trim();
  const programs = Array.isArray(e.programs) && e.programs.every(p => typeof p === 'string' && p.trim()) ? e.programs as string[] : null;
  const rank = points(e.rank_points, RANKS), ach = points(e.achievement_points, GRADES), mx = matrix(e.matrix);
  const reviewers = Array.isArray(e.reviewers) ? [...new Set(e.reviewers.filter(r => typeof r === 'string' && r.trim()) as string[])] : [];
  const pages = Array.isArray(e.pages) && e.pages.every(p => Number.isInteger(p) && (p as number) > 0 && (p as number) < 10000) ? e.pages as number[] : null;
  if (!university || !programs?.length || !TYPES.includes(e.type as AchievementType) || !POLICIES.includes(e.no_rank_subjects as NoRankPolicy)
    || rank === undefined || ach === undefined || mx === undefined || !pages || !https(e.source_url)
    || reviewers.length < REQUIRED_APPROVALS || !/^\d{4}-\d{2}-\d{2}$/.test(str(e.reviewed_at))) return null;
  return {
    university, campus, programs: [...programs], type: e.type as AchievementType, rank_points: rank, achievement_points: ach,
    blend: e.blend == null ? null : str(e.blend), matrix: mx, no_rank_subjects: e.no_rank_subjects as NoRankPolicy,
    no_rank_detail: str(e.no_rank_detail), subjects: str(e.subjects), summary: str(e.summary), pages: [...pages],
    ev: Array.isArray(e.ev) ? e.ev.filter(x => typeof x === 'string').slice(0, 3) as string[] : [],
    source_url: e.source_url as string, reviewers, reviewed_at: str(e.reviewed_at),
  };
}

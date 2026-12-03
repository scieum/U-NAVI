// 석차등급·성취도 반영점 본문(대학별 환산 '대학별 반영점' 카드 · 전형 상세 섹션 · 관리자 검수 창이 같이 써요).
// 시안 표는 칸마다 data-table/cell 이라 칸 하나 = .data-table 하나(role=table 격자)로 그려요.
import type { CSSProperties, ReactNode } from 'react';
import { ACHIEVEMENT_TYPE_NAMES, type AchievementMatrix, type AchievementScheme, type Points } from '../domain/achievementReview';
import '../styles/achievement.css';

const show = (v: number | null | undefined) => v == null ? '—' : v.toLocaleString('ko-KR'); // 원문 숫자 그대로(1,000)
const cellName = (m: AchievementMatrix, v: number) => m.cell === '영역' ? `${v}영역` : m.cell === '환산등급' ? `${v}등급` : show(v);

export function ScoreTable({ caption, head, rows, rowHead = false, bold, className = '' }: {
  caption: string; head: string[]; rows: (string | number | null)[][]; rowHead?: boolean; bold?: number; className?: string;
}) {
  const cols = head.length - (rowHead ? 1 : 0);
  const style = { '--ach-n': cols } as CSSProperties;
  return <div className={`ach-table${rowHead ? ' ach-table--matrix' : ''} ${className}`} role="table" aria-label={caption} style={style}>
    <div className="ach-row" role="row">{head.map((h, i) => <div key={i} className={`data-table ach-cell ach-cell--head${rowHead && !i ? ' ach-cell--start' : ''}`} role="columnheader">{h}</div>)}</div>
    {rows.map((r, j) => <div key={j} className="ach-row" role="row">{r.map((c, i) => rowHead && !i
      ? <div key={i} className="data-table ach-cell ach-cell--head ach-cell--start" role="rowheader">{c}</div>
      : <div key={i} className={`data-table ach-cell${bold != null && c === bold ? ' ach-cell--max' : ''}`} role="cell">{typeof c === 'number' ? show(c) : c ?? '—'}</div>)}</div>)}
  </div>;
}

const pointRow = (p: Points) => Object.keys(p);
export function PointsTable({ caption, points, unit = '' }: { caption: string; points: Points; unit?: string }) {
  const keys = pointRow(points);
  return <ScoreTable caption={caption} head={keys.map(k => `${k}${unit}`)} rows={[keys.map(k => points[k])]} />;
}

export function MatrixTable({ m, caption = '석차등급(행) × 성취도(열) 점수' }: { m: AchievementMatrix; caption?: string }) {
  const max = m.cell === '점수' ? Math.max(...m.cells.flat()) : undefined;
  return <ScoreTable caption={caption} head={['등급', ...m.cols]} rowHead bold={max}
    rows={m.rows.map((r, i) => [r, ...m.cells[i].map(v => m.cell === '점수' ? v : cellName(m, v))])} />;
}

const Block = ({ caption, children }: { caption: string; children: ReactNode }) =>
  <div className="ach-block"><p className="ach-cap">{caption}</p>{children}</div>;
const Line = ({ label, children }: { label: string; children: ReactNode }) =>
  <p className="ach-line"><span className="ach-line__label">{label}</span><span>{children}</span></p>;

// 원문에 점수가 하나도 없으면(모두 null) '—'만 있는 표를 그리지 않아요
const filled = (p: Record<string, number | null> | null) => !!p && Object.values(p).some(v => v !== null);

/** 방식 배지 → 점수표 → 섞는 비율 · 석차 없는 과목 → 원문 버튼 */
type Scheme = Omit<AchievementScheme, 'programs'>;
export function AchievementBody({ scheme: s, sourceUrl, spacer = false }: { scheme: Scheme & { parts?: Scheme[] }; sourceUrl: string; spacer?: boolean }) {
  const parts = s.parts ?? [s]; // 같은 전형이 과목별로 나뉜 표(공통과목 · 선택과목)는 카드 하나에 반영 과목 이름을 붙여 차례로
  return <>
    <span className="data-status-badge ach-badge">{ACHIEVEMENT_TYPE_NAMES[s.type]}</span>
    {parts.map((p, i) => <SchemeTables key={i} s={p} label={parts.length > 1} />)}
    {spacer && <span className="ach-spacer" aria-hidden="true" />}
    {sourceUrl && <a className="button-pill-soft ach-source" href={sourceUrl} target="_blank" rel="noreferrer">원문 p.{s.pages.join(', ')} ↗</a>}
  </>;
}

function SchemeTables({ s, label }: { s: Scheme; label: boolean }) {
  const m = s.matrix;
  return <>
    {label && s.subjects && <Line label="반영 과목">{s.subjects}</Line>}
    {m ?<Block caption="석차등급(행) × 성취도(열) 점수"><MatrixTable m={m} /></Block> : <>
      {filled(s.rank_points) && <Block caption="석차등급 점수"><PointsTable caption="석차등급 점수" points={s.rank_points!} unit="등급" /></Block>}
      {filled(s.achievement_points) && <Block caption="성취도 점수"><PointsTable caption="성취도 점수" points={s.achievement_points!} /></Block>}
    </>}
    {m && m.cell !== '점수' && m.points && <Block caption={m.cell === '영역' ? '영역별 점수' : '등급별 점수'}><PointsTable caption="영역별 점수" points={m.points} unit={m.cell === '영역' ? '영역' : '등급'} /></Block>}
    {s.blend && <Line label="섞는 비율">{s.blend}</Line>}
    {s.no_rank_detail && <Line label="석차 없는 과목">{s.no_rank_detail}</Line>}
  </>;
}

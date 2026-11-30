"""2026-11-30 사용자 결정: 2028 5등급 점수표가 없는 교과전형은 2027 수시모집요강 교과 점수표로 '2027 규칙 기준 추정'을 보여 준다.
work/_data/scoring-rules/rules2027/<entry>.json 중 decision=publish이고, 원본 파일 해시가 같고, 인용이 2027 원문 텍스트에 그대로 있는 것만 공개.
AI 원문 대조이며 관리자 승인이 아니다. 저장소 루트에서 실행.
"""
import glob
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / 'work/_data/admission-plans/scoring-rules-work'
SRC = ROOT / 'work/_data/scoring-rules/rules2027'
OUT = ROOT / 'app/public/data/scoring-2027-estimates.json'
DATE = '2026-12-01'
KEYS = ('semesters', 'subject_groups', 'selection', 'credit_weighted', 'group_alias', 'buckets', 'rank_grade_points_9', 'average_table', 'grade_max_score', 'base_score')
squash = lambda s: re.sub(r'\s+', '', (s or '').replace('\x00', ''))


def ok_rule(r):
    t = r.get('rank_grade_points_9')
    table = isinstance(t, dict) and all(isinstance(t.get(str(k)), (int, float)) for k in range(1, 10)) and max(t.values()) > 0
    avg = isinstance(r.get('average_table'), list) and r['average_table'] and all(isinstance(b.get('max'), (int, float)) and isinstance(b.get('points'), (int, float)) for b in r['average_table'])
    # 앱 추정이 표현 못 하는 방식(상위 교과 선택·교과/학년 가중)은 공개하지 않아요 — 근사하면 값이 틀어져요
    if any(k in r for k in ('top_groups', 'group_weights', 'year_weights')) or any(t.get('best_of') for t in r.get('tracks') or []):
        return False
    return (table or avg) and r.get('semesters') and r.get('subject_groups') and r.get('selection', {}).get('mode') in ('all', 'top_n_total', 'top_n_per_group') \
        and isinstance(r.get('grade_max_score'), (int, float)) and r['grade_max_score'] > 0 and isinstance(r.get('base_score', 0), (int, float))


def build():
    out, skipped = [], []
    for path in sorted(SRC.glob('plan-*.json')):
        a = json.loads(path.read_text(encoding='utf-8'))
        if not a.get('found') or not a.get('source'):
            continue
        src = ROOT / a['source']['file']
        if not src.exists() or hashlib.sha256(src.read_bytes()).hexdigest() != a['source'].get('sha256'):
            skipped += [f"{a['entry']}: 원본 파일 없음·해시 다름"]
            continue
        text = squash(''.join(Path(p).read_text(encoding='utf-8', errors='replace') for p in glob.glob(str(WORK / 'text' / (a['entry'] + '-y2027*.txt')))))
        for p in a.get('programs', []):
            if p.get('decision') != 'publish':
                continue
            r = p.get('rule') or {}
            bad = [ev for ev in p.get('evidence', []) if not ev.get('from_image') and squash(ev.get('quote')) not in text]  # 표 이미지에서 읽은 값은 build.py처럼 from_image로 표시
            if bad or not p.get('evidence') or not ok_rule(r) or not (p.get('label') or '').strip():
                skipped.append(f"{a['entry']}#{p.get('index')} {p.get('program')}: {'원문에 없는 인용 ' + str(len(bad)) if bad else '형식'}")
                continue
            out.append({'university': a['university'], 'program': p['program'], 'program2027': p.get('program2027', ''), 'label': p['label'].strip(),
                        **{k: r[k] for k in KEYS if k in r}, 'base_score': r.get('base_score', 0),
                        'source': a['source']['url'], 'source_sha256': a['source']['sha256'], 'pages': p.get('pages') or [],
                        'checked_by': 'Claude · 2027 모집요강 원문 대조(AI, 관리자 승인 전)', 'checked_at': DATE})
    OUT.write_text(json.dumps({'format': 'jinhak-navi-scoring-2027', 'version': 1, 'as_of': DATE, 'entries': out}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Published {len(out)} 2027-rule estimates; skipped {len(skipped)}')
    for s in skipped:
        print('  skip', s)


if __name__ == '__main__':
    build()

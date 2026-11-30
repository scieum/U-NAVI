"""2026-11-30 사용자 결정: 5등급 점수표는 없지만 반영 범위(학기·교과·상위 N과목)가 시행계획에 있는 전형을
'대학 방식 참고 등급'(내 과목을 그 범위로 골라 5등급 평균 → 9등급 참고 범위)으로 보여 준다.
work/_data/scoring-rules/selection-audit/<entry>.json 중 decision=publish이고 인용이 원문 텍스트에 그대로 있는 것만 공개.
AI 원문 대조이며 관리자 승인이 아니다. 저장소 루트에서 실행.
"""
import glob
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / 'work/_data/admission-plans/scoring-rules-work'
AUDIT = ROOT / 'work/_data/scoring-rules/selection-audit'
OUT = ROOT / 'app/public/data/selection-profiles.json'
DATE = '2026-11-30'
KEYS = ('semesters', 'subject_groups', 'selection', 'credit_weighted', 'year_weights', 'group_alias', 'buckets', 'top_groups', 'tracks')
squash = lambda s: re.sub(r'\s+', '', s or '')


def build():
    inputs = {e['entry']: e for e in json.loads((WORK / 'inputs.json').read_text(encoding='utf-8'))}
    out, skipped = [], []
    for path in sorted(AUDIT.glob('plan-*.json')):
        a = json.loads(path.read_text(encoding='utf-8'))
        inp = inputs[a['entry']]
        text = squash(''.join(Path(p).read_text(encoding='utf-8') for p in glob.glob(str(WORK / 'text' / (a['entry'] + '*.txt')))))
        src = ROOT / inp['files'][0]['path']
        digest = hashlib.sha256(src.read_bytes()).hexdigest()
        for p in a['programs']:
            if p.get('decision') != 'publish':
                continue
            bad = [ev for ev in p.get('evidence', []) if squash(ev.get('quote')) not in text]
            prof = p.get('profile') or {}
            sel = prof.get('selection', {}).get('mode')
            if bad or not p.get('evidence') or not prof.get('semesters') or not prof.get('subject_groups') or sel not in ('all', 'top_n_total', 'top_n_per_group') or not p.get('label', '').strip():
                skipped.append(f"{a['entry']}#{p['index']} {p['program']}: {'원문에 없는 인용 ' + str(len(bad)) if bad else '형식'}")
                continue
            out.append({'university': a['university'], 'program': p['program'], 'label': p['label'].strip(),
                        **{k: prof[k] for k in KEYS if k in prof},
                        'source': inp['files'][0]['source'], 'source_sha256': digest, 'pages': p.get('pages') or [],
                        'checked_by': 'Claude · 원문 반영 범위 대조(AI, 관리자 승인 전)', 'checked_at': DATE})
    OUT.write_text(json.dumps({'format': 'jinhak-navi-selection-profiles', 'version': 1, 'as_of': DATE, 'entries': out}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Published {len(out)} selection profiles; skipped {len(skipped)}')
    for s in skipped:
        print('  skip', s)


if __name__ == '__main__':
    build()

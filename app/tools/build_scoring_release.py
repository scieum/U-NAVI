"""Publish explicitly source-audited rules; never promote the entire draft bundle.

The source audit is an AI PDF/text review (audit/<entry>.json), not a fabricated administrator approval.
Run from the repository root. Existing unrelated released rules are preserved.
"""
import copy
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / 'work/_data/admission-plans/scoring-rules-work'
OUT = ROOT / 'app/public/data'
DATE = '2026-11-28'


def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


AUDIT_DIR = ROOT / 'work/_data/scoring-rules/audit'
PUB_OPTIONAL = ('require_department', 'excluded_departments', 'previous_programs')


def collected_units(university):
    """전형계획에 모집단위 목록이 없는 캠퍼스(강원대 삼척 등)는 그 캠퍼스 이름으로 수집한 수시 입결 모집단위를 써요."""
    index = json.loads((OUT / 'collected-results/index.json').read_text(encoding='utf-8'))
    entry = next((e for e in index['universities'] if e['university'] == university), None)
    if not entry:
        return []
    d = json.loads((OUT / 'collected-results' / entry['file']).read_text(encoding='utf-8'))
    col, strings = d['columns'], d['strings']
    get = lambda r, c: strings[r[col.index(c)]]
    return sorted({get(r, 'recruit_unit').strip() for r in d['rows']
                   if get(r, 'round') == '수시' and get(r, 'recruit_unit').strip() and '그룹' not in get(r, 'recruit_unit')})


def link_campus(pub, plan, university, campuses):
    """전형계획 하트는 캠퍼스 없이 저장돼요 → 그 이름을 별칭으로, 캠퍼스가 여럿이면 이 캠퍼스 모집단위로 가려요.
    캠퍼스가 여럿인데 모집단위 목록을 못 구하면 다른 캠퍼스 하트에 붙을 수 있어 별칭을 안 붙여요."""
    if not plan:
        return
    if plan['university'] != university and campuses.get(plan['university'], 0) == 1:
        pub['university_aliases'] = [plan['university']]
    if campuses.get(plan['university'], 0) > 1:
        units = sorted({u[0] for g in plan['programs'] if g.get('round') == '수시' for u in g.get('units') or []}
                       | {u for g in plan['programs'] if g.get('round') == '수시' for pl in g.get('pooled') or [] for u in pl['units']})
        units = units or (collected_units(university) if university != plan['university'] else [])
        if units:
            pub['units'] = units
            pub.setdefault('university_aliases', [plan['university']])


def audited_release(entries, audits, plan_of, campuses):
    """2026-11-28 사용자 승인('AI 원문 대조 후 공개, 관리자 승인 전 표시'): 원문 대조·독립 검증을 거친 audit/<entry>.json 중 publish만 공개."""
    source_of = {e['entry']: e['files'][0]['source'] for e in entries}
    out = []
    for path in sorted(AUDIT_DIR.glob('*.json')):
        a = json.loads(path.read_text(encoding='utf-8'))
        digest = hashlib.sha256((ROOT / a['source_file']).read_bytes()).hexdigest()
        # 2026-11-30: 시행계획에 없던 5등급 점수표를 대학 공식 자료에서 보충(supplement/) → 파일 해시가 기록과 같아야 공개
        supp = []
        for s in a.get('supplement_files', []):
            h = hashlib.sha256((ROOT / s['file']).read_bytes()).hexdigest()
            assert h == s['sha256'], (a['entry'], s['file'])
            supp.append({'url': s['url'], 'sha256': h, 'pages': s.get('pages') or []})
        for p in a['programs']:
            if p.get('decision') != 'publish':
                continue
            rule, pub = copy.deepcopy(p['rule']), p['publication']
            rule.update(id=f"source-audit-2028-{a['entry']}-{p['index']}", version=1, source=source_of[a['entry']],
                        review_status='verified', admission_year=2028, university=a['university'], program=p['program'])
            rule.setdefault('rounding', {'digits': 6, 'mode': 'round'})
            rule.setdefault('joint_curriculum_policy', 'include')
            rule['publication'] = {'checked_by': 'Claude · 원문 표·산식 대조(AI, 관리자 승인 전)', 'checked_at': DATE, 'source_sha256': digest,
                                   'pages': pub['pages'], 'scope': pub['scope'], 'applicant': pub['applicant'], 'notes': pub['notes'],
                                   'rounding': pub['rounding'], 'block_joint': pub.get('block_joint', True),
                                   **{k: pub[k] for k in PUB_OPTIONAL if pub.get(k)},
                                   **({'supplement_sources': supp} if supp else {})}
            link_campus(rule['publication'], plan_of.get(a['entry']), a['university'], campuses)
            out.append(rule)
            audits.append({'id': rule['id'], 'university': rule['university'], 'program': rule['program'], 'source_file': a['source_file'],
                           'source_sha256': digest, 'pages': pub['pages'], 'scope': pub['scope'], 'notes': pub['notes']})
    return out


def build():
    entries = json.loads((WORK / 'inputs.json').read_text(encoding='utf-8'))
    published, coverage, audits = [], [], []
    plans = json.loads((OUT / 'admission-plans.json').read_text(encoding='utf-8'))['entries']
    plan_of, campuses = {p['id']: p for p in plans}, {}
    for p in plans:
        campuses[p['university']] = campuses.get(p['university'], 0) + 1
    # 2026-11-29 사용자 결정: Codex 규칙(강원 춘천·공주·부산)은 원문을 다시 대조한 audit 결과로 교체(한국사→사회, 공주 90학점 ×0.9)
    published += audited_release(entries, audits, plan_of, campuses)
    pub_ids = {r['id'] for r in published}
    for entry in entries:
        draft = json.loads((WORK / 'drafts' / (entry['entry'] + '.json')).read_text(encoding='utf-8'))
        for i, item in enumerate(draft['programs']):
            # 공개된 전형은 원문(+보충 자료) 대조가 끝난 것 → complete
            done = f"source-audit-2028-{entry['entry']}-{i}" in pub_ids
            coverage.append({'university': entry['university'], 'program': item['program'], 'admission_year': 2028,
                             'status': 'complete' if done else item['status'], 'missing': [] if done else item.get('missing', []),
                             'source': entry['files'][0]['source']})
    target = OUT / 'scoring-rules.json'
    existing = json.loads(target.read_text(encoding='utf-8'))['rules'] if target.exists() else []
    keep = [r for r in existing if not r['id'].startswith('source-audit-2028-')]
    write(target, {'format': 'jinhak-navi-scoring-rules', 'version': 1, 'generated_at': DATE + 'T00:00:00+09:00', 'rules': keep + published})
    write(OUT / 'scoring-coverage.json', {'format': 'jinhak-navi-scoring-coverage', 'version': 1, 'as_of': DATE, 'entries': coverage})
    write(ROOT / 'work/_data/scoring-rules/source-audit-2026-11-28.json', {
        'review_kind': 'source_formula_audit', 'reviewer': 'Claude(audit/ 대학별 대조+독립 검증)', 'human_approval_claimed': False, 'date': DATE,
        'rules': audits, 'unreviewed_drafts_promoted': False,
        'validation': 'app/tests/released-scoring.test.ts: independently specified expected scores and boundary cases'})
    print(f'Published {len(published)} source-audited rules; coverage records: {len(coverage)}')


if __name__ == '__main__':
    build()

"""2028 대입정보 119 (12.31 정정본) 대조. 대학 PDF 쪽수 기준, 조회 전용."""

# Pin both the exact allocation snapshot (including exceptions) and university PDF.
PINS = {
    'plan-0000014': ('83d633c13f494a189f1936c4530cb5267532973a81d73ff0b48375d61449e559', 'e97db0a997a844d69b842225968d27bf88355cfbdb17f6a87cdf5e3ba81c5a89'),
    'plan-0000033': ('b3ca16d883ea5716288bee85379a2dc65f68ad10ede1ec9f03fe6cb59761b342', '3b8387568ef0cd64db1aa160680783cfd8f8338d8332a91fefef3c5c00e413e2'),
    'plan-0000062': ('6220ea2724e4cc6af63b556d6e4630189628de8a9cf1efe390b1eaefcd2a56bd', 'ad1916e4bbd3200dd64cb69302712ebf46ff7ec6ccd0ebe93e21ebaeeaf9dcf0'),
    'plan-0000082': ('b65798e676c8079c551382bd60846b85f5b7f280da1ce8aec309bea36028c7c1', '3c9ded160ad82b6110d15812015a9e2fb9a30d416e50a42232ac092d2be6e140'),
    'plan-0000101': ('9d497cfe17f6925536016ac504c4b8a276c99c35afae129219f1b577dca1e445', 'e74883a60009ff060bc16b830c363b00e7c3555dd44196a4ecd1e6fe11770cd9'),
    'plan-0002726': ('6053489535410fe073d79598b4857629aa7912a4df7f85e46c254ad488013b08', '3c9ded160ad82b6110d15812015a9e2fb9a30d416e50a42232ac092d2be6e140'),
}
EXEMPT = '중국학과 빅데이터응용통계학과 메카트로닉스공학과 전자공학과 소프트웨어학과 정보통신공학과 사진학과 MEGA학부 AI수리학과'.split()
MARINE = '항해융합학부 기관시스템공학부 항해전공 기관전공 해사인공지능·보안학부'.split()
HUMAN = '해운경영학부 해사법학부 국제무역경제학부 국제관계학과 해양행정학과 해양영어영문학과 동아시아학과 인문사회자율전공학부'.split()
FOOD = '식품영양학과는 국어·수학·영어·탐구(상위 1과목) 중 2개 영역 등급 합 6 이내. 국어·수학·영어·사회/과학탐구·한국사 모두 응시.'
GYEONG = '국어·수학·영어·사탐/과탐(1과목) 중 1개 영역 5등급 이내'
PHARM = '국어·수학·영어·과탐 중 3개 영역 등급 합 5 이내'
NURSE = '국어·수학·영어·사탐/과탐(1과목) 중 2개 영역 등급 합 8 이내'
WISE = {'의예과': '3개 합 4', '한의예과': '3개 합 5', '간호학과': '2개 합 7'}
SEA = ['해사대학은 수학·영어·탐구 중 2개 합 9 이내(탐구 2과목 평균, 소수점 이하 절사)',
       '해양인문사회과학대학은 국어·영어·탐구 중 2개 합 9 이내(탐구 2과목 평균, 소수점 이하 절사)',
       '해양과학기술융합대학은 수학·영어·탐구 중 2개 합 9 이내(탐구 상위 1과목)']


def summaries(key):
    # Program -> university PDF pages and summary fields.
    if key == 'plan-0000014':
        return {'탐구': ([6], dict(method='1단계 교과 100%로 7~10배수 선발 → 2단계 1단계 성적 60% + 교과역량면접 40%', interview='있음. 2단계 교과역량면접 40%.')),
                '교과우수': ([12], dict(method='학생부교과 80% + 학업역량평가 20%', minimum=FOOD + ' 다른 모집단위는 원문 기준 확인.'))}
    if key == 'plan-0000062':
        return {'지역인재': ([7], dict(method='학생부교과 100%', minimum=f'일부 적용 · 기본 {GYEONG}. 약학과는 {PHARM}. 간호학과는 {NURSE}. 최저 제외 9개 모집단위는 {", ".join(EXEMPT)}.'))}
    if key == 'plan-0000101':
        return {name: ([14], dict(minimum=('일부 적용 · ' if name == '학업성적우수자' else '') +
                '국어·수학·영어·탐구 중 의예과 3개 합 4, 한의예과 3개 합 5, 간호학과 2개 합 7 이내. 탐구는 사회·과학 평균의 소수점 이하 절사.' +
                (' 나머지 모집단위는 최저 없음.' if name == '학업성적우수자' else ''))) for name in ['학업성적우수자', '참사람']}
    if key in ('plan-0000082', 'plan-0002726'):
        juk = key == 'plan-0000082'
        return {'지역균형선발': ([20], dict(interview='없음', method='교과 95% + 출결 5%' + ('. 단, 체육교육과는 교과 65% + 출결 5% + 실기 30%' if juk else ''),
                minimum=f'{"죽전" if juk else "천안"} · 국어·수학·영어·탐구(통합사회·통합과학 중 1과목) 중 2개 영역 등급 합 {6 if juk else 8} 이내'))}
    if key == 'plan-0000033':
        return {name: ([7, page], dict(interview='없음', method=method, minimum='. '.join(SEA) + '.')) for name, page, method in [
            ('아치해양인재Ⅰ(일반)', 13, '학생부교과 60% + 서류평가 40% (기본점수 제외 시 교과 48% + 서류 52%)'),
            ('아치해양인재Ⅱ(사배자)', 14, '서류평가 100%')]}
    return {}


def update_plan(entry, package_hash):
    key = entry['id']
    if key not in PINS:
        return
    for name, (pages, fields) in summaries(key).items():
        label = '학업성적우수자 (수시)' if name == '학업성적우수자' else name
        program, = (p for p in entry['programs'] if p['round'] == '수시' and p['name'] == label)
        doc, = (d for d in entry['documents'] if d['id'] == program['document_id'])
        if (package_hash, doc['sha256']) != PINS[key] or entry['year'] != 2028:
            raise ValueError(f'{key} 시행계획 변경, 다시 대조 필요')
        program.update(fields)
        program['pages'] = sorted(set(program['pages'] + pages))


def detail(key, unit, summary):
    if key == 'plan-0000062':
        if unit in EXEMPT:
            return 'not_required', '지역인재전형 수능최저 제외 모집단위입니다.'
        return 'required', {'약학과': PHARM, '간호학과': NURSE}.get(unit, GYEONG)
    if key == 'plan-0000101':
        if unit not in WISE:
            return 'not_required', '이 전형에서 의예과·한의예과·간호학과 외에는 최저를 적용하지 않습니다.'
        return 'required', f'국어·수학·영어·탐구 중 {WISE[unit]} 이내. 탐구는 사회·과학 평균의 소수점 이하를 버립니다.'
    if key == 'plan-0000033':
        return 'required', SEA[0 if unit in MARINE else 1 if unit in HUMAN else 2]
    if key == 'plan-0000014':
        return 'required', FOOD
    return 'required', summary


def add_references(payload, docs):
    key = payload['package_id']
    if key not in PINS:
        return 0
    package_hash, pdf_hash = PINS[key]
    if payload['source_sha256'] != package_hash or payload['admission_year'] != 2028:
        raise ValueError(f'{key} 모집단위 변경, 다시 대조 필요')
    doc, = (d for d in docs.values() if d['sha256'] == pdf_hash)
    added = 0
    for name, (pages, fields) in summaries(key).items():
        if 'minimum' not in fields:
            continue
        rows = [r for r in payload['rows'] if r['round'] == '수시' and r['program'] == name
                and (key != 'plan-0000014' or r['unit'] == '식품영양학과')]
        if not rows or max(pages) > doc['pages']:
            raise ValueError((key, name))
        groups = {}
        for row in rows:
            status, sentence = detail(key, row['unit'], fields['minimum'])
            if sentence not in groups:
                rid = f'{key}:adiga119:{row["program_id"]}:{len(groups)}'
                groups[sentence] = rid
                payload['rules'].append(dict(id=rid, source_pointer=f'2028 시행계획 PDF {pages[-1]}쪽 · {name}',
                    applicability=status, sentences=[sentence], evidence=dict(document_id=doc['id'], url=doc['url'],
                    sha256=pdf_hash, pages=pages, checked_at='2027-01-02')))
                added += 1
            if any(p['reason'] or p['evidence'] for p in row['pending']):
                raise ValueError(f'{key} 기존 보류 사유 확인 필요')
            row.update(scope_status='classified', rule_ids=[groups[sentence]], pending=[])
    return added

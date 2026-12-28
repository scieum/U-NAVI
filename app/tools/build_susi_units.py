"""수시 입결 학과 검색용 대학별 학과 목록(2026-12-28 사용자 요청): public/data/susi-results/units.json.

대학 파일 228개를 다 읽지 않고 학과 이름으로 대학을 찾게 해요. export_susi_results.py가 끝에 다시 만들어요.
"""
import hashlib
import json
from pathlib import Path
from import_admission_results import encode, write_atomic

APP = Path(__file__).resolve().parents[1]


def build(folder=APP/'public/data/susi-results'):
    index = json.loads((folder/'index.json').read_bytes())
    units = {}
    for entry in index['universities']:
        raw = (folder/entry['file']).read_bytes()
        if hashlib.sha256(raw).hexdigest() != entry['sha256']:
            raise ValueError(f'{entry["file"]}: SHA-256 mismatch; rerun export_susi_results.py')
        package = json.loads(raw)
        column = package['columns'].index('recruit_unit')
        # 앱이 ?gd=학과를 행의 recruit_unit과 그대로 맞춰 보니 이름을 다듬지 않아요
        units[entry['university']] = sorted({package['strings'][row[column]] for row in package['rows'] if package['strings'][row[column]].strip()})
    write_atomic(folder/'units.json', encode({'format': 'jinhak-navi-susi-units', 'version': 1,
                                              'source_sha256': index['source_sha256'], 'universities': units}))
    return units


if __name__ == '__main__': print(json.dumps({'units': sum(map(len, build().values()))}))

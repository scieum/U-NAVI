# 2027 학생부 반영 규칙 수집 지침 (2026-12-01, '2027 규칙 기준 추정')

2028 5등급 점수표가 아직 없는 교과전형(supplement/targets.json, 87개 항목)에 대해, **2027학년도 수시모집요강**(9등급 체계)의
학생부 교과 반영 방법을 모은다. 앱은 이것으로 '2027 규칙 기준 추정 교과 점수 범위'를 보여 준다(사용자 결정 2026-11-30).
2028 환산점수가 아니라 추정이라고 화면에 분명히 적는다. 그래도 **값은 원문에 있는 것만** 쓴다(NEVER-1: 추측 금지, 확신 없으면 hold).

## 입력
- 대상: `work/_data/scoring-rules/supplement/targets.json` `{entry, university, blocked_programs[], blocked_index[]}`
- 2028 초안·시행계획 원문(전형 이름·이전 이름 확인용): `work/_data/admission-plans/scoring-rules-work/drafts/<entry>.json`, `text/<entry>.txt`
- 이미 원문 대조한 2028 반영 범위(있으면 참고): `work/_data/scoring-rules/selection-audit/<entry>.json`
- 필드 의미: `work/_data/scoring-rules/AGENT_SPEC.md`

## 1. 찾기
- **공식 출처만**: 그 대학 입학처 도메인, `adiga.kr`(대학별 모집요강), `kcue.or.kr`. 블로그·입시업체 값은 쓰지 않는다.
- **2027학년도 수시모집요강**(2026년 봄 공개). 없으면 2027 시행계획(9등급 점수표가 있으면). 2026 이전 자료는 쓰지 않는다.
- 받기: `curl -L --ssl-no-revoke -o work/_data/admission-plans/scoring-rules-work/files/<entry>/y2027-<k>.pdf "<url>"`
  텍스트: `python -I -c` + `fitz`로 `.../text/<entry>-y2027-<k>.txt`에 `=== <파일> p.N ===` 형식. 표가 깨지면 Read 도구 `pages`로 쪽 이미지를 본다.
- sha256: `python -I -c "import hashlib,sys;print(hashlib.sha256(open(sys.argv[1],'rb').read()).hexdigest())" <파일>`

## 2. 전형 짝짓기
- blocked_programs(2028 이름)마다 2027 요강의 같은 전형을 찾는다(이름이 바뀌었으면 2028 시행계획의 '변경 전 전형명'·요강의 설명으로). 못 찾으면 hold.

## 3. 기록 — `work/_data/scoring-rules/rules2027/<entry>.json` (찾든 못 찾든 반드시)
```json
{ "entry": "plan-...", "university": "targets 그대로", "found": true, "queries": ["..."],
  "source": { "url": "...", "file": "work/_data/admission-plans/scoring-rules-work/files/<entry>/y2027-1.pdf", "sha256": "...", "title": "2027학년도 수시모집요강" },
  "programs": [ { "index": 0, "program": "2028 이름 그대로", "program2027": "요강의 전형 이름", "decision": "publish|hold",
      "rule": { "semesters": ["1-1","1-2","2-1","2-2","3-1"], "subject_groups": ["국어","수학","영어","사회","과학"],
                "selection": {"mode": "all|top_n_total|top_n_per_group", "n": 10}, "credit_weighted": true,
                "group_alias": {"한국사":"사회"}?, "buckets": [...]?,
                "rank_grade_points_9": {"1": 100, "2": 98, "...": 0, "9": 0},
                "grade_max_score": 1000, "base_score": 0 },
      "label": "학생에게 보일 한 줄(예: '국·영·수·사·과 상위 10과목 · 교과 1000점')",
      "pages": [12], "evidence": [ { "page": 12, "quote": "text 파일에 공백만 빼고 글자 그대로 있는 20~120자" } ],
      "reason": "대조한 내용, 엔진과 다른 점, 뺀 것(출결·비교과는 넣지 않음)" } ],
  "note": "못 찾았으면 어디까지 봤는지" }
```
- `rank_grade_points_9`: **1~9등급 모두** 원문 표 값. 등급별 점수표가 아니라 산식(예: 등급마다 −2점)이면 그 산식대로 1~9 값을 펼쳐 쓰고 근거를 evidence에.
- `grade_max_score`: 교과 만점(원문 단위 그대로), `base_score`: 기본점수(없으면 0). 비율만 있고 점수가 없으면 hold.
- 진로선택·성취도 반영 방식은 reason에만 적는다(앱 추정은 석차등급 과목만 써요).
- 평균등급을 먼저 낸 뒤 구간표로 점수를 주는 방식(평균등급 → 점수 표)이면 `"average_table": [{"max": 1.5, "points": 1000}, ...]`로 넣고 `rank_grade_points_9`는 생략.
- 계열마다 다르면 가장 많은 모집단위(인문·자연 공통 등) 기준 하나만 publish하고 예외를 reason·label에 적거나 hold.

## 하지 말 것
- `app/`, `docs/`, `rules/`, `scripts/`, `.claude/`, `audit/`, `drafts/` 쓰기 금지. git 커밋 금지.
- 5등급 표 추정·변환, 다른 대학 표 빌려 쓰기, 2026 이전 자료 금지. 로그인 필요한 페이지 금지.
- 다른 에이전트가 같은 폴더에서 다른 entry를 맡는다 — 남의 파일 건드리지 않기.

## 끝나면 보고
entry마다 한 줄 `<entry> <대학> found/not_found · publish N / hold M · 출처`, 다 쓴 뒤 자기 파일 quote가 text에 있는지 python으로 확인한 결과.

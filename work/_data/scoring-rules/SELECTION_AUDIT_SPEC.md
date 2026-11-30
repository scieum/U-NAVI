# 반영 범위 원문 대조 지침 (2026-11-30, '대학 방식 참고 등급')

2028 시행계획에 **5등급 점수표가 없어** 환산 점수는 못 내지만, **반영 학기·교과·과목 선택(상위 N과목 등)** 은 원문에 있는 전형 324개(68개 항목).
사용자 결정(11-30): 이 범위대로 학생 과목을 골라 5등급 평균을 낸 뒤 9등급 참고 범위로 바꿔 지난 입결과 같은 축에 보여 준다.
**대학 환산 점수가 아니다.** 그래도 고르는 범위가 틀리면 학생이 잘못 읽으니, AI 초안을 원문과 다시 대조해 맞는 것만 공개한다(NEVER-1). 확신 없으면 hold.

## 입력
- 대상: `work/_data/scoring-rules/selection-audit/targets.json` 의 `{entry, university, index[], programs[]}` (index = 초안 programs 배열 위치)
- 초안: `work/_data/admission-plans/scoring-rules-work/drafts/<entry>.json` (rule.semesters/subject_groups/selection/credit_weighted, evidence)
- 원문 텍스트: `work/_data/admission-plans/scoring-rules-work/text/<entry>.txt` (쪽 표시 `=== <파일> p.N ===`). 표가 깨지면 `inputs.json`의 files[].path PDF를 Read `pages`로 본다.
- 필드 의미: `work/_data/scoring-rules/AGENT_SPEC.md` 의 semesters·subject_groups·selection·credit_weighted 설명

## 대조할 것 (전형마다)
1. **semesters** 반영 학기(수시는 보통 1-1~3-1). 학년별 비율이 있으면 `year_weights`도.
2. **subject_groups** 반영 교과(앱 교과명: 국어, 수학, 영어, 사회, 과학, 한국사, 기술·가정, 제2외국어, 한문, 정보, 교양, 체육, 예술). 2022 개정 교육과정에서 한국사는 사회 교과(군) → '사회(역사/도덕 포함)' 또는 한국사를 사회로 묶는 원문이면 `group_alias: {"한국사":"사회"}`.
3. **selection** `{"mode":"all"}` / `{"mode":"top_n_total","n":N}` / `{"mode":"top_n_per_group","n":N}`. 묶음별 상위 N(예: 국·수·영 중 5과목 + 사·과 중 5과목)은 `{"mode":"all"}` 대신 `buckets: [{"name":"국수영","groups":["국어","수학","영어"],"n":5}, ...]`. 교과 K개 중 상위 교과는 `top_groups: {"k":K, "per_group": "all"|N}`. 이 셋으로 표현 안 되면 hold.
4. **credit_weighted** 이수단위(학점) 가중 평균인지.
5. 석차등급이 없는 과목(진로·융합선택)은 등급 평균에 안 들어간다(앱 공통). 원문이 성취도만으로 반영하는 전형이면 hold('성취도 전형').
6. 계열·모집단위마다 반영 교과가 다르면 `tracks: [{"name", "units":[...], "subject_groups":[...]}]`, 모르면 hold.

## 출력 — `work/_data/scoring-rules/selection-audit/<entry>.json` (항목마다 반드시)
```json
{ "entry": "plan-...", "university": "targets 그대로",
  "programs": [ { "index": 0, "program": "초안 이름 그대로", "decision": "publish|hold",
    "profile": { "semesters": [...], "subject_groups": [...], "selection": {...}, "credit_weighted": true,
                 "year_weights": {...}?, "group_alias": {...}?, "buckets": [...]?, "top_groups": {...}?, "tracks": [...]? },
    "label": "학생에게 보일 반영 범위 한 줄(예: '국·영·수·사·과 상위 15과목', '국·영·수·사·과 전 과목')",
    "pages": [8, 9],
    "evidence": [ { "page": 8, "quote": "text 파일에 글자 그대로 있는 20~120자" } ],
    "reason": "무엇을 어디서 대조했고 초안에서 고친 것(한국어, 짧게). hold면 이유" } ] }
```
- `evidence.quote` 는 text 파일에 **공백만 빼고 글자 그대로** 있어야 한다(빌드가 대조해서 없으면 공개 안 함). 반영 학기·교과·선택 방식 각각 근거 1개 이상.
- 초안이 틀렸으면 고쳐서 publish(이유를 reason에). 원문이 '추후 모집요강'·모호·여러 해석이면 hold.
- 같은 문장을 여러 전형이 공유해도 된다(원문이 공통 적용이라고 말하는 근거를 evidence에).

## 하지 말 것
- `app/`, `docs/`, `rules/`, `scripts/`, `.claude/`, `audit/`, `drafts/` 쓰기 금지. git 커밋 금지. 웹 검색 불필요(로컬 원문만).
- 점수·배점·등급 환산값을 만들지 않는다(이 작업은 범위만).
- 다른 에이전트가 같은 폴더에서 다른 entry를 맡는다 — 남의 파일 건드리지 않기.

## 끝나면 보고
entry마다 한 줄 `<entry> <대학> publish N / hold M (hold 이유 요약)`, 마지막에 초안과 달라 고친 것 목록.

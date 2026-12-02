# 석차등급·성취도 반영점 전수조사 지침 (2026-12-02)

2028학년도 수시 **교과전형**에서 대학이 학생부 과목을 어떻게 점수로 바꾸는지를 대학마다 정리한다.
특히 **석차등급(5등급)과 성취도(A~E)를 어떻게 쓰는지**(석차만 / 성취도 따로 / 섞어서 / 동국대식 조합표 / 가산점)를 원문 그대로 옮긴다.
값은 원문에 있는 것만 쓴다(NEVER-1). 확신이 없으면 비워 두고 note에 적는다.

## 입력
- 항목 목록: `work/_data/admission-plans/scoring-rules-work/inputs.json` (entry, university, programs[{name,pages}], files[{path}], text)
- 원문 텍스트: inputs의 `text` 파일(쪽마다 `=== <파일> p.N ===`). Grep: `석차등급`, `성취도`, `등급별`, `환산`, `영역`, `매트릭스`, `A B C`, `진로선택`, `가산`.
- 표가 깨졌으면 `files[].path` PDF를 Read 도구 `pages`로 쪽 이미지를 본다.
- 이미 만든 초안(참고만, 그대로 믿지 말 것): `.../scoring-rules-work/drafts/<entry>.json`

## 출력 — `work/_data/scoring-rules/achievement-matrix/<entry>.json` (찾든 못 찾든 반드시)
```json
{ "entry": "plan-...", "university": "inputs 그대로",
  "schemes": [ {
     "programs": ["이 방식을 쓰는 교과전형 이름(inputs 그대로)"],
     "type": "rank_only | achievement_separate | blend | matrix | achievement_bonus | qualitative | not_published",
     "rank_points": {"1": 100, "2": 96, "3": 90, "4": 80, "5": 0},
     "achievement_points": {"A": 100, "B": 90, "C": 80, "D": null, "E": null},
     "blend": "blend일 때 섞는 식 원문 요약(예: 석차 80% + 성취도 20%) / 아니면 null",
     "matrix": { "cell": "영역 | 환산등급 | 점수",
                 "rows": ["1","2","3","4","5"], "cols": ["A","B","C","D","E"],
                 "cells": [[1,1,2,null,null], ...],
                 "points": {"1": 10, "2": 9, "...": 0} },
     "no_rank_subjects": "exclude | achievement_convert | bonus | unknown",
     "no_rank_detail": "진로선택 등 석차 없는 과목 처리(원문 요약, 점수 있으면 값까지)",
     "subjects": "반영 교과·과목 수 한 줄(예: 국·수·영·사·과 상위 10과목)",
     "summary": "학생에게 보일 한 줄 요약(쉬운 말)",
     "pages": [36, 37],
     "evidence": [ {"page": 37, "quote": "text 파일에 공백만 빼고 글자 그대로 있는 20~120자"},
                   {"page": 37, "quote": "표 머리글", "from_image": true} ] } ],
  "note": "못 찾은 것·애매한 것·졸업생 별도 기준 등" }
```
### type 정하는 법
- `rank_only`: 석차등급 점수만 쓰고 성취도는 반영 안 함(석차 없는 과목 제외 포함)
- `achievement_separate`: 석차등급 과목은 석차 점수, 석차 없는 과목(진로선택 등)은 성취도 점수로 따로 반영
- `blend`: 같은 과목에 석차 점수와 성취도 점수를 비율로 섞거나 큰 값을 씀
- `matrix`: 석차등급×성취도 **조합**으로 영역/환산등급/점수를 정하는 2차원 표(동국대식). cells는 행=석차등급 1~5, 열=성취도 A~E, 원문에 없는 칸은 null. 칸 값이 영역·환산등급이면 `points`에 그 영역/등급의 점수를 원문대로.
- `achievement_bonus`: 성취도는 가산점으로만
- `qualitative`: 교과를 점수로 환산하지 않음(정성평가 등)
- `not_published`: 2028 시행계획에 등급·성취도 점수가 아직 없음(모집요강 공개 예정 등). 알 수 있는 것(반영 교과 등)만 쓰고 점수 칸은 null.
- 한 대학 안에서 전형마다 방식이 다르면 scheme을 나눈다. 같으면 programs에 묶는다.
- 졸업생(2027 이전 졸업, 9등급) 기준은 쓰지 않는다. 2028 졸업예정자(5등급) 기준만. 졸업생 별도 기준이 있으면 note에 한 줄.

## 하지 말 것
- `app/`, `docs/`, `rules/`, `scripts/`, `.claude/`, `drafts/` 쓰기 금지. git 금지. 남의 entry 파일 건드리지 않기.
- 다른 대학 표 빌려 쓰기, 9등급표를 5등급으로 바꾸기, 추측 금지. 인터넷 검색 금지(원문 파일만).

## 끝나면
자기 파일 전부에 대해 quote가 text에 공백 빼고 들어 있는지 python으로 확인하고(from_image 제외), 고친 뒤
`<entry> <대학> · scheme N개 · type들` 한 줄씩 보고.

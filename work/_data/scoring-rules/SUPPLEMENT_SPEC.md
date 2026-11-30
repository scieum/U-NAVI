# 5등급 점수표 웹 보충 지침 (2026-11-30)

2028 시행계획(대교협 제출본)에 **5등급 석차등급별 점수표가 없어** partial로 남은 교과전형 453개(87개 항목)를,
대학이 따로 낸 공식 자료(입학처 2028 학생부 반영방법 안내·대입전형 예고·상세 시행계획·환산 계산기 안내 등)에서 찾아 채운다.
사용자 결정: 찾은 값은 원문 인용 대조 후 'AI 원문 대조 · 관리자 승인 전'으로 공개(NEVER-1: 추측 금지, 원문에 있는 값만).

## 입력
- `work/_data/scoring-rules/supplement/targets.json` — 항목 `{entry, university, campus, source, blocked_programs[], has_audit}`
- 기존 초안: `work/_data/admission-plans/scoring-rules-work/drafts/<entry>.json` (점수표 외 값과 evidence)
- 시행계획 원문: `work/_data/admission-plans/scoring-rules-work/text/<entry>*.txt`, PDF는 `files/<entry>/`
- 필드 의미·엔진 모델: `work/_data/scoring-rules/AGENT_SPEC.md`, 엔진 `app/src/engine/scoring.ts`(`advanced` 추가 규칙 포함)
- 공개 기록 예시(이미 공개된 것): `work/_data/scoring-rules/audit/plan-0000003.json` 등 91개

## 1. 찾기 (항목마다)
- **공식 출처만**: 그 대학 도메인(`*.ac.kr` 등 입학처), `adiga.kr`, 대교협(`kcue.or.kr`). 블로그·입시업체·커뮤니티 표는 단서로만 쓰고 값은 반드시 공식 원문에서 확인.
- **2028학년도(고1 2025년 입학, 5등급제)** 자료여야 한다. 2027 이전 9등급 표는 쓰지 않는다. 5등급 '환산등급'을 9등급으로 바꿔 쓰는 방식이면 그 표 그대로 기록(엔진 표현 가능 여부는 2에서 판단).
- 검색어 예: `<대학> 2028 학생부 반영방법 5등급`, `<대학> 2028학년도 대입전형 시행계획 등급별 환산점수`, `<대학> 입학처 2028 석차등급 점수`, `<대학> 2028 성취도 환산`. 대학 입학처 공지 게시판·자료실을 직접 열어 보기.
- 찾으면 원본을 받아 둔다: `curl -L -o work/_data/admission-plans/scoring-rules-work/files/<entry>/supp-<k>.<pdf|html> "<url>"` (이 폴더는 gitignore). PDF 텍스트는 `python -I -c` + `fitz`(PyMuPDF)로 `.../text/<entry>-supp-<k>.txt`에 `=== <파일> p.N ===` 형식으로 뽑는다. 표가 깨지면 Read 도구 `pages`로 쪽 이미지를 본다.
- 파일 sha256을 기록한다(`python -I -c "import hashlib,sys;print(hashlib.sha256(open(sys.argv[1],'rb').read()).hexdigest())" <파일>`).

## 2. 기록 — `work/_data/scoring-rules/supplement/<entry>.json` (찾든 못 찾든 반드시)
```json
{
  "entry": "plan-...", "university": "targets 그대로", "found": true,
  "queries": ["실제로 쓴 검색어"],
  "sources": [{"url": "...", "file": "work/_data/admission-plans/scoring-rules-work/files/<entry>/supp-1.pdf", "sha256": "...", "title": "문서 제목", "published": "YYYY-MM-DD 또는 ''"}],
  "tables": [{"programs": ["적용되는 blocked_programs 이름"], "rank_grade_points": {"1":..,"5":..}, "achievement_points": {"A":..} ,
              "evidence": [{"file": "...", "page": 3, "quote": "원문 그대로 20~120자", "from_image": false}]}],
  "filled": {"필드": {"value": ..., "evidence": [...]}},
  "note": "못 찾았으면 어디까지 봤는지(예: 입학처 자료실 2028 자료 없음, 2027 9등급표만 있음)"
}
```
`filled`: 같은 자료로 초안의 다른 missing 값(배점·기본점수·출결 등)도 확인되면 적는다.

## 3. 공개 판단 — `work/_data/scoring-rules/audit/<entry>.json`
점수표를 찾았고 초안의 **필수 필드가 모두 원문으로 확인**되면(필수: semesters, subject_groups, selection, credit_weighted, rank_grade_points, grade_max_score, max_score, no_rank_subject_policy) 공개 기록을 쓴다. 형식은 기존 audit 파일과 같다:
- 최상위 `entry, university, source_file`(시행계획 PDF 경로 — 초안 evidence의 file) + **`supplement_files`: `[{"file", "url", "sha256", "pages"}]`**
- `programs[]`: `{index, program, decision: "publish"|"hold", reason, rule, publication, cases}`
  - `index` = 초안 `programs` 배열에서의 위치(0부터). `program` = 초안 이름 그대로.
  - `reason`: 원문 어느 쪽에서 무엇을 대조했는지, 엔진과 다른 점, 뺀 것.
  - `publication`: `pages`(시행계획 쪽), `scope`(`student_record` 교과+출결 전부 / `grade_component` 교과만), `applicant`, `notes`(학생에게 보일 한국어 문장 2~5개, '-해요'체), `rounding`(`official`|`display_only`), `block_joint`(공동교육과정 규정 없으면 true). 필요하면 `require_department`, `excluded_departments`.
  - `cases`: **3개 이상** 손계산 케이스 `{label, grades:[{id, subject_group, type, semester, credits, rank_grade, achievement, is_joint}], attendance: "clean"|"none", department?, expected_total, expected_max, working}`. 기대값은 원문 표로 직접 계산(엔진 출력 베끼기 금지). 최고점·최저점·섞인 경우 포함.
- 이미 audit 파일이 있으면(`has_audit: true`) **기존 programs는 건드리지 말고** 새 index만 추가, `supplement_files`만 덧붙인다.
- 원문이 모호하거나 엔진으로 표현 안 되면 `decision: "hold"`와 이유(공개 안 됨). 확신이 없으면 hold.

## 하지 말 것
- `app/`, `docs/`, `rules/`, `scripts/`, `.claude/` 쓰기 금지. `app/public/data`는 오케스트레이터가 빌드로 만든다.
- 9등급 표를 5등급으로 추정 변환, 비율만 보고 점수 만들기, 다른 대학·연도 표 빌려 쓰기 금지.
- 합격 가능성 표현 금지(NEVER-2).
- 로그인·결제가 필요한 페이지 접근 금지.

## 끝나면 보고
항목마다 한 줄: `<entry> <대학> found/not_found · publish N / hold M · 출처 URL`.

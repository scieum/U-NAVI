# 02-spec — 석차·성취도 반영점 (achievement-points)

> 근거: work/achievement-points/01-research.md(P1~P4, P7 · P5 · P6은 범위 밖), work/_pending/achievement/brief.md(데이터 · 흐름 · 방식 이름 · 표 규칙 · 샘플 값), docs/design.md(App Shell · filter-chip · data-table · data-status-badge · empty-state · bottom-sheet), docs/story-service.md NEVER-1 · NEVER-2
> 대상 화면은 rules/design-rules.json의 requires_trace_accordion, requires_disclaimer_note 어디에도 없다. 그래도 brief가 정한 고지가 있으므로 `disclaimer-note`를 넣는다. 계산이 없는 화면이라 `trace-accordion`은 넣지 않는다.
> 대학명은 모두 가상이다(가람대학교 · 솔빛대학교 · 너울대학교 · 다온대학교, brief 샘플 표 그대로).
> 같은 데이터를 쓰는 화면: 대학별 환산의 "대학별 반영점" 보기(관심 대학만), 전형 상세의 "석차등급·성취도 반영" 섹션(그 전형 하나). 이 화면은 공개 파일의 **모든** 검수 완료 항목을 찾아보는 목록이고, 카드 본문 · 고지 · 빈 상태 문구는 "대학별 반영점" 카드와 똑같이 쓴다.

## 0. 범위 결정과 메뉴 위치

| # | 결정 | 내용 |
|---|---|---|
| D1 | 비교 표 없음 | S1 P5(대학 여러 곳 비교 표) · P6(비교 빈 칸) · "비교에 담기"는 brief에 없는 동작이라 넣지 않는다. 전형끼리 비교는 전형 비교 화면이 맡는다 |
| D2 | 필터 초기화 | 검색 · 방식 필터 결과 0건 빈 상태의 버튼 하나로만 둔다. 목록 위 상시 "초기화" 버튼은 없다 |
| D3 | 메뉴 위치 | 학생 대분류 "대학 찾기"의 소분류 맨 끝(전형 비교 다음)에 "석차·성취도 반영점"을 둔다. 대학마다 다른 공개 규칙을 찾아보는 화면이라 전형계획 · 전형 비교와 같은 묶음이 맞다. **확인 결과: design.md 네비 규칙(대학 찾기 소분류 10개 목록)에 이 메뉴가 아직 없다.** 2단계 네비(대분류-소분류) 구조 · sub-nav · sidebar-item 규칙에는 맞지만, 목록 추가와 고유 아이콘 지정은 design.md 수정이 필요하다(9장 1번). 시안은 제안 아이콘 icon/grid-3x3으로 그린다(대학 찾기 icon/search, 계열표 · 수시 전략 icon/layout-grid, 학과별 구간 icon/layers, 계열 모아보기 icon/folder와 겹치지 않음) |
| D4 | 모바일 방식 고르기 | S1 P1은 모바일도 칩 8개 가로 스크롤이었지만, 방식 이름이 길어(최대 "석차등급 + 성취도 섞어 반영") 390 폭에 2개 남짓만 보인다. design.md "모바일 목록 위 컨트롤은 검색 1줄 + filter-chip 1줄, 상세 조건은 칩을 누르면 bottom-sheet" 규칙에 따라 모바일은 칩 하나 "방식 · 전체 ⌄" → `bottom-sheet` 단일 선택 목록으로 바꾼다. PC는 P1 그대로 칩 8개 한 줄 |
| D5 | 정렬 | brief에 정렬 동작이 없으므로 정렬 컨트롤은 두지 않는다. 목록은 대학 이름 가나다순 고정(가람 → 너울 → 다온 → 솔빛), 같은 대학 안에서는 전형 이름 가나다순 |
| D6 | 카드 누름 | 카드에 상세 화면이 없다. 누를 수 있는 곳은 카드 안 "원문 p.N ↗"(새 창)뿐이다 |

## 1. 화면 목적과 데이터

- 목적: 대학마다 석차등급(1~5)과 성취도(A~E)를 몇 점으로 바꾸는지, 석차 없는 과목은 어떻게 다루는지 시행계획 원문 그대로 찾아보게 한다.
- 데이터: 학생 화면은 공개 파일 data/achievement-rules.json만 읽는다(관리자 2명 대조 = 검수 완료 항목만 들어 있음). 파일이 없으면 빈 목록이다(brief 흐름 4).
- NEVER-1: 검수 전 항목은 이 화면에 나오지 않는다. "준비 중" 배지 · 임시 점수 · 자리 표시 숫자도 두지 않는다(univ-score처럼 준비 중 카드를 남기지 않음, S1 "가져오지 않는 것").
- NEVER-2: 점수표는 원문 숫자를 옮길 뿐 이 화면에서 내 점수를 계산하거나 대학끼리 견주지 않는다. 순위 · 추천 · 강조 열 · 판정 색 없음. 허용 문장은 "가장 높은 점수예요" 수준까지.

### 방식 이름 (화면 문구, brief 고정)

| type | 이름 |
|---|---|
| rank_only | 석차등급만 반영 |
| achievement_separate | 성취도 따로 반영 |
| blend | 석차등급 + 성취도 섞어 반영 |
| matrix | 석차등급 × 성취도 조합표 |
| achievement_bonus | 성취도 가산점 |
| qualitative | 정성 평가 |
| not_published | 점수표 미공개 |

### 예시 데이터 (모든 프레임 공통, brief 샘플 그대로)

| 대학 | 전형 | 방식 | 점수표 | 석차 없는 과목 | 원문 |
|---|---|---|---|---|---|
| 가람대학교 | 학생부교과(지역균형) | 석차등급 × 성취도 조합표 | 5×5: 1행 100 100 98 96 94 / 2행 98 96 94 92 90 / 3행 94 92 90 88 85 / 4행 88 86 84 80 76 / 5행 80 78 75 72 70 | 진로선택은 성취도 A 100 · B 95 · C 90으로 바꿔 넣어요 | p.15 |
| 너울대학교 | 교과우수자 | 석차등급만 반영 | 석차 1~5: 10 9.6 9 8 6 | 반영하지 않아요 | p.22 |
| 다온대학교 | 교과추천 | 성취도 따로 반영 | 석차 1~5: 100 97 93 85 70 / 성취도 A~C: 100 90 80 | 진로선택 상위 3과목 성취도를 따로 더해요 | p.11 |
| 솔빛대학교 | 학생부교과 | 석차등급 + 성취도 섞어 반영 | 석차 1~5: 100 96 90 80 60 / 성취도 A~E: 100 95 85 70 50 / 섞는 비율 "석차등급 점수 80% + 성취도 점수 20%" | (brief에 없음 → 줄을 두지 않음) | p.8 |

- 승인 정보(brief): 관리자 김하나 · 관리자 이두리, 2026-11-24. 카드에는 따로 적지 않고 `disclaimer-note` 문장("관리자 2명이 대조한 표예요")으로 알린다(대학별 반영점 카드와 같음).
- 숫자는 원문 그대로 쓴다(9.6은 9.6, 1,000은 1,000). 반올림 · 단위 붙이기 · 만점 환산을 하지 않는다.
- 샘플에 없는 방식(성취도 가산점 · 정성 평가 · 점수표 미공개)은 칩 · 시트 선택지에는 있지만 결과는 0건이다(390-filter-empty).

## 2. 반영점 카드 (모바일 · PC 공통, 대학별 반영점 카드와 같은 모양)

흰 카드(Page 위 Elevation 2, 선 없음, 모서리 0), 패딩 모바일 16 · PC 24, 안쪽 세로 간격 12. 일반 레이어 "point-card / 가람대학교"(9장 3번).

1. 머리 줄: 왼쪽 `univ-monogram` 40(모서리 0, canvas-soft + 잉크 첫 글자 "가") → 오른쪽 대학명(heading-3) / 아래 전형 이름(body-sm, text-muted). 하트 · 판정 배지 · 펼침 화살표 없음.
2. 방식 `data-status-badge`: 방식 이름(흑백, canvas-soft 채움 + text-muted 글자, 흰 카드 안이라 canvas-soft 그대로). 카드마다 하나.
3. 점수표(방식에 따라):
   - 석차등급만 반영: 캡션 "석차등급 점수"(caption, text-muted) → `data-table` 2행 × 5열(머리 행 1 · 2 · 3 · 4 · 5 canvas-soft + table-head, 값 행 table 고정폭)
   - 성취도 따로 반영: 위 석차 표 → 간격 12 → 캡션 "성취도 점수" → `data-table` 2행 × 성취도 칸 수(다온은 A · B · C 3열, 원문에 있는 칸만)
   - 섞어 반영: 석차 표 → 성취도 표(A~E) 두 개. 섞는 비율은 아래 4번 라벨-값 줄
   - 조합표: 캡션 "석차등급 × 성취도 점수 · 행은 석차등급, 열은 성취도" → `data-table` 6행 × 6열(머리 행 A~E, 머리 열 1~5, 머리 칸 canvas-soft, 모서리 칸 비움). 가장 높은 점수 칸만 SemiBold 600(가람은 1행 A · 1행 B의 100 두 칸), 표 아래 caption "굵은 칸이 이 표에서 가장 높은 점수예요." 히트맵 색 · Route Blue 없음. 칸에 영역 · 환산등급 이름이 들어가는 조합표는 칸에 이름을 쓰고 표 아래 캡션 "영역별 점수" + 한 줄 `data-table`(샘플에는 없음)
   - 성취도 가산점: 캡션 "성취도 가산점" + 성취도 표 한 줄(샘플에는 없음)
   - 정성 평가 · 점수표 미공개: 표 자리에 body-sm 한 줄 "원문에 점수표가 없어요."(샘플에는 없음)
   - 표 공통: 칸 구분 1px hairline, 행 높이 36, 셀 패딩 모바일 8 · 12 / PC 12 · 16, 숫자 고정폭. 정렬은 design.md data-table 규칙(숫자 오른쪽 정렬)을 따르되, 이미 구현된 대학별 반영점 카드의 표와 다르면 그 카드를 따르고 보고한다(9장 5번). 카드 폭 안에 다 들어가야 하고 표 안 가로 스크롤은 없다(390 카드 안쪽 폭 326 = 머리 열 46 + 칸 56 × 5).
4. 라벨-값 줄(위 1px hairline-soft, 줄마다 라벨 caption text-muted → 값 body-sm 잉크, 값이 길면 줄바꿈):
   - "석차 없는 과목" → 예: "진로선택은 성취도 A 100 · B 95 · C 90으로 바꿔 넣어요"
   - 섞어 반영만: "섞는 비율" → "석차등급 점수 80% + 성취도 점수 20%"
   - 값이 없는 줄은 두지 않는다(솔빛은 "섞는 비율" 한 줄만).
5. `button-pill-soft` "원문 p.15 ↗"(카드 안이라 canvas-soft 채움, 높이 모바일 44 · PC 40). 누르면 시행계획 원문 새 창(프레임 없음).

## 3. 모바일 390 × 844 (프레임 achievement-points/390)

위에서 아래로. 바탕 Page(canvas-soft), 좌우 패딩 16.

1. `app-bar` 56 (y 0~56): 가운데 "석차·성취도 반영점"(heading-4). 소분류 화면이라 뒤로가기 · `brand-logo` · 오른쪽 동작 없음.
2. `sub-nav` 44 (y 56~100): 전형계획 · 대학 지도 · 수시 입결 · 전국 배치표 · 학과별 구간 · 계열 모아보기 · 될각 · 최저로 찾기 · 지원 자격 확인표 · 전형 비교 · **석차·성취도 반영점**. 맨 끝 탭 선택(잉크 SemiBold + 아래 2px Route Blue). 가로 스크롤을 끝까지 밀어 왼쪽 "지원 자격 확인표"가 잘려 보이게 한다.
3. 검색 (y 112~156): `text-input` on=page(canvas 채움) size md 44, 왼쪽 icon/search 16, 안내 문구 "대학 이름 · 전형 이름으로 찾기"(text-faint). 입력하면 오른쪽 지우기 ✕(누르는 영역 44).
4. 방식 칩 줄 (y 164~208): `filter-chip` 하나 "방식 · 전체 ⌄"(off 모양 = 전체일 때, 누르는 영역 44). 누르면 `bottom-sheet`(390-filter-sheet). 다른 방식을 고르면 칩이 on 모양 + 글자가 고른 이름으로 바뀐다(D4).
5. 결과 수 줄 (y 216~234): "원문 대조를 마친 항목 4개"(caption, text-muted, 숫자 고정폭).
6. 카드 목록 (y 242부터, 카드 간격 8): 2장의 반영점 카드, 순서 가람 → 너울 → 다온 → 솔빛. 첫 화면에는 가람 카드(조합표, 약 242~711)가 다 보이고 너울 카드 머리가 탭바 뒤로 잘린다.
7. `disclaimer-note`(목록 맨 끝, 스크롤 아래 — 390-bottom에서 보임): "ⓘ 2028 시행계획 원문을 관리자 2명이 대조한 표예요. 모집요강이 나오면 바뀔 수 있어요."
8. `tab-bar-pill` (y 764~828): 대학 찾기 선택.

## 4. PC 1440 × 900 (프레임 achievement-points/1440)

바탕 Page(canvas-soft). 본문 x 280~1408(폭 1128).

1. `sidebar` 248: 맨 위 `brand-logo` 폭 124 → `sidebar-group` 4개(홈 › · 성적 › · 대학 찾기 ▾ · 수시 전략 ›). 대학 찾기 아래 `sidebar-item` 11개(들여쓰기 16), 맨 끝 "석차·성취도 반영점"(icon/grid-3x3 제안) 선택 = accent-soft 채움 + 왼쪽 3px Route Blue 막대 + 잉크 글자. 맨 아래 caption "데이터 기준일 2026-11-18" + `button-pill-soft` "백업"(univ-score와 같은 셸).
2. `page-header` (위 여백 32, 아래 24): 경로 "대학 찾기 › 석차·성취도 반영점"(caption, text-muted) → "석차·성취도 반영점"(heading-1) → 리드 "대학마다 석차등급과 성취도를 몇 점으로 바꾸는지 원문 그대로 모았어요"(body-lg). 오른쪽 끝 `data-status-badge` "시행계획 기준"(Page 위라 canvas 채움) · `mode-switch`(학생) · 잠금 아이콘. 주요 버튼 없음.
3. 검색 (y 142~182): `text-input` on=page size sm 40, 폭 360, 안내 문구 · 아이콘은 모바일과 같다.
4. 방식 칩 줄 (y 194~234): `filter-chip` 8개 한 줄, 높이 40, 사이 8: 전체(on) · 석차등급만 반영 · 성취도 따로 반영 · 석차등급 + 성취도 섞어 반영 · 석차등급 × 성취도 조합표 · 성취도 가산점 · 정성 평가 · 점수표 미공개. 하나만 고르는 단일 선택(전체 포함). on = accent-soft + 1px Route Blue 테두리 + 잉크 글자, off = Page 위라 canvas 채움.
5. 결과 수 줄 (y 250~268): "원문 대조를 마친 항목 4개"(body-sm, text-muted, 숫자 고정폭 SemiBold).
6. 카드 2열 그리드 (y 280부터, 열 폭 552, 열 사이 24, 행 사이 16, 행마다 위 정렬): 1행 가람(조합표) · 너울, 2행 다온 · 솔빛. 카드 모양은 2장, PC 패딩 24. 2행은 프레임 아래로 잘린다.
7. `disclaimer-note`(그리드 아래 본문 폭 전체, 1440-bottom에서 보임): 모바일과 같은 문장.
- 오른쪽 보조 패널 없음(상세가 없는 목록 화면).

## 5. 빈 상태 · 예외

- 공개 파일 없음(또는 항목 0개): 칩 · 결과 수 줄 자리에 `empty-state` — 흑백 선 아이콘, heading-4 "원문 대조를 마친 대학이 아직 없어요", body-sm "관리자가 시행계획 원문과 대조하면 여기에 보여요." 학생이 할 동작이 없어서 버튼을 두지 않는다(대학별 반영점 빈 상태와 같음, 9장 4번). 검색 · 칩은 숨긴다(찾을 대상이 없음). 고지는 그대로.
- 검색 · 방식 결과 0건: 검색어 · 칩 상태를 그대로 남긴 채 목록 자리에 `empty-state` — 흑백 선 아이콘, heading-4 "'한빛'에 맞는 대학이 없어요"(방식만 걸렸으면 "'정성 평가'에 맞는 대학이 없어요"), body-sm "다른 이름이나 방식으로 찾아보세요", `button-primary` "필터 초기화"(D2, 검색어 지우기 + 방식 전체로). 결과 수 줄은 "원문 대조를 마친 항목 0개".
- 검수 전 항목 · 반려 항목은 공개 파일에 없으므로 어떤 상태에서도 나오지 않는다(NEVER-1).

## 6. 상태 프레임 (03-draft.json states에만 적고 frames에는 넣지 않는다)

이름 = achievement-points/<폭>-<상태>, 크기 390×844 또는 1440×900. 셸(모바일 `app-bar` + `sub-nav` + `tab-bar-pill` / PC `sidebar` + `page-header`)과 예시 데이터는 기본 프레임과 같고 다른 곳만 적는다. 그림자는 `bottom-sheet`에만, 뒤는 scrim. 모바일 9장 + PC 6장 = **15장**.

| 프레임 | 무엇을 보여 주나 |
|---|---|
| achievement-points/390-loading | 검색 · 칩 줄은 그대로, 결과 수 줄 · 카드 자리에 한 줄 "공개된 반영점 파일을 읽고 있어요."(body-sm, text-muted). 스켈레톤 · 아이콘 없음 |
| achievement-points/1440-loading | 같은 한 줄을 결과 수 줄 자리에. 그리드 없음 |
| achievement-points/390-no-file | 5장 "공개 파일 없음" `empty-state`(버튼 없음). 검색 · 칩 · 결과 수 줄 없음, 아래 `disclaimer-note` |
| achievement-points/1440-no-file | 검색 · 칩 줄 자리부터 같은 `empty-state`를 흰 카드 안 가운데에, 아래 고지 |
| achievement-points/390-filter-sheet | "방식 · 전체 ⌄"를 누른 뒤: scrim + `bottom-sheet` 단일 선택 목록 — 손잡이 → "방식"(heading-4) → 행 48 × 8(전체 · 방식 이름 7개, 이름 title, 행 사이 1px hairline-soft), 고른 행 "전체" = accent-soft + 왼쪽 3px Route Blue 막대 + 오른쪽 icon/check Route Blue. 고르면 바로 닫힌다 |
| achievement-points/390-filter-matrix | 시트에서 "석차등급 × 성취도 조합표"를 고른 뒤: 칩 on "석차등급 × 성취도 조합표 ⌄", 결과 수 "원문 대조를 마친 항목 1개", 가람 카드 1장 + 그 아래 고지 |
| achievement-points/1440-filter-matrix | 칩 "석차등급 × 성취도 조합표" on(전체 off), 결과 수 1개, 가람 카드 1장(왼쪽 열), 오른쪽 열 비움, 아래 고지 |
| achievement-points/390-filter-empty | 시트에서 "정성 평가"를 고른 뒤: 칩 on "정성 평가 ⌄", 결과 수 0개, `empty-state` "'정성 평가'에 맞는 대학이 없어요" + "다른 이름이나 방식으로 찾아보세요" + `button-primary` "필터 초기화" |
| achievement-points/390-search | 검색에 "솔" 입력: 지우기 ✕, 결과 수 1개, 솔빛 카드 1장(석차 표 · 성취도 표 · "섞는 비율" 줄 · "원문 p.8 ↗"), 아래 고지 |
| achievement-points/1440-search | 같은 검색, 솔빛 카드 1장(왼쪽 열), 아래 고지 |
| achievement-points/390-search-empty | 검색에 "한빛" 입력: 결과 수 0개, `empty-state` "'한빛'에 맞는 대학이 없어요" + "다른 이름이나 방식으로 찾아보세요" + `button-primary` "필터 초기화" |
| achievement-points/1440-search-empty | 같은 상태, `empty-state`를 그리드 자리 흰 카드 안 가운데에 |
| achievement-points/390-scroll | 목록을 내린 상태: 너울 카드(석차 표 한 줄 · "석차 없는 과목 → 반영하지 않아요" · "원문 p.22 ↗") → 다온 카드(석차 표 · 성취도 A~C 표 · 석차 없는 과목 줄 · "원문 p.11 ↗"). `app-bar` · `sub-nav`는 위에 붙어 있고 검색 · 칩은 스크롤로 올라감 |
| achievement-points/390-bottom | 맨 끝까지 내린 상태: 솔빛 카드 전체 → `disclaimer-note` → 탭바 위 여백 |
| achievement-points/1440-bottom | 맨 끝까지 내린 상태: 2행 다온 · 솔빛 카드 전체 → `disclaimer-note` |

그리지 않는 것: "원문 p.N ↗"의 새 창, `mode-switch` 교사 쪽, 관리자 "성취도 반영점" 탭(별도 작업, brief 흐름 1~3), 대학별 환산 · 전형 상세 안 같은 카드(각 slug 범위).

### 그리는 순서 (Figma MCP 호출 한도 고려)

1. 반영점 카드 4장(가람 조합표 → 너울 → 다온 → 솔빛)을 먼저 하나의 기준 묶음으로 그린다. 대학별 반영점 카드(univ-score 시안)가 있으면 그것을 복제해 값만 바꾼다.
2. 기본 2장(390 → 1440).
3. 상태 15장: 불러오기 · 빈(390-loading → 1440-loading → 390-no-file → 1440-no-file) → 방식(390-filter-sheet → 390-filter-matrix → 1440-filter-matrix → 390-filter-empty) → 검색(390-search → 1440-search → 390-search-empty → 1440-search-empty) → 스크롤(390-scroll → 390-bottom → 1440-bottom).

## 7. 문구 목록 (해요체)

- "석차·성취도 반영점"
- "대학마다 석차등급과 성취도를 몇 점으로 바꾸는지 원문 그대로 모았어요"
- "대학 이름 · 전형 이름으로 찾기"
- "방식 · 전체 ⌄" / "방식"
- 방식 이름 7개(1장 표 그대로) + "전체"
- "원문 대조를 마친 항목 4개"
- "석차등급 점수" / "성취도 점수" / "석차등급 × 성취도 점수 · 행은 석차등급, 열은 성취도" / "굵은 칸이 이 표에서 가장 높은 점수예요." / "영역별 점수" / "성취도 가산점" / "원문에 점수표가 없어요."
- "석차 없는 과목" / "섞는 비율"
- "원문 p.15 ↗"
- "2028 시행계획 원문을 관리자 2명이 대조한 표예요. 모집요강이 나오면 바뀔 수 있어요."
- "원문 대조를 마친 대학이 아직 없어요" / "관리자가 시행계획 원문과 대조하면 여기에 보여요."
- "'한빛'에 맞는 대학이 없어요" / "다른 이름이나 방식으로 찾아보세요" / "필터 초기화"
- "공개된 반영점 파일을 읽고 있어요."
- 쓰지 않는 표현(NEVER-2): 지원 결과를 예측하거나 약속하는 말, 대학끼리 견주어 어느 쪽이 낫다고 읽히는 말. 점수표는 "가장 높은 점수예요"까지만.

## 8. 사용 컴포넌트

`app-bar`, `sub-nav`, `tab-bar-pill`, `sidebar`, `sidebar-group`, `sidebar-item`, `brand-logo`, `page-header`, `mode-switch`, `text-input`, `filter-chip`, `bottom-sheet`, `univ-monogram`, `data-status-badge`, `data-table`, `button-pill-soft`, `button-primary`, `empty-state`, `disclaimer-note`

쓰지 않는 것: `univ-card`(반영점 카드는 일반 레이어, 9장 3번), `trace-accordion`(계산 없음), `susi-slot`(비교 빈 칸 없음, D1), `interest-heart`, `judge-badge`, `segmented-control`, `stat-tile`, `promo-banner`, `mascot-illustration`, `checkbox`, `modal`, `toast`.

## 9. design.md 수정 제안 (제안만, 이 단계에서 고치지 않음)

1. **네비 목록**: App Shell 학생 대분류 "대학 찾기" 소분류에 "석차·성취도 반영점"(전형 비교 다음)을 더하고, 소분류 아이콘을 icon/grid-3x3으로 정해 주세요(다른 소분류 아이콘과 겹치지 않음). 지금 시안은 이 제안대로 그린다.
2. **Responsive Strategy 행 추가**: "석차·성취도 반영점 — 모바일: 검색 1줄 + filter-chip '방식 ⌄' 1개(bottom-sheet 단일 선택) → 결과 수 → 반영점 카드 세로 → 고지 / PC: page-header → 검색 → 방식 filter-chip 8개 한 줄 → 결과 수 → 카드 2열 그리드 → 고지."
3. **반영점 카드 정의**: 대학별 환산 "대학별 반영점" · 전형 상세 섹션 · 이 화면이 함께 쓰는 카드(모노그램 40 + 대학명 · 전형 → 방식 data-status-badge → 점수표 data-table → 라벨-값 줄 → button-pill-soft 원문 링크)를 univ-card 변형(예: "반영점 변형")으로 적어 주세요. 지금은 일반 레이어로 그린다.
4. **버튼 없는 empty-state**: empty-state는 "button-primary 하나"인데, 공개 파일 없음처럼 학생이 할 동작이 없는 빈 상태(대학별 반영점과 이 화면)는 버튼을 빼도 되는지 규칙에 적어 주세요.
5. **점수표 칸 정렬 · 최고값 표시**: brief는 "조합표 가장 높은 점수 칸만 SemiBold"를 정했고 S1은 값 가운데 정렬을 제안했지만, design.md data-table은 "숫자 열 오른쪽 정렬"이다. 등급 · 성취도별 점수 격자(열 = 등급)의 정렬과 최고값 SemiBold + 캡션 규칙을 data-table 변형(예: score-grid)으로 정해 주세요.

## 10. 디자이너 메모

- 03-draft.json frames = 정확히 2개: achievement-points/390, achievement-points/1440(G3 대상). 6장 상태 15개는 같은 Figma 섹션에 그리고 states에만 적는다.
- 레이어 이름 = 컴포넌트 이름(예: data-table / 가람대학교 조합표, data-status-badge / 가람대학교). 반영점 카드 · 결과 수 줄 · 라벨-값 줄 · 불러오는 중 줄은 일반 레이어 "point-card / 대학명" · "count-line" · "label-value-row" · "loading-line".
- 모서리 전부 0(카드, 표, 배지, 칩, 입력칸, 버튼, 시트, 모노그램). ELLIPSE 없음.
- 색: 판정 4색 · 히트맵 색 · delta 색 없음. Route Blue = `sub-nav` · `sidebar-item` · 탭바 선택, on `filter-chip` 테두리, 시트 고른 행 막대 · icon/check에만. 점수 숫자는 모두 잉크.
- 그림자: `bottom-sheet`에만. 숫자 고정폭, 자간 0, Pretendard 300/400/600/700.
- 표 안 숫자는 brief 샘플 값만 쓴다. 솔빛 "석차 없는 과목" 값은 brief에 없으니 지어내지 않는다.
- 터치: 모바일 칩 · 버튼 · 지우기 ✕ · 시트 행 44 이상, PC 칩 · 버튼 40. 시트 240ms, 그 밖 150ms, prefers-reduced-motion이면 바로.

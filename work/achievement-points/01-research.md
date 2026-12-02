# 01-research — 석차·성취도 반영점 (achievement-points)

> 근거 문서: work/_pending/achievement/brief.md(방식 이름 7개, 표 규칙, 샘플 고정값, 검수 후 공개), docs/design.md(data-table · data-status-badge · disclaimer-note · empty-state · univ-card · susi-slot), docs/story-service.md(NEVER-1, NEVER-2)
> 출처: uibowl 검색 (무료 등급, 1회 최대 3건). 날짜 2026-12-02.

## 검색 기록

| # | 도구 | 조건 | 결과 |
|---|---|---|---|
| 1 | search_ui_patterns | "요금제 비교", MOBILE | 0건 (지원 표현 아님) |
| 2 | search_ui_patterns | 필터 + 칩, MOBILE | L1, L2 채택 |
| 3 | search_components | 테이블, MOBILE | L3, L4 채택 (포스티 약관 표는 관련 낮음, 미채택) |
| 4 | search_by_ocr_text | "출처", MOBILE | L5, L6 채택 (워크온 본문 출처는 관련 낮음, 미채택) |
| 5 | search_ui_patterns | 비교하기, PC | L7, L8 채택 (클래리티 히트맵은 미채택) |
| 6 | search_components | 카드, 테이블, MOBILE | L9 채택 |
| 7 | search_components | 빈 화면 + 검색, MOBILE | L10 채택 |
| 8 | search_ui_patterns | 멤버십·요금제 + 테이블, PC | L11 채택 |

## 레퍼런스 목록

- [L1] 펫프렌즈 (MOBILE) — 상품 목록 필터: 목록 위에 "브랜드·주원료·원료특징·주기능" 가로 스크롤 칩 한 줄, 칩 아래 "191개의 상품" 결과 수를 먼저 보여 주고 카드 목록이 이어짐 — https://uibowl.io/name/%ED%8E%AB%ED%94%84%EB%A0%8C%EC%A6%88?patterns=%ED%95%84%ED%84%B0&patternName=%EC%83%81%ED%92%88
- [L2] 다나와 자동차 (MOBILE) — 신차 필터: 상단 검색 아이콘 + 제조사 그리드, 목록 머리에 "전체 374대" 개수와 오른쪽 "필터" 버튼을 한 줄에 두고 필터는 별도 시트(아코디언·체크박스)로 엶 — https://uibowl.io/name/%EB%8B%A4%EB%82%98%EC%99%80%20%EC%9E%90%EB%8F%99%EC%B0%A8?patterns=%ED%95%84%ED%84%B0&patternName=%EC%8B%A0%EC%B0%A8
- [L3] 오늘의 루틴 (MOBILE) — 요금제 비교표: 행 = 기능 이름(왼쪽 정렬), 열 = 플랜 2개(가운데 정렬). 값은 체크/엑스 기호와 짧은 텍스트("매주 5개", "무제한")를 섞고, 칸 구분선 없이 행 간격으로만 나눈 촘촘한 표 — https://uibowl.io/name/%EC%98%A4%EB%8A%98%EC%9D%98%20%EB%A3%A8%ED%8B%B4?patterns=%EB%A9%A4%EB%B2%84%EC%8B%AD%C2%B7%EC%9A%94%EA%B8%88%EC%A0%9C&imgId=cmqj72gve0008l404uff552yf
- [L4] 영웅문 (MOBILE) — 면제 조건 매트릭스: 모바일 폭 안에 "면제구분 × 사전교육/모의거래" 작은 표. 머리 행 옅은 회색 배경, 1px 가는 선, 행 머리는 왼쪽·값 칸은 가운데 정렬, 가로 스크롤 없이 한 화면에 들어감 — https://uibowl.io/name/%EC%98%81%EC%9B%85%EB%AC%B8?patterns=%ED%8A%9C%ED%86%A0%EB%A6%AC%EC%96%BC&imgId=cmw017o9p003hl207cxh1316n
- [L5] 럽맘 (MOBILE) — 성장 분석 카드: 카드 안 "라벨 → 값" 줄 표 아래 안내 상자, 상자 맨 끝에 작은 회색 글씨 "출처: WHO 아동성장기준" 한 줄 — https://uibowl.io/name/%EB%9F%BD%EB%A7%98?patterns=%ED%86%B5%EA%B3%84%C2%B7%EB%A6%AC%ED%8F%AC%ED%8A%B8&imgId=cmpz1kgb400v3jv04lor9knf7
- [L6] 토스증권 (MOBILE) — 어닝콜 AI 요약: 요약 섹션 맨 아래에 출처 아이콘 + "4개 출처 · 17시간 전" 작은 회색 줄을 둬서 원문으로 가는 길을 본문과 분리 — https://uibowl.io/name/%ED%86%A0%EC%8A%A4%EC%A6%9D%EA%B6%8C?patterns=AI&imgId=cmrugh9dm0003jo04qd9fltnx
- [L7] 카드고릴라 (PC) — 카드 비교: 비교 대상을 아직 고르지 않으면 "+" 빈 칸 3개 + "카드 선택 후 비교할 수 있어요" 안내, 고르면 같은 칸에 대상이 채워지고 아래로 항목별 비교 표 — https://uibowl.io/website/%EC%B9%B4%EB%93%9C%EA%B3%A0%EB%A6%B4%EB%9D%BC?patterns=%EB%B9%84%EA%B5%90%ED%95%98%EA%B8%B0&patternName=%EC%B9%B4%EB%93%9C%20%EB%B9%84%EA%B5%90
- [L8] Npay 증권 (PC) — 종목 분석 비교: 지표를 행, 비교 대상을 열로 둔 촘촘한 숫자 표. 숫자 오른쪽 정렬, 머리글 옅은 회색 — https://uibowl.io/website/Npay%20%EC%A6%9D%EA%B6%8C?patterns=%EB%B9%84%EA%B5%90%ED%95%98%EA%B8%B0&patternName=%EC%A2%85%EB%AA%A9%EB%B6%84%EC%84%9D
- [L9] 빗썸 (MOBILE) — 데일리시황: 카드 2개 아래 "인기 섹터" 탭 + 작은 표(자산명·현재가·변동). 표 머리글은 작은 회색 글씨, 숫자는 오른쪽 정렬로 카드 폭 안에 들어감 — https://uibowl.io/name/%EB%B9%97%EC%8D%B8?patterns=AI&imgId=cmwirvcxj0015lh08gd1t3d8y
- [L10] 오일나우 (MOBILE) — 검색 결과 없음: 검색창에 검색어를 남긴 채 가운데 일러스트 + "와이퍼에 대한 검색 결과가 없어요. 다른 검색어를 입력해 주세요." + 테두리 보조 버튼 하나 — https://uibowl.io/name/%EC%98%A4%EC%9D%BC%EB%82%98%EC%9A%B0?patterns=%EA%B2%80%EC%83%89&imgId=cmtpnvoci000rlh04frsnnhkt
- [L11] 디맨드 (PC) — 플랜 비교: 플랜 3개를 열 머리(이름·가격)로 두고 아래 "플랜별 혜택 비교" 행을 회색 1px 줄로 나눈 넓은 비교 표, 행 머리는 왼쪽 고정 — https://uibowl.io/website/%EB%94%94%EB%A7%A8%EB%93%9C?patterns=%EB%A9%A4%EB%B2%84%EC%8B%AD%C2%B7%EC%9A%94%EA%B8%88%EC%A0%9C&patternName=%ED%94%8C%EB%9E%9C%20%EA%B0%80%EC%9E%85

MOBILE 8건 (L1~L6, L9, L10) / PC 3건 (L7, L8, L11) / 합계 11건

## 반영 포인트

- P1: 화면 맨 위에 대학 검색 `text-field` → 그 아래 방식 필터 칩 한 줄(모바일 가로 스크롤, PC 한 줄 펼침): "전체 · 석차등급만 반영 · 성취도 따로 반영 · 석차등급 + 성취도 섞어 반영 · 석차등급 × 성취도 조합표 · 성취도 가산점 · 정성 평가 · 점수표 미공개"(brief 방식 이름 그대로). 칩 아래 "원문 대조를 마친 항목 N개" 결과 수 줄을 먼저 두고 카드 목록이 이어진다. 조건이 방식 하나뿐이라 다나와식 별도 필터 시트는 두지 않는다. 펫프렌즈의 분홍 강조, 다나와의 파란 버튼은 가져오지 않는다. (모바일/PC) [근거: L1, L2]
- P2: 카드 = 대학 로고·풀네임 + 전형 이름 + 방식 `data-status-badge` + 작은 점수표. 석차·성취도 점수표는 머리 행(1~5 / A~E) {colors.canvas-soft} + 값 행 한 줄의 `data-table`, 칸 1px {colors.hairline}, 값은 고정폭 숫자 가운데 정렬, 원문 숫자 그대로. 섞어 반영(blend)은 두 표 아래 "석차등급 점수 80% + 성취도 점수 20%" 문장 한 줄. 카드 안 표는 가로 스크롤 없이 390 폭에 들어가야 한다. (모바일/PC) [근거: L4, L9, L5]
- P3: 조합표(matrix)는 행 = 석차등급 1~5, 열 = 성취도 A~E인 5×5 `data-table`. 머리 행·머리 열 {colors.canvas-soft}, 칸 구분 1px 선, 가장 높은 점수 칸만 SemiBold(히트맵 색 금지). 영역·환산등급 조합표면 칸에 영역 이름, 표 아래 "영역별 점수" 한 줄 표. 영웅문처럼 모바일 폭 안에 머리 포함 6열을 맞춘다. (모바일/PC) [근거: L4, L3]
- P4: 원문 표시는 카드 맨 아래 별도 줄로 분리한다: "석차 없는 과목: …" 한 줄(body-sm), 그 아래 작은 회색 "2028 시행계획 원문 p.15 ↗" 링크 + "관리자 2명 대조 · 2026-11-24". 화면 맨 아래 `disclaimer-note` "2028 시행계획 원문을 관리자 2명이 대조한 표예요. 모집요강이 나오면 바뀔 수 있어요." (모바일/PC) [근거: L5, L6]
- P5: 대학 여러 곳 비교 표(PC 1440): 카드에서 "비교에 담기"로 고른 대학을 열, 항목(방식 · 석차 1~5 · 성취도 A~E · 석차 없는 과목 · 원문)을 행으로 둔 `data-table`. 행 머리 왼쪽 고정, 머리 행에 대학 로고·풀네임, 행은 1px 회색 줄로만 나눈다. 조합표 대학은 해당 칸에 "조합표 보기" 펼침으로 대신한다. 모바일은 대학 2곳까지로 제한해 가로 스크롤을 피한다. 순위·"유리" 같은 판정 열·색은 넣지 않는다(NEVER-2). (PC 주, 모바일 축소) [근거: L11, L8, L3]
- P6: 비교에 고른 대학이 0~1곳이면 비교 표 자리에 점선 "+" 빈 칸(`susi-slot` 모양) + "대학을 2곳 이상 담으면 표로 비교할 수 있어요" 안내. (모바일/PC) [근거: L7]
- P7: 빈 상태 두 가지. ① 검색·필터 결과 0개: 검색어를 남긴 채 `empty-state`(흑백 선 아이콘 + "'○○'에 맞는 대학이 없어요" + "다른 이름이나 방식으로 찾아보세요" + 보조 버튼 "필터 초기화"). ② 공개 파일이 아직 없음(검수 전): `empty-state` 제목 "원문 대조를 마친 대학이 아직 없어요", 본문 "관리자가 시행계획 원문과 대조하면 여기에 보여요." 검수 전 항목은 숫자·임시 점수를 절대 보여 주지 않는다(NEVER-1). 오일나우의 컬러 일러스트는 흑백 선 아이콘으로 바꾼다. (모바일/PC) [근거: L10, L7]

## 가져오지 않는 것 (design.md·NEVER 충돌)

- 레퍼런스 브랜드 색 강조(펫프렌즈 분홍, 오늘의 루틴 주황 "무제한", 영웅문 빨강 "필요", 디맨드 보라 플랜 머리): design.md 새 색 금지. 점수표는 흑백 + SemiBold 한 칸만.
- 요금제 표의 "추천 플랜" 강조 열·배지: 특정 대학을 돋보이게 하면 유불리 판정으로 읽힐 수 있다(NEVER-2).
- 히트맵(검색 5의 클래리티 등) 색 농도 표현: brief 표 규칙상 금지.
- 검수 전 항목을 "준비 중" 배지로 목록에 남기는 방식: 이 화면은 검수 완료 공개 파일만 읽으므로 검수 전 항목은 목록에 나오지 않는다(univ-score P5와 다름).
- "합격", "유리", "가능성" 문구: NEVER-2. "점수가 높아요" 정도만.

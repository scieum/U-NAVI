# 01-research — 대학별 환산 (univ-score) v3 "검산 모드"

> 근거 문서: docs/prd.md 6-4, docs/03_domain-story.md 10-1(고3 담임: 대교협 성적분석 오류가 "꽤 많았"어서 모집요강대로 직접 계산, "신뢰성이 그래서 적었어"), docs/design.md(trace-accordion · data-table · data-status-badge · disclaimer-note), docs/story-service.md(NEVER-1, NEVER-2)
> 이전 리서치: work/univ-score/01-research.prev-2026-12-14-v3.md (기존 환산 화면·비교 표·빈 상태 근거. 이번 문서는 v3 변경분만 다룸)
> 출처: uibowl 검색 (무료 등급, 1회 최대 3건). 날짜 2026-12-15.
> 데이터: app/public/data/achievement-rules.json 항목의 `pages`(쪽수), `ev`(원문 발췌), `source_url`(원문 PDF), `reviewers`(검수자)

## 변경 범위 (v3)

1. 계산 단계마다 모집요강 원문 근거(쪽수 · 원문 발췌 · 원문 PDF 열기 · 검수자)
2. 교사가 자기 계산과 한 줄씩 맞춰 보도록 단계별 값을 줄 단위로 표시
3. "내 계산과 달라요" → 서버 없이 신고 문구(대학·전형·단계·앱 값·내 값·쪽수) 복사. 보낼 곳은 미정, 복사까지만
4. 검수되지 않은 규칙은 숫자 대신 "검수 전"(NEVER-1)

## 검색 기록

| # | 도구 | 조건 | 결과 |
|---|---|---|---|
| 1 | search_ui_patterns | "영수증", MOBILE | L1, L2, L3 채택 (영수증식 항목 → 합계) |
| 2 | search_by_ocr_text | "출처", MOBILE | L4, L5, L6 채택 (출처 표기 위치·크기) |
| 3 | search_by_ocr_text | "원문 보기", MOBILE | L7, L8, L9 채택 (원문 링크 카드·메타 줄) |
| 4 | search_ui_patterns | "신고하기", MOBILE | L10, L11 채택 / 제타(채팅 화면)는 #6에서 시트 화면으로 채택 |
| 5 | search_by_ocr_text | "오류 제보", MOBILE | L12, L13, L14 채택 (제보 진입·나란히 비교) |
| 6 | search_by_ocr_text | "복사되었습니다", MOBILE | L15, L16, L17 채택 (복사 완료 피드백) |
| 7 | search_by_ocr_text | "출처", PC | 뉴스 본문·대시보드라 관련 낮음, 미채택 |
| 8 | search_by_ocr_text | "정보 수정 요청", MOBILE | 설정·상담 신청 폼만 나와 미채택 |

PC 사례는 이번 검색에서 쓸 만한 것이 없어 이전 리서치(2026-11-18)의 PC 보조 패널 레퍼런스 2건(L18, L19)과 "준비 중" 배지 레퍼런스(L20)를 다시 인용한다.

## 레퍼런스 목록

- [L1] 메가MGC커피 (MOBILE) — 영수증/주문 완료: "결제금액" 섹션에서 총 상품금액 · 제휴 멤버십 -0원 · 쿠폰 -0원을 한 줄씩(라벨 왼쪽, 금액 오른쪽 정렬) 쌓고, 회색 구분 뒤 "총 결제금액 3,000원"을 굵게 둔다. 섹션 머리 오른쪽에 밑줄 텍스트 링크 "영수증 보기" — https://uibowl.io/name/%EB%A9%94%EA%B0%80MCG%EC%BB%A4%ED%94%BC?patterns=%EB%82%B4%EC%97%AD&patternName=%EC%98%81%EC%88%98%EC%A6%9D
- [L2] 서울페이 (MOBILE) — 이용내역 상세·구매영수증: 얇은 테두리 상자 안에 구매상태·유효기간·결제금액·할인지원금을 "회색 라벨 → 오른쪽 값" 줄로 나열하고, 차감 줄은 "-500원(5%할인)"처럼 값 옆에 산식 근거를 괄호로 붙임. 상자 아래 회색 보조 버튼 "구매 영수증" — https://uibowl.io/name/%EC%84%9C%EC%9A%B8%ED%8E%98%EC%9D%B4?patterns=%EB%82%B4%EC%97%AD&patternName=%EC%9D%B4%EC%9A%A9%EB%82%B4%EC%97%AD%EC%83%81%EC%84%B8%C2%B7%EA%B5%AC%EB%A7%A4%EC%98%81%EC%88%98%EC%A6%9D
- [L3] 빽다방 (MOBILE) — 전자영수증 목록: 목록 머리에 "총 2건 / 합계금액 12,500원"을 한 줄로 두고, 각 행 금액 앞에 영수증 아이콘을 붙여 "근거 문서가 있는 값"임을 표시 — https://uibowl.io/name/%EB%B9%BD%EB%8B%A4%EB%B0%A9?patterns=%EB%82%B4%EC%97%AD&patternName=%EC%A0%84%EC%9E%90%EC%98%81%EC%88%98%EC%A6%9D
- [L4] 럽맘 (MOBILE) — 성장 기록 분석: 분석 안내 상자의 마지막 줄에 본문보다 작고 옅은 글씨로 "출처: WHO 아동성장기준"을 붙여, 판단 기준 문서를 내용 바로 아래에 둠 — https://uibowl.io/name/%EB%9F%BD%EB%A7%98?patterns=%ED%86%B5%EA%B3%84%C2%B7%EB%A6%AC%ED%8F%AC%ED%8A%B8&imgId=cmpz1kgb400v3jv04lor9knf7
- [L5] 워크온 (MOBILE) — 장소 상세: 인용한 설명 문단 끝에 한 줄 띄우고 "(출처 - 한국관광공사)"를 같은 회색 본문 글씨로 둠. 인용문과 출처가 한 덩어리 — https://uibowl.io/name/%EC%9B%8C%ED%81%AC%EC%98%A8?patterns=%EC%83%81%EC%84%B8%EC%A0%95%EB%B3%B4%20%28PDP%29&imgId=cmudxbi8d0010jv04ll8zd4al
- [L6] 토스증권 (MOBILE) — 어닝콜 AI 분석: "주목할 포인트"를 질문형 아코디언으로 펼치고, 목록 맨 아래에 작은 출처 묶음 칩 "4개 출처 · 17시간 전"을 둬서 근거 수와 기준 시점을 함께 보여줌 — https://uibowl.io/name/%ED%86%A0%EC%8A%A4%EC%A6%9D%EA%B6%8C?patterns=AI&imgId=cmrugh9dm0003jo04qd9fltnx
- [L7] 셀레트립 (MOBILE) — 데일리 뉴스: 본문 아래 작은 라벨 "원문 보기", 그 아래 얇은 테두리 카드에 지구 아이콘 + 도메인(mk.co.kr) + 회색 전체 URL + 오른쪽 외부 링크 아이콘 — https://uibowl.io/name/%EC%85%80%EB%A0%88%ED%8A%B8%EB%A6%BD?patterns=%ED%83%90%EC%83%89&imgId=cmqp0chqf006ll704mu481gvg
- [L8] 세이브 (SAVE) (MOBILE) — 뉴스 상세 AI 요약: 요약 아래 "기사 원문 등록 시간 2026.09.29. 13:32:09" 메타 줄과 "원문을 확인해 주세요" 성격의 작은 회색 고지문 — https://uibowl.io/name/%EC%84%B8%EC%9D%B4%EB%B8%8C%20(SAVE)?patterns=AI&imgId=cmuo39ywk0007l604ewy1ek82
- [L9] 빗썸 (MOBILE) — 동향 상세: 제목 아래 메타 한 줄 "입력 26년 10월 29일 02:10 · 기사원문"으로 날짜와 원문 링크를 같은 회색 줄에 둠 — https://uibowl.io/name/%EB%B9%97%EC%8D%B8?patterns=%EC%83%81%EC%84%B8%EC%A0%95%EB%B3%B4%20%28PDP%29&imgId=cmwirvx1o00avic08ndp8uy8i
- [L10] 리프레쉬골프 (MOBILE) — 시설 정보 오류 신고하기 시트: 맨 위 회색 상자에 신고 대상 이름을 고정 표시 → "오류 종류" 라디오 4개 → "잘못된 정보" 여러 줄 입력 → 하단 전체폭 버튼(입력 전 비활성) — https://uibowl.io/name/%EB%A6%AC%ED%94%84%EB%A0%88%EC%89%AC%EA%B3%A8%ED%94%84?patterns=%EC%8B%A0%EC%B2%AD%ED%95%98%EA%B8%B0&patternName=%EC%8B%A0%EA%B3%A0%ED%95%98%EA%B8%B0
- [L11] 자리톡 (MOBILE) — 글 신고하기 바텀시트: 사유 라디오 목록 아래 회색 안내 상자(처리에 시간이 걸릴 수 있다는 점 등)를 두고, 하단에 "취소"(테두리) / "신고하기"(진한 채움) 두 버튼 — https://uibowl.io/name/%EC%9E%90%EB%A6%AC%ED%86%A1?patterns=%EC%8B%A0%EC%B2%AD%ED%95%98%EA%B8%B0&patternName=%EC%8B%A0%EA%B3%A0%ED%95%98%EA%B8%B0
- [L12] 집지켜 (MOBILE) — 매물정보 상세 하단: 아이콘 + "정보 오류 제보 / 잘못된 정보가 있다면 제보해 주세요!" 카드, 그 아래 가운데 작은 회색 글 "공고 및 k-apt를 통해 가져온 정보예요. 정확한 정보는 공급 주체에게 확인해 보세요." — https://uibowl.io/name/%EC%A7%91%EC%A7%80%EC%BC%9C?patterns=%EC%83%81%EC%84%B8%EC%A0%95%EB%B3%B4%20%28PDP%29&imgId=cmubaukpr0015l204ss6pj9sb
- [L13] 랭플릭스 (MOBILE) — 작문 결과: 한 카드 안에서 위 "나의 문장"(작은 라벨 + 회색 글), 아래 "원어민 문장"(굵은 큰 글)을 같은 폭으로 위아래 나란히 두고 차이 설명을 이어 붙임. 카드 아래 깃발 아이콘 + 작은 텍스트 버튼 "오류 제보" — https://uibowl.io/name/%EB%9E%AD%ED%94%8C%EB%A6%AD%EC%8A%A4?patterns=%ED%95%99%EC%8A%B5%ED%95%98%EA%B8%B0&imgId=cmsx01ocm00wbic04j729d1f0
- [L14] 제타 (MOBILE) — 신고 및 오류제보 시트: "해당되는 문제에 모두 체크해주세요" 제목, 문제 유형마다 제목 + 회색 예시 한 줄 + 오른쪽 체크박스, 맨 아래 "기타(직접 입력)" 필드와 비활성 제출 버튼 — https://uibowl.io/name/%EC%A0%9C%ED%83%80?patterns=%EC%8B%A0%EC%B2%AD%ED%95%98%EA%B8%B0&imgId=cmvhfwhrd000hl508r9zv722o
- [L15] 포스티 (MOBILE) — 공유하기: 화면 하단에 짙은 회색 가로 토스트 "링크가 복사되었습니다." 한 줄만 잠깐 띄움(버튼 없음) — https://uibowl.io/name/%ED%8F%AC%EC%8A%A4%ED%8B%B0?patterns=%EA%B8%B0%ED%83%80&imgId=cmukh02e4000njm04hw124j5s
- [L16] 포스텔러 (MOBILE) — 일간 운세: 본문 아래 "복사 / 공유" 아이콘 텍스트 버튼, 누르면 하단 토스트 "운세 내용이 클립보드로 복사되었습니다."로 무엇이 복사됐는지까지 말함 — https://uibowl.io/name/%ED%8F%AC%EC%8A%A4%ED%85%94%EB%9F%AC?patterns=%EC%A1%B0%ED%9A%8C%ED%95%98%EA%B8%B0&imgId=cmr9xjxph0010l2048mczlbru
- [L17] 알파스퀘어 (MOBILE) — 친구초대: 복사 후 하단 시트 "추천코드 복사 / 내 추천코드 'SWDRKT'가 복사되었습니다. 친구에게 … 공유해 보세요." + 확인 버튼. 복사한 값과 다음 할 일을 함께 안내 — https://uibowl.io/name/%EC%95%8C%ED%8C%8C%EC%8A%A4%ED%80%98%EC%96%B4?patterns=%EC%B4%88%EB%8C%80%ED%95%98%EA%B8%B0%C2%B7%EB%B0%9B%EA%B8%B0&imgId=cmv8wu4na004ojv06642x1l4c
- [L18] 리블 (PC) — 지역 통계(이전 리서치 L6 재인용): 가운데 표와 오른쪽 고정 패널을 나란히 두고 선택 행의 상세를 패널에 표시 — https://uibowl.io/website/%EB%A6%AC%EB%B8%94?patterns=%ED%86%B5%EA%B3%84%C2%B7%EB%A6%AC%ED%8F%AC%ED%8A%B8&imgId=cmuc28b20000jl204mwrn3vkl
- [L19] 클로브 AI (PC) — 자금현황(이전 리서치 L8 재인용): 표 아래 "상세 내역" 영역에서 항목별 금액과 합계를 줄 단위로 보여줌 — https://uibowl.io/website/%ED%81%B4%EB%A1%9C%EB%B8%8C%20AI?patterns=%EB%82%B4%EC%97%AD&imgId=cmw0i5f2y001hgw073xu2xyym
- [L20] 마감히어로 (MOBILE) — 가게 목록(이전 리서치 L5 재인용): 열지 않은 가게도 같은 카드 모양을 유지하고 값 자리에 "오픈 준비중" 배지 + "아직 픽업 불가" 문구 — https://uibowl.io/name/%EB%A7%88%EA%B0%90%ED%9E%88%EC%96%B4%EB%A1%9C?patterns=%EB%A9%94%EC%9D%B8&imgId=cmmcunt5x0006k004mf6bkidu

MOBILE 18건 (L1~L17, L20) / PC 2건 (L18, L19) / 합계 20건 (이번 검색 신규 17건)

## 반영 포인트

- P1: 계산 단계를 영수증처럼 "한 줄 = 한 단계"로 쌓는다. 왼쪽에 번호 + 단계 이름(muted), 오른쪽에 그 단계의 결과값(고정폭 숫자, 오른쪽 정렬), 값 옆에 산식은 괄호로 짧게(예: "92.4 (등급 2 → 96점 × 0.8 … )"). 마지막 합계 줄만 굵게 + 위 1px {colors.hairline}. 교사가 종이 계산과 줄을 맞춰 볼 수 있도록 단계 사이 접힘·생략 없이 모든 중간값을 보여 준다(기존 trace-accordion 안에서 그대로 확장). [근거: L1, L2, L3]
- P2: 단계마다 근거 한 줄을 그 단계 바로 아래, 본문보다 한 단계 작은 muted 글씨로 붙인다: "9쪽 · 원문: '…석차등급반영'". 쪽수(`pages`)를 앞에, 발췌(`ev`)는 따옴표로 감싸 한 줄 말줄임(펼치면 전체). 출처를 별도 섹션으로 떼지 않고 내용과 한 덩어리로 둬서 "이 값은 이 쪽의 이 문장 때문"이 바로 읽히게 한다. 쪽수는 색 배지가 아닌 텍스트로(판정 색 금지). [근거: L4, L5, L6]
- P3: 원문 PDF는 아코디언 맨 아래 한 번만 "원문 보기" 라벨 + 링크 줄(문서 이름 · 대학 도메인 · 외부 링크 아이콘)로 둔다. 같은 영역에 메타 한 줄 "검수: ○○ 외 1명 · 2026학년도 모집요강"(`reviewers`)을 회색으로. 단계별 쪽수 텍스트를 눌러도 같은 PDF를 연다(쪽 이동은 브라우저에 맡김). [근거: L7, L9, L8]
- P4: "내 계산과 달라요" 진입은 계산 단계 목록 바로 아래 작은 텍스트 버튼(아이콘 + 문구)으로 두고, 그 아래에 출처 고지 한 줄("모집요강을 바탕으로 계산했어요. 최종 기준은 대학 모집요강이에요.")을 `disclaimer-note`로 둔다. 큰 색 버튼이나 카드로 강조하지 않는다(검산은 보조 행동). [근거: L12, L13]
- P5: 신고 시트(모바일 바텀시트 / PC 모달)는 위에서부터 ① 회색 고정 상자: 대학 · 전형(수정 불가), ② "어느 단계가 다른가요?" 단계 라디오 목록(단계 이름 + 앱 값 한 줄), ③ 고른 단계의 "앱 값 | 내 값" 두 칸을 같은 폭으로 나란히(앱 값은 읽기 전용, 내 값만 입력), ④ 쪽수 자동 표시, ⑤ 하단 버튼 "신고 문구 복사"(내 값 입력 전 비활성) + "닫기". 서버 전송 문구("보내기", "접수")는 쓰지 않는다. [근거: L10, L11, L14, L13]
- P6: 복사 완료는 하단 짧은 알림으로 "무엇이 복사됐는지 + 다음 할 일"을 함께 말한다: "신고 문구를 복사했어요. 검수 담당에게 붙여 넣어 보내 주세요." 복사 문구 미리보기는 시트 안 회색 상자로 먼저 보여 줘서 복사 전 확인할 수 있게 한다. 복사 실패(권한 거부) 시 같은 상자를 전체 선택 가능 상태로 남긴다. [근거: L15, L16, L17]
- P7: 검수 전 규칙(`reviewers` 비어 있음 등)은 같은 줄 모양을 유지하되 값 자리에 숫자 대신 흑백 `data-status-badge` "검수 전"만 두고, 합계도 "검수 전". 근거 줄의 발췌·쪽수는 숨기고 "검수가 끝나면 계산 근거를 보여 드려요" 한 줄만 둔다. "내 계산과 달라요" 버튼도 숨긴다(비교할 앱 값이 없음). 추정·임시 숫자 금지(NEVER-1). [근거: L20]
- P8: PC(1440)는 기존처럼 표를 그대로 두고 오른쪽 보조 패널에 P1~P4(단계 줄 + 근거 줄 + 원문 보기 + 신고 진입)를 세로로 쌓는다. 패널 폭이 좁으므로 발췌는 한 줄 말줄임 기본. [근거: L18, L19]

## 가져오지 않는 것 (design.md·NEVER 충돌)

- 레퍼런스의 브랜드 색(분홍·주황·빨강·파랑 버튼과 강조 글씨): 주요 버튼은 잉크 알약, Route Blue는 "내 위치"에만.
- 둥근 카드·둥근 칩·둥근 토스트: 2026-11-18부터 `radius` = [0]. 상자·시트·알림 모두 각진 모서리.
- 이미지 위 진한 배지, 노란 경고 상자(L4)의 배경색: 근거 줄은 무채색 muted 글씨만.
- "신고하기"(L11), "접수하기"(L10)처럼 서버로 보내는 것처럼 읽히는 문구: 이번 범위는 복사까지만.
- 합격·가능성으로 읽히는 문구(NEVER-2): 신고 시트·근거 줄에는 "환산", "단계", "모집요강", "검수"만 쓴다.

## S2 확인 필요 (design.md 컴포넌트 존재 여부)

- 하단 알림(토스트)·바텀시트·라디오·입력 필드가 design.md 컴포넌트 목록에 있는지 S2에서 확인. 없으면 새로 만들지 말고 멈추고 "design.md 수정 제안"(CLAUDE.md 금지 조항). 기존 앱에 eligibility-check 바텀시트가 있으므로 그 컴포넌트 재사용 가능성이 높음.
- "원문 발췌" 인용 표기용 별도 컴포넌트는 만들지 않고 trace-accordion 안의 텍스트 줄로 처리하는 것을 권장.

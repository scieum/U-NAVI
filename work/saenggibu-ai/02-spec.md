# 02-spec — 생기부 AI (saenggibu-ai) · v3

> 근거: docs/04_prd.md 4장 안 만들 것 2(우리 서버·API 키 없음, 학생 본인 Claude·ChatGPT 구독에 직접 붙여넣기) · 7장 지킬 것 3(성적·생기부 서버 전송 없음) · docs/prd.md 6-8 · 9장 R-AI-001~005 · 01-research.md P1~P8
> design.md Responsive Strategy "생기부 AI" 행 · App Shell(모바일 · 태블릿 · PC) · Components(생기부 AI 절, text-input-error, 화면 오류 줄, 확인 창, toast) · Do's and Don'ts("AI 분석 결과에 판정 색을 쓰지 마세요")
> 이전 설계: 02-spec.prev-2026-12-14-v3.md(v1 · v2 · 2026-11-24 상세화). 결과 단계 구성 · 문구 · 3폭 구성은 그대로 두고, 이 문서는 바뀌는 것과 새 3단계만 적어요.
> requires_trace_accordion / requires_disclaimer_note 대상 화면이 아니에요. 그래도 서버 전송 없음 · 참고용 고지 때문에 `disclaimer-note`를 보내기 단계와 결과 끝 두 곳에 넣어요. 계산 화면이 아니라서 `trace-accordion`은 쓰지 않아요.

## 0. v3 개정 결정

### 0-1. 흐름

| 단계 | 이름(단계 표시) | 하는 일 | 주요 버튼 |
|---|---|---|---|
| 1 | 붙여넣기 | 희망 학과 + 영역별 생기부 붙여넣기(기존 그대로) | `button-primary` "가림 확인으로" |
| 2 | 가림 확인 | 기기 안에서 이름·학교 가리기 + 가림 확인(기존, R-AI-001) | `button-primary` "AI에 보낼 글 만들기" |
| 3 | AI에 보내고 답 받기 | [Claude에서 열기] / [ChatGPT에서 열기] → 분석 요청 + 가린 생기부를 클립보드에 복사하고 새 창 열기 → AI 답을 앱에 붙여넣기 → 형식 검사 | `button-primary` "결과 보기" |
| 4 | 결과 | 기존 결과 구성(평가 항목 요약 · 원문 색칠 · 면접 질문 · 보완점 · 고지) | 없음(기존대로) |

- 앱은 생기부를 어디로도 보내지 않아요. 복사 · 새 창 열기 · 붙여넣기는 모두 학생이 직접 해요. 앱은 우리 서버 · 우리 API 키를 쓰지 않아요.
- 화면에서 빼는 것(우리 서버 AI 경로): "AI 분석 보내기" 버튼, 분석 중(loading) 상태, "결과를 받지 못했어요" 오류, "오늘 분석 횟수를 다 썼어요" 한도, "AI 연결을 준비하고 있어요" 안내. 상태 프레임 saenggibu-ai/390-mask-error · 1440-mask-limit · 390-mask-offline · 390-loading · 1440-loading은 지우고 03-draft.json states에서도 빼요.
- 남기는 것: 이 기기 안 "낱말로 나눠 보기"(자동 결과)는 밖으로 보내지 않아서 그대로 둬요. Claude·ChatGPT를 쓰지 않는 학생의 길이에요. 3단계 아래쪽 보조 동작으로 옮겨요.
- 서비스 이름은 글자로만 써요: "Claude", "ChatGPT". 각 서비스 로고 · 아이콘 · 브랜드 색 · 그라데이션은 쓰지 않아요(palette_exempt에도 없음). 두 버튼은 같은 컴포넌트 · 같은 폭 · 같은 무게이고, 어느 한쪽을 먼저 권하거나 채움으로 강조하지 않아요(P2). 순서는 알파벳 순으로 Claude 왼쪽, ChatGPT 오른쪽으로 고정해요.

### 0-2. 단계 표시 (P1)

- 스테퍼 컴포넌트가 없어서 텍스트로만 해요(기존과 같음). 누를 수 있는 모양으로 만들지 않아요.
- PC 1440: caption "1 붙여넣기 · 2 가림 확인 · 3 AI에 보내고 답 받기 · 4 결과", 지금 단계만 ink 600, 나머지 text-muted 400.
- 모바일 390 · 태블릿 768: 한 줄에 안 들어가서 caption "단계 3/4 · AI에 보내고 답 받기"처럼 지금 단계만 적어요(숫자 고정폭, 지금 단계 이름 ink 600).
- 모든 단계 · 상태 프레임의 단계 caption을 4단계로 바꿔요(결과 = "단계 4/4 · 결과").

### 0-3. 기존 프레임에서 바뀌는 글자

| 어디 | 지금 | 바꿈 |
|---|---|---|
| 1단계 리드 | "붙여넣은 글은 보내기 전에 이름·학교명을 먼저 가려요." | "붙여넣은 글은 AI에 보내기 전에 이 기기 안에서 이름·학교를 먼저 가려요." |
| 2단계 주요 버튼 | "AI 분석 보내기" | "AI에 보낼 글 만들기" (`checkbox` "가린 내용을 확인했어요" 켜야 켜짐, 기존 규칙 그대로) |
| 2단계 안내 상자 | canvas-soft 상자 "가린 뒤의 글만 보내고, 서버에는 저장하지 않아요." | `warning-callout` tone=neutral, 글머리 3줄: "이름·학교는 가린 뒤 복사돼요" / "우리 서버로 보내지 않아요" / "붙여넣은 글과 결과는 저장하지 않아요" (P7, 색 없음, 버튼 없음) |
| 2단계 `mask-preview` 아래 | 없음 | caption text-muted "가린 낱말은 [가림]으로 바뀌어 복사돼요." (화면의 가림 블록은 design.md대로 ink 직각 블록 ■■■ 그대로) |
| 결과 원문 머리 caption | "가린 뒤 보낸 내용이에요 · 이 기기에만 있어요" | "가린 뒤 AI에 보낸 내용이에요 · 이 기기에만 있어요" |
| 결과 원문 맨 아래 | icon/lock + "가린 내용을 확인하고 보냈어요" | icon/lock + "가린 내용을 확인하고 복사했어요" |
| 결과 AI 머리 날짜 | "2026-11-18 14:20 분석" | "2026-11-24 14:20 · 붙여넣은 AI 답으로 만들었어요" |
| 결과 끝 `disclaimer-note` | "… · 결과는 저장하지 않아요(화면을 닫으면 사라져요)" | "ⓘ AI 진단은 참고용이며 실제 평가와 다를 수 있어요 · 문장 수는 평가 점수가 아니에요 · 생기부 내용을 바꾸라는 지시가 아니에요 · 우리 서버로 보내지 않았고, 결과는 저장하지 않아요(화면을 닫으면 사라져요)" |
| 자동 결과 면접 질문 `empty-state` | "면접 질문은 AI 분석에서 만들어요" / "내일 다시 AI 분석을 쓸 수 있어요." 버튼 없음 | "면접 질문은 AI 분석에서 만들어요" / "Claude나 ChatGPT에 보내면 면접 질문도 받을 수 있어요." + `button-primary` "AI에 보내기로"(3단계로 이동) |
| 결과 확인 창 설명(새로 분석 · 다른 학과 · 나가기) | "지금 결과는 저장되지 않아 사라져요. …" | 앞에 "붙여넣은 AI 답과 "를 넣어요: "붙여넣은 AI 답과 지금 결과는 저장되지 않아 사라져요. …" 나머지 그대로 |

- 그 밖의 결과 단계 레이아웃 · 문구 · 예시 데이터(16문장, 학업 7 · 진로 6 · 공동체 3, S1~S8, 면접 질문 4개 예시, 보완점 3개)는 이전 설계 v2 절과 상세화 5-4 · 5-5 · 5-6을 그대로 따라요.

## 공통 원칙

- 앱 셸 안 화면 바탕은 Page(canvas-soft), 묶음은 선 없는 흰 카드예요. 모서리는 모두 0, 그림자는 `toast` · `bottom-sheet` · `modal`에만 써요.
- 판정 색 4쌍은 어디에도 쓰지 않아요. 예외는 3단계 답 칸 형식 오류의 `text-input-error`(위험 색 링 + icon/triangle-alert + 글자, design.md "입력칸 하나의 형식 오류만 text-input-error")뿐이에요. 이건 결과가 아니라 입력 오류 표시예요.
- Route Blue는 선택 표시(사이드바 · 레일 · 세그먼트 · 초점 행)와 결과의 근거 인용 잠깐 칠에만 써요. 3단계 버튼 · 복사 상태에는 쓰지 않아요.
- 역량 색은 결과 단계의 문장 칠 · 역량 점 · 비율 막대에만 써요(기존).
- AI가 만든 블록 머리에는 `ai-label` "AI 분석 · 참고용"을 붙여요(기존). 3단계에는 AI가 만든 내용이 없어서 `ai-label`을 두지 않아요.
- NEVER-2: 입시 결과를 점치거나 약속하는 표현, 점수 · 등급 · 순위 연출을 화면에도, AI에 보내는 요청문에도 넣지 않아요. 요청문에서 AI에게도 그런 말을 쓰지 말라고 적어요(9장 참고).
- 문구는 해요체예요. 날짜 · 글자 수 · 개수는 고정폭 숫자예요. 예시 날짜는 2026-11-24예요.
- 복사 피드백은 `toast` 하나로 끝내지 않아요(P3). 누른 버튼 바로 아래 "복사 상태 줄"이 남아 있어서, 다른 창에 다녀와도 무엇을 복사했고 다음에 무엇을 할지 보여요.

---

## 1. 그리는 프레임

- 기본 프레임 3장(G3): saenggibu-ai/390(390×844) · saenggibu-ai/768(768×1024) · saenggibu-ai/1440(1440×900). 지금처럼 **결과 단계**예요. 기존 프레임(347:310924 · 1537:139693 · 347:311136)을 지우지 말고 0-2 · 0-3의 글자만 바꿔요. 프레임을 더 만들지 않아요.
- 새 3단계와 바뀐 앞 단계는 상태 프레임(03-draft.json states)으로 그려요. 목록은 6장이에요.
- 3단계는 세 폭 모두 그려요(390-send · 768-send · 1440-send). v3에서 새로 생긴 화면이라 승인 때 함께 봐야 해요.

---

## 2. 3단계 "AI에 보내고 답 받기" — 모바일 390 × 844 (saenggibu-ai/390-send)

위에서 아래 순서예요. 좌우 패딩 16(콘텐츠 358), Page 바탕 위 흰 카드 2장. 단계형 흐름이라 하단 탭바는 숨기고 `app-bar` 뒤로가기로 2단계에 돌아가요(기존 가정 그대로).
프레임 상태: 처음 들어온 순간. 아직 복사하지 않았고 답 칸은 비어 있어요.

### M1. `app-bar` (0~56)

- 왼쪽 icon/chevron-left(44×44, 2단계로), 가운데 "생기부 AI" {typography.heading-4}. 오른쪽 보조 동작은 두지 않아요.

### M2. 단계 · 제목 (약 72~180)

- caption "단계 3/4 · **AI에 보내고 답 받기**"
- 제목 {typography.heading-2} "AI에 보내고 답을 받아요"
- 리드 {typography.body-lg} 300 "내가 쓰는 Claude나 ChatGPT에서 분석해요. 우리 서버로는 보내지 않아요."

### M3. 보내기 카드 (약 196~452) [P2, P3, P4]

흰 카드, 패딩 16.

1. 머리 {typography.heading-4} "① AI에 보내기"
2. 리드 {typography.body-sm} ink "쓰고 있는 AI를 골라요. 분석 요청과 가린 생기부가 함께 복사되고 새 창이 열려요."
3. 버튼 줄(레이어 "AI 열기 줄"): `button-outline` 2개, 같은 폭(175 · 사이 8), 높이 52.
   - 왼쪽 "Claude에서 열기", 오른쪽 "ChatGPT에서 열기". 글자 오른쪽에 icon/external-link 16 ink(새 창이 열린다는 표시).
   - 두 버튼 모두 같은 모양 · 같은 굵기 · 채움 없음. 서비스 로고 · 색 없음.
   - 누르면: ① 보낼 글 전체를 클립보드에 복사 ② 그 서비스의 새 대화 화면을 새 창(모바일은 새 탭 또는 설치된 앱)으로 열기 ③ 복사 상태 줄 바꾸기 ④ `toast` "복사했어요".
   - P2의 "모바일 하단 고정 줄 50:50"은 따르지 않아요. 화면 아래쪽은 주요 버튼 "결과 보기" 자리라서, 두 버튼은 보내기 카드 안에 둬요(같은 폭 · 같은 무게는 그대로).
4. "복사 상태 줄"(레이어 이름 그대로, role=status): 처음에는 caption text-muted "버튼을 누르면 보낼 글이 복사돼요 · 약 3,240자".
   - 복사한 뒤 바뀌는 모양은 5장 표와 상태 프레임 390-send-copied를 봐요.
5. 보조 동작 `button-pill-soft` "영역별로 나눠 보내기 ⌄"(높이 44). 누르면 아래에 "나눠 보내기 목록"이 펼쳐져요(390-send-split).
6. 카드 아래 caption text-muted "새 창이 열리지 않으면 Claude나 ChatGPT를 직접 열고 붙여넣어도 돼요."

### M4. 답 붙여넣기 카드 (약 468~732) [P5]

흰 카드, 패딩 16.

1. 머리 {typography.heading-4} "② 답 붙여넣기"
2. 라벨 {typography.title} "Claude·ChatGPT 답을 통째로 복사해 붙여넣어요"
3. `text-input` 변형 multiline(on=card, 4줄 112에서 시작, 최대 8줄 208, 그 뒤 칸 안 스크롤). 안내 글 text-faint "AI 답을 여기에 붙여넣어요".
   - 칸 안 오른쪽 위에 `button-pill-soft` "붙여넣기"(icon/clipboard 16, 누르는 영역 44). 누르면 클립보드 글을 칸에 넣어요. 브라우저가 클립보드 읽기를 막으면 칸에 포커스를 주고 caption "입력칸을 길게 눌러 붙여넣어 주세요."를 보여요.
   - 입력 중에는 `text-input-focused`(2px ink 링).
4. 칸 아래 caption text-muted "AI 답 아래쪽의 복사 버튼으로 답 전체를 복사하면 편해요."

### M5. 결과 보기 (약 748~844)

- `button-primary` "결과 보기"(전체 폭, 높이 52). 답 칸이 비어 있으면 비활성(canvas-soft 채움 + text-faint 글자).
- 버튼 위 caption text-muted "AI 답을 붙여넣으면 결과를 볼 수 있어요." (비활성 이유, 답이 들어오면 숨김)
- 화면의 주요 버튼은 이것 하나예요.

### M6. 아래쪽 (스크롤 아래)

1. `disclaimer-note`: "ⓘ 가린 뒤의 글만 복사돼요 · 우리 서버로 보내지 않아요 · 붙여넣은 답과 결과는 저장하지 않아요 · Claude·ChatGPT에 보낸 글은 그 서비스의 대화 기록에 남을 수 있어요" [P8]
2. 보조 길 한 줄: caption text-muted "Claude·ChatGPT를 쓰지 않으면 이 기기 안에서 낱말로 나눠 볼 수 있어요. 면접 질문과 보완점은 나오지 않아요." + `button-pill-soft` "낱말로 나눠 보기"(높이 44). 누르면 기존 자동 결과(390-auto)로 가요.
3. 아래 여백 32 + 안전 영역.

- 다른 창에 다녀와도 붙여넣은 글 · 가림 · 복사 상태 줄 · 답 칸 내용은 그대로예요(같은 탭을 닫지 않는 한). 저장하지 않으니 탭을 닫으면 사라져요.

---

## 3. 3단계 — 태블릿 768 × 1024 (saenggibu-ai/768-send)

- 앱 셸: 왼쪽 아이콘 레일 72(학생 홈 · 성적 · 대학 찾기 · 수시 전략 · 더보기, 수시 전략 = `sidebar-item` selected, 나머지 `sidebar-group` 접힘) + 상단 `app-bar` 56(왼쪽 `brand-logo` 폭 92 → 뒤로가기 · 제목 "생기부 AI"). 하단 탭바 없음. 기존 768 결과 프레임의 셸을 복제해요.
- 콘텐츠: 레일 오른쪽 696 영역, 좌우 패딩 24 → 648(읽는 폭 720 이내), 한 열. 글자 크기는 모바일 값이에요.
- 순서와 문구는 모바일 M2~M6과 같아요. 다른 점:
  - "AI 열기 줄" 버튼 폭 각 316(사이 16), 높이 52.
  - 답 칸 multiline 기본 6줄(160).
  - `button-primary` "결과 보기"는 전체 폭이 아니라 답 카드 아래 오른쪽 정렬 폭 240, 비활성 이유 caption은 버튼 왼쪽.
  - 1024 높이 안에 M6 `disclaimer-note`까지 보여요.

---

## 4. 3단계 — PC 1440 × 900 (saenggibu-ai/1440-send)

앱 셸은 결과 기본 프레임(1440)에서 복제해요: `sidebar` 248(`brand-logo` 124, `sidebar-group` 수시 전략만 펼침 → `sidebar-item` 수시로 · 원서·서류 체크리스트 · 입시 일정 · 상담 질문·할 일 · 생기부 AI(선택)), `page-header`(경로 caption "수시 전략 ›" + 제목 "생기부 AI", 오른쪽 `data-status-badge` · `mode-switch` · "잠금").
본문 2열: 왼쪽 동작 열 744(x 280~1024) + 사이 24 + 오른쪽 "보낼 글" 패널 360(x 1048~1408). 2단계 가림 확인 PC와 같은 틀이에요.

### P1. 왼쪽 열 머리 (y 약 96~220)

- caption "1 붙여넣기 · 2 가림 확인 · **3 AI에 보내고 답 받기** · 4 결과"
- 제목 {typography.heading-1} "AI에 보내고 답을 받아요"
- 리드 {typography.body-lg} "내가 쓰는 Claude나 ChatGPT에서 분석해요. 우리 서버로는 보내지 않아요."

### P2. 보내기 카드 (흰 카드, 패딩 24 → 안쪽 696)

- 머리 {typography.heading-4} "① AI에 보내기" + 리드 {typography.body-sm} "쓰고 있는 AI를 골라요. 분석 요청과 가린 생기부가 함께 복사되고 새 창이 열려요."
- "AI 열기 줄": `button-outline` 2개, 각 340 · 사이 16, 높이 44, "Claude에서 열기" / "ChatGPT에서 열기" + icon/external-link 16.
- "복사 상태 줄" caption text-muted "버튼을 누르면 보낼 글이 복사돼요 · 약 3,240자"
- `button-pill-soft` "영역별로 나눠 보내기 ⌄"(높이 40) + 같은 줄 caption text-muted "새 창이 열리지 않으면 Claude나 ChatGPT를 직접 열고 붙여넣어도 돼요."

### P3. 답 붙여넣기 카드 (흰 카드, 패딩 24)

- 머리 "② 답 붙여넣기" + 라벨 {typography.title} "Claude·ChatGPT 답을 통째로 복사해 붙여넣어요"
- `text-input` multiline 기본 8줄(208), 칸 안 오른쪽 위 `button-pill-soft` "붙여넣기"(높이 32). 칸 아래 caption "AI 답 아래쪽의 복사 버튼으로 답 전체를 복사하면 편해요."
- 카드 아래 오른쪽 정렬: 왼쪽에 caption text-muted "AI 답을 붙여넣으면 결과를 볼 수 있어요." + `button-primary` "결과 보기"(높이 44, 비활성).
- 그 아래 보조 길 한 줄(모바일 M6-2와 같은 문구) + `button-pill-soft` "낱말로 나눠 보기".

### P4. 오른쪽 "보낼 글" 패널 (360, 흰 카드, 패딩 24, y 96~약 860, 안에서 스크롤)

1. 머리 {typography.heading-4} "보낼 글" + caption text-muted "약 3,240자 · 문장 16개"
2. `mask-preview` 읽기 전용(가림 토글 · `checkbox` 없음): 영역 소제목 caption + 원문, 가린 자리 ink 직각 블록 ■■■, 문장 앞에 번호 caption text-muted "S1", "S2" …(AI가 문장을 번호로 가리키게 하는 표시, 9장).
3. caption text-muted "가린 낱말은 [가림]으로 바뀌어 복사돼요."
4. `button-pill-soft` "가림 다시 확인"(2단계로).
5. `disclaimer-note`(패널 맨 아래): 모바일 M6-1과 같은 문구.

- 복사한 뒤 `toast`는 오른쪽 아래(design.md)예요.

---

## 5. 3단계 상태

| 무엇 | 바뀌는 모양 · 문구 |
|---|---|
| 복사함 (P3) | "복사 상태 줄" = icon/check 16 ink + {typography.body-sm} ink "Claude용으로 복사했어요. 새 창 입력칸에 붙여넣고 보내 주세요." + 둘째 줄 caption text-muted 모바일 "입력칸을 길게 눌러 붙여넣기" / PC "Ctrl+V(맥은 ⌘V)로 붙여넣기". 누른 버튼 글자 뒤에 " · 복사함" caption(버튼 모양은 그대로, 색 없음). 다른 버튼을 누르면 문장이 "ChatGPT용으로 복사했어요. …"로 바뀌어요. 동시에 `toast` "복사했어요" 약 2초(모바일 화면 아래, PC 오른쪽 아래) |
| 나눠 보내기 (P4) | "나눠 보내기 목록" 펼침: 위 caption "글이 길어 한 번에 안 들어가면 조각으로 나눠 보내요 · 5개 중 2개 복사함"(고정폭) + caption text-muted "이미 연 AI 창에 1번부터 순서대로 붙여넣어요. 마지막 조각을 보내면 AI가 답을 써요." → 행 5개(레이어 "나눠 보내기 행", 높이 모바일 56 · PC 48, 행 사이 1px hairline-soft): 왼쪽 "1/5 교과 세특 + 분석 요청" {typography.title} + caption "1,240자", 오른쪽 `button-pill-soft` "복사"(icon/copy). 복사한 행은 오른쪽이 icon/check + caption ink "복사함" + `button-pill-soft` "다시 복사". 행 순서: 1/5 교과 세특 + 분석 요청 · 2/5 창체 자율 · 3/5 창체 동아리 · 4/5 창체 진로 · 5/5 행동특성 및 종합의견 + 답 요청. 빈 영역은 행을 만들지 않아요. 접으면 `button-pill-soft` "영역별로 나눠 보내기 ⌃" |
| 답 붙여넣음 (P5) | 답 칸에 가상 답 앞부분(json 코드 블록 첫 줄과 { "version": 1, "sentences": [ … 가 보이는 4줄) + 칸 아래 caption "4,812자". 비활성 이유 caption 숨김, `button-primary` "결과 보기" 켜짐 |
| 형식 오류 (P6) | "결과 보기"를 눌렀는데 형식이 맞지 않을 때. 답 칸 = `text-input-error`(2px 위험 색 링) + 아래 icon/triangle-alert 14 + caption 위험 색 "답의 형식이 맞지 않아 결과를 만들 수 없어요." → 다음 행동 {typography.body-sm} ink "아래 문장을 복사해 같은 AI 대화창에 보내고, 새로 받은 답을 다시 붙여넣어 주세요." → `button-outline` "AI에게 다시 보낼 문장 복사"(icon/copy, 높이 모바일 44 · PC 40). 토스트만으로 알리지 않아요. 답 칸 글을 고치거나 지우면 오류 표시가 사라져요. `button-primary` "결과 보기"는 켜진 채로 둬요 |
| 답이 끊김 | 형식 오류와 같은 모양, 원인 "답이 중간에 끊긴 것 같아요." 다음 행동 "아래 문장을 같은 대화창에 보내 끝까지 받은 뒤, 답 전체를 다시 붙여넣어 주세요." 버튼 같음(보낼 문장 내용만 다름, 9장) |
| 보낸 글을 그대로 붙여넣음 | 답 칸에 앱이 복사한 요청문이 그대로 들어온 경우. 같은 모양, 원인 "보낸 글을 그대로 붙여넣은 것 같아요." 다음 행동 "AI가 쓴 답을 복사해 붙여넣어 주세요." 이때는 다시 보낼 문장 버튼을 두지 않아요 |
| 다시 보낼 문장 복사함 | `button-outline` 아래 "복사 상태 줄" icon/check + "다시 보낼 문장을 복사했어요. 같은 대화창에 붙여넣어 보내 주세요." + `toast` "복사했어요" |
| 복사 실패 | 브라우저가 클립보드 쓰기를 막은 경우. 보내기 카드 안 "화면 오류 줄": icon/triangle-alert 20 ink + {typography.body} "복사하지 못했어요. 아래 글을 길게 눌러 모두 선택한 뒤 복사해 주세요."(PC "… 글을 모두 선택(Ctrl+A)한 뒤 복사해 주세요.") → 그 아래 읽기 전용 `text-input` multiline(보낼 글 전체, 8줄 + 칸 안 스크롤). 새 창은 그대로 열려요. 판정 색 없음 |
| 일부 문장만 읽음 | 형식은 맞지만 답에 없는 문장 번호가 있거나 평가항목 이름이 10개 밖일 때는 오류로 막지 않고 그 항목만 빼요. 결과 AI 머리 아래 caption text-muted "AI 답에서 읽지 못한 문장 2개는 나누지 않은 문장으로 뒀어요." (프레임 없음) |

- 오류 원인 문장은 "무엇이 틀렸는지 + 어떻게 고치는지"를 함께 써요(design.md Voice).
- 형식 오류가 3번 이어져도 막지 않아요. 3번째부터 다음 행동 아래 caption text-muted "계속 안 되면 낱말로 나눠 보거나, 새 대화창에서 처음부터 다시 보내 보세요."를 더해요.

---

## 6. 상태 프레임 목록 (03-draft.json states에만, frames는 기본 3장)

### 6-1. 새로 그리는 것 (3단계, 14장)

| 프레임 | 내용 |
|---|---|
| saenggibu-ai/390-send | 2장 M1~M5 (처음, 복사 전 · 답 칸 빔 · 결과 보기 꺼짐) |
| saenggibu-ai/768-send | 3장 |
| saenggibu-ai/1440-send | 4장 |
| saenggibu-ai/390-send-copied | "Claude에서 열기"를 누르고 돌아온 순간: 복사함 상태 줄 + 버튼 " · 복사함" + `toast` "복사했어요" |
| saenggibu-ai/1440-send-copied | "ChatGPT에서 열기" 복사함 + 오른쪽 아래 `toast` |
| saenggibu-ai/390-send-split | 나눠 보내기 펼침, 5개 중 2개 복사함(1/5 · 2/5 행 복사함, 나머지 "복사"). 화면이 보내기 카드부터 보이게 스크롤한 위치 |
| saenggibu-ai/1440-send-split | 같은 상태, 왼쪽 열 보내기 카드 안 |
| saenggibu-ai/390-send-pasted | 복사함 상태 줄 + 답 칸에 답 붙여넣음 + `button-primary` 켜짐. 답 칸이 보이게 스크롤한 위치 |
| saenggibu-ai/390-send-format-error | 형식 오류 (5장 표) |
| saenggibu-ai/1440-send-format-error | 형식 오류, 왼쪽 열 답 카드 안 |
| saenggibu-ai/390-send-truncated | 답이 끊김 |
| saenggibu-ai/390-send-echo | 보낸 글을 그대로 붙여넣음(다시 보낼 문장 버튼 없음) |
| saenggibu-ai/390-send-resend-copied | 형식 오류 + "다시 보낼 문장을 복사했어요" 상태 줄 + `toast` |
| saenggibu-ai/390-send-copy-fail | 복사 실패 화면 오류 줄 + 읽기 전용 보낼 글 칸 |

### 6-2. 고쳐 그리는 것 (기존 프레임, 글자만)

- 1단계: 390-paste · 1440-paste · 390-paste-filled · 390-paste-max → 단계 caption 4단계, 리드 문구(0-3).
- 2단계: 390-mask · 1440-mask · 390-mask-checked · 390-mask-no-words → 단계 caption, 주요 버튼 "AI에 보낼 글 만들기", 안내 상자를 `warning-callout` tone=neutral 3줄로, `mask-preview` 아래 "[가림]" caption.
- 결과: 기본 3장 + 390-text · 390-text-focus · 1440-focus · 390-questions · 1440-questions · 1440-questions-empty · 1440-flash · 390-gaps · 1440-gaps · 390-auto · 1440-auto-questions · 390-no-sentences → 단계 caption "단계 4/4 · 결과"(PC는 4단계 한 줄), 원문 caption 2곳, AI 머리 날짜 줄, 끝 `disclaimer-note`, 1440-auto-questions의 `empty-state`(0-3).
- 확인 창: 390-restart-confirm · 1440-restart-confirm · 1440-restart-toast · 390-leave-confirm · 1440-leave-confirm → 설명 앞 "붙여넣은 AI 답과 ". 1440-restart-toast의 `toast`는 "결과를 지우고 1단계로 돌아왔어요. 붙여넣은 글은 그대로예요." 그대로.

### 6-3. 지우는 것

- saenggibu-ai/390-mask-error · 1440-mask-limit · 390-mask-offline · 390-loading · 1440-loading (우리 서버 AI 경로). Figma 노드도 지우고 states에서도 빼요.

합계 states 39장(새 14 · 고침 25), 기본 프레임 3장.

---

## 7. 결과 단계 구성 요약 (기존 유지, 참고)

- 모바일 390: `app-bar`("새로 분석" `button-pill-soft`) → 단계 caption → 제목 "내 기록을 역량별로 나눴어요" · 리드 → `ai-label` + 날짜 줄 + 참고용 caption → 평가 항목 요약(`competency-bar` + "학업 7 · 진로 6 · 공동체 3" + "문장 수는 나눈 문장의 개수예요. 평가 점수가 아니에요." + 빠진 항목 알림) → `competency-card` 3장 → `segmented-control` 원문 색칠 · 면접 질문 10 · 보완점(`segmented-control-active`) → 원문 `mask-preview` + `competency-highlight` / 면접 질문 행 + `evidence-quote` / 보완점 행 → `disclaimer-note` → `button-outline` "다른 학과로 다시 분석하기".
- 태블릿 768: 레일 72 + `app-bar`, 모바일과 같은 한 열 순서(기존 768 프레임 레이아웃 그대로).
- PC 1440: `sidebar` + `page-header` → 왼쪽 열 744(머리 → `segmented-control` → 원문 색칠 `mask-preview` + `competency-highlight` + 말풍선) + 오른쪽 평가 항목 패널 360(`ai-label` · `competency-bar` · 빠진 항목 알림 · `competency-card` 3장 · `disclaimer-note`).

---

## 8. 사용 컴포넌트

`app-bar`, `sidebar`, `sidebar-group`, `sidebar-item`, `page-header`, `brand-logo`, `mode-switch`, `data-status-badge`, `button-primary`, `button-outline`, `button-pill-soft`, `text-input`, `text-input-focused`, `text-input-error`, `checkbox`, `mask-preview`, `warning-callout`, `disclaimer-note`, `toast`, `empty-state`, `ai-label`, `competency-bar`, `competency-card`, `competency-highlight`, `evidence-quote`, `segmented-control`, `segmented-control-active`, `bottom-sheet`, `modal`

- 컴포넌트가 없는 요소(한글 레이어 이름): 단계 표시 → caption, "AI 열기 줄" → `button-outline` 2개 묶음, "복사 상태 줄" → 아이콘 + 글자 줄, "나눠 보내기 목록" · "나눠 보내기 행" → 흰 카드 안 1px hairline-soft 구분 행, "화면 오류 줄" → design.md 정의 그대로, 그 밖의 결과 단계 이름("빠진 항목 알림", "역량 범례", "역량 말풍선", "면접 질문 행", "보완점 행", "가린 낱말 칩", "푼 가림 되돌리기", "잠깐 칠 (1.2초)")은 기존 그대로.

---

## 9. 보낼 글 구성 (그리지 않음 · 구현 메모)

앱이 만들어 클립보드에 넣는 글이에요. 화면에는 PC "보낼 글" 패널과 복사 실패 상태에서만 보여요.

1. 분석 요청(앞부분, 고정 문장): 학생 생기부 문장을 대교협 공통 평가요소 10개(학업성취도 · 학업태도 · 탐구력 · 교과 이수 노력 · 교과 성취도 · 진로 탐색 · 협업과 소통 · 나눔과 배려 · 성실·규칙준수 · 리더십) 중 하나로 나누기, 면접 예상 질문 10개(질문 · 질문 의도 · 연결 문장 번호), 남은 학기에 해볼 활동 3~5개(생기부 문장을 고쳐 쓰라는 말 금지). 점수 · 등급 · 순위를 매기거나 대학 입학 결과를 점치는 말을 쓰지 말 것. 문장은 번호로만 가리키고 다시 쓰지 말 것. 답은 JSON 코드 블록 하나로만.
2. 희망 학과 한 줄.
3. 가린 생기부: 영역 소제목 + 문장마다 "[S1] …" 번호. 가린 낱말은 "[가림]".
4. 끝: "위 형식으로만 답해 주세요."

- 답 형식(검사 기준): version · sentences[{id, item}] · questions[{q, intent, id}] · gaps[{text, item}]. 앱은 답 글에서 첫 JSON 블록만 읽고, 앞뒤 설명은 무시해요. 근거 인용(`evidence-quote`)과 원문 칠은 AI가 쓴 글이 아니라 앱이 가진 원문 문장(번호로 찾음)을 보여요(R-AI-003).
- 나눠 보내기: 1번 조각에 분석 요청 + "조각 n개를 다 받은 뒤 답해 주세요"를, 마지막 조각에 "이제 답해 주세요"를 붙여요. 문장 번호는 조각을 넘어 이어져요.
- AI에게 다시 보낼 문장: 형식 오류 = "방금 답을 위에서 정한 JSON 형식 하나로만 다시 써 주세요. 설명 문장은 빼 주세요." / 끊김 = "답이 중간에 끊겼어요. 처음부터 JSON 블록 하나로 끝까지 다시 써 주세요."
- 새 창 주소: Claude = https://claude.ai/new , ChatGPT = https://chatgpt.com/ . 주소에 생기부 글을 넣지 않아요(클립보드로만 옮겨요).
- 앱은 붙여넣은 답 · 결과를 localStorage 등 어디에도 쓰지 않아요(화면 메모리에만).

---

## 10. 디자이너 메모

1. 기본 프레임 3장(결과)은 글자만 고쳐요(0-2 · 0-3). 레이아웃 · 좌표 · node id를 건드리지 않아요.
2. 새 3단계는 1440-mask를 복제해 1440-send부터 그리고 → 390-mask를 복제해 390-send → 768 결과 프레임의 셸을 복제해 768-send → 나머지 상태 11장은 각 send 프레임을 복제해요.
3. 6-3의 5장을 지우고, 6-2의 글자 고침을 한 번에 해요.
4. 레이어 이름 = 컴포넌트 이름(`button-outline`, `text-input-error`, `toast`, `warning-callout`, `disclaimer-note` …). 컴포넌트가 없는 것은 한글 이름("AI 열기 줄", "복사 상태 줄", "나눠 보내기 목록", "나눠 보내기 행", "화면 오류 줄").
5. 색 확인: Claude · ChatGPT 브랜드 색 · 로고 없음. 위험 색은 형식 오류 프레임의 `text-input-error` 링 · 아이콘 · 글자에만. Route Blue는 사이드바 · 레일 선택 표시에만(3단계 본문에는 없음). 역량 색은 결과 프레임에만.
6. 그림자는 `toast` · `bottom-sheet` · `modal`에만.
7. 글꼴 Pretendard(없으면 IBM Plex Sans KR), 굵기 300/400/600/700, 자간 0, 숫자 고정폭(글자 수 "약 3,240자", "5개 중 2개").
8. Figma MCP 호출 한도가 있으니 5장 안팎씩 나눠 그리고 다른 화면 디자이너 작업과 동시에 돌리지 않아요.

---

## 11. design.md 수정 제안

1. 생기부 AI Responsive Strategy 행 갱신: "붙여넣기 → 가림 확인 → AI에 보내고 답 받기(내 Claude·ChatGPT에 복사 · 새 창, 답 붙여넣기) → 결과" 4단계, PC 3단계 = 왼쪽 동작 열 + 오른쪽 "보낼 글" 패널 360. 지금 행에는 3단계가 없어요.
2. "복사 상태 줄"이 정의돼 있지 않아요. 복사 뒤 사용자가 다른 창으로 떠나는 흐름이라 `toast`만으로는 부족해서, 누른 버튼 아래 남는 줄(icon/check 16 ink + {typography.body-sm} ink 문장 + caption 다음 할 일, role=status)로 그렸어요. 공용 패턴으로 올려 주세요.
3. `button-outline` 아이콘 오른쪽 자리는 chevron-down용으로만 적혀 있어요. 새 창 열기 icon/external-link 16을 글자 오른쪽에 두는 경우를 더해 주세요. 외부 서비스 이름 버튼은 로고 · 브랜드 색 없이 같은 무게로 나란히 둔다는 규칙도 함께 적어 주면 좋겠어요.
4. "나눠 보내기 행"(이름 + 글자 수 + 오른쪽 복사 버튼 + 복사함 표시) 같은 단순 목록 행 컴포넌트가 없어요. 이전 제안의 일반 접힘 행과 함께 목록 행 하나를 정해 주세요.
5. `text-input` multiline 칸 안 "붙여넣기" 버튼 자리(오른쪽 위, `button-pill-soft`)가 정의에 없어요.
6. `text-input-error` 아래에 "다음 행동 한 줄 + `button-outline` 하나"를 붙이는 조합이 정의에 없어요. 지금은 오류 문구 한 줄까지만 있어요.
7. `mask-preview`: "복사 · 보낼 때 가린 낱말은 [가림] 글자로 바뀜", "읽기 전용 상태(토글 · `checkbox` 없음)", "문장 번호 S1… 표시"를 정의에 넣어 주세요.
8. 단계 표시: 4단계가 되면서 모바일은 "단계 n/4 · 이름" 텍스트로 줄였어요. `score-bar` 변형 progress(단계 진행)로 바꿀지 정해 주세요.
9. design.md 밖이지만 docs/prd.md 6-8 · 9장 R-AI-002(1회 재요청) · 사용량 한도 등 우리 서버 AI 문장이 04_prd.md 안 만들 것 2와 맞지 않아요. PRD 갱신이 필요해요.
10. 이전 설계의 남은 제안(접힘 행, 단계형 화면 탭바 숨김, 역량 범례 · 말풍선, 자동 결과 배지, 지울 수 있는 칩, 텍스트 버튼, 글자 수 상한 표시)은 그대로 남아 있어요.

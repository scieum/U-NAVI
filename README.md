<p align="center">
  <img src="app/public/icons/icon-192.png" width="96" alt="U:NAVI">
</p>

<h1 align="center">U:NAVI</h1>

<p align="center">
  2028 대입을 준비하는 학생과 선생님을 위한 진학 준비 도구<br>
  성적 이해 · 대학별 환산 · 수시 6장 설계 · 상담을 한곳에서
</p>

<p align="center">
  <a href="https://jinhak-gwe.vercel.app"><b>웹에서 바로 쓰기</b></a> ·
  <a href="https://github.com/scieum/jinhak_gwe/releases/latest"><b>교사용 Windows 프로그램 내려받기</b></a>
</p>

---

## 무엇을 할 수 있나요

| | 기능 | 설명 |
|---|---|---|
| 01 | **2028 전형계획** | 대학별 모집 인원, 전형 요소, 수능최저, 일정을 살펴봐요. |
| 02 | **내 성적 이해** | 학기별 성적을 정리하고 5등급 성적의 위치를 9등급 기준 추정 범위로 읽어요. |
| 03 | **대학별 환산** | 대학마다 다른 반영 교과·비율을 적용한 점수와 산출 근거를 함께 보여 줘요. |
| 04 | **수시 6장 설계** | 관심 대학과 전형을 배치하고 일정·조건을 살펴 지원 조합을 준비해요. |
| 05 | **모의고사·최저** | 모의고사 성적과 목표 전형의 수능최저 기준을 함께 비교해요. |
| 06 | **선생님과 상담** | 상담카드(파일·QR)로 계획을 전하고, 선생님은 학급 단위로 상담을 이어가요. |

인쇄용 자료도 만들 수 있어요.

- **수시로 리포트** — 수시 6장 계획을 A4 PDF로 묶어 학부모·선생님과 공유
- **상담 처방전** — 상담 후 A4 한 장으로 위치 진단과 다음 할 일 정리

## 사용 방법

**학생** — [jinhak-gwe.vercel.app](https://jinhak-gwe.vercel.app)에 접속하면 설치 없이 쓸 수 있어요. 홈 화면에 추가하면 앱처럼 열려요(PWA). 휴대폰·태블릿·PC를 모두 지원해요.

**선생님** — 교사 기능은 Windows 교사용 프로그램에서만 써요. 프로그램에는 학생 기능도 모두 들어 있어요(웹은 학생 기능만).

1. [Releases](https://github.com/scieum/jinhak_gwe/releases/latest)에서 `unavi-teacher-setup.exe`를 내려받아요.
2. ‘Windows PC 보호’ 창이 뜨면 **추가 정보 → 실행**을 눌러요(전자 서명 전 시범판이라 나오는 안내예요).
3. 관리자 권한 없이 설치돼요. 새 버전은 프로그램을 켤 때 받아 두었다가 닫을 때 설치돼요.

## 개인정보

- 학생 모드의 성적·지원 계획은 **이용하는 기기의 브라우저(IndexedDB)에만** 저장돼요. 성적을 서버로 보내는 기능은 없어요.
- 교사용 프로그램의 학급 명단·성적·상담 메모는 **설치한 PC 안에만** 저장되고, 선생님이 ‘서버에 저장’을 누를 때만 백업돼요.

## 알아 두세요

- 5→9등급 해석은 **확정 등급이 아닌 추정 범위**예요.
- 대학별 점수는 **검수가 끝난 환산 규칙이 있는 전형만** 계산해요. 검수 전이면 ‘준비 중’으로 안내해요.
- 모든 결과는 참고용이에요. 지원 전에는 각 대학의 최신 모집요강을 꼭 확인해 주세요.

## 개발

Node 24 · npm 11 · Python 3.12에서 검증해요.

```powershell
cd app
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

macOS/Linux에서는 `npm.cmd` 대신 `npm`을 써요. 전형계획·입결 조회는 환경변수 없이 실행돼요. 교사 계정·서버 기능을 쓰려면 `app/.env.example`을 참고해 `app/.env.local`을 만들어요.

| 명령 (`app/`에서) | 하는 일 |
|---|---|
| `npm test -- --maxWorkers=2` | 앱 테스트(Vitest) |
| `npm run typecheck` | 타입 검사 |
| `npm run build` | 배포용 빌드 |
| `npm run desktop` | 교사용 프로그램(Electron) 실행 |
| `npm run desktop:dist` | 설치 파일 만들기(`app/release/`) |

저장소 루트의 디자인 하네스 테스트는 `python -m unittest discover tests`로 돌려요.

**스택** — React · Vite · TypeScript · React Router · Dexie(IndexedDB) · Supabase · Electron · Vitest

### 폴더

```
app/       웹 앱과 교사용 프로그램 (src/screens, src/engine 계산 엔진, public/data 실행용 데이터)
docs/      제품 요구사항(prd.md), 디자인 가이드(design.md), 하네스 문서
rules/     디자인 규칙 SSOT (design-rules.json)
scripts/   디자인 게이트·판정 스크립트
supabase/  교사 계정 백업용 스키마
work/      화면별 디자인 산출물(조사·설계·Figma 시안 기록)
```

### 데이터

실행용 입결·전형계획 JSON은 `app/public/data/`에 들어 있어 따로 수집하지 않아도 돼요. 수집 원본 PDF/HWP/ZIP·중간 파일·개인 설정은 Git에서 빼고 로컬에만 둬요. 검수 전 입결·전형계획은 참고 조회용이며 판정에 쓰지 않아요.

- [앱 구현·계산 엔진 안내](app/README.md)
- [구현 기록](app/IMPLEMENTATION.md)
- [전형계획 출처와 수집 범위](work/_data/admission-plans/README.md)

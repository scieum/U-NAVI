"""사용 가이드(/guide) 화면 캡처: app/public/guide/<할 일 id>.webp 를 샘플 데이터 화면으로 다시 찍는다.

사용: python app/tools/guide_shots.py   (화면이 바뀌면 이걸 다시 돌리면 전부 새로 찍혀요)
빌드·미리보기·샘플 시드·시계 고정(SAMPLE_TODAY)은 G5 게이트(impl_gate.App)를 그대로 써요.
학생 = 390×844 첫 화면, 선생님 = 1440×900. 키는 app/src/data/guide.ts 의 할 일 id 와 같아요.
"""
import io
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from impl_gate import App, ROOT  # noqa: E402

OUT = ROOT / "app" / "public" / "guide"
PHONE, PC = (390, 844), (1440, 900)
# (키, 경로, 뷰포트, 차례로 누를 버튼 이름 — 단계에 나오는 버튼 상태를 보여 주려고)
STUDENT = [
    ("grade-input", "/grade-input", []),
    ("five-to-nine", "/five-to-nine", []),
    ("univ-score", "/univ-score", []),
    ("admissions", "/admissions-list", []),
    ("susiro", "/susiro", []),
    ("mock-score", "/mock-score", []),
    ("send", "/susiro", ["상담카드 보내기"]),
    ("backup", "/grade-input?backup=1", []),
]
TEACHER = [
    ("t-import", "/teacher/score-import", []),
    ("t-cards", "/teacher/card-collect", ["카드 받기"]),
    ("t-counsel", "/teacher/counsel", []),
    ("t-minimum", "/teacher/minimum-board", []),
    ("t-results", "/teacher/result-summary", []),
    ("t-sync", "/teacher/teacher-dashboard", ["학급 관리"]),
]
# 학급을 지운 뒤 찍는 것(빈 우리 반 홈) — 샘플 학급이 지워지므로 맨 마지막에 찍어요
TEACHER_EMPTY = [
    ("t-install", "/teacher/teacher-dashboard", []),
    ("t-class", "/teacher/teacher-dashboard", ["학급 만들기"]),
]
# t-student 는 PC 프로그램(app:// 주소)에서만 사이드바에 '학생 기능' 묶음이 보여 웹 빌드로는 찍을 수 없어요.


def click(p, name):
    loc = p.get_by_role("button", name=name, exact=True)
    if not loc.count():
        loc = p.get_by_text(name, exact=True)  # 학급 관리 같은 <summary>
    loc.first.click(timeout=10_000)


def shoot(app, key, route, size, names):
    p = app.page
    p.set_viewport_size({"width": size[0], "height": size[1]})
    p.evaluate("sessionStorage.clear()")  # 교사 화면을 연 뒤에도 학생 화면이 학생 셸로 뜨게(impl_gate.measure와 같음)
    p.goto(app.url + route, wait_until="networkidle", timeout=120_000)
    app._settle()
    for n in names:
        click(p, n)
        app._settle()
    if key == "t-sync":  # 학급 관리(화면 아래)를 펼친 모습이 보이게 내려요
        p.locator("details.trace-accordion").first.scroll_into_view_if_needed()
    else:
        p.evaluate("window.scrollTo(0, 0)")
    # 학생 화면엔 웹(학생만), 교사 화면엔 PC 프로그램(교사만)이라 실제로는 모드 전환이 없어요(2026-12-09) — 캡처도 같게
    p.add_style_tag(content='[role="group"][aria-label="모드 전환"]{display:none!important}')
    p.wait_for_timeout(300)
    from PIL import Image
    img = Image.open(io.BytesIO(p.screenshot(animations="disabled", caret="hide")))
    path = OUT / f"{key}.webp"
    img.convert("RGB").save(path, "WEBP", quality=72, method=6)
    print(f"{key}\t{path.relative_to(ROOT)}\t{path.stat().st_size / 1024:.0f}KB")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    app = App()
    try:
        for key, route, names in STUDENT:
            shoot(app, key, route, PHONE, names)
        for key, route, names in TEACHER:
            shoot(app, key, route, PC, names)
        # 샘플 학급 지우기(앱 버튼 그대로): 우리 반 홈 › 학급 관리 › 이 기기에서 학급 데이터 지우기 › 모두 지우기
        p = app.page
        p.goto(app.url + "/teacher/teacher-dashboard", wait_until="networkidle")
        app._settle()
        click(p, "학급 관리")
        click(p, "이 기기에서 학급 데이터 지우기")
        click(p, "모두 지우기")
        app._settle()
        for key, route, names in TEACHER_EMPTY:
            shoot(app, key, route, PC, names)
    finally:
        app.close()


if __name__ == "__main__":
    main()

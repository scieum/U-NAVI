import { Link, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { SegmentedControl } from '../components/SegmentedControl';
import { GUIDE, GUIDE_FAQ, GUIDE_UPDATED, type GuideRole } from '../data/guide';
import { MODE_HOME } from '../shell/nav';
import { Eyebrow, FAQ, SiteFooter, TEACHER_DOWNLOAD } from './About';
import '../styles/about.css';

const num = (i: number) => String(i + 1).padStart(2, '0');
// 캡처 원본 크기(app/tools/guide_shots.py 뷰포트): 학생 = 휴대폰, 선생님 = PC
const SHOT: Record<GuideRole, { width: number; height: number }> = { student: { width: 390, height: 844 }, teacher: { width: 1440, height: 900 } };

/** 사용 가이드(/guide): 서비스 소개와 같은 셸 밖 공개 페이지. 문구는 data/guide.ts, 역할은 ?role=teacher로 유지해요. */
export function Guide() {
  const [query, setQuery] = useSearchParams();
  const role: GuideRole = query.get('role') === 'teacher' ? 'teacher' : 'student';
  const content = GUIDE[role];
  const pick = (r: GuideRole) => { const next = new URLSearchParams(query); if (r === 'teacher') next.set('role', r); else next.delete('role'); setQuery(next, { replace: true }); };
  const faq = [...FAQ, ...GUIDE_FAQ];
  return <div className="about guide" data-slug="guide">
    <header className="about__nav">
      <Link to="/about" aria-label="U:NAVI 서비스 소개"><BrandLogo /></Link>
      <nav className="about__links" aria-label="사용 가이드 목차">
        <a href="#guide-start">처음 시작하기</a><a href="#guide-tasks">할 일 가이드</a><a href="#guide-faq">자주 묻는 질문</a>
      </nav>
      <Link className="about__cta about__cta--nav" to={MODE_HOME.student}>시작하기</Link>
    </header>

    <main>
      <section className="about__sec about__soft guide__hero">
        <div className="about__stack about__center">
          <Eyebrow center>USER GUIDE</Eyebrow>
          <h1 className="about__h2">U:NAVI 사용 가이드</h1>
          <p className="about__body">처음 쓰는 학생과 선생님이 할 일 순서대로 따라 할 수 있게 정리했어요.</p>
          <p className="about__caption">마지막 수정 {GUIDE_UPDATED}</p>
        </div>
        <div className="guide__roles"><SegmentedControl label="역할" value={role} onChange={pick} options={(['student', 'teacher'] as const).map(value => ({ value, label: GUIDE[value].label }))} /></div>
      </section>

      {role === 'teacher' && <section className="about__sec about__muted guide__desktop" aria-label="PC 프로그램 안내">
        <div className="about__stack about__center">
          <h2 className="about__h3s">교사 기능은 Windows PC 프로그램에서만 써요</h2>
          <p className="about__body">웹에서는 공통 기능(학생 화면)만 열려요. 프로그램에는 공통 기능도 모두 들어 있어요.</p>
          <a className="about__cta" href={TEACHER_DOWNLOAD}>Windows용 내려받기</a>
          <p className="about__caption">Windows 10·11 64비트 · 약 300MB · 무료</p>
        </div>
      </section>}

      <section id="guide-start" className="about__sec about__sec--features">
        <div className="about__stack about__center">
          <Eyebrow center>GET STARTED</Eyebrow>
          <h2 className="about__h2">처음 시작하기</h2>
          <p className="about__body">세 단계면 바로 쓸 수 있어요.</p>
        </div>
        <ol className="about__features">
          {content.start.map((s, i) => <li key={s.title} className="about__feature guide__card">
            <span className="about__badge">{num(i)}</span>
            <h3 className="about__title">{s.title}</h3>
            <p className="about__body">{s.body}</p>
            {s.to ? <Link className="t-link" to={s.to}>바로 가기 ›</Link> : s.menu ? <p className="about__small">프로그램에서 ‘{s.menu}’ 메뉴</p> : null}
          </li>)}
        </ol>
      </section>

      <section id="guide-tasks" className="about__sec about__muted">
        <div className="about__stack about__center">
          <Eyebrow center>HOW TO</Eyebrow>
          <h2 className="about__h2">할 일 가이드</h2>
          <p className="about__body">하고 싶은 일을 골라 순서대로 따라 해 보세요.</p>
        </div>
        <div className="guide__layout">
          <nav className="guide__toc" aria-label="할 일 목록">
            {content.tasks.map(t => <a key={t.id} href={`#guide-${t.id}`}>{t.title}</a>)}
          </nav>
          <ul className="guide__tasks">
            {content.tasks.map((t, i) => <li key={t.id} id={`guide-${t.id}`} className="about__feature">
              <Eyebrow>{num(i)}</Eyebrow>
              <h3 className="about__title">{t.title}</h3>
              <div className={`guide__how guide__how--${role}`}>
                {t.alt && <a className="guide__shot-link" href={`${import.meta.env.BASE_URL}guide/${t.id}.webp`} target="_blank" rel="noreferrer" aria-label={`${t.title} 화면 크게 보기`}><img className="guide__shot" src={`${import.meta.env.BASE_URL}guide/${t.id}.webp`} alt={t.alt} loading="lazy" decoding="async" {...SHOT[role]} /></a>}
                <ol className="guide__steps">{t.steps.map((s, j) => <li key={j}><span className="about__small about__accent">{j + 1}</span><p className="about__body">{s}</p></li>)}</ol>
              </div>
              {t.link ? <Link className="t-link" to={t.link.to}>{t.link.label} 화면 열기 ›</Link> : t.menu ? <p className="about__small">프로그램에서 ‘{t.menu}’ 메뉴</p> : null}
            </li>)}
          </ul>
        </div>
      </section>

      <section id="guide-faq" className="about__sec about__sec--faq">
        <div className="about__stack about__center">
          <Eyebrow center>FAQ</Eyebrow>
          <h2 className="about__h2">자주 묻는 질문</h2>
        </div>
        <ul className="about__faq guide__narrow">
          {faq.map(([q, a], i) => <li key={q}>
            <span className="about__badge">{num(i)}</span>
            <div><h3 className="about__title">{q}</h3><p className="about__body">{a}</p></div>
          </li>)}
        </ul>
      </section>

      <section className="about__sec about__soft">
        <div className="about__stack about__center">
          <h2 className="about__h2">찾는 내용이 없나요?</h2>
          <p className="about__body">서비스 소개에서 U:NAVI가 하는 일을 한눈에 볼 수 있어요.</p>
          <Link className="about__cta" to="/about">서비스 소개 보기</Link>
          <a className="t-link" href="#guide-faq">자주 묻는 질문 다시 보기 ›</a>
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}

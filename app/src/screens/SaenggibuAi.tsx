import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ButtonOutline, ButtonPrimary } from '../components/Buttons';
import { Icon } from '../components/Icon';
import { SegmentedControl } from '../components/SegmentedControl';
import { useDesktop } from '../components/TeacherBoard';
import { useSampleMode } from '../data/sample';
import { sampleSaenggibu } from '../data/sample/saenggibu';
import { COMPETENCIES, competencyOf } from '../data/competency-items';
import { AREA_MAX, MASK, RECORD_AREAS, RESEND, applyMask, autoMaskWords, buildPrompt, keywordClassify, parseReply, splitPrompt, splitSentences, summary,
  type Analysis, type RecordArea, type ReplyError, type Sentence } from '../domain/saenggibu';
import '../styles/saenggibu.css';

type Step = 'paste' | 'mask' | 'send' | 'result';
const STEPS: [Step, string][] = [['paste', '붙여넣기'], ['mask', '가림 확인'], ['send', 'AI에 보내고 답 받기'], ['result', '결과']];
const fmt = (n: number) => n.toLocaleString('ko-KR');
/** PC는 page-header 제목 자리에 단계 제목을 넣어요(시안 1440: 결과 · 3단계). */
function useTopHead(desktop: boolean) {
  const [el, setEl] = useState<Element | null>(null);
  useEffect(() => { setEl(desktop ? document.querySelector('.topbar__heading') : null); }, [desktop]);
  return el;
}

export function SaenggibuAi() {
  // 샘플 모드에서는 시안과 같은 결과 데모부터 보여 줘요("새로 분석"을 누르면 붙여넣기로).
  const demo = useSampleMode() ? sampleSaenggibu : null;
  const desktop = useDesktop();
  const [step, setStep] = useState<Step>(demo ? 'result' : 'paste'), [major, setMajor] = useState(demo?.major ?? ''), [areas, setAreas] = useState<Partial<Record<RecordArea, string>>>({});
  const [extra, setExtra] = useState(''), [removed, setRemoved] = useState<string[]>([]), [confirmed, setConfirmed] = useState(false);
  const [result, setResult] = useState<Analysis | null>(demo?.result ?? null), [analyzedAt, setAnalyzedAt] = useState(() => demo ? new Date(demo.analyzedAt) : new Date());
  const all = RECORD_AREAS.map(a => areas[a] ?? '').join('\n');
  const words = useMemo(() => [...new Set([...autoMaskWords(all), ...extra.split(',').map(w => w.trim()).filter(w => w.length > 1)])].filter(w => !removed.includes(w)), [all, extra, removed]);
  const masked = useMemo(() => Object.fromEntries(RECORD_AREAS.map(a => [a, applyMask(areas[a] ?? '', words)])) as Record<RecordArea, string>, [areas, words]);
  const sentences = useMemo(() => splitSentences(masked), [masked]);
  const canNext = !!major.trim() && !!areas['교과 세특']?.trim();
  const show = (r: Analysis) => { setResult(r); setAnalyzedAt(new Date()); setStep('result'); };
  const restart = () => { if (result === sampleSaenggibu.result) setMajor(''); setStep('paste'); setResult(null); setConfirmed(false); };
  const n = STEPS.findIndex(([s]) => s === step);
  const steps = <p className="t-caption sg-steps">{desktop
    ? STEPS.map(([s, l], i) => <span key={s} className={s === step ? 'step-current' : 'text-muted'}>{i ? ' · ' : ''}{i + 1} {l}</span>)
    : <><span className="text-muted num">단계 {n + 1}/{STEPS.length} · </span><span className="step-current">{STEPS[n][1]}</span></>}</p>;

  return <section className="student-screen saenggibu" data-slug="saenggibu-ai" aria-label="생기부 AI">
    <div className="screen-heading"><h2 className="t-heading-1">생기부 AI</h2>{step !== 'paste' && <button type="button" className="button-pill-soft sg-new" onClick={restart}>새로 분석</button>}</div>
    {(step === 'paste' || step === 'mask') && steps}

    {step === 'paste' && <section className="result-panel" aria-label="생기부 입력">
      <h3 className="t-heading-2">생기부를 영역별로 붙여넣어 주세요</h3>
      <p className="text-muted">붙여넣은 글은 AI에 보내기 전에 이 기기 안에서 이름·학교를 먼저 가려요.</p>
      <label>희망 계열·학과<input value={major} maxLength={40} onChange={e => setMajor(e.target.value)} placeholder="예: 정책·행정" /></label>
      {RECORD_AREAS.map(a => <div key={a}><label>{a}<textarea rows={4} maxLength={AREA_MAX} value={areas[a] ?? ''} onChange={e => setAreas({ ...areas, [a]: e.target.value })} placeholder="여기에 붙여넣어 주세요" /></label>
        <span className="t-caption text-muted num saenggibu__count">{(areas[a] ?? '').length}/{AREA_MAX}</span></div>)}
      <ButtonPrimary disabled={!canNext} onClick={() => { setConfirmed(false); setStep('mask'); }}>가림 확인으로</ButtonPrimary>
      {!canNext && <p className="t-caption text-muted">희망 학과와 교과 세특을 적으면 다음으로 갈 수 있어요.</p>}
    </section>}

    {step === 'mask' && <>
      <h3 className="t-heading-2">보내기 전에 가린 내용을 확인해 주세요</h3>
      <label>더 가릴 낱말(쉼표로 구분, 내 이름·학교·선생님 이름)<input value={extra} onChange={e => setExtra(e.target.value)} placeholder="예: 홍길동, 한빛" /></label>
      <div className="mask-words" aria-label="가린 낱말">{words.length ? words.map(w => <button key={w} className="data-status-badge" onClick={() => setRemoved([...removed, w])} aria-label={`${w} 가림 풀기`}>{w} ✕</button>)
        : <span className="text-muted t-caption">자동으로 가린 낱말이 없어요. 이름 등을 위 칸에 적어 주세요.</span>}
        {removed.length > 0 && <button className="text-button" onClick={() => setRemoved([])}>푼 가림 되돌리기</button>}</div>
      <div className="mask-preview">{RECORD_AREAS.filter(a => masked[a].trim()).map(a => <div key={a}><p className="t-caption text-muted">{a}</p><p>{masked[a]}</p></div>)}</div>
      <p className="t-caption text-muted">가린 낱말은 [가림]으로 바뀌어 복사돼요.</p>
      <label className="checkbox-label"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> 가린 내용을 확인했어요</label>
      <div className="toolbar"><ButtonOutline onClick={() => setStep('paste')}>뒤로</ButtonOutline>
        <ButtonPrimary disabled={!confirmed || !sentences.length} onClick={() => setStep('send')}>AI에 보낼 글 만들기</ButtonPrimary></div>
      <div className="warning-callout warning-callout--neutral sg-callout"><Icon name="info" size={16} />
        <ul><li>이름·학교는 가린 뒤 복사돼요</li><li>우리 서버로 보내지 않아요</li><li>붙여넣은 글과 결과는 저장하지 않아요</li></ul></div>
    </>}

    {step === 'send' && <Send major={major.trim()} sentences={sentences} desktop={desktop} steps={steps} onBack={() => setStep('mask')} onResult={show} onLocal={() => show(keywordClassify(sentences))} />}

    {step === 'result' && result && <Result result={result} major={major} analyzedAt={analyzedAt} steps={steps} onRestart={restart} onSend={() => setStep('send')} />}
  </section>;
}

type AiName = 'Claude' | 'ChatGPT';
// 새 대화 주소만 열어요. 생기부 글은 주소에 넣지 않고 클립보드로만 옮겨요(02-spec 9장).
const AI_URL: Record<AiName, string> = { Claude: 'https://claude.ai/new', ChatGPT: 'https://chatgpt.com/' };
const SEND_NOTE = '가린 뒤의 글만 복사돼요 · 우리 서버로 보내지 않아요 · 붙여넣은 답과 결과는 저장하지 않아요 · Claude·ChatGPT에 보낸 글은 그 서비스의 대화 기록에 남을 수 있어요';
const REPLY_ERROR: Record<ReplyError, [string, string]> = {
  format: ['답의 형식이 맞지 않아 결과를 만들 수 없어요.', '아래 문장을 복사해 같은 AI 대화창에 보내고, 새로 받은 답을 다시 붙여넣어 주세요.'],
  truncated: ['답이 중간에 끊긴 것 같아요.', '아래 문장을 같은 대화창에 보내 끝까지 받은 뒤, 답 전체를 다시 붙여넣어 주세요.'],
  echo: ['보낸 글을 그대로 붙여넣은 것 같아요.', 'AI가 쓴 답을 복사해 붙여넣어 주세요.'],
};
const writeClip = (text: string) => navigator.clipboard?.writeText(text) ?? Promise.reject(new Error('clipboard'));

/** 3단계 "AI에 보내고 답 받기"(Figma saenggibu-ai/390-send 1618:139425 · 768-send 1619:142628 · 1440-send 1619:140485). 복사 · 새 창 · 붙여넣기는 모두 학생이 해요. */
function Send({ major, sentences, desktop, steps, onBack, onResult, onLocal }: { major: string; sentences: Sentence[]; desktop: boolean; steps: ReactNode;
  onBack: () => void; onResult: (r: Analysis) => void; onLocal: () => void }) {
  const prompt = useMemo(() => buildPrompt(major, sentences), [major, sentences]), pieces = useMemo(() => splitPrompt(major, sentences), [major, sentences]);
  const [copied, setCopied] = useState<AiName | null>(null), [copyFail, setCopyFail] = useState(false), [split, setSplit] = useState(false), [pieceDone, setPieceDone] = useState<number[]>([]);
  const [reply, setReply] = useState(''), [error, setError] = useState<ReplyError | null>(null), [fails, setFails] = useState(0), [resent, setResent] = useState(false), [pasteHint, setPasteHint] = useState(false);
  const [toast, setToast] = useState(false), field = useRef<HTMLTextAreaElement>(null), topHead = useTopHead(desktop);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(false), 2000); return () => window.clearTimeout(t); }, [toast]);
  const about = `약 ${fmt(Math.round(prompt.length / 10) * 10)}자`;
  const open = (ai: AiName) => {
    const done = writeClip(prompt); // 새 창이 포커스를 가져가기 전에 복사를 시작해요
    window.open(AI_URL[ai], '_blank', 'noopener');
    done.then(() => { setCopied(ai); setCopyFail(false); setToast(true); }, () => setCopyFail(true));
  };
  const copyPiece = (i: number) => writeClip(pieces[i].text).then(() => { setPieceDone(d => d.includes(i) ? d : [...d, i]); setCopyFail(false); setToast(true); }, () => setCopyFail(true));
  const resend = (e: Exclude<ReplyError, 'echo'>) => writeClip(RESEND[e]).then(() => { setResent(true); setToast(true); }, () => setCopyFail(true));
  const paste = () => (navigator.clipboard?.readText() ?? Promise.reject(new Error('clipboard'))).then(t => { setReply(t); setError(null); setPasteHint(false); },
    () => { field.current?.focus(); setPasteHint(true); });
  const check = () => { const r = parseReply(reply, sentences);
    if (typeof r === 'string') { setError(r); setFails(f => f + 1); setResent(false); } else onResult(r); };
  const status = (text: string, sub?: string) => <div className="sg-copy" role="status"><Icon name="check" size={16} /><p><span className="sg-copy__text">{text}</span>{sub && <span className="t-caption text-muted">{sub}</span>}</p></div>;
  const note = <p className="disclaimer-note sg-disclaimer"><Icon name="info" size={16} /><span>{SEND_NOTE}</span></p>;
  const title = 'AI에 보내고 답을 받아요', lead = '내가 쓰는 Claude나 ChatGPT에서 분석해요. 우리 서버로는 보내지 않아요.';
  const newWindow = <p className="t-caption text-muted">새 창이 열리지 않으면 Claude나 ChatGPT를 직접 열고 붙여넣어도 돼요.</p>;
  const areaIds = (a: RecordArea) => sentences.filter(s => s.area === a).map(s => `[S${s.index + 1}]`).join(' ');
  const textWithMask = (t: string) => t.split(MASK).flatMap((part, i) => i ? [<span key={`m${i}`} className="mask-block" role="img" aria-label="가린 낱말" />, part] : [part]);

  return <div className="sg-send">
    {topHead && createPortal(<><h1 className="sg-top-title">{title}</h1><p className="sg-top-lead">{lead}</p></>, topHead)}
    <div className="sg-send__main">
      <div className="sg-head">{steps}{!topHead && <><h3 className="sg-title">{title}</h3><p className="sg-lead">{lead}</p></>}</div>

      <section className="sg-box sg-send__card" aria-label="AI에 보내기">
        <h3 className="sg-send__h">① AI에 보내기</h3>
        <p className="sg-send__lead">쓰고 있는 AI를 골라요. 분석 요청과 가린 생기부가 함께 복사되고 새 창이 열려요.</p>
        <div className="sg-open">{(['Claude', 'ChatGPT'] as AiName[]).map(ai => <ButtonOutline key={ai} onClick={() => open(ai)}>
          <Icon name={!desktop && copied === ai ? 'check' : 'external-link'} size={20} />{ai}에서 열기{desktop && copied === ai && <span className="t-caption"> · 복사함</span>}</ButtonOutline>)}</div>
        {copyFail ? <><div className="sg-screen-error" role="alert"><Icon name="triangle-alert" size={20} /><p>{desktop ? '복사하지 못했어요. 아래 글을 모두 선택(Ctrl+A)한 뒤 복사해 주세요.' : '복사하지 못했어요. 아래 글을 길게 눌러 모두 선택한 뒤 복사해 주세요.'}</p></div>
            <textarea className="sg-field" readOnly rows={8} value={prompt} aria-label="보낼 글" onFocus={e => e.currentTarget.select()} /></>
          : copied ? status(`${copied}용으로 복사했어요. 새 창 입력칸에 붙여넣고 보내 주세요.`, desktop ? 'Ctrl+V(맥은 ⌘V)로 붙여넣기' : '입력칸을 길게 눌러 붙여넣기')
          : <p className="t-caption text-muted num" role="status">버튼을 누르면 보낼 글이 복사돼요 · {about}</p>}
        <div className="sg-split-row"><button type="button" className="button-pill-soft" aria-expanded={split} onClick={() => setSplit(!split)}>{!split && <Icon name="chevron-down" size={20} />}영역별로 나눠 보내기</button>{desktop && !split && newWindow}</div>
        {split && <div className="sg-split" aria-label="나눠 보내기 목록">
          <p className="t-caption">글이 길어 한 번에 안 들어가면 조각으로 나눠 보내요{desktop ? ' · ' : <br />}<span className="num">{pieces.length}개 중 {pieceDone.length}개 복사함</span></p>
          <p className="t-caption text-muted">이미 연 AI 창에 1번부터 순서대로 붙여넣어요. 마지막 조각을 보내면 AI가 답을 써요.</p>
          <ul>{pieces.map((p, i) => <li key={p.label} className="sg-split__row">
            <span className="sg-split__name"><span className="sg-split__label">{p.label}</span><span className="t-caption text-muted num">{fmt(p.text.length)}자</span></span>
            {pieceDone.includes(i) && <span className="t-caption sg-split__done"><Icon name="check" size={16} />복사함</span>}
            <button type="button" className="button-pill-soft" onClick={() => copyPiece(i)}>{pieceDone.includes(i) ? '다시 복사' : '복사'}</button></li>)}</ul>
        </div>}
        {(!desktop || split) && newWindow}
      </section>

      <section className="sg-box sg-send__card" aria-label="답 붙여넣기">
        <h3 className="sg-send__h">② 답 붙여넣기</h3>
        <label className="sg-send__label" htmlFor="sg-reply">Claude·ChatGPT 답을 통째로 복사해 붙여넣어요</label>
        <div className="sg-reply"><textarea id="sg-reply" ref={field} className={`sg-field${error ? ' is-error' : ''}`} rows={4} value={reply} aria-invalid={!!error}
          placeholder="AI 답을 여기에 붙여넣어요" onChange={e => { setReply(e.target.value); setError(null); }} />
          <button type="button" className="button-pill-soft" onClick={paste}>붙여넣기</button></div>
        {error && <p className="sg-input-error t-caption"><Icon name="triangle-alert" size={14} />{REPLY_ERROR[error][0]}</p>}
        {pasteHint && <p className="t-caption">입력칸을 길게 눌러 붙여넣어 주세요.</p>}
        {reply && !error && <p className="t-caption text-muted num">{fmt(reply.length)}자</p>}
        {error ? <>
          <p className="sg-send__lead">{REPLY_ERROR[error][1]}</p>
          {error !== 'echo' && <ButtonOutline className="sg-resend" onClick={() => resend(error)}>AI에게 다시 보낼 문장 복사</ButtonOutline>}
          {resent && status('다시 보낼 문장을 복사했어요. 같은 대화창에 붙여넣어 보내 주세요.')}
          {fails >= 3 && <p className="t-caption text-muted">계속 안 되면 낱말로 나눠 보거나, 새 대화창에서 처음부터 다시 보내 보세요.</p>}
        </> : <p className="t-caption text-muted">AI 답 아래쪽의 복사 버튼으로 답 전체를 복사하면 편해요.</p>}
      </section>

      <div className="sg-go">{!reply.trim() && <p className="t-caption text-muted">AI 답을 붙여넣으면 결과를 볼 수 있어요.</p>}
        <ButtonPrimary disabled={!reply.trim()} onClick={check}>결과 보기</ButtonPrimary></div>
      {!desktop && note}
      <div className="sg-local"><p className="t-caption text-muted">Claude·ChatGPT를 쓰지 않으면 이 기기 안에서 낱말로 나눠 볼 수 있어요. 면접 질문과 보완점은 나오지 않아요.</p>
        <button type="button" className="button-pill-soft" onClick={onLocal}>낱말로 나눠 보기</button></div>
    </div>

    {desktop && <aside className="sg-box sg-outbox" aria-label="보낼 글">
      <h3 className="sg-send__h">보낼 글</h3>
      <p className="t-caption text-muted num">{about} · 문장 {sentences.length}개</p>
      <div className="sg-outbox__text">{RECORD_AREAS.filter(a => sentences.some(s => s.area === a)).map(a => <div key={a} className="sg-area">
        <p className="t-caption text-muted">{a} · {areaIds(a)}</p><p className="sg-outbox__para">{sentences.filter(s => s.area === a).map(s => <span key={s.index}>{textWithMask(s.text)} </span>)}</p></div>)}
        <p className="t-caption text-muted sg-lock"><Icon name="lock" size={16} />보낸 뒤에는 가림을 바꿀 수 없어요</p></div>
      <p className="t-caption text-muted">가린 낱말은 [가림]으로 바뀌고, 문장 앞에 [S1] 같은 번호가 붙어 복사돼요.</p>
      <button type="button" className="button-pill-soft sg-outbox__back" onClick={onBack}>가림 다시 확인</button>
      {note}
    </aside>}
    {toast && <p role="status" className="toast">복사했어요</p>}
  </div>;
}

type ResultTab = 'text' | 'questions' | 'gaps';
const hlClass = (item: string | null, focus: string | null) => !item ? '' : focus && focus !== item ? ' is-dim' : ` hl-${competencyOf(item).key}`;
const ItemMeta = ({ item }: { item: string }) => <span className="t-caption sg-meta"><i className={`comp-dot comp-${competencyOf(item).key}`} />{item} · {competencyOf(item).name}</span>;
const longName = (item: string) => COMPETENCIES.flatMap(c => c.items).find(i => i.name === item)?.long ?? item;

/** 결과 단계(Figma saenggibu-ai 390 · 768 · 1440). 모바일·태블릿은 원문 → 평가 항목 → 면접 질문 → 보완점을 위아래로, PC는 왼쪽 탭 + 오른쪽 평가 항목 패널. */
function Result({ result, major, analyzedAt, steps, onRestart, onSend }: { result: Analysis; major: string; analyzedAt: Date; steps: ReactNode; onRestart: () => void; onSend: () => void }) {
  const desktop = useDesktop();
  const [tab, setTab] = useState<ResultTab>('text'), [focus, setFocus] = useState<string | null>(null), [bubble, setBubble] = useState<number | null>(null), [flash, setFlash] = useState<number | null>(null);
  const topHead = useTopHead(desktop);
  const s = summary(result), total = result.sentences.length, ai = result.mode === 'ai';
  const label = ai ? <span className="ai-label">AI 분석 · 참고용</span> : <span className="t-caption text-muted">자동 · 낱말로 나눴어요 · 참고용</span>;
  const focused = focus ? result.sentences.filter(x => x.item === focus) : [];
  const inFocus = (quote: string) => !focus || focused.some(x => x.text.includes(quote) || quote.includes(x.text));
  const questions = result.questions.filter(q => inFocus(q.quote));
  const sourceOf = (quote: string) => result.sentences.find(x => x.text.includes(quote));
  const pick = (item: string) => { const next = focus === item ? null : item; setFocus(next); setBubble(null);
    const first = next && result.sentences.find(x => x.item === next); if (first && tab === 'text') document.getElementById(`sg-s${first.index}`)?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); };
  const showInText = (quote: string) => { const hit = sourceOf(quote); setTab('text'); setFocus(null);
    if (hit) { setFlash(hit.index); requestAnimationFrame(() => document.getElementById(`sg-s${hit.index}`)?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })); window.setTimeout(() => setFlash(null), 1200); } };
  const when = analyzedAt.toLocaleString('sv-SE').slice(0, 16);
  const textWithMask = (t: string) => t.split(MASK).flatMap((part, i) => i ? [<span key={`m${i}`} className="mask-block" role="img" aria-label="가린 낱말" />, part] : [part]);
  const groups = [...new Set(result.sentences.map(x => x.label ?? x.area))];
  const show = (t: ResultTab) => !desktop || tab === t;
  const title = '내 기록을 역량별로 나눴어요', lead = `희망 전공 ${major} 기준으로 나눴어요.`;
  const noteText = `${ai ? 'AI 진단은' : '낱말로 나눈 결과는'} 참고용이며 실제 평가와 다를 수 있어요 · 문장 수는 평가 점수가 아니에요 · 생기부 내용을 바꾸라는 지시가 아니에요 · ${ai ? '우리 서버로 보내지 않았고, ' : ''}결과는 저장하지 않아요(화면을 닫으면 사라져요)`;
  const disclaimer = <p className="disclaimer-note sg-disclaimer"><Icon name="info" size={16} /><span>{noteText}</span></p>;

  const panel = <aside className="sg-panel sg-box" aria-label="평가 항목">
    <div className="sg-panel__head"><h3 className="sg-h">평가 항목</h3><span className="t-caption text-muted num">{total}문장{ai ? '' : ' · 자동'}</span>{desktop && ai && label}</div>
    {!s.counts.some(c => c.total) ? <div className="empty-state"><h3 className="t-heading-4">나눌 수 있는 문장이 없어요</h3><p>교과 세특이나 창체 글을 더 붙여넣어 주세요.</p><ButtonPrimary onClick={onRestart}>다시 붙여넣기</ButtonPrimary></div> : <>
      <div className="competency-bar" aria-hidden="true">{s.counts.filter(c => c.total).map(c => <i key={c.key} className={`comp-${c.key}`} style={{ flexGrow: c.total }} />)}</div>
      <div className="sg-panel__notes">
        <p className="t-caption num">{s.counts.map(c => `${c.name.replace('역량', '')} ${c.total}`).join(' · ')}</p>
        <p className="t-caption text-muted">문장 수는 나눈 문장의 개수예요. 평가 점수가 아니에요.</p>
      </div>
      {s.missingLabel && <p className="sg-missing"><span className="t-caption text-muted">빠진 항목</span><span>{s.missingLabel}</span></p>}
      <div className="sg-cards">{s.counts.map(c => <section key={c.key} className="sg-card" aria-label={c.name}>
        <h4 className="sg-card__head"><i className={`comp-dot comp-${c.key}`} /><span className="sg-card__name">{c.name}</span><span className="t-caption num">{c.total}문장</span></h4>
        <ul>{c.items.map(i => <li key={i.name}><button type="button" className={`sg-item${focus === i.name ? ' is-selected' : ''}`} disabled={!i.count} aria-pressed={focus === i.name} onClick={() => pick(i.name)}>
          <span>{i.name}</span><span className="num">{i.count}</span></button></li>)}{c.items.length % 2 ? <li className="sg-item-fill" aria-hidden="true" /> : null}</ul></section>)}</div>
    </>}
    {desktop && disclaimer}
  </aside>;

  return <div className="sg-result">
    {topHead && createPortal(<><h1 className="sg-top-title">{title}</h1><p className="sg-top-lead">{lead}</p></>, topHead)}
    <div className="sg-main">
      <div className="sg-head">
        {steps}
        {!topHead && <><h3 className="sg-title">{title}</h3><p className="sg-lead">{lead}</p></>}
        <p className="sg-ai-row">{label}<span className="t-caption text-muted num sg-when">{ai ? <>{when} ·<br className="sg-br" /> 붙여넣은 AI 답으로 만들었어요</> : `${when} 나눔`}</span></p>
        {ai && <p className="t-caption text-muted sg-ai-note">{noteText}</p>}
        {!!result.unread && <p className="t-caption text-muted sg-ai-note">AI 답에서 읽지 못한 문장 {result.unread}개는 나누지 않은 문장으로 뒀어요.</p>}
      </div>
      {desktop && <div id="sg-text"><SegmentedControl label="결과 보기" value={tab} onChange={setTab} options={[{ value: 'text', label: '원문 색칠' }, { value: 'questions', label: `면접 질문${ai ? ` ${result.questions.length}` : ''}` }, { value: 'gaps', label: '보완점' }]} /></div>}

      {show('text') && <section className="sg-text sg-box" aria-label="보낸 원문">
        <div className="sg-box__head"><h3 className="sg-h">보낸 원문</h3><p className="t-caption text-muted">가린 뒤 AI에 보낸 내용이에요 · 이 기기에만 있어요</p></div>
        {focus ? <p className="section-row t-caption sg-status"><span>{focus} · {competencyOf(focus).name} 문장만 칠했어요 · {focused.length}문장</span><button type="button" className="button-pill-soft" onClick={() => setFocus(null)}>전체 보기</button></p>
          : <p className="t-caption sg-status"><span className="sg-legend">{COMPETENCIES.map(c => <span key={c.key}><i className={`comp-dot comp-${c.key}`} />{c.name}</span>)}</span>{desktop && <span className="text-muted">문장을 누르면 평가항목이 보여요</span>}</p>}
        {groups.map(g => <div key={g} className="sg-area"><p className="t-caption text-muted">{g}</p>
          <p className="sg-para">{result.sentences.filter(x => (x.label ?? x.area) === g).map((x, i, list) => <span key={x.index} id={`sg-s${x.index}`} role="button" tabIndex={0}
            className={`sg-sentence${hlClass(x.item, focus)}${flash === x.index ? ' is-flash' : ''}`} aria-label={`${x.text} · ${x.item ?? '나누지 않음'}`}
            onClick={() => setBubble(bubble === x.index ? null : x.index)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setBubble(bubble === x.index ? null : x.index); } }}>
            {bubble === x.index && <span className="sg-bubble">{x.item ? <><i className={`comp-dot comp-${competencyOf(x.item).key}`} />{x.item} · {competencyOf(x.item).name}</> : '나누지 않은 문장이에요'}</span>}
            {textWithMask(x.text)}{i < list.length - 1 ? ' ' : ''}</span>)}</p></div>)}
        <p className="t-caption text-muted sg-lock"><Icon name="lock" size={16} />가린 내용을 확인하고 복사했어요</p>
      </section>}
      {!desktop && panel}

      {show('questions') && (!ai ? <div className="empty-state"><h3 className="t-heading-4">면접 질문은 AI 분석에서 만들어요</h3><p>Claude나 ChatGPT에 보내면 면접 질문도 받을 수 있어요.</p><ButtonPrimary onClick={onSend}>AI에 보내기로</ButtonPrimary></div>
        : <section className="sg-box sg-rows" aria-label="면접 질문">
          <div className="sg-box__row"><h3 className="sg-h">면접 예상 질문 <span className="num">{result.questions.length}</span>개</h3>{label}</div>
          {focus && <p className="t-caption">{focus} 문장에 연결된 질문만 보여요 · {questions.length}개</p>}
          {!questions.length ? <p className="text-muted">{focus ? '이 항목에 연결된 질문이 없어요.' : '만들어진 면접 질문이 없어요.'}</p>
            : <div className="sg-list">{questions.map((q, i) => { const src = sourceOf(q.quote); return <details key={q.question} className="sg-row" open={i === 0}>
              <summary><span className="sg-row__text"><span className="sg-row__title">{q.question}</span>{src?.item && <ItemMeta item={src.item} />}</span><Icon name="chevron-down" /></summary>
              <div className="sg-row__body"><p className="t-caption text-muted">질문 의도</p><p className="sg-row__intent">{q.intent}</p>
                <blockquote className="evidence-quote"><p>{q.quote}</p>{src && <p className="t-caption text-muted">{src.label ?? src.area}</p>}</blockquote>
                <button type="button" className="button-pill-soft" onClick={() => showInText(q.quote)}>원문에서 보기</button></div></details>; })}</div>}
        </section>)}

      {show('gaps') && (!ai ? <div className="empty-state"><h3 className="t-heading-4">보완점은 AI 분석에서 만들어요</h3><p>{s.missingLabel || '빠진 항목이 없어요.'}</p></div>
        : <section className="sg-box sg-rows" aria-label="보완점">
          <div className="sg-box__row"><h3 className="sg-h">남은 학기에 해볼 수 있는 것</h3>{label}</div>
          {!result.gaps.length ? <p className="text-muted">제안할 보완점이 없어요.</p> : <div className="sg-list">{result.gaps.map(g => g.item
            ? <details key={g.text} className="sg-row"><summary><span className="sg-row__text"><span className="sg-row__title">{g.text}</span><ItemMeta item={g.item} /></span><Icon name="chevron-down" /></summary>
              <div className="sg-row__body"><p className="t-caption text-muted">관련 평가항목</p><p className="sg-row__intent">{longName(g.item)}</p></div></details>
            : <div key={g.text} className="sg-row"><span className="sg-row__title">{g.text}</span></div>)}</div>}
        </section>)}

      {!desktop && disclaimer}
      {(!desktop || tab === 'gaps') && <ButtonOutline className="sg-again" onClick={onRestart}>다른 학과로 다시 분석하기</ButtonOutline>}
    </div>
    {desktop && panel}
  </div>;
}

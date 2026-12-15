import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SaenggibuAi } from '../src/screens/SaenggibuAi';
import { REQUEST_HEAD, applyMask, autoMaskWords, buildPrompt, keywordClassify, parseReply, splitPrompt, splitSentences, summary } from '../src/domain/saenggibu';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const text = '홍길동은 산화·환원 실험에서 원인을 보고서로 정리함. 화학공학과 진학을 희망함.\n모둠 실험에서 친구들과 토의에 참여함.';
const sentences = splitSentences({ '교과 세특': text });

describe('가림·문장 나누기', () => {
  it('학교·교사 이름·전화를 자동으로 가리고 학생이 더한 낱말도 가린다', () => {
    expect(autoMaskWords('한빛고등학교 김민수 선생님 010-1234-5678')).toEqual(['한빛고등학교', '김민수', '010-1234-5678']);
    expect(applyMask('홍길동은 한빛고등학교', ['한빛고등학교', '홍길동'])).toBe('■■■은 ■■■');
  });
  it('문장을 나누고 낱말로 평가항목을 고르며 빠진 항목을 알린다', () => {
    expect(sentences.map(s => s.text)).toHaveLength(3);
    const a = keywordClassify(sentences);
    expect(a.sentences.map(s => s.item)).toEqual(['탐구력', '진로 탐색', '협업과 소통']);
    expect(summary(a).missingLabel).toBe('학업성취도·학업태도 외 5개 문장이 없어요');
  });
});
describe('보낼 글 만들기 · 나눠 보내기', () => {
  const two = splitSentences({ '교과 세특': text, '창체 진로': '■■■ 대학 학과 탐방에 참여함. 진로 보고서를 씀.' });
  it('문장마다 [S1] 번호를 붙이고 가림 블록은 [가림]으로 바꿔 복사한다', () => {
    const p = buildPrompt('화학공학과', two);
    expect(p.startsWith(REQUEST_HEAD)).toBe(true);
    expect(p).toContain('희망 학과: 화학공학과');
    expect(p).toContain('[S1] 홍길동은 산화·환원 실험에서');
    expect(p).toContain('## 창체 진로\n[S4] [가림] 대학 학과 탐방에 참여함.\n[S5] 진로 보고서를 씀.');
    expect(p).not.toContain('■');
    expect(p.trim().endsWith('위 형식으로만 답해 주세요.')).toBe(true);
  });
  it('영역마다 한 조각, 1번에 분석 요청 · 마지막에 답 요청, 번호는 이어진다', () => {
    const pieces = splitPrompt('화학공학과', two);
    expect(pieces.map(x => x.label)).toEqual(['1/2 교과 세특 + 분석 요청', '2/2 창체 진로 + 답 요청']);
    expect(pieces[0].text).toContain(REQUEST_HEAD);
    expect(pieces[0].text).toContain('조각 2개를 다 받은 뒤 답해 주세요');
    expect(pieces[1].text).not.toContain(REQUEST_HEAD);
    expect(pieces[1].text).toContain('[S4]');
    expect(pieces[1].text).toContain('이제 답해 주세요');
  });
});

describe('붙여넣은 답 형식 검사 (R-AI-002~004)', () => {
  const ok = { version: 1, sentences: [{ id: 'S1', item: '탐구력' }, { id: 'S2', item: '없는 항목' }, { id: 'S9', item: '리더십' }],
    questions: [{ q: '실험을 다시 한 이유는?', intent: '탐구 과정', id: 'S1' }, { q: '합격 가능성은?', intent: 'x', id: 'S1' }, { q: '없는 번호', intent: 'x', id: 'S7' }],
    gaps: [{ text: '발표 기회를 찾아봐요', item: '리더십' }, { text: '합격에 유리해요', item: null }] };
  const wrap = (o: unknown) => `좋아요, 분석했어요.\n\`\`\`json\n${JSON.stringify(o, null, 2)}\n\`\`\`\n참고하세요.`;
  it('첫 JSON 블록만 읽고, 없는 번호·항목·예측 표현을 걸러 내며 인용은 앱 원문 문장을 쓴다', () => {
    const r = parseReply(wrap(ok), sentences);
    if (typeof r === 'string') throw new Error(r);
    expect(r.mode).toBe('ai');
    expect(r.sentences.map(s => s.item)).toEqual(['탐구력', null, null]);
    expect(r.unread).toBe(2);
    expect(r.questions).toEqual([{ question: '실험을 다시 한 이유는?', intent: '탐구 과정', quote: sentences[0].text }]);
    expect(r.gaps).toEqual([{ text: '발표 기회를 찾아봐요', item: '리더십' }]);
  });
  it('코드 블록 없이 JSON만 붙여넣어도 읽는다', () => {
    expect(typeof parseReply(JSON.stringify(ok), sentences)).toBe('object');
  });
  it('형식 오류 · 끊김 · 보낸 글 그대로를 가린다', () => {
    expect(parseReply('죄송해요, 분석할 수 없어요.', sentences)).toBe('format');
    expect(parseReply('```json\n{"version": 1, "sentences": "x"}\n```', sentences)).toBe('format');
    expect(parseReply('```json\n{"version": 1, "sentences": [{"id": "S1", "item": "탐구력"}], "questions": [{"q": "문장에 } 괄호', sentences)).toBe('truncated');
    expect(parseReply(buildPrompt('화학공학과', sentences), sentences)).toBe('echo');
    expect(parseReply(splitPrompt('화학공학과', sentences)[0].text, sentences)).toBe('echo');
  });
});
describe('생기부 AI 화면', () => {
  it('가림 확인 체크 전에는 보낼 수 없고, 가린 글로 낱말 분류 결과를 보여 준다', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<MemoryRouter><SaenggibuAi /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('희망 계열·학과'), { target: { value: '화학공학과' } });
    fireEvent.change(screen.getByLabelText('교과 세특'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: '가림 확인으로' }));
    fireEvent.change(screen.getByLabelText(/더 가릴 낱말/), { target: { value: '홍길동' } });
    expect(screen.getByText(/■■■은 산화/)).toBeTruthy();
    const next = screen.getByRole('button', { name: 'AI에 보낼 글 만들기' }) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('가린 내용을 확인했어요'));
    fireEvent.click(next);
    fireEvent.click(screen.getByRole('button', { name: '낱말로 나눠 보기' }));
    expect(screen.getByRole('heading', { name: '내 기록을 역량별로 나눴어요' })).toBeTruthy();
    expect(screen.getByText('자동 · 낱말로 나눴어요 · 참고용')).toBeTruthy();
    // 평가 항목을 고르면 그 항목 문장만 칠해요
    fireEvent.click(screen.getByRole('button', { name: /^탐구력/ }));
    expect(screen.getByText(/탐구력 · 학업역량 문장만 칠했어요 · 1문장/)).toBeTruthy();
    expect(document.querySelectorAll('.sg-sentence.is-dim').length).toBe(2);
    expect((screen.getByRole('button', { name: /^리더십/ }) as HTMLButtonElement).disabled).toBe(true);
    // 자동 결과에는 면접 질문이 없어요
    fireEvent.click(screen.getByRole('button', { name: '면접 질문' }));
    expect(screen.getByRole('heading', { name: '면접 질문은 AI 분석에서 만들어요' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'AI에 보내기로' })).toBeTruthy();
    // 가린 낱말은 블록으로 보여요
    fireEvent.click(screen.getByRole('button', { name: '원문 색칠' }));
    expect(screen.getAllByLabelText('가린 낱말').length).toBeGreaterThan(0);
    expect(screen.queryByText(/홍길동/)).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled(); fetchSpy.mockRestore();
  });
});

describe('생기부 AI 3단계(내 AI에 붙여넣기)', () => {
  const go = () => {
    render(<MemoryRouter><SaenggibuAi /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('희망 계열·학과'), { target: { value: '화학공학과' } });
    fireEvent.change(screen.getByLabelText('교과 세특'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: '가림 확인으로' }));
    fireEvent.click(screen.getByLabelText('가린 내용을 확인했어요'));
    fireEvent.click(screen.getByRole('button', { name: 'AI에 보낼 글 만들기' }));
  };
  it('Claude에서 열기 = 요청문 복사 + 새 대화 창(주소에 글 없음), 붙여넣은 답으로 결과를 만든다 — 네트워크 없음', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText, readText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true });
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
    go();
    expect((screen.getByRole('button', { name: '결과 보기' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Claude에서 열기/ }));
    expect(openSpy).toHaveBeenCalledWith('https://claude.ai/new', '_blank', 'noopener');
    expect(writeText.mock.calls[0][0]).toContain('[S1] 홍길동은 산화');
    expect(await screen.findByText('Claude용으로 복사했어요. 새 창 입력칸에 붙여넣고 보내 주세요.')).toBeTruthy();
    // 클립보드 읽기를 막으면 길게 눌러 붙여넣으라고 알려요
    fireEvent.click(screen.getByRole('button', { name: '붙여넣기' }));
    expect(await screen.findByText('입력칸을 길게 눌러 붙여넣어 주세요.')).toBeTruthy();
    // 형식이 틀리면 칸 아래 오류 + 다시 보낼 문장 버튼, 글을 고치면 오류가 사라져요
    const box = screen.getByLabelText('Claude·ChatGPT 답을 통째로 복사해 붙여넣어요');
    fireEvent.change(box, { target: { value: '분석할 수 없어요' } });
    fireEvent.click(screen.getByRole('button', { name: '결과 보기' }));
    expect(screen.getByText('답의 형식이 맞지 않아 결과를 만들 수 없어요.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'AI에게 다시 보낼 문장 복사' }));
    expect(await screen.findByText('다시 보낼 문장을 복사했어요. 같은 대화창에 붙여넣어 보내 주세요.')).toBeTruthy();
    const reply = { version: 1, sentences: [{ id: 'S1', item: '탐구력' }, { id: 'S3', item: '협업과 소통' }], gaps: [{ text: '발표 기회를 찾아봐요', item: '리더십' }],
      questions: [{ q: '실험을 다시 한 이유는?', intent: '탐구 과정을 보려는 질문이에요.', id: 'S1' }] };
    fireEvent.change(box, { target: { value: '```json\n' + JSON.stringify(reply) + '\n```' } });
    expect(screen.queryByText('답의 형식이 맞지 않아 결과를 만들 수 없어요.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '결과 보기' }));
    expect(screen.getByRole('heading', { name: '내 기록을 역량별로 나눴어요' })).toBeTruthy();
    expect(screen.getByText('AI 답에서 읽지 못한 문장 1개는 나누지 않은 문장으로 뒀어요.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '면접 질문 1' }));
    fireEvent.click(screen.getByText('실험을 다시 한 이유는?'));
    fireEvent.click(screen.getByRole('button', { name: '원문에서 보기' }));
    expect(document.querySelector('.sg-sentence.is-flash')?.textContent).toContain('원인을 보고서로 정리함');
    fireEvent.click(screen.getByRole('button', { name: '보완점' }));
    expect(screen.getByText('발표 기회를 찾아봐요')).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it('복사가 막히면 화면 오류 줄과 읽기 전용 보낼 글 칸을 보여 주고, 나눠 보내기 조각을 복사한다', async () => {
    const writeText = vi.fn().mockRejectedValueOnce(new Error('denied')).mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    vi.spyOn(window, 'open').mockReturnValue(null);
    go();
    fireEvent.click(screen.getByRole('button', { name: /ChatGPT에서 열기/ }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect((screen.getByLabelText('보낼 글', { selector: 'textarea' }) as HTMLTextAreaElement).value).toContain('[S1]');
    fireEvent.click(screen.getByRole('button', { name: /영역별로 나눠 보내기/ }));
    expect(screen.getByText('1/1 교과 세특 + 분석 요청')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '복사' }));
    expect(await screen.findByRole('button', { name: '다시 복사' })).toBeTruthy();
    expect(screen.getByText('1개 중 1개 복사함')).toBeTruthy();
  });
});

describe('생기부 AI 샘플 데모', () => {
  it('샘플 모드면 결과 데모부터 보여 주고, 새로 분석을 누르면 빈 붙여넣기로 간다', () => {
    localStorage.setItem('jinhak-navi-sample', 'on');
    try {
      render(<MemoryRouter><SaenggibuAi /></MemoryRouter>);
      expect(screen.getByRole('heading', { name: '내 기록을 역량별로 나눴어요' })).toBeTruthy();
      expect(screen.getByText('희망 전공 정책·행정 기준으로 나눴어요.')).toBeTruthy();
      expect(screen.getAllByText('AI 분석 · 참고용').length).toBeGreaterThan(0);
      expect(screen.getAllByLabelText('가린 낱말').length).toBe(2);
      fireEvent.click(screen.getByRole('button', { name: '새로 분석' }));
      expect((screen.getByLabelText('희망 계열·학과') as HTMLInputElement).value).toBe('');
    } finally { localStorage.removeItem('jinhak-navi-sample'); }
  });
});

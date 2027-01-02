import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test } from 'vitest';
import { App } from '../src/App';
import { QrCollector, qrSvg, toQrParts } from '../src/io/qrParts';
import { packExchange, readExchange } from '../src/io/exchange';
import { teacherDb } from '../src/store/teacherDb';
import { parseRoster } from '../src/domain/classroom';
import { makeReply, openTeacherFile } from '../src/domain/reply';

afterEach(cleanup);

test('긴 카드를 QR 여러 장으로 나누고, 순서가 섞여도 한글 그대로 다시 합친다', async () => {
  const card = { scenario: 'A안', slots: Array.from({ length: 6 }, (_, i) => ({ university: `가온대학교${i}`, memo: '면접 준비 메모'.repeat(10), judgment: null })), exempt: [], warnings: [] };
  const text = await packExchange('counsel_card', { class_code: '7Q4K', number: '7', alias: '하늘' }, card);
  const parts = toQrParts(text, 300);
  expect(parts.length).toBeGreaterThan(1);
  const c = new QrCollector();
  expect(c.add('https://example.com')).toBeNull();
  const order = [...parts].reverse();
  order.slice(0, -1).forEach(p => expect(c.add(p)?.text).toBeUndefined());
  const done = c.add(order.at(-1)!)!;
  expect(done.have).toBe(parts.length);
  expect((await readExchange(done.text!)).alias).toBe('하늘');
  expect(qrSvg(parts[0])).toContain('<svg');
});

test('카메라 QR을 못 쓰는 브라우저는 파일로 받기로 안내한다', async () => {
  await teacherDb.clearClass();
  await teacherDb.createClass({ key: 'class', name: '3학년 2반', code: '7Q4K', created_at: '2026-11-20' }, parseRoster('7 하늘'));
  render(<MemoryRouter initialEntries={['/teacher/card-collect']}><App /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: '카드 받기' }));
  fireEvent.click(screen.getByRole('button', { name: 'QR로 받기' }));
  expect(screen.getByRole('alert').textContent).toContain('카메라를 쓸 수 없어요');
  fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: '파일로 받기' }));
  expect(screen.getByLabelText('상담카드 파일 고르기')).toBeTruthy();
});

test('선생님 답장: 교사가 만든 파일을 학생이 성적 입력의 불러오기에서 연다', async () => {
  const reply = makeReply(' 3번 칸은 수학을 같이 보자. ', { scenario: 'A안', created_at: '2026-11-12T00:00:00.000Z', slots: [{ university: '가온대' }] });
  const text = await packExchange('teacher_reply', { class_code: '7Q4K', number: '7', alias: '하늘' }, reply);
  expect((await openTeacherFile(text, {})).file.payload).toMatchObject({ comment: '3번 칸은 수학을 같이 보자.' });
  expect((await openTeacherFile(text, { number: '12', alias: '바다' })).kind).toBe('reply'); // 답장은 받는 학생을 맞춰 보지 않아요(02-spec A4)
  await expect(openTeacherFile(await packExchange('mock_score', { class_code: '7Q4K', number: '7', alias: '하늘' }, {}), {})).rejects.toThrow('선생님이 보낸 답장 · 처방전 파일이 아니에요.');
  expect(() => makeReply('  ', { scenario: 'A안', created_at: '', slots: [] })).toThrow('남길 말');
  render(<MemoryRouter initialEntries={['/grade-input']}><App /></MemoryRouter>);
  fireEvent.change(await screen.findByLabelText('선생님이 보낸 파일'), { target: { files: [new File([text], '07_하늘_선생님답장.jnavi')] } });
  expect(await screen.findByText('3번 칸은 수학을 같이 보자.')).toBeTruthy();
  expect(screen.getByRole('dialog', { name: '선생님 답장' })).toBeTruthy();
});

test('상담 처방전 파일: 성적 입력에서 열면 학생 처방전 화면(읽기 전용), 다른 학생 · 큰 파일은 화면 오류 줄', async () => {
  const sheet = { school: '2학년 3반', who: '7번 하늘', date: null, printed: '2026-11-20', asOf: '2026-11-18', sample: false, position: null, slots: [], exam: null, minimum: [], near: [], none: [],
    actions: { items: [], more: 0 }, questions: { items: [], more: 0 }, due: null };
  localStorage.setItem('jinhak-navi-sender', JSON.stringify({ class_code: '7Q4K', number: '07', alias: '하늘' }));
  try {
    render(<MemoryRouter initialEntries={['/grade-input']}><App /></MemoryRouter>);
    const input = await screen.findByLabelText('선생님이 보낸 파일');
    fireEvent.change(input, { target: { files: [new File(['x'.repeat(1_000_001)], 'big.jnavi')] } });
    expect((await screen.findByRole('alert')).textContent).toContain('1MB 이하 파일을 골라 주세요.');
    const other = await packExchange('counsel_rx', { class_code: '7Q4K', number: '12', alias: '바다' }, sheet);
    fireEvent.change(input, { target: { files: [new File([other], 'rx.jnavi')] } });
    expect((await screen.findByText(/12번 바다에게 보낸 처방전이에요/)).closest('[role=alert]')?.textContent).toContain('이 기기의 학생은 7번 하늘이에요.');
    expect(screen.getByRole('button', { name: '파일 다시 고르기' })).toBeTruthy();
    fireEvent.change(input, { target: { files: [new File([await packExchange('counsel_rx', { class_code: '7Q4K', number: '7', alias: '하늘' }, sheet)], 'rx.jnavi')] } });
    expect(await screen.findByText('아직 관심 전형이 없어요. 학생 상담에서 관심 전형을 정하면 판정이 들어가요.')).toBeTruthy();
    expect(await screen.findByText('인쇄·PDF 저장')).toBeTruthy();
    expect(screen.queryByText('학생에게 보낼 파일')).toBeNull();
  } finally { localStorage.removeItem('jinhak-navi-sender'); }
});

test('상담 처방전 학생 화면은 이 기기에 남지 않아요: 주소로 바로 오면 빈 화면 + 파일 열기', async () => {
  render(<MemoryRouter initialEntries={['/counsel-rx']}><App /></MemoryRouter>);
  expect(await screen.findByText('열린 처방전이 없어요')).toBeTruthy();
  expect(screen.getByRole('button', { name: '선생님이 보낸 파일 열기' })).toBeTruthy();
  expect(screen.getByText('인쇄·PDF 저장').closest('button')?.disabled).toBe(true);
});

import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { CounselCardShare } from '../src/components/CounselCardShare';
import { newBoard, newSlot } from '../src/domain/board';
import { receiveCard } from '../src/domain/classroom';
import { newApplication, newCounselTask, type CounselTask } from '../src/domain/planner';
import * as backup from '../src/io/backup';
import { packExchange, saveSender } from '../src/io/exchange';
import * as qr from '../src/io/qrParts';
import { Counsel } from '../src/screens/Counsel';
import { CounselTasks } from '../src/screens/Preparation';
import { Susiro } from '../src/screens/Susiro';
import { studentDb } from '../src/store/studentDb';
import { teacherDb } from '../src/store/teacherDb';

const sender = { class_code: '7Q4K', number: '07', alias: '하늘' };
const ctx = { code: sender.class_code, students: [{ number: sender.number, alias: sender.alias }], latest: () => undefined };
const a = { ...newApplication(), university: '가온대', program: '교과', department: '교육학과' };
const b = { ...newApplication(), university: '가온대', program: '종합', department: '수학과' };
const x = { ...newApplication(), university: '광주과학기술원', program: '일반' };
const unused = { ...newApplication(), university: '누리대', program: '일반' };
const applications = [a, b, x, unused];
const first = { ...newBoard('A안'), slots: [{ ...newSlot(a.id), memo: '카드 메모' }], exempt: [newSlot(x.id)] };
const second = { ...newBoard('B안'), slots: [newSlot(b.id)] };
const boards = [second, newBoard('C안'), first];
const task = (title: string, id: string | null = null): CounselTask => ({ ...newCounselTask(id), title, note: '개인 메모' });
const tasks = [{ ...task('전형 질문', a.id), kind: 'question' as const, session_date: '2027-01-02' }, task('제외 기관 준비', x.id),
  task('공통 준비'), { ...task('다른 안 준비', b.id), due_date: '2027-02-01' }, task('안에 없는 전형', unused.id),
  { ...task('완료한 질문', a.id), done: true, kind: 'question' as const, completed_at: new Date().toISOString() }];

beforeEach(async () => {
  await studentDb.clearStudentData();
  await teacherDb.clearClass();
  saveSender(sender);
  vi.spyOn(backup, 'downloadFile').mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

const dialog = () => within(screen.getByRole('dialog', { name: '상담카드' }));
const checkbox = (name: RegExp) => dialog().getByRole<HTMLInputElement>('checkbox', { name });
const save = () => dialog().getAllByRole<HTMLButtonElement>('button', { name: '파일로 저장' }).at(-1)!;
const button = (name: string) => dialog().getByRole<HTMLButtonElement>('button', { name });
async function savedCard() {
  fireEvent.click(save());
  await waitFor(() => expect(backup.downloadFile).toHaveBeenCalledTimes(1));
  const [content, filename] = vi.mocked(backup.downloadFile).mock.calls[0];
  expect(content).not.toContain('개인 메모');
  const result = await receiveCard(filename, String(content), ctx);
  expect(result.status).toBe('ok');
  return result.record!;
}

test.each(['상담카드에 담기', '상담카드 보내기'])('%s → 같은 기본 선택과 안내, 직접 고른 항목만 파일로 수신', async name => {
  await studentDb.restore({ grades: [], attendance: [], planning: { applications, tasks }, boards });
  render(<MemoryRouter>{name === '상담카드에 담기' ? <CounselTasks /> : <Susiro />}</MemoryRouter>);
  const trigger = await screen.findByRole<HTMLButtonElement>('button', { name });
  await waitFor(() => expect(trigger.disabled).toBe(false));
  fireEvent.click(trigger);
  expect(dialog().getByText('A안 카드 2장 · 순위와 카드 메모 포함')).toBeTruthy();
  expect(dialog().getByText('성적과 질문·할 일에 적은 메모는 보내지 않아요.')).toBeTruthy();
  expect(dialog().getByText('질문·할 일 3 / 30개 선택')).toBeTruthy();
  expect(checkbox(/전형 질문/).checked).toBe(true);
  expect(checkbox(/제외 기관 준비/).checked).toBe(true);
  expect(checkbox(/공통 준비/).checked).toBe(true);
  expect(checkbox(/다른 안 준비/).checked).toBe(false);
  expect(checkbox(/안에 없는 전형/).checked).toBe(false);
  expect(dialog().queryByText('완료한 질문')).toBeNull();
  fireEvent.click(checkbox(/공통 준비/));
  fireEvent.click(checkbox(/다른 안 준비/));
  const { card } = await savedCard();
  expect(card.slots[0].memo).toBe('카드 메모');
  expect(card.exempt[0].university).toBe(x.university);
  expect(card.tasks).toEqual(expect.arrayContaining([
    { title: '전형 질문', kind: 'question', label: '가온대 교육학과', session_date: '2027-01-02', due_date: null },
    { title: '제외 기관 준비', kind: 'action', label: '광주과학기술원', session_date: null, due_date: null },
    { title: '다른 안 준비', kind: 'action', label: '가온대 수학과', session_date: null, due_date: '2027-02-01' },
  ]));
  expect(card.tasks).toHaveLength(3);
  expect(await studentDb.tasks.count()).toBe(tasks.length);
  expect((await studentDb.tasks.get(tasks[0].id))?.note).toBe('개인 메모');
  expect(await screen.findByText(/상담카드 파일을 저장했어요/)).toBeTruthy();
});

const show = (items: CounselTask[], initialBoardId = first.id) => render(<MemoryRouter>
  <CounselCardShare boards={boards} applications={applications} tasks={items} initialBoardId={initialBoardId} onClose={() => {}} onDone={() => {}} />
</MemoryRouter>);

test.each(['질문 화면', '수시로'])('%s에서 B안의 전형을 보고 있으면 B안으로 시작한다', async origin => {
  await studentDb.restore({ grades: [], attendance: [], planning: { applications, tasks }, boards });
  render(<MemoryRouter initialEntries={[`/counsel-tasks?plan=${b.id}`]}>{origin === '질문 화면' ? <CounselTasks /> : <Susiro />}</MemoryRouter>);
  if (origin === '수시로') {
    const tabs = await screen.findByRole('group', { name: '시나리오' });
    fireEvent.click(within(tabs).getByRole('button', { name: 'B안' }));
  }
  const trigger = await screen.findByRole<HTMLButtonElement>('button', { name: origin === '질문 화면' ? '상담카드에 담기' : '상담카드 보내기' });
  await waitFor(() => expect(trigger.disabled).toBe(false));
  fireEvent.click(trigger);
  expect(dialog().getByRole<HTMLSelectElement>('combobox').value).toBe(second.id);
  expect(checkbox(/전형 질문/).checked).toBe(false);
  expect(checkbox(/다른 안 준비/).checked).toBe(true);
  const { card } = await savedCard();
  expect(card.scenario).toBe('B안');
  expect(card.tasks?.map(t => t.title)).toEqual(['다른 안 준비', '공통 준비']);
});

test('선택한 안에서 시작하고, 안을 바꾸면 이전의 직접 선택을 지운다. 질문 없이도 카드를 보낸다', async () => {
  show(tasks, second.id);
  const select = dialog().getByRole<HTMLSelectElement>('combobox', { name: '보낼 수시로 안' });
  expect(select.value).toBe(second.id);
  expect(select.options).toHaveLength(2);
  expect(checkbox(/전형 질문/).checked).toBe(false);
  fireEvent.click(checkbox(/안에 없는 전형/));
  fireEvent.change(select, { target: { value: first.id } });
  expect(checkbox(/다른 안 준비/).checked).toBe(false);
  expect(checkbox(/안에 없는 전형/).checked).toBe(false);
  fireEvent.click(button('모두 해제'));
  expect((await savedCard()).card).toMatchObject({ scenario: 'A안', tasks: [] });
});

test('31개부터 양쪽 전송을 막고 30개로 줄인 뒤 QR과 파일로 같은 목록을 받아 학생 상담에서 전부 확인한다', async () => {
  const items = Array.from({ length: 30 }, (_, i) => task(`공통 항목 ${i + 1}`));
  const parts = vi.spyOn(qr, 'toQrParts');
  show([...items, task('직접 추가', b.id)]);
  expect(save().disabled).toBe(false);
  fireEvent.click(checkbox(/직접 추가/));
  expect(dialog().getByRole('alert').textContent).toContain('최대 30개');
  expect(save().disabled).toBe(true);
  fireEvent.click(save());
  fireEvent.click(button('QR로 보여주기'));
  expect(button('QR 보여주기').disabled).toBe(true);
  fireEvent.click(button('QR 보여주기'));
  expect(parts).not.toHaveBeenCalled();
  expect(backup.downloadFile).not.toHaveBeenCalled();
  fireEvent.click(checkbox(/공통 항목 30/));
  expect(dialog().queryByRole('alert')).toBeNull();
  fireEvent.click(button('QR 보여주기'));
  await screen.findByRole('img', { name: /상담카드 QR/ });
  const collector = new qr.QrCollector();
  const assembled = parts.mock.results[0].value.map((part: string) => collector.add(part)).at(-1).text;
  const received = await receiveCard('QR.jnavi', assembled, ctx);
  fireEvent.click(button('보낼 내용·이름표 고치기'));
  fireEvent.click(button('파일로 저장'));
  const record = await savedCard();
  expect(record.card.tasks?.map(t => t.title)).toEqual([...items.slice(0, 29).map(t => t.title), '직접 추가']);
  expect(received.record?.card.tasks).toEqual(record.card.tasks);
  cleanup();
  await teacherDb.createClass({ key: 'class', name: '3학년 2반', code: ctx.code, created_at: '2027-01-02' }, ctx.students);
  await teacherDb.cards.add(record);
  render(<MemoryRouter><Counsel /></MemoryRouter>);
  const summary = await screen.findByText('A안 · 학생이 보낸 질문·할 일 30개');
  fireEvent.click(summary);
  const list = within(summary.closest('details')!);
  expect(list.getAllByRole('listitem')).toHaveLength(30);
  expect(list.getByText('직접 추가')).toBeTruthy();
  expect(list.queryByText('공통 항목 30')).toBeNull();
});

test('이미 31개가 기본 선택된 경우에도 임의로 자르지 않고 줄이도록 안내한다', () => {
  show(Array.from({ length: 31 }, (_, i) => task(`항목 ${i}`)));
  expect(dialog().getByText('질문·할 일 31 / 30개 선택')).toBeTruthy();
  expect(save().disabled).toBe(true);
  fireEvent.click(button('모두 해제'));
  expect(save().disabled).toBe(false);
});

test('예전 앱에서 31개를 보낸 경우 일부만 저장하는 대신 재전송을 요청한다', async () => {
  const old = { scenario: 'A안', slots: [{ university: '가온대' }], exempt: [], warnings: [],
    tasks: Array.from({ length: 31 }, (_, i) => ({ title: String(i), kind: 'action', label: '', session_date: null, due_date: null })) };
  const result = await receiveCard('이전.jnavi', await packExchange('counsel_card', sender, old), ctx);
  expect(result.status).toBe('error');
  expect(result.reason).toContain('30개 이하로 선택해 다시 보내');
  expect(result.record).toBeUndefined();
});

test('QR 장수 한도를 넘겨도 선택을 유지한 채 파일로 전환할 수 있다', async () => {
  const items = Array.from({ length: 30 }, (_, i) => task(`${i} ${'긴 질문'.repeat(45)}`));
  show(items);
  fireEvent.click(button('QR로 보여주기'));
  fireEvent.click(button('QR 보여주기'));
  expect((await dialog().findByRole('alert')).textContent).toContain('파일로 저장해 주세요');
  fireEvent.click(button('파일로 저장'));
  expect(dialog().queryByRole('alert')).toBeNull();
  expect((await savedCard()).card.tasks?.map(t => t.title)).toEqual(items.map(t => t.title));
});

test('수시로가 비면 먼저 담으러 갈 수 있고, 완료한 항목만 있으면 질문 없이 전송 가능하다', async () => {
  render(<MemoryRouter><CounselTasks /></MemoryRouter>);
  const trigger = await screen.findByRole<HTMLButtonElement>('button', { name: '상담카드에 담기' });
  await waitFor(() => expect(trigger.disabled).toBe(false));
  fireEvent.click(trigger);
  expect(dialog().getByRole('link', { name: '수시로로 가기' }).getAttribute('href')).toBe('/susiro');
  expect(dialog().queryByRole('button', { name: '파일로 저장' })).toBeNull();
  cleanup();
  show([tasks.at(-1)!]);
  expect(dialog().getByText('함께 보낼 미완료 질문·할 일이 없어요.')).toBeTruthy();
  expect((await savedCard()).card.tasks).toEqual([]);
});

import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

type Pending = { version: string; since: number };
const { track, daysLeft, GRACE_DAYS } = createRequire(import.meta.url)('../electron/update-policy.cjs') as {
  track: (p: Pending | null, v: string, now: number) => Pending;
  daysLeft: (p: Pending, now: number) => number;
  GRACE_DAYS: number;
};
const DAY = 86_400_000;

describe('교사용 앱 업데이트 기한', () => {
  it('처음 준비된 날부터 세고, 더 새 버전이 나와도 기한을 늘리지 않아요', () => {
    const first = track(null, '0.0.5', 1000);
    expect(first).toEqual({ version: '0.0.5', since: 1000 });
    expect(track(first, '0.0.6', 5 * DAY)).toEqual({ version: '0.0.6', since: 1000 });
  });

  it(`${GRACE_DAYS}일이 지나면 남은 날이 0이에요`, () => {
    const p = { version: '0.0.5', since: 0 };
    expect(daysLeft(p, 0)).toBe(GRACE_DAYS);
    expect(daysLeft(p, 6.5 * DAY)).toBe(1);
    expect(daysLeft(p, GRACE_DAYS * DAY)).toBe(0);
    expect(daysLeft(p, 30 * DAY)).toBe(0);
  });
});

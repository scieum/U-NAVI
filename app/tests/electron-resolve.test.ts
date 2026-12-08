import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const { resolve } = createRequire(import.meta.url)('../electron/resolve.cjs') as { resolve: (root: string, p: string) => string | null };

describe('데스크톱 앱 경로 규칙(vercel.json과 같게)', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'unavi-'));
  mkdirSync(path.join(root, 'data'));
  writeFileSync(path.join(root, 'index.html'), '');
  writeFileSync(path.join(root, 'data', 'a.json'), '{}');
  const index = path.join(root, 'index.html');

  it('있는 파일은 그대로', () => expect(resolve(root, '/data/a.json')).toBe(path.join(root, 'data', 'a.json')));
  it('화면 주소는 index.html', () => { expect(resolve(root, '/')).toBe(index); expect(resolve(root, '/teacher/students')).toBe(index); });
  it('없는 자료 파일은 404(null)', () => expect(resolve(root, '/data/none.json')).toBeNull());
  it('dist 밖은 막음', () => { expect(resolve(root, '/%2e%2e/secret')).toBeNull(); expect(resolve(root, '/C:/Windows/win.ini')).toBeNull(); });
});

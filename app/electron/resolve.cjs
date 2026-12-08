const path = require('node:path');
const fs = require('node:fs');

/** vercel.json과 같은 규칙: 있는 파일은 그대로, assets·data·icons 밖의 없는 경로는 index.html(화면 주소). ROOT 밖은 null. */
function resolve(root, urlPath) {
  const rel = decodeURIComponent(urlPath).replace(/^\/+/, '');
  const file = path.resolve(root, rel);
  if (file !== root && !file.startsWith(root + path.sep)) return null;
  if (rel && fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  if (/^(assets|data|icons)\//.test(rel)) return null;
  return path.join(root, 'index.html');
}

module.exports = { resolve };

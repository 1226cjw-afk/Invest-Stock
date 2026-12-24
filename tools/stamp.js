/* 버전 표시 붙이기 — `node tools/stamp.js` (배포 전에 매번)
   index.html 이 부르는 css·js 뒤에 내용으로 만든 표시(?v=…)를 붙인다.
   GitHub Pages 는 파일을 10분간 기억하게 하므로, 이게 없으면 배포 직후 옛 파일과 새 파일이 섞여
   화면이 비거나 옛 내용이 보인다(2026-12-25 실제 발생). 내용이 바뀐 파일만 새로 받게 된다.
   <meta name="build"> 는 열려 있던 화면이 새 버전을 알아채고 스스로 새로고침하는 데 쓴다(core.js 의 checkBuild). */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), file = path.join(root, 'index.html');
const hash = s => crypto.createHash('sha256').update(s.replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);   // 줄바꿈 방식이 달라도 같은 값

function stamped(html) {
  const bare = html.replace(/((?:src|href)="(?:js|css)\/[^"?]+)\?v=\w*"/g, '$1"').replace(/(<meta name="build" content=")\w*"/, '$1"');
  const seen = [hash(bare)];
  const out = bare.replace(/((?:src|href)=")((?:js|css)\/[^"?]+)"/g, (m, a, f) => {
    const v = hash(fs.readFileSync(path.join(root, f), 'utf8')); seen.push(v);
    return `${a}${f}?v=${v}"`;
  });
  return out.replace(/(<meta name="build" content=")"/, (m, a) => `${a}${hash(seen.join())}"`);
}
module.exports = { stamped };

if (require.main === module) {
  const before = fs.readFileSync(file, 'utf8'), after = stamped(before);
  if (before !== after) fs.writeFileSync(file, after);
  console.log((before === after ? '이미 최신: ' : '버전 표시 갱신: ') + after.match(/<meta name="build" content="(\w+)"/)[1]);
}

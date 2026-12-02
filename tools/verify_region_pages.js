/*
  생성된 지역 페이지의 숫자가 계산기 데이터와 정확히 일치하는지 전수 검사
  실행: node tools/verify_region_pages.js   (저장소 루트에서)
*/
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const L = fs.readFileSync(path.join(root, '법규계산기.html'), 'utf8').split(/\r?\n/);
const s = L.findIndex(l => /^const SEOUL = \{/.test(l));
const e = L.findIndex(l => /^const VWORLD_KEY/.test(l));
const ctx = {}; vm.createContext(ctx);
vm.runInContext(L.slice(s, e).join('\n') + '\n;this.__o={SEOUL,CITY_SPECIFIC};', ctx);
const { SEOUL, CITY_SPECIFIC } = ctx.__o;
const METRO = { 부산: '부산광역시', 대구: '대구광역시', 인천: '인천광역시', 광주: '광주광역시', 대전: '대전광역시', 울산: '울산광역시' };
const dir = path.join(root, '지역');
let pages = 0, rowsChecked = 0; const bad = [];
for (const f of fs.readdirSync(dir)) {
  if (f === 'index.html' || !f.endsWith('.html')) continue;
  pages++;
  const name = f.replace(/\.html$/, ''); const short = name.split('-')[0]; const rest = name.slice(short.length + 1);
  let data;
  if (short === '서울') data = SEOUL;
  else if (short === '세종') data = CITY_SPECIFIC['세종특별자치시'];
  else if (METRO[short]) data = CITY_SPECIFIC[METRO[short] + ' ' + rest.replace(/-/g, ' ')];
  else if (short === '강원' && rest === '고성군') data = CITY_SPECIFIC['강원특별자치도 고성군'];
  else if (short === '경남' && rest === '고성군') data = CITY_SPECIFIC['경상남도 고성군'];
  else data = CITY_SPECIFIC[rest];
  if (!data) { bad.push(f + ': 데이터 매칭 실패'); continue; }
  const html = fs.readFileSync(path.join(dir, f), 'utf8');
  const re = /<tr id="z-([^"]+)"><td>([^<]+)(?:<small>.*?<\/small>)?<\/td>(<td>(\d+)%<\/td><td>(\d+)%<\/td>|<td colspan="2" class="none">)/g;
  let m, seen = 0;
  while ((m = re.exec(html))) {
    seen++; rowsChecked++;
    const zone = m[2]; const v = data[zone];
    if (m[4] === undefined) { if (v) bad.push(f + ' ' + zone + ': 데이터가 있는데 "없음"으로 표시'); }
    else if (!v || v.coverage != +m[4] || v.floor != +m[5]) bad.push(f + ' ' + zone + ': 불일치 page ' + m[4] + '/' + m[5] + ' data ' + (v && v.coverage) + '/' + (v && v.floor));
  }
  if (seen !== 21) bad.push(f + ': 용도지역 행 수 ' + seen + ' (21 아님)');
}
console.log('검사한 페이지', pages, '/ 검사한 행', rowsChecked, '/ 불일치·문제', bad.length);
if (bad.length) console.log(bad.slice(0, 30).join('\n'));
process.exit(bad.length ? 1 : 0);

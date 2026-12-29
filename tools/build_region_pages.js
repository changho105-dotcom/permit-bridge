/*
  시군구별 건폐율·용적률 정적 페이지 생성기 (검색 노출용)
  - 입력: ../법규계산기.html 안의 데이터(SEOUL / CITY_SPECIFIC / GYEONGGI) — 값은 한 글자도 다시 입력하지 않고 그대로 읽어 씀
  - 출력: ../지역/*.html, ../지역/index.html, ../sitemap.xml
  - 원칙: 확인된 값만 표시. 조례에 값이 없는 용도지역은 "확인된 값 없음"으로 표시(추정 금지).
  - 실행: node tools/build_region_pages.js   (저장소 루트에서)
  - 건축사 상담·설계 알선 문구는 넣지 않는다(건축사법 개정 검토 전까지). 계산기 링크만 둔다.
*/
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, '법규계산기.html');
const OUT = path.join(ROOT, '지역');
const BASE = 'https://changho105-dotcom.github.io/permit-bridge/';
const RBASE = BASE + encodeURI('지역/');
const GA_ID = 'G-LETB8ME2ZK';
const BUILD_DATE = new Date().toISOString().slice(0, 10);

const lines = fs.readFileSync(SRC, 'utf8').split(/\r?\n/);

// ---------- 1) 데이터 읽기 (계산기 파일의 데이터 구간만 격리 실행) ----------
const dataStart = lines.findIndex(l => /^const SEOUL = \{/.test(l));
const dataEnd = lines.findIndex(l => /^const VWORLD_KEY/.test(l));
if (dataStart < 0 || dataEnd < 0) throw new Error('데이터 구간을 찾지 못했습니다');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(lines.slice(dataStart, dataEnd).join('\n') + '\n;this.__o={SEOUL,CITY_SPECIFIC,GYEONGGI};', ctx);
const { SEOUL, CITY_SPECIFIC, GYEONGGI } = ctx.__o;

// ---------- 2) 조례 출처 문구 읽기 ----------
const sources = {}; // key -> 원문 주석
function precedingComment(i) {
  let j = i - 1; const c = [];
  while (j > 0 && /^\s*\/\//.test(lines[j])) { c.unshift(lines[j].replace(/^\s*\/\/\s*/, '')); j--; }
  return c.join(' ');
}
const citywideSrc = {}; // CONST명 -> 주석
for (let i = dataStart; i < dataEnd; i++) {
  let m = lines[i].match(/^\s{2}"([^"]+)":\s*\{\s*\/\/\s*(.*)$/);           // 경기: 한 줄 주석
  if (m) sources[m[1]] = m[2];
  m = lines[i].match(/^CITY_SPECIFIC\["([^"]+)"\]\s*=\s*\{/);               // 그 외 도: 바로 위 주석
  if (m) sources[m[1]] = precedingComment(i);
  m = lines[i].match(/^const ([A-Z]+_CITYWIDE)\s*=/);                       // 광역시·세종·제주 단일 조례
  if (m) citywideSrc[m[1]] = precedingComment(i);
}
const CW_PREFIX = { INCHEON: '인천광역시', BUSAN: '부산광역시', DAEGU: '대구광역시', DAEJEON: '대전광역시', GWANGJU: '광주광역시', ULSAN: '울산광역시', SEJONG: '세종특별자치시', JEJU: '제주' };
const cwOfKey = key => {
  for (const c of Object.keys(CW_PREFIX)) {
    if (key.startsWith(CW_PREFIX[c])) return c + '_CITYWIDE';
  }
  return null;
};
const SEOUL_SRC = '서울특별시 도시계획 조례 제54조(건폐율), 제55조(용적률)';

// ---------- 3) 시도 분류 (키 → 시도·표시명) ----------
const GU_SEOUL = '종로구 중구 용산구 성동구 광진구 동대문구 중랑구 성북구 강북구 도봉구 노원구 은평구 서대문구 마포구 양천구 강서구 구로구 금천구 영등포구 동작구 관악구 서초구 강남구 송파구 강동구'.split(' ');
const DO = {
  '경기': { full: '경기도', names: '수원시 성남시 고양시 용인시 부천시 안산시 안양시 남양주시 화성시 평택시 의정부시 시흥시 파주시 김포시 광명시 광주시 군포시 하남시 오산시 이천시 안성시 의왕시 양주시 구리시 포천시 여주시 동두천시 과천시 양평군 가평군 연천군'.split(' ') },
  '강원': { full: '강원특별자치도', names: '춘천시 원주시 강릉시 동해시 태백시 속초시 삼척시 횡성군 영월군 평창군 철원군 정선군 양구군 인제군 강원특별자치도 고성군 홍천군 화천군 양양군'.split(' ') },
  '충북': { full: '충청북도', names: '청주시 충주시 제천시 보은군 옥천군 영동군 증평군 진천군 괴산군 음성군 단양군'.split(' ') },
  '충남': { full: '충청남도', names: '천안시 공주시 보령시 아산시 서산시 논산시 계룡시 당진시 금산군 부여군 서천군 청양군 홍성군 예산군 태안군'.split(' ') },
  '전북': { full: '전북특별자치도', names: '전주시 군산시 익산시 정읍시 남원시 김제시 완주군 진안군 무주군 장수군 임실군 순창군 고창군 부안군'.split(' ') },
  '전남': { full: '전라남도', names: '목포시 여수시 순천시 나주시 광양시 담양군 곡성군 구례군 고흥군 보성군 화순군 장흥군 강진군 해남군 영암군 무안군 함평군 영광군 장성군 완도군 진도군 신안군'.split(' ') },
  '경북': { full: '경상북도', names: '포항시 경주시 김천시 안동시 구미시 영주시 영천시 상주시 문경시 경산시 의성군 청송군 영양군 영덕군 청도군 고령군 성주군 칠곡군 예천군 봉화군 울릉군 울진군'.split(' ') },
  '경남': { full: '경상남도', names: '창원시 진주시 통영시 사천시 김해시 밀양시 거제시 양산시 의령군 함안군 창녕군 경상남도 고성군 남해군 하동군 산청군 함양군 거창군 합천군'.split(' ') },
  '제주': { full: '제주특별자치도', names: '제주시 서귀포시'.split(' ') },
};
// 위 names 중 공백이 들어간 조합키는 split 이 쪼개므로 복원
function fixCombined(arr) {
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    if ((arr[i] === '강원특별자치도' || arr[i] === '경상남도') && arr[i + 1] === '고성군') { out.push(arr[i] + ' 고성군'); i++; }
    else out.push(arr[i]);
  }
  return out;
}
const METRO = { '부산': '부산광역시', '대구': '대구광역시', '인천': '인천광역시', '광주': '광주광역시', '대전': '대전광역시', '울산': '울산광역시' };

const regions = []; // {short, sido, name, key, data, srcRaw, slug}
const seenKeys = new Set();
function add(short, sido, name, key, data, srcRaw) {
  const slug = short + '-' + name.replace(/\s+/g, '-');
  regions.push({ short, sido, name, key, data, srcRaw, slug });
  seenKeys.add(key);
}
GU_SEOUL.forEach(g => add('서울', '서울특별시', g, '서울특별시 ' + g, SEOUL, SEOUL_SRC));
Object.keys(METRO).forEach(short => {
  const prefix = METRO[short];
  Object.keys(CITY_SPECIFIC).filter(k => k.startsWith(prefix + ' ')).forEach(k => {
    add(short, prefix, k.slice(prefix.length + 1), k, CITY_SPECIFIC[k], citywideSrc[cwOfKey(k)] || '');
  });
});
// 광주: 같은 값이 '전남광주통합특별시 ○○구' 키로도 등록돼 있음 → 별도 페이지 만들지 않고 동일 지역으로 처리
add('세종', '세종특별자치시', '세종특별자치시', '세종특별자치시', CITY_SPECIFIC['세종특별자치시'], citywideSrc['SEJONG_CITYWIDE'] || '');
Object.keys(DO).forEach(short => {
  fixCombined(DO[short].names).forEach(n => {
    const key = n;
    if (!CITY_SPECIFIC[key]) { console.warn('데이터 없음(페이지 생략):', short, key); return; }
    const disp = n.replace(/^(강원특별자치도|경상남도) /, '');
    const src = sources[key] || (short === '제주' ? citywideSrc['JEJU_CITYWIDE'] : '') || '';
    add(short, DO[short].full, disp, key, CITY_SPECIFIC[key], src);
  });
});
// 누락 점검: CITY_SPECIFIC 키 중 페이지로 안 만들어진 것
const skipped = Object.keys(CITY_SPECIFIC).filter(k => !seenKeys.has(k) && !k.startsWith('전남광주통합특별시 ') && k !== '세종특별자치시 세종특별자치시');
if (skipped.length) console.warn('페이지가 없는 데이터 키:', skipped.join(', '));
const noSrc = regions.filter(r => !/조례|별표/.test(r.srcRaw));
if (noSrc.length) console.warn('조례 출처를 못 찾은 지역:', noSrc.map(r => r.slug).join(', '));

// ---------- 4) 표시 보조 ----------
const ZONES = [
  ['주거', ['제1종전용주거지역', '제2종전용주거지역', '제1종일반주거지역', '제2종일반주거지역', '제3종일반주거지역', '준주거지역']],
  ['상업', ['중심상업지역', '일반상업지역', '근린상업지역', '유통상업지역']],
  ['공업', ['전용공업지역', '일반공업지역', '준공업지역']],
  ['녹지', ['보전녹지지역', '생산녹지지역', '자연녹지지역']],
  ['관리', ['보전관리지역', '생산관리지역', '계획관리지역']],
  ['농림·자연환경', ['농림지역', '자연환경보전지역']],
];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const anchor = z => 'z-' + z.replace(/지역$/, '');

function parseSource(raw) {
  let s = raw.replace(/\[Kevin[^\]]*\]/g, '').replace('고성군계획 조례', '고성군 군계획 조례').replace(/\s+/g, ' ').trim();
  const m = s.match(/^(.*?)(\s*\[([^\]]+)\])?(?:\s+-\s+(.*))?$/);
  let title = (m[1] || '').trim(), bracket = m[3] || '', tail = (m[4] || '').trim();
  if (/울산/.test(title) && !bracket) bracket = '별표 원문 확인';
  return { title, bracket, tail };
}

function pct(n) { return n + '%'; }
function compare(zone, v) {
  const lim = GYEONGGI[zone];
  if (!lim) return '';
  const c = v.coverage === lim.coverageMax ? '=' : v.coverage < lim.coverageMax ? '<' : '>';
  const f = v.floor === lim.floorMax ? '=' : v.floor < lim.floorMax ? '<' : '>';
  if (c === '=' && f === '=') return '시행령 상한과 동일';
  const parts = [];
  if (c === '<') parts.push('건폐율');
  if (f === '<') parts.push('용적률');
  if (parts.length && c !== '>' && f !== '>') return parts.join('·') + ' 시행령 상한보다 낮음';
  return '시행령 상한과 다름';
}

// ---------- 5) 페이지 생성 ----------
const CSS = `
:root{--navy:#14315C;--orange:#C87941;--bg:#f6f7f9;--line:#dfe3ea;--txt:#1d2430;--mut:#5b6573}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:var(--txt);background:var(--bg);line-height:1.6}
header.top{background:var(--navy);color:#fff;padding:12px 16px}
header.top a{color:#fff;text-decoration:none;font-weight:700;font-size:16px}
main{max-width:760px;margin:0 auto;padding:16px}
h1{font-size:22px;line-height:1.35;margin:8px 0 10px}
h2{font-size:17px;margin:26px 0 8px}
.lead{margin:0 0 14px;color:var(--txt)}
.cta{background:#fff;border:1px solid var(--line);border-left:4px solid var(--orange);border-radius:8px;padding:14px;margin:14px 0}
.cta p{margin:0 0 10px}
.btn{display:inline-block;background:var(--orange);color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:700;min-height:44px}
.card{background:#fff;border:1px solid var(--line);border-radius:8px;overflow:hidden}
table{width:100%;border-collapse:collapse;font-size:15px}
th,td{padding:10px 8px;border-bottom:1px solid var(--line);text-align:right;vertical-align:top}
th:first-child,td:first-child{text-align:left}
th:not(:first-child),td:not(:first-child){white-space:nowrap;width:62px}
body{word-break:keep-all;overflow-wrap:anywhere}
thead th{background:#eef1f6;font-size:13px;color:var(--mut)}
tr.grp td{background:#f3f5f9;font-weight:700;text-align:left;font-size:13px;color:var(--navy)}
td small{display:block;color:var(--mut);font-size:12px;font-weight:400}
.none{color:var(--mut)}
.note{font-size:13px;color:var(--mut);margin:8px 2px}
.src{background:#fff;border:1px solid var(--line);border-radius:8px;padding:12px 14px;font-size:14px}
.src b{color:var(--navy)}
ul.links{list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:8px}
ul.links a{display:inline-block;padding:8px 12px;background:#fff;border:1px solid var(--line);border-radius:999px;color:var(--navy);text-decoration:none;font-size:14px}
footer{max-width:760px;margin:0 auto;padding:8px 16px 40px;color:var(--mut);font-size:13px}
footer a{color:var(--mut)}
@media(min-width:600px){h1{font-size:26px}}
`;

function gaSnippet() {
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');</script>`;
}

function pageHtml(r) {
  const url = RBASE + encodeURI(r.slug) + '.html';
  const src = parseSource(r.srcRaw);
  const yr = (src.bracket.match(/(20\d\d)\./) || [])[1];
  const oldNote = yr && (+BUILD_DATE.slice(0, 4) - +yr >= 3)
    ? `확인한 조례의 날짜(${yr}년)가 오래되었습니다. 그 이후 개정 여부는 확인하지 못했으니 관할 지자체에서 꼭 확인하세요.` : '';
  const d = r.data;
  const have = ZONES.flatMap(g => g[1]).filter(z => d[z]);
  const ex = d['제2종일반주거지역'] ? '제2종일반주거지역' : have[0];
  const exTxt = ex ? `${ex}은 건폐율 ${pct(d[ex].coverage)}·용적률 ${pct(d[ex].floor)}입니다.` : '';
  const title = `${r.name} 건폐율·용적률 — 용도지역별 조례 기준표 | 인허가 브릿지`;
  const desc = `${r.sido === r.name ? r.name : r.sido + ' ' + r.name}의 도시계획 조례 기준 용도지역별 건폐율·용적률 표. ${exTxt} 조례 출처와 시행일을 함께 표시합니다.`;

  let rows = '';
  ZONES.forEach(([grp, zs]) => {
    rows += `<tr class="grp"><td colspan="3">${esc(grp)}</td></tr>`;
    zs.forEach(z => {
      const v = d[z];
      if (!v) {
        rows += `<tr id="${esc(anchor(z))}"><td>${esc(z)}</td><td colspan="2" class="none">확인된 값 없음</td></tr>`;
        return;
      }
      let sub = compare(z, v);
      if (v.tempNote) sub += (sub ? ' · ' : '') + v.tempNote;
      rows += `<tr id="${esc(anchor(z))}"><td>${esc(z)}${sub ? `<small>${esc(sub)}</small>` : ''}</td><td>${pct(v.coverage)}</td><td>${pct(v.floor)}</td></tr>`;
    });
  });
  const missing = ZONES.flatMap(g => g[1]).filter(z => !d[z]);

  const sibs = regions.filter(x => x.sido === r.sido && x.slug !== r.slug);
  const sibHtml = sibs.map(x => `<li><a href="${esc(encodeURI(x.slug))}.html">${esc(x.name)}</a></li>`).join('');

  const jsonld = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '인허가 브릿지', item: BASE },
      { '@type': 'ListItem', position: 2, name: '시군구별 건폐율·용적률', item: RBASE },
      { '@type': 'ListItem', position: 3, name: r.name, item: url },
    ],
  };

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<script type="application/ld+json">${JSON.stringify(jsonld)}</script>
${gaSnippet()}
<style>${CSS}</style>
</head>
<body>
<header class="top"><a href="../법규계산기.html">인허가 브릿지</a></header>
<main>
<h1>${esc(r.sido === r.name ? r.name : r.name + '(' + r.sido + ')')} 용도지역별 건폐율·용적률</h1>
<p class="lead">${esc(r.sido === r.name ? r.name : r.sido + ' ' + r.name)}에 적용되는 도시계획 조례 기준 값입니다. ${esc(exTxt)} 아래 값은 일반 기준이며, 개별 필지는 지구단위계획·방화지구·정비사업 등으로 달라질 수 있습니다.</p>
<div class="cta">
<p><b>내 땅 지번만 넣으면</b> 용도지역 판별, 대지면적, 건축 가능한 면적까지 자동으로 계산합니다. 무료이고 회원가입이 없습니다.</p>
<a class="btn" id="cta" href="../법규계산기.html">지번으로 바로 확인하기</a>
</div>
<h2>용도지역별 기준표</h2>
<div class="card"><table>
<thead><tr><th>용도지역</th><th>건폐율</th><th>용적률</th></tr></thead>
<tbody>${rows}</tbody>
</table></div>
<p class="note">건폐율은 대지면적 대비 건축면적, 용적률은 대지면적 대비 연면적의 비율이며, 각각 위 수치 이하여야 합니다. "시행령 상한"은 국토의 계획 및 이용에 관한 법률 시행령이 정한 상한이고, 각 지자체 조례가 그 범위에서 정합니다.</p>
${missing.length ? `<p class="note">"확인된 값 없음"은 이 조례에서 해당 용도지역의 값을 확인하지 못한 항목입니다(조례에 규정이 없거나 확인되지 않음). 값을 추정해서 채우지 않았습니다: ${esc(missing.join(', '))}.</p>` : ''}
<h2>이 표의 출처</h2>
<div class="src">
<p style="margin:0 0 6px"><b>${esc(src.title)}</b>${src.bracket ? ` <span>[${esc(src.bracket)}]</span>` : ''}</p>
${src.tail ? `<p style="margin:0 0 6px">${esc(src.tail)}</p>` : ''}
${oldNote ? `<p style="margin:0 0 6px;color:#9a4b13"><b>${esc(oldNote)}</b></p>` : ''}
<p style="margin:0;color:var(--mut)">조례는 수시로 개정됩니다. 위에 적힌 날짜 이후의 개정은 반영되지 않았을 수 있으니, 실제 계획 전에는 관할 지자체에서 최신 조례를 확인하세요. 이 페이지는 참고용이며 법적 효력이 없습니다. 최종 정리일 ${BUILD_DATE}.</p>
</div>
<h2>${esc(r.sido)}의 다른 지역</h2>
<ul class="links">${sibHtml}</ul>
<p class="note" style="margin-top:18px"><a href="./">전국 시군구 목록 보기</a></p>
</main>
<footer>
<a href="../privacy.html">개인정보 처리방침</a>
</footer>
<script>document.getElementById('cta').addEventListener('click',function(){if(typeof gtag==='function'){gtag('event','region_cta_click',{region:${JSON.stringify(r.slug)}});}});</script>
</body>
</html>
`;
}

function indexHtml() {
  const url = RBASE;
  const title = '전국 시군구별 건폐율·용적률 조례 기준표 | 인허가 브릿지';
  const desc = '서울·경기·광역시와 전국 시군구의 도시계획 조례 기준 용도지역별 건폐율·용적률을 한곳에서 확인하세요. 조례 출처와 시행일을 함께 표시합니다.';
  const order = ['서울', '경기', '인천', '부산', '대구', '대전', '광주', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
  const groups = order.map(s => {
    const rs = regions.filter(r => r.short === s);
    if (!rs.length) return '';
    return `<h2>${esc(rs[0].sido)} <small style="color:var(--mut);font-weight:400">${rs.length}곳</small></h2><ul class="links">${rs.map(r => `<li><a href="${esc(encodeURI(r.slug))}.html">${esc(r.name)}</a></li>`).join('')}</ul>`;
  }).join('');
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
${gaSnippet()}
<style>${CSS}</style>
</head>
<body>
<header class="top"><a href="../법규계산기.html">인허가 브릿지</a></header>
<main>
<h1>전국 시군구별 건폐율·용적률</h1>
<p class="lead">지역을 고르면 용도지역별 건폐율·용적률과 조례 출처를 볼 수 있습니다. 총 ${regions.length}개 지역입니다.</p>
<div class="cta"><p><b>지번을 알고 있다면</b> 용도지역 판별부터 대지면적, 건축 가능한 면적까지 자동 계산합니다. 무료·회원가입 없음.</p><a class="btn" href="../법규계산기.html">지번으로 바로 확인하기</a></div>
${groups}
<p class="note" style="margin-top:20px">모든 값은 각 지자체 도시계획 조례 원문을 확인해 정리한 일반 기준이며 참고용입니다. 개별 필지의 실제 적용은 관할 지자체에서 확인하세요.</p>
</main>
<footer><a href="../privacy.html">개인정보 처리방침</a></footer>
</body>
</html>
`;
}

// ---------- 6) 쓰기 ----------
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.html')) fs.unlinkSync(path.join(OUT, f)); // 생성물만 정리
regions.forEach(r => fs.writeFileSync(path.join(OUT, r.slug + '.html'), pageHtml(r), 'utf8'));
fs.writeFileSync(path.join(OUT, 'index.html'), indexHtml(), 'utf8');

const urls = [BASE + encodeURI('법규계산기.html'), RBASE].concat(regions.map(r => RBASE + encodeURI(r.slug) + '.html'));
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(u => `  <url><loc>${u}</loc><lastmod>${BUILD_DATE}</lastmod></url>`).join('\n') + '\n</urlset>\n', 'utf8');

fs.writeFileSync(path.join(ROOT, 'sitemap.txt'), urls.join('\n') + '\n', 'utf8');  // 구글이 sitemap.xml 을 못 가져올 때 제출용
console.log('생성 완료:', regions.length, '개 지역 페이지 + index + sitemap.xml');
const byS = {}; regions.forEach(r => byS[r.short] = (byS[r.short] || 0) + 1);
console.log(JSON.stringify(byS));

// Run with node data/check-metro.cjs. Load the same catalogue as the static site.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html');
const ctx = vm.createContext({window:{}});
for (const [,file] of html.matchAll(/<script src="(data\/[^"]+)"/g)){
  assert(read('sw.js').includes('"./'+file+'"'), 'Offline cache missing '+file);
  vm.runInContext(read(file), ctx);
}
const catalog = vm.runInContext(html.slice(html.indexOf('const INCHEON_LINE_1_STATIONS'),html.indexOf('let activeLineId='))+'LINE_CATALOG',ctx);
let stops=0, count=0, doors=0;
for (const [id,line] of Object.entries(catalog)){
  const names = new Set();
  assert(line.supported && line.routes?.length,id);
  for(const route of line.routes){
    const routeNames = new Set();
    count++;
    for(const [i,s] of route.stations.entries()){
      assert(s.name&&!routeNames.has(s.name),id+' '+s.name);
      assert(s.lat>36.5&&s.lat<38.3&&s.lng>126.3&&s.lng<128,id+' '+s.name);
      routeNames.add(s.name);
      names.add(s.name);
      if (!i) continue;
      const prev = route.stations[i-1];
      const dist=Math.hypot((s.lat-prev.lat)*111,(s.lng-prev.lng)*88);
      assert(dist>0.25&&dist<13,id+' '+prev.name+'-'+s.name+' '+dist);
    }
  }
  const doorNames = Object.keys(line.doors);
  for(const name of doorNames) assert(names.has(name),id+' '+name);
  for (const [type,list] of Object.entries(ctx.window.METRO_PLATFORMS[id]||{})){
    assert(/^(left|right)-(side|island)$/.test(type));
    for(const name of list) assert(names.has(name),id+' '+name);
  }
  console.log(id, line.routes.length, names.size, doorNames.length);
  stops+=names.size; doors+=doorNames.length;
}
function check(id,idx,sequence){
  const text=catalog[id].routes[idx].stations.map(s=>s.name.split('(')[0]).join(' ');
  assert(text.includes(sequence),id+' '+sequence);
}
check('L1',0,'부평 부개 송내 중동 부천 소사 역곡 온수 오류동 개봉 구일 구로');
check('L1',1,'천안 두정 직산 성환 평택 평택지제');
check('L1',2,'서동탄 병점 세류 수원');
check('L1',3,'광명 금천구청 독산');
check('L3',0,'원당 원흥 삼송 지축 구파발');
check('L4',0,'금정 산본 수리산 대야미');
check('L8',0,'별내 다산 동구릉 구리 장자호수공원 암사역사공원');
check('SUIN',0,'야탑 이매 서현 수내 정자 미금 오리 죽전 보정 구성');
check('SUIN',0,'사리 한대앞 중앙 고잔 초지 안산 신길온천 정왕 오이도 달월');
check('GYEONGGANG',0,'판교 성남 이매 삼동');
check('GYEONGUI',0,'곡산 대곡 능곡 행신 강매 한국항공대');
check('GYEONGUI',1,'가좌 신촌 서울역');
check('SEOHAE',0,'곡산 대곡 능곡 김포공항 원종');
check('AREX',0,'청라국제도시 영종 운서');
assert.equal(catalog.GTXA.routes.length,2);
assert.equal(catalog.SHINBUNDANG.doors['논현'].down,'right');
assert.equal(catalog.SHINBUNDANG.doors['양재'].down,'left');
assert.equal(catalog.ICN2.doors['주안'].down,'right');
console.log({lines:Object.keys(catalog).length,routes:count,stops,doors});

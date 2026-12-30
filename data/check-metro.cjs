// Run with node data/check-metro.cjs. Load the same catalogue as the static site.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html');
const ctx = vm.createContext({window:{},Date:class extends Date {
  static now(){return Date.parse(process.argv.includes("--extended")?"2026-12-31T06:00:00+09:00":"2026-12-30T23:59:00+09:00")}
}});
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
      const bounds={부산:[34.99,35.7,128.85,129.42],대구:[35.75,36.2,128.28,128.86],대전:[36.3,36.41,127.29,127.47],광주:[35.10,35.18,126.75,126.96]};
      const [south,north,west,east]=bounds[line.region]||[36.5,38.3,126.3,128];
      assert(s.lat>south&&s.lat<north&&s.lng>west&&s.lng<east,id+' '+s.name);
      routeNames.add(s.name);
      names.add(s.name);
      if (!i) continue;
      const prev = route.stations[i-1];
      const dist=Math.hypot((s.lat-prev.lat)*111,(s.lng-prev.lng)*88);
      assert(dist>0.25&&dist<(id==="DAEGYEONG"?18:13),id+' '+prev.name+'-'+s.name+' '+dist);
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

const buildPlanner=vm.runInContext(read('planner.js')+';buildPlanner',ctx);
const routes=Object.entries(catalog).flatMap(([id,line])=>line.routes.map((route,index)=>({
  id,index,stations:route.stations
})));
const {hubs,find}=buildPlanner(routes,catalog);
const plans=(a,b)=>find(hubs.get(a),hubs.get(b));
assert.equal(plans('강남','강남').length,0);
assert.equal(plans('강남','역삼')[0][0].dir,'up');
assert.equal(plans('시청','충정로')[0][0].stops,1);
assert.equal(plans('충정로','시청')[0][0].dir,'down');
assert.equal(plans('구산','응암')[0][0].stops,1);
assert.equal(plans('응암','구산')[0][0].stops,5);
assert.equal(plans('강동','마천')[0][0].route.index,1);
assert.equal(plans('강남','판교')[0][0].route.id,'SHINBUNDANG');
assert.equal(plans('서울역','강남')[0].length,2);
assert.equal(plans('서울역','강남')[0][1].from,'사당');
assert.equal(plans('용산','서울역').filter(p=>p.length===1).length,1);
assert(plans('강남','양재').length>0);
assert(plans('김포공항','공덕').filter(p=>p.length===1).length>=2);
assert(hubs.get('이수').lines.size===2);
assert(plans('양평@GYEONGUI','양평@L5')[0].length>1);
assert(plans('신촌@L2','신촌@GYEONGUI')[0].length>1);
assert(plans('운정중앙','동탄')[0].length>1);
assert.equal(plans('시청','부산:시청').length,0);
assert.equal(plans('부산:서면','부산:해운대')[0][0].route.id,'B2');
assert.equal(plans('부산:좌천','부산:좌천@DONGHAE')[0].length,2);
assert.equal(plans('부산:동래','부산:동래@DONGHAE')[0].length,2);
assert.equal(plans('대구:구미','대구:반월당')[0].length,2);
assert.equal(plans('대구:신매','대구:반월당')[0][0].route.id,'DG2');
assert.equal(catalog.B1.doors['서면'].up,'right');
assert.equal(catalog.B2.doors['서면'].up,'left');
assert.equal(catalog.DG2.doors['반월당'].up,'left');
assert.equal(!!catalog.YANGSAN,process.argv.includes("--extended"));
assert.equal(hubs.has('부산:북울산'),!!catalog.YANGSAN);
assert.equal(hubs.has('부산:양산중앙'),!!catalog.YANGSAN);
if(catalog.YANGSAN) assert.equal(plans('부산:북정','부산:양산')[0][0].end,4);
for(const hub of hubs.values()){
  const start={'수도권':'서울역','부산':'부산:서면','대구':'대구:반월당','대전':'대전:대전역','광주':'광주:상무'}[hub.region];
  if(hub.key===start) continue;
  const legs=find(hubs.get(start),hub)[0];
  assert(legs?.length,hub.label);
  for(const leg of legs){
    const n=leg.route.stations.length;
    assert.equal((leg.start+(leg.dir==='down'?1:-1)*leg.stops+n)%n,leg.end);
  }
}
console.log('Planner checks passed for',hubs.size,'stations');

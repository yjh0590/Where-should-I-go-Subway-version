// Offline checks for the live background and the preview catalogue.
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const assert=require("node:assert/strict");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const {calendar,classify,cities,nearest}=vm.runInNewContext(read("seoul-weather.js")+";seoulWeather");
const draw=vm.runInNewContext(read("landscape.js")+";drawLandscape");
const colors=[...(read("index.html")+read("data/national.js")).matchAll(/badge:"[^"]+",color:"(#[A-Fa-f0-9]{6})"/g)].map(m=>m[1]);
assert.equal(colors.length,37);
for(let month=0;month<12;month++){
  for(let hour=0;hour<24;hour++){
    const stamp=Date.UTC(2026,month,1,hour-9);
    const {season,time}=calendar(stamp);
    assert.equal(season,[3,3,0,0,0,1,1,1,2,2,2,3][month]);
    assert.equal(time,Number("333330001111111112223333"[hour]));
  }
}
const current={time:7200,cloud_cover:30,precipitation:0};
for(const [code,expected] of [[0,0],[2,1],[3,1],[45,4],[48,4],[51,2],[61,2],[71,3],[77,3],[82,2],[86,3],[95,2]]){
  assert.equal(classify({current:{...current,weather_code:code}}),expected);
}
const after={current:{...current,weather_code:0},hourly:{time:[3600],rain:[1]}};
assert.equal(classify(after),5);
assert.equal(classify({...after,current:{...after.current,precipitation:1}}),2);
after.hourly.time=[0];
assert.equal(classify(after),0);
assert.throws(()=>classify({current:{}}));
let total=0;
for(const [place,center] of Object.entries(cities)){
assert.equal(nearest(...center),place);
const scenes=new Set();
for(let s=0;s<4;s++)for(let t=0;t<4;t++)for(let w=0;w<6;w++){
  const {svg}=draw(s,t,w,undefined,undefined,place);
  assert(!/undefined|NaN/.test(svg));
  scenes.add(svg);
  for(const color of colors){
    const preview=draw(s,t,w,color,undefined,place).svg;
    assert.equal(preview===svg.replaceAll("var(--line)",color),true);
    assert(preview.includes('stroke="'+color+'"')&&preview.includes('fill="'+color+'"'));
  }
}
assert.equal(scenes.size,96);
total+=scenes.size;
}
assert.equal(new Set(Object.keys(cities).map(place=>draw(0,1,0,undefined,undefined,place).svg)).size,7);
for(const file of ["landscape.js","seoul-weather.js"])assert(read("sw.js").includes('"./'+file+'"'));
console.log("KST, weather,",total,"scenes and",total*colors.length,"train combinations passed");

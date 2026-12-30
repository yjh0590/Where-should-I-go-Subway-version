// Run with node data/check-direction.cjs
const assert=require("node:assert/strict");
const vm=require("node:vm");
const html=require("node:fs").readFileSync(require.resolve("../index.html"),"utf8");
const section=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(code);
const ctx=vm.createContext({
  STATIONS:[0,1,2].map(i=>({lat:37,lng:127+i*.01})),
  activeRoute:{},state:"MOVING",dir:"down",dirManual:false,dirLocked:false,m3_simTimer:null,
  MOVE_SPEED:15,curIdx:1,nextIdx:2,Date:{now:()=>7000},
  $:()=>({classList:{toggle(){}}}),
  computeDoor(){ctx.nextIdx=ctx.curIdx+(ctx.dir==="down"?1:-1)}
});
vm.runInContext([
  section("const toRad=","function nearestStation"),
  section("function normalizeAngle(","function unwrapAngle("),
  section("let gpsFixHistory=","function renderUnsupportedLine("),
  section("function setDir(","function computeDoor(")
].join("\n"),ctx);
const fix=(t,x,y,heading=null,accuracy=4,speed=36)=>
  ctx.acceptGpsOnTrack(37+y,127+x,accuracy,speed,t,heading);
// East-west station pair, train bends north. Projected fixes alone lose the turn.
fix(1000,.005,0);
fix(3000,.00522,0);
assert.ok(Math.abs(ctx.liveTrainBearing(3000)-90)<.01);
fix(5000,.00522,.00018);
assert.equal(ctx.liveTrainBearing(5000),0);
assert.equal(ctx.liveTrainBearing(9100),null);
fix(6000,.00522,.00027,180);
assert.equal(ctx.liveTrainBearing(6000),null);
ctx.resetFusionState();
fix(1000,.005,0,345);
assert.equal(ctx.liveTrainBearing(1000),345);
ctx.state="AT_STATION";
assert.equal(ctx.liveTrainBearing(1000),null);
ctx.state="MOVING";
fix(2000,.005,0,345,60);
assert.equal(ctx.liveTrainBearing(2000),null);
fix(3000,.005,0,345,4,0);
assert.equal(ctx.liveTrainBearing(3000),null);
ctx.resetFusionState();
fix(1000,.016,0);
fix(4000,.0155,0);
fix(7000,.015,0);
assert.deepEqual([ctx.dir,ctx.curIdx,ctx.nextIdx],["up",2,1]);
assert.ok(Math.abs(ctx.liveTrainBearing(7000)-270)<.01);
console.log("Direction checks passed");

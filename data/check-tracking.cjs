// Run with node data/check-tracking.cjs. Exercise the app's GPS callbacks with a fake clock.
const assert=require("node:assert/strict");
const vm=require("node:vm");
const html=require("node:fs").readFileSync(require.resolve("../index.html"),"utf8");
function section(start,end){
  const a=html.indexOf(start),b=html.indexOf(end,a);
  assert(a>=0&&b>a,start);
  return html.slice(a,b);
}
const source=[
  section("const toRad=","function findStationIndexByName"),
  section("function segRunSec","\n"),
  section("let moveTicks=","function renderUnsupportedLine"),
  section("function setDir(","function computeDoor("),
  section("function bannerAtStation(","function stopAll("),
  section("let m2_pollTimer=","async function m2_pollOnce"),
  section("let m3_watchId=","function handleGpsError"),
  section("function handleRideMotion(","let compassSession=")
].join("\n");
function ride(incheon=false){
  const window={};
  if(incheon) vm.runInNewContext(require("node:fs").readFileSync(__dirname+"/metro.js","utf8"),{window});
  const STATIONS=incheon?Array.from({length:33},(_,i)=>{
    const [name,lat,lng]=window.METRO_EXTENSIONS.points[i+3107];
    return {name,lat,lng};
  }):Array.from("ABCDE",(name,i)=>({name,lat:37,lng:127+i*.01}));
  let time=Date.parse("2026-12-30T06:00:00Z");
  const timers=new Set();
  const storage=new Map();
  const add=fn=>{timers.add(fn);return fn};
  const ctx=vm.createContext({
    window,STATIONS,activeRoute:{id:incheon?"ICN1-0":"test",stations:STATIONS},activeLine:()=>({apiSubwayId:1}),
    findStationIndexByName:name=>STATIONS.findIndex(s=>s.name===name),
    state:"IDLE",dir:"down",dirManual:false,dirLocked:false,curIdx:0,nextIdx:1,
    MOVE_SPEED:15,STOP_SPEED:5,CONFIRM_TICKS:3,approachingKey:"",
    Date:class extends Date{static now(){return time}},
    performance:{now:()=>time},document:{hidden:false},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    setInterval:add,setTimeout:add,clearInterval:f=>timers.delete(f),clearTimeout:f=>timers.delete(f),
    $:()=>({classList:{toggle(){}}}),activeDest:()=>-1,inferDirFromDestination(){},
    maybeAlertArrival(){},setSource(){},m2_log(){},
    computeDoor(){ctx.nextIdx=ctx.neighborIdx(ctx.curIdx,ctx.dir)}
  });
  const run=code=>vm.runInContext(code,ctx);
  if(incheon) for(const file of ["icn1-track.js","icn1-map.js","icn1-sensors.js"]) run(require("node:fs").readFileSync(__dirname+"/"+file,"utf8"));
  run(source+'\nautoTracking=true;stationRadius=350;m3_watchId=1;');
  function gps(x,speed=0,seconds=1,accuracy=5,age=0){
    time+=seconds*1000;
    ctx.handleGpsPosition({timestamp:time-age,coords:{latitude:37,longitude:127+x*.01,speed,accuracy}});
  }
  function lose(seconds=10){time+=seconds*1000;ctx.refreshAutoSource()}
  function onTrack(i,fraction,speed=15,seconds=1){
    const {lat,lng}=window.ICN1_MAP.point(ctx.dir,i,fraction);
    time+=seconds*1000;
    ctx.handleGpsPosition({timestamp:time,coords:{latitude:lat,longitude:lng,speed,accuracy:8}});
  }
  function motion(x,steps,alpha=0){
    for(let i=0;i<steps;i++){
      time+=100;
      ctx.handleRideMotion({acceleration:{x,y:0,z:0},rotationRate:{alpha,beta:0,gamma:0}});
    }
  }
  return {ctx,gps,lose,run,timers,onTrack,motion,storage};
}
{
  const {ctx,gps,run}=ride();
  gps(.5,null);
  assert.equal(ctx.state,"IDLE");
  gps(.52,17);
  assert.equal(ctx.state,"MOVING");
  gps(3,20);
  gps(2,20,1,150);
  gps(2,20,1,5,10000);
  assert.equal(ctx.curIdx,0);
  assert.equal(run("gpsFixHistory.length"),2);
  for(let i=0;i<3;i++) gps(.7,0,i?1:12);
  assert.equal(ctx.state,"MOVING");
  for(let i=0;i<3;i++) gps(1,0,i?1:12);
  assert.equal(ctx.state,"AT_STATION");
  assert.equal(ctx.curIdx,1);
  for(const x of [1.03,.985,1.01]) gps(x,0);
  assert.equal(ctx.state,"AT_STATION");
}
{
  const {ctx,gps,lose,timers}=ride();
  gps(.5,15);
  lose(100);
  assert.equal(ctx.state,"ESTIMATING");
  gps(2.4,18);
  assert.deepEqual([ctx.state,ctx.curIdx,ctx.nextIdx,timers.size],["MOVING",2,3,0]);
  lose(80);
  for(let i=0;i<3;i++) gps(4);
  assert.deepEqual([ctx.state,ctx.curIdx,timers.size],["AT_STATION",4,0]);
}
{
  const {ctx,gps,lose,run,timers}=ride();
  gps(.8,15);
  lose();
  const row={subwayId:1,btrainNo:"10",bstatnNm:"E",arvlCd:"1",recptnDt:"2026-12-30 15:00:10"};
  const choice=ctx.chooseArrival([row],"B");
  ctx.applyArrival(choice.row,choice.match,"B");
  assert.deepEqual([ctx.state,ctx.curIdx,timers.size],["AT_STATION",1,0]);
  assert.equal(run("trackedTrainNo"),"10");
  assert.equal(ctx.chooseArrival([{...row,btrainNo:"11"}],"B"),null);
  assert.equal(ctx.chooseArrival([{...row,recptnDt:"2026-12-30 14:00:00"}],"B"),null);
}
{
  const {ctx,gps,lose,run,timers}=ride();
  gps(.8,15);
  lose();
  lose(90);
  run("m3_estTimer()");
  assert.equal(ctx.state,"AT_STATION");
  assert.equal(timers.size,1);
  gps(1);
  assert.equal(timers.size,0);
  gps(1);
  gps(1);
  assert.equal(run("estimatedArrival"),false);
}
{
  const {ctx,gps,lose,run,timers}=ride();
  ctx.activeDest=()=>1;
  gps(.8,15);
  lose();
  lose(90);
  run("m3_estTimer()");
  assert.equal(run("estimatedArrival"),true);
  assert.equal(timers.size,0,"Do not end a journey based only on estimated arrival");
}
console.log("GPS recovery, station detection, train matching and timer checks passed");
let maxTurn=0;
for(const dir of ["up","down"]){
  const {ctx,onTrack,lose,run}=ride(true);
  const map=ctx.incheonTrack();
  ctx.dir=dir;
  ctx.dirManual=true;
  for(let i=0;i<32;i++){
    const start=dir==="down"?i:i+1,end=dir==="down"?i+1:i;
    run('cancelEstimate();resetFusionState();state="IDLE";lastFix=null;');
    const straight=ctx.bearingBetween(ctx.STATIONS[start],ctx.STATIONS[end]);
    for(const t of [.18,.35,.5,.65,.82]){
      const p=map.point(dir,i,t);
      const match=map.project(p.lat,p.lng,dir);
      assert(Math.abs(match.progress-i-t)<.0001,dir+" "+i);
      const angle=map.bearing(dir,i,t);
      assert(Number.isFinite(angle));
      maxTurn=Math.max(maxTurn,Math.abs((straight-angle+540)%360-180));
    }
    onTrack(i,.5);
    assert.deepEqual([ctx.curIdx,ctx.nextIdx],[start,end]);
    assert(Math.abs(ctx.liveTrainBearing()-map.bearing(dir,i,.5))<.01);
    lose(10);
    assert.equal(ctx.state,"ESTIMATING");
    assert.equal(ctx.liveTrainBearing(),null);
    assert.equal(run("m3_estRemain"),map.duration(start,end)/2-10);
    for(let j=0;j<3;j++) onTrack(i,end-i,0,j?1:90);
    assert.deepEqual([ctx.state,ctx.curIdx],["AT_STATION",end]);
    assert.equal(ctx.liveTrainBearing(),map.stationBearing(dir,end));
  }
}
assert(maxTurn>30);
{
  const {ctx,run,lose}=ride(true);
  ctx.curIdx=2;
  ctx.bannerMoving();
  ctx.m3_enterEstimating();
  lose();
  assert.equal(run("m3_estRemain"),240);
  assert.equal(ctx.state,"ESTIMATING");
  assert.equal(ctx.liveTrainBearing(),null);
}
{
  const {ctx,onTrack}=ride(true);
  for(const t of [.60,.59,.58]) onTrack(2,t,19,2);
  assert.deepEqual([ctx.dir,ctx.curIdx,ctx.nextIdx],["up",3,2]);
}
console.log("ICN1: 64 directional segments passed, maximum sampled bend",Math.round(maxTurn),"degrees");
{
  const {ctx,onTrack,motion,lose,run}=ride(true);
  ctx.dirManual=true;
  onTrack(0,0,0);
  lose();
  motion(.8,30,50);
  assert.equal(ctx.state,"AT_STATION");
  motion(.8,25);
  assert.equal(ctx.state,"ESTIMATING");
  lose(77);
  run("m3_estTimer()");
  assert.equal(run("m3_estRemain"),13);
  motion(-.7,28);
  motion(0,22);
  run("m3_estTimer()");
  assert.deepEqual([ctx.curIdx,ctx.state,run("estimatedArrival")],[1,"AT_STATION",true]);
}
{
  const {ctx,storage}=ride(true);
  const s=ctx.rideSensors();
  s.motion({rotationRate:{alpha:0,beta:0,gamma:0}},100,null);
  assert(s.acceptHeading(359,100));
  assert(s.acceptHeading(1,120));
  assert(!s.acceptHeading(95,140));
  const travel=t=>{s.depart(0,1,1000);s.arrive(1,1000+t*1000,90)};
  travel(95);
  assert.equal(storage.size,0);
  s.learn(true);
  [98,200,102].forEach(travel);
  assert.equal(s.duration(0,1,90),90);
  travel(100);
  assert.equal(s.duration(0,1,90),95);
  assert.equal(s.duration(1,0,90),90);
  s.learn(false);
  assert.equal(storage.size,0);
}
console.log("ICN1: motion, compass spikes, elapsed time and local learning passed");

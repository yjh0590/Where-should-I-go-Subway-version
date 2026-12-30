// Incheon Transit Corporation, I107–I139, seconds between stations.
// https://www.ictr.or.kr/main/railway/guidance/distance.html
window.ICN1_MAP=(()=>{
  if(!window.ICN1_TRACK) return null;
  const seconds=[90,120,240,90,150,90,90,90,60,90,90,90,60,90,90,90,150,90,60,60,60,90,60,90,90,120,60,120,60,60,90,90];
  const tracks={};
  for(const [dir,paths] of Object.entries(window.ICN1_TRACK)){
    tracks[dir]=paths.map(path=>{
      const points=path.map(([lat,lng])=>({lat,lng}));
      const meters=[0];
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];
        meters.push(meters[i-1]+Math.hypot((b.lat-a.lat)*110990,
          (b.lng-a.lng)*111320*Math.cos((a.lat+b.lat)*Math.PI/360)));
      }
      return {points,meters,length:meters.at(-1)};
    });
  }
  function project(lat,lng,dir){
    let best=null;
    tracks[dir].forEach(({points,meters,length},i)=>{
      for(let j=1;j<points.length;j++){
        const p=projectPointToSegment(lat,lng,points[j-1],points[j]);
        if(best&&best.distance<=p.distance) continue;
        const along=meters[j-1]+p.t*(meters[j]-meters[j-1]);
        const t=along/length;
        best={...p,t,progress:i+t,fromIdx:i,toIdx:i+1,segmentLength:length,trackDir:dir};
      }
    });
    return best;
  }
  function point(dir,i,fraction){
    const {points,meters,length}=tracks[dir][i];
    const d=Math.max(0,Math.min(1,fraction))*length;
    let j=1;
    while(j<meters.length-1&&meters[j]<d) j++;
    const a=points[j-1],b=points[j],t=(d-meters[j-1])/(meters[j]-meters[j-1]);
    return {lat:a.lat+t*(b.lat-a.lat),lng:a.lng+t*(b.lng-a.lng)};
  }
  function bearing(dir,i,fraction){
    // Average over a short stretch around the train to avoid jumps at vertices.
    const span=35/tracks[dir][i].length;
    const a=point(dir,i,fraction-span),b=point(dir,i,fraction+span);
    return dir==="down"?bearingBetween(a,b):bearingBetween(b,a);
  }
  function stationBearing(dir,index){
    const i=Math.max(0,Math.min(31,dir==="down"?index-1:index));
    return bearing(dir,i,index-i);
  }
  function duration(a,b){
    return Math.abs(a-b)===1?seconds[Math.min(a,b)]:null;
  }
  return {project,point,bearing,stationBearing,duration};
})();

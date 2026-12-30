// Motion is supporting evidence only. Never integrate phone acceleration into train position.
window.ICN1_SENSORS=(()=>{
  let pulse=null,brakeAt=null,quietAt=null,lastMotion=null;
  let rateAt=null,rotation=0,heading=null,headingAt=null;
  let trip=null,enabled=false;
  const key="icn1:segmentSeconds:v1";
  function clearPulse(){pulse=brakeAt=quietAt=null}
  function reset(){
    clearPulse();
    lastMotion=rateAt=heading=headingAt=trip=null;
    rotation=0;
  }
  function motion(e,now,phase){
    const a=e.acceleration,r=e.rotationRate;
    if(lastMotion===null||now-lastMotion>350||now<=lastMotion) clearPulse();
    lastMotion=now;
    if(!r||![r.alpha,r.beta,r.gamma].every(Number.isFinite)){
      rateAt=null;
      clearPulse();
      return;
    }
    const rate=Math.hypot(r.alpha,r.beta,r.gamma);
    if(rateAt!==null&&now-rateAt<250) rotation+=rate*(now-rateAt)/1000;
    rateAt=now;
    if(!phase||!a||![a.x,a.y,a.z].every(Number.isFinite)||rate>12){
      clearPulse();
      return;
    }
    const force=Math.hypot(a.x,a.y,a.z);
    if(phase==="brake"&&brakeAt!==null&&now-brakeAt<5000&&force<.25){
      quietAt??=now;
      if(now-quietAt>=1800){clearPulse();return "stop"}
      return;
    }
    quietAt=null;
    if(force<.38||force>1.65){clearPulse();return}
    const unit=[a.x/force,a.y/force,a.z/force];
    if(!pulse||pulse.phase!==phase||pulse.unit.reduce((s,v,i)=>s+v*unit[i],0)<.86){
      pulse={phase,unit,start:now};
      brakeAt=null;
    }
    if(now-pulse.start<2200) return;
    if(phase==="brake") brakeAt=now;
    else {clearPulse();return "depart"}
  }
  // A stationary gyro cannot explain a sudden compass swing. Reject brief spikes.
  function acceptHeading(value,now){
    if(heading!==null&&now-headingAt<800&&rateAt!==null&&now-rateAt<150){
      const change=Math.abs((value-heading+540)%360-180);
      if(change>25+rotation*1.5) return false;
    }
    heading=value;
    headingAt=now;
    rotation=0;
    return true;
  }
  function samples(id,base){
    if(!enabled) return [];
    try{
      const data=JSON.parse(localStorage.getItem(key)||"{}");
      return data[id].filter(t=>Number.isFinite(t)&&t>=base*.65&&t<=base*1.35).slice(-7);
    }catch{return []}
  }
  function learn(value){
    enabled=value;
    trip=null;
    if(!enabled) try{localStorage.removeItem(key)}catch{}
  }
  function depart(from,to,time){
    trip=enabled&&Math.abs(from-to)===1?{from,to,time}:null;
  }
  function arrive(to,time,base){
    const start=trip;
    trip=null;
    if(!start||start.to!==to||!base) return;
    const seconds=Math.round((time-start.time)/1000);
    if(!Number.isFinite(seconds)||seconds<base*.65||seconds>base*1.35) return;
    const id=start.from+">"+to;
    const values=samples(id,base);
    try{
      const data=JSON.parse(localStorage.getItem(key)||"{}");
      data[id]=[...values,seconds].slice(-7);
      localStorage.setItem(key,JSON.stringify(data));
    }catch{}
  }
  function duration(from,to,base){
    const values=samples(from+">"+to,base).sort((a,b)=>a-b);
    if(values.length<3) return base;
    const median=values[Math.floor(values.length/2)];
    return Math.round((base+median)/2);
  }
  return {reset,motion,acceptHeading,learn,depart,arrive,duration};
})();

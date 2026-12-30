// Fixed Seoul city centre. No device coordinates or transit selections are sent.
const seoulWeather=(()=>{
  const endpoint="https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&current=weather_code,precipitation,cloud_cover&hourly=rain,showers&past_hours=2&forecast_hours=1&timeformat=unixtime&timezone=Asia%2FSeoul";
  const names=["맑음","구름","비","눈","안개","비 갠 뒤"];
  const minute=60000, cacheKey="seoul-weather-v1";
  function classify({current,hourly}){
    const code=current?.weather_code;
    if(!Number.isInteger(code)||!Number.isFinite(current.time)) throw Error("Invalid weather data");
    if([71,73,75,77,85,86].includes(code)) return 3;
    if(code===45||code===48) return 4;
    if(code>=51||current.precipitation>0) return 2;
    const recentRain=hourly?.time?.some((time,i)=>time<=current.time&&current.time-time<7200&&
      (hourly.rain?.[i]>0||hourly.showers?.[i]>0));
    if(recentRain&&code<=2&&current.cloud_cover<80) return 5;
    return code>=2||current.cloud_cover>=50?1:0;
  }
  function calendar(now){
    const date=new Date(now+9*3600000);
    const hour=date.getUTCHours();
    return {season:Math.floor(((date.getUTCMonth()+10)%12)/3),
      time:hour<5||hour>=20?3:hour<8?0:hour<17?1:2};
  }
  function start(){
    let timer,pending=false,cache=null,attempt=0,rendered="";
    try{cache=JSON.parse(localStorage.getItem(cacheKey))}catch{}
    async function fetchWeather(){
      pending=true;
      attempt=Date.now();
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),7500);
      try{
        const response=await fetch(endpoint,{cache:"no-store",referrerPolicy:"no-referrer",credentials:"omit",signal:controller.signal});
        if(!response.ok) throw Error("Weather unavailable");
        const data=await response.json();
        const kind=classify(data);
        cache={kind,saved:Date.now(),time:data.current.time*1000};
        try{localStorage.setItem(cacheKey,JSON.stringify(cache))}catch{}
      }catch{
        // A transient weather failure must never block station search or guidance.
      }finally{
        clearTimeout(timeout);
        pending=false;
        update();
      }
    }
    function update(){
      clearTimeout(timer);
      const now=Date.now(),{season,time}=calendar(now);
      const age=now-cache?.saved;
      const usable=Number.isInteger(cache?.kind)&&names[cache.kind]&&age>=0&&age<60*minute&&Math.abs(now-cache.time)<75*minute;
      const kind=usable?cache.kind:0;
      const key=[season,time,kind].join("/");
      if(key!==rendered){
        const {sky,svg}=drawLandscape(season,time,kind);
        document.body.dataset.sky=["dawn","day","sunset","night"][time];
        document.body.style.setProperty("--scene-sky",sky);
        document.getElementById("skyline").innerHTML=svg;
        rendered=key;
      }
      const label=document.getElementById("skyWeather");
      label.dataset.conditions=key;
      if(!usable){
        label.textContent="풍경 보기";
        label.title="대한민국 풍경 미리보기";
      }
      if(usable){
        label.textContent="대한민국 · "+names[kind]+(age>=30*minute?" (최근)":"");
        label.title="Open-Meteo · "+new Date(cache.time).toLocaleTimeString("ko-KR",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit"});
      }
      if(document.hidden) return;
      timer=setTimeout(update,minute-now%minute);
      if(!pending&&navigator.onLine!==false&&(!usable||age>=15*minute)&&now-attempt>=5*minute) fetchWeather();
    }
    document.addEventListener("visibilitychange",update);
    window.addEventListener("pageshow",update);
    window.addEventListener("online",()=>{attempt=0;update()});
    update();
  }
  return {start,calendar,classify,names};
})();

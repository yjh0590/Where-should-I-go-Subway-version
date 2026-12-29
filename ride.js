// The tracking engine owns the live position. A lookup never changes it.
(() => {
  let manual=false, lookup=false, lookupCompass=false;
  // The service follows Korea time (UTC+9), including on devices set to other zones.
  let skyTimer;
  function updateSky(){
    clearTimeout(skyTimer);
    const hourMs=3600000;
    const now=Date.now();
    const hour=(Math.floor(now/hourMs)+9)%24;
    const phase=hour<5||hour>=20?"night":hour<8?"dawn":hour<17?"day":"sunset";
    if(document.body.dataset.sky!==phase && typeof landscape==="function"){
      const {sky,svg}=landscape(phase);
      document.body.dataset.sky=phase;
      document.body.style.setProperty("--scene-sky",sky);
      $("skyline").innerHTML=svg;
    }
    if(!document.hidden) skyTimer=setTimeout(updateSky,hourMs-now%hourMs);
  }
  updateSky();
  document.addEventListener("visibilitychange",updateSky);
  window.addEventListener("pageshow",updateSky);
  const read=(key,fallback)=>{
    try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
  };
  const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
  const routes=[];
  for(const [id,line] of Object.entries(LINE_CATALOG)){
    if(!line.supported) continue;
    (line.routes||[null]).forEach((route,index)=>{
      const title=line.name+(line.routes?.length>1?" · "+route.name:"");
      const key=id+"/"+index;
      routes.push({key,id,index,title,stations:route?.stations||line.stations});
    });
  }
  const routeKey=()=>activeLineId+"/"+Math.max(0,activeLine().routes?.indexOf(activeRoute)??0);
  const short=name=>name.replace(/\(.*?\)/g,"");
  const exact=()=>STATIONS.findIndex(s=>s.name===destName);
  const loop=()=>activeRoute?.id==="eungam-loop";
  const boundText=d=>loop()?"응암순환":activeRoute?.circular?(d==="down"?"내선순환":"외선순환"):
    (d==="down"?STATIONS.at(-1):STATIONS[0]).name+" 방면";
  $("pointer").prepend($("heroCompass"));
  $("retryCompass").onclick=()=>{
    if(lookup) lookupCompass=true;
    if(lookup||autoTracking) startCompass();
  };
  $("journey").append($("reportBar"));
  $("logs").append($("reportFold"));
  $("credits").append(document.querySelector("footer"));
  document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>b.closest("dialog").close());
  $("prefs").onclick=()=>$("settings").showModal();
  const systemDark=matchMedia("(prefers-color-scheme: dark)");
  const modes=$("appearance").querySelectorAll("button");
  const legacyNight=read("setting:night",null);
  const preference=read("setting:appearance",legacyNight===true?"dark":legacyNight===false?"light":"system");
  let appearance=["light","dark"].includes(preference)?preference:"system";
  function applyAppearance(){
    const dark=appearance==="system"?systemDark.matches:appearance==="dark";
    for(const mode of modes) mode.setAttribute("aria-pressed",mode.value===appearance);
    document.body.classList.toggle("night",dark);
    document.documentElement.style.colorScheme=dark?"dark":"light";
    document.querySelector('meta[name="theme-color"]').content=dark?"#111d31":"#ffffff";
  }
  for(const mode of modes) mode.onclick=()=>{
    appearance=mode.value;
    save("setting:appearance",appearance);
    applyAppearance();
  };
  systemDark.addEventListener("change",applyAppearance);
  window.addEventListener("pageshow",applyAppearance);
  document.addEventListener("visibilitychange",applyAppearance);
  applyAppearance();
  for(const key of ["buzz","awake","large"]){
    const input=$(key);
    input.checked=read("setting:"+key,["buzz","awake"].includes(key));
    const apply=()=>{
      if(key==="large") document.body.classList.toggle(key,input.checked);
      if(key==="awake") input.checked?requestWakeLock():releaseWakeLock();
    };
    input.onchange=()=>{save("setting:"+key,input.checked);apply()};
    apply();
  }
  $("buzz").disabled=!("vibrate" in navigator);
  $("buzzInfo").textContent=$("buzz").disabled?"이 브라우저에서는 진동을 지원하지 않아요.":"왼쪽은 길게 한 번, 오른쪽은 짧게 두 번 울려요.";
  $("awake").disabled=!("wakeLock" in navigator);
  let saved=read("rides",[]);
  if(!Array.isArray(saved)) saved=[];
  const same=(a,b)=>a.key===b.key&&a.name===b.name&&a.manual===b.manual;
  function remember(){
    if(exact()<0) return;
    const item={key:routeKey(),name:destName,manual,bound:manual?bound:""};
    item.direction=manual?boundText(item.bound):"";
    item.star=saved.some(s=>same(item,s)&&s.star);
    saved=[item,...saved.filter(s=>!same(item,s))];
    let recent=0;
    saved=saved.filter(s=>s.star||++recent<=5);
    save("rides",saved);
    $("forget").textContent="최근 이용 기록 지우기";
    historyList();
  }
  function historyList(){
    const list=$("history");
    list.replaceChildren();
    for(const star of [true,false]){
      const items=saved.filter(s=>!!s.star===star);
      if(!items.length) continue;
      const title=document.createElement("h3");
      title.textContent=star?"즐겨찾기":"최근 이용";
      list.append(title);
      for(const item of items){
        const route=routes.find(r=>r.key===item.key);
        if(!route) continue;
        const row=document.createElement("div"),go=document.createElement("button"),fav=document.createElement("button");
        row.className="recent";
        go.textContent=stationLabel(item.name);
        const sub=document.createElement("small");
        sub.style.setProperty("--route-color",LINE_CATALOG[route.id].color);
        sub.textContent=route.title+" · "+(item.manual?(item.direction||"직접 조회"):"자동 안내");
        go.append(sub);
        go.onclick=()=>{
          changeRoute(route);
          setDestination(item.name);
          modeChoice(item.manual);
          if(item.manual&&directions.includes(item.bound)) bound=item.bound;
          if(exact()>=0) begin();
        };
        fav.className="star";fav.textContent=star?"★":"☆";
        fav.setAttribute("aria-label",item.name+" 즐겨찾기");fav.setAttribute("aria-pressed",star);
        fav.onclick=()=>{item.star=!star;save("rides",saved);historyList()};
        row.append(go,fav);list.append(row);
      }
    }
  }
  $("forget").onclick=()=>{saved=saved.filter(s=>s.star);save("rides",saved);historyList();$("forget").textContent="최근 기록을 지웠어요"};
  function changeRoute(route){
    selectLine(route.id,route.index);
    if(exact()<0) destName="";
    updateForm();
  }
  let bound="down", directions=[];
  function modeChoice(value){
    manual=value;
    $("autoMode").setAttribute("aria-pressed",!manual);
    $("manualMode").setAttribute("aria-pressed",manual);
    $("boundField").hidden=!manual;
    updateForm();
  }
  $("manualMode").onclick=()=>modeChoice(true);
  $("autoMode").onclick=()=>modeChoice(false);
  function updateForm(){
    $("routeName").textContent=activeLine().name;
    if(activeLine().routes.length>1){
      const segment=document.createElement("small");
      segment.textContent=activeRoute.name;
      $("routeName").append(segment);
    }
    const chosen=exact()>=0;
    $("chosen").textContent=chosen?destName:manual?"역 검색":"모든 역 안내";
    $("chosen").classList.toggle("empty",!chosen);
    directions=[];
    for(const d of ["down","up"]){
      if(loop()&&d==="up") continue;
      if(chosen&&!activeRoute?.circular&&exact()===(d==="down"?0:STATIONS.length-1)) continue;
      directions.push(d);
    }
    if(!directions.includes(bound)) bound=directions[0];
    $("bound").replaceChildren(...directions.map(d=>{
      const button=document.createElement("button");
      button.textContent=boundText(d);
      button.setAttribute("aria-pressed",d===bound);
      button.onclick=()=>{
        bound=d;
        updateForm();
        $("bound").querySelector('[aria-pressed="true"]').focus({preventScroll:true});
      };
      return button;
    }));
    $("explain").textContent=manual?"위치 권한 없이 내릴 역의 문 방향을 확인해요.":chosen?"휴대폰을 돌리면 화살표가 내릴 역의 문 쪽을 가리켜요.":"위치와 나침반을 이용해 매 역마다 문 방향을 화살표로 안내해요.";
    if(chosen&&!doorInfo(destName,false,bound).side){
      $("explain").textContent=manual?"이 방면은 문 정보가 없어 앞뒤 역만 표시해요.":"이 역은 문 정보가 없어 남은 정거장만 안내해요.";
    }else if(!chosen&&!Object.keys(DOOR_DIRECTIONS).length){
      $("explain").textContent="이 구간은 문 정보가 부족해요. 내릴 역을 고르면 남은 정거장을 안내해요.";
    }else if(!manual&&!activeLine().apiSupported){
      $("explain").textContent="GPS로 위치를 확인해요. 지하에서 신호가 약하면 위치가 부정확할 수 있어요.";
    }
    $("beginText").textContent=manual?"문 방향 조회":"실시간 안내 시작";
    $("begin").disabled=manual&&!chosen;
  }
  const aliases={"자양":"뚝섬유원지","뚝섬유원지":"자양","평택지제":"지제","한국항공대":"화전","시우":"원곡","운정중앙":"운정중앙역"};
  const normalizeQuery=s=>s.toLowerCase().replace(/[·.\s]/g,"");
  const initials=s=>Array.from(s,c=>"ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"[Math.floor((c.charCodeAt(0)-44032)/588)]||c).join("");
  const lineSheet=$("lineSheet"),choices=$("lineChoices"),lineQuery=$("lineQuery");
  const groups={numbered:"수도권 1~9호선",incheon:"인천 도시철도",other:"광역철도·경전철"};
  const lineGroup=id=>/^L\d$/.test(id)?"numbered":id.startsWith("ICN")?"incheon":"other";
  function choice(label,color,selected){
    const button=document.createElement("button");
    button.textContent=label;
    button.style.setProperty("--route-color",color);
    button.setAttribute("aria-pressed",selected);
    return button;
  }
  function pickRoute(route){
    changeRoute(route);
    lineSheet.close();
  }
  function showSegments(id){
    const line=LINE_CATALOG[id];
    const scroll=choices.scrollTop;
    lineQuery.hidden=true;
    $("lineBack").hidden=false;
    $("lineTitle").textContent=line.name+" 구간 선택";
    const list=document.createElement("div");
    list.className="segments";
    for(const route of routes.filter(r=>r.id===id)){
      const path=line.routes[route.index];
      const button=choice(path.name,line.color,route.key===routeKey());
      button.dataset.route=route.key;
      button.onclick=()=>pickRoute(route);
      list.append(button);
    }
    choices.replaceChildren(list);
    choices.scrollTop=0;
    $("lineTitle").focus();
    $("lineBack").onclick=()=>{
      showLines();
      choices.scrollTop=scroll;
      choices.querySelector('[data-line="'+id+'"]').focus({preventScroll:true});
    };
  }
  function showLines(){
    $("lineTitle").textContent="노선 선택";
    $("lineBack").hidden=true;
    lineQuery.hidden=false;
    const q=normalizeQuery(lineQuery.value).replaceAll("-","");
    choices.replaceChildren();
    for(const [group,title] of Object.entries(groups)){
      const grid=document.createElement("div");
      grid.className="lineGrid "+group;
      for(const [id,line] of Object.entries(LINE_CATALOG)){
        if(!line.supported||lineGroup(id)!==group) continue;
        const name=normalizeQuery(line.name).replaceAll("-","");
        if(q&&![name,initials(name),normalizeQuery(line.badge),id==="GTXA"?"지티엑스":""].some(n=>n.includes(q))) continue;
        const button=choice(line.name,line.color,id===activeLineId);
        button.dataset.line=id;
        const mark=document.createElement("i");
        mark.setAttribute("aria-hidden","true");
        if(group==="numbered") mark.textContent=line.badge;
        button.prepend(mark);
        button.onclick=()=>{
          if(line.routes.length>1) showSegments(id);
          else pickRoute(routes.find(r=>r.id===id));
        };
        grid.append(button);
      }
      if(!grid.childElementCount) continue;
      const heading=document.createElement("h3");
      heading.textContent=title;
      choices.append(heading,grid);
    }
    if(!choices.childElementCount) choices.textContent="일치하는 노선이 없어요.";
    choices.scrollTop=0;
  }
  $("routePick").onclick=()=>{
    lineQuery.value="";
    showLines();
    lineSheet.showModal();
    $("lineTitle").focus({preventScroll:true});
    choices.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:"nearest"});
  };
  lineQuery.oninput=showLines;
  for(const sheet of [lineSheet,$("searchSheet"),$("settings")]){
    sheet.onclick=event=>{
      if(event.target!==sheet) return;
      const box=sheet.getBoundingClientRect();
      if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom) sheet.close();
    };
  }
  function search(){
    const q=normalizeQuery($("query").value);
    const list=$("results");
    list.replaceChildren();list.scrollTop=0;
    function add(name,route){
      const btn=document.createElement("button");
      btn.textContent=name||"모든 역 안내";
      if(route){
        const label=document.createElement("small");
        label.textContent=route.title;
        label.style.setProperty("--route-color",LINE_CATALOG[route.id].color);
        btn.append(label);
      }
      btn.onclick=()=>{
        if(route) changeRoute(route);
        setDestination(name);updateForm();$("searchSheet").close();
      };
      list.append(btn);
    }
    if(!manual&&!q) add("");
    function matches(name){
      const text=normalizeQuery(stationLabel(name));
      return !q||text.includes(q)||initials(text).includes(q)||
        normalizeQuery(stationLabel(plainStationName(name))).includes(q)||
        (aliases[name]&&normalizeQuery(stationLabel(aliases[name])).includes(q));
    }
    for(const {name} of STATIONS) if(matches(name)) add(name);
    if(q){
      for(const route of routes){
        if(route.key===routeKey()) continue;
        for(const {name} of route.stations) if(matches(name)) add(name,route);
      }
    }
    if(!list.childElementCount) list.textContent="지원하는 수도권 노선에서 역을 찾지 못했어요.";
  }
  $("query").oninput=search;
  function openSearch(){
    $("query").value="";
    $("searchLine").textContent=routes.find(r=>r.key===routeKey()).title;
    search();$("searchSheet").showModal();$("query").focus();
  }
  $("stationPick").onclick=openSearch;
  function render(){
    const live=autoTracking||state!=="IDLE";
    const show=lookup||live;
    document.body.classList.toggle("inRide",show);
    $("scene").hidden=$("form").hidden=show;
    $("journey").hidden=!show;
    if(!show){
      updateForm();
      if($("heroSource").textContent==="안내 완료") $("explain").textContent="목적지를 지나 안내를 종료했어요.";
      if($("heroSource").textContent==="위치 권한 필요") $("explain").textContent="위치 권한이 꺼져 있어요. 직접 조회를 이용하거나 위치 권한을 허용해 주세요.";
      if($("heroSource").textContent==="추적 수단 없음") $("explain").textContent="위치를 확인할 수 없어요. 직접 조회를 이용해 주세요.";
      return;
    }
    const waiting=!lookup&&state==="IDLE";
    const moving=state==="MOVING"||state==="ESTIMATING";
    const d=lookup?bound:dir;
    const target=lookup?exact():moving?nextIdx:curIdx;
    const dest=lookup?-1:activeDest();
    const remaining=dest<0?-1:stepsAhead(curIdx,dest,d);
    const progress=!waiting&&remaining>0&&target!==dest;
    const ref=progress?dest:target;
    const name=STATIONS[ref]?.name||"";
    const info=doorInfo(name,false,d);
    // 직접 조회는 GPS를 시작하지 않고 선택한 역에 진입하는 구간의 방위를 쓴다.
    if(lookup){
      const prev=neighborIdx(ref,d==="down"?"up":"down");
      doorBearing=lookupCompass&&info.side&&ref>=0&&prev!==ref
        ? normalizeAngle(bearingBetween(STATIONS[prev],STATIONS[ref])+(info.side==="left"?-90:90))
        : null;
    }
    const pointing=!waiting&&!!info.side&&canPointDoor();
    if(lookup&&pointing) updateArrow(lastHeading);
    const back=d==="down"?"up":"down";
    const near=b=>neighborIdx(ref,b)===ref?"":short(STATIONS[neighborIdx(ref,b)].name);
    $("tripLine").textContent=activeLine().name+(waiting?"":" · "+boundText(d));
    $("signal").textContent=lookup?"직접 조회":$("heroSource").textContent;
    $("board").className=waiting?"waiting":progress?"progress":"";
    $("phase").textContent=waiting?"자동 안내":lookup?"내릴 역":progress?stationLabel(name)+"까지":target===dest?(moving?"다음 역에서 내려요":"내릴 역에 도착했어요"):moving?"다음 역":"이번 역";
    $("stationTitle").textContent=waiting?"위치 찾는 중":progress?remaining+"정거장":name.replace(/\(.+?\)/g,"");
    $("rail").hidden=waiting||progress;
    $("behind").textContent=near(back);
    $("onward").textContent=near(d);
    $("stops").hidden=!progress;
    if(progress){
      const stops=[];
      for(let i=curIdx,n=0;n<=remaining;n++,i=neighborIdx(i,d)){
        if(remaining>4&&n>1&&n<remaining-1){
          if(n===2) stops.push("…");
        }else stops.push(short(STATIONS[i].name));
      }
      $("stops").replaceChildren(...stops.map(name=>{
        const el=document.createElement("span");
        el.textContent=name;
        return el;
      }));
    }
    $("pointer").hidden=!pointing;
    const fixed=lookup&&!lookupCompass;
    $("compassNotice").hidden=(!lookup&&!autoTracking)||pointing||(!waiting&&!info.side);
    $("compassMessage").textContent=fixed?"좌석 그림은 열차 기준으로 고정돼요.":sensorReliable?"나침반 연결됨":
      sensorReason==="방향 확인 중"?"나침반 연결 중":$("tiltStatus").textContent;
    $("retryCompass").textContent=fixed?"회전 화살표 켜기":"나침반 다시 켜기";
    $("retryCompass").hidden=!fixed&&(sensorReliable||sensorReason==="방향 확인 중");
    $("diagram").hidden=pointing||progress||waiting||!info.side;
    $("diagram").className=info.side||"";
    $("answer").textContent=waiting?"":(progress?"내릴 역 · ":"")+(info.side?sideWordOf(info.side)+" 문":"문 정보 없음");
    $("proof").textContent=waiting?"":({mine:"내가 기록한 정보",confirmed:"현장 확인",derived:"승강장 구조로 추정",table:"베타 자료"})[info.source]||"";
    const caution=info.side?"실제 문은 열차 안내로 확인하세요.":"열차 안내 방송을 확인하세요.";
    $("note").textContent=waiting?"지하에서는 위치 확인이 늦어질 수 있어요.":progress?
      (moving?"다음 역 ":"현재 역 ")+stationLabel(STATIONS[target].name)+"\n"+(pointing?"현재 구간 기준으로 추정한 방향이에요.":caution):
      (dest>=0&&remaining<0?"목적지와 방면이 달라요.\n":"")+
      (pointing?(lookup?"선택한 역에 진입할 때의 추정 방향이에요.\n현재 위치는 추적하지 않아요.":"화살표는 휴대폰 기준 추정 방향이에요.\n좌우는 열차 진행 방향 기준이에요."):caution);
    $("changeBound").hidden=lookup?directions.length<2:waiting||loop();
    $("changeBound").textContent=boundText(back)+(lookup?" 보기":"으로 변경");
    $("fallback").hidden=lookup;
    $("journey").classList.toggle("live",!lookup);
    $("finish").textContent=lookup?"다른 역 조회":"안내 종료";
    $("reportBar").hidden=lookup||waiting||!activeLine().supported;
  }
  function begin(){
    $("installTip").style.display="none";
    remember();
    lookup=manual;
    if(!lookup){
      dir="down";dirLocked=false;dirManual=false;
      autoToggle();
    }
    render();window.scrollTo(0,0);
  }
  function finish(){
    if(lookupCompass) stopCompass();
    lookupCompass=false;
    lookup=false;
    stopAll();state="IDLE";lastFix=null;
    setSource("","대기 중");computeDoor();
    window.scrollTo(0,0);
  }
  $("begin").onclick=begin;
  $("finish").onclick=finish;
  $("changeBound").onclick=()=>{
    if(!lookup){
      trackedTrainNo=null;
      setDir(dir==="down"?"up":"down",true);
      return;
    }
    bound=bound==="down"?"up":"down";
    remember();render();
  };
  $("fallback").onclick=()=>{finish();modeChoice(true);if(exact()<0)openSearch();else {if(directions.includes(dir)) bound=dir;begin()}};
  window.refreshRide=render;
  new MutationObserver(()=>{$("signal").textContent=lookup?"직접 조회":$("heroSource").textContent}).observe($("heroSource"),{childList:true});
  historyList();render();
})();

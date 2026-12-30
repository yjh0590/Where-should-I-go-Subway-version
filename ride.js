// The tracking engine owns the live position. A lookup never changes it.
(() => {
  let manual=true, lookup=false, simple=true;
  if(typeof seoulWeather!=="undefined"&&typeof drawLandscape==="function") seoulWeather.start();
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
  $("relative").after($("heroCompass"));
  $("retryCompass").onclick=()=>{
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
  $("buzzInfo").textContent=$("buzz").disabled?"이 브라우저에서는 진동을 지원하지 않아요.":"문 쪽을 향하면 짧게 한 번, 도착 전에는 왼쪽은 길게 한 번, 오른쪽은 짧게 두 번 울려요.";
  $("awake").disabled=!("wakeLock" in navigator);
  const aliases={"자양":"뚝섬유원지","뚝섬유원지":"자양","평택지제":"지제","한국항공대":"화전","시우":"원곡","운정중앙":"운정중앙역"};
  const normalizeQuery=s=>s.toLowerCase().replace(/[·.\s]/g,"");
  const initials=s=>Array.from(s,c=>"ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"[Math.floor((c.charCodeAt(0)-44032)/588)]||c).join("");
  const planner=buildPlanner(routes,LINE_CATALOG);
  const stations=[...planner.hubs.values()].sort((a,b)=>a.name.localeCompare(b.name,"ko"));
  for(const hub of stations){
    const terms=[...hub.terms,aliases[hub.name]].filter(Boolean).map(s=>normalizeQuery(stationLabel(s)));
    hub.searchTerms=terms.concat(terms.map(initials));
  }
  let byStations=true,origin=null,arrival=null,editing="",plans=[],plan=[],stage=0,resume=0;
  const lineName=leg=>LINE_CATALOG[leg.route.id].name;
  const stopName=(leg,index)=>stationLabel(short(leg.route.stations[index].name));
  const towards=leg=>{
    const path=LINE_CATALOG[leg.route.id].routes[leg.route.index];
    if(path.id==="eungam-loop") return "응암순환";
    const next=short(leg.route.stations[leg.next].name);
    return path.circular?(leg.dir==="down"?"내선순환":"외선순환")+" · "+next+" 쪽":next+" 방면";
  };
  function choosePlan(legs){
    plan=legs;
    stage=resume=0;
    applyLineTheme(plan.length?LINE_CATALOG[plan[0].route.id]:activeLine());
    updateForm();
  }
  function calculate(preferred){
    plans=planner.find(origin,arrival);
    choosePlan(plans.find(legs=>legs.map(l=>l.route.key).join(",")===preferred)||plans[0]||[]);
  }
  function drawPlan(){
    for(const [id,hub,placeholder] of [["originName",origin,"어디서 타세요?"],["arrivalName",arrival,"어디서 내리세요?"]]){
      $(id).textContent=hub?.label||placeholder;
      $(id).classList.toggle("empty",!hub);
    }
    $("swapStops").disabled=!origin&&!arrival;
    const panel=$("plans");
    panel.replaceChildren();
    if(plans.length>1){
      const options=document.createElement("div");
      options.className="options";
      for(const legs of plans){
        const stops=legs.reduce((n,l)=>n+l.stops,0);
        const label=(legs.length===1?lineName(legs[0]):"환승 "+(legs.length-1)+"회")+" · "+stops+"정거장";
        const btn=choice(label,LINE_CATALOG[legs[0].route.id].color,legs===plan);
        btn.onclick=()=>choosePlan(legs);
        options.append(btn);
      }
      panel.append(options);
    }
    for(const [index,leg] of plan.entries()){
      const row=document.createElement("div");
      row.className="leg";
      row.style.setProperty("--route-color",LINE_CATALOG[leg.route.id].color);
      const name=document.createElement("b"),detail=document.createElement("small");
      name.textContent=lineName(leg)+" · "+towards(leg);
      const action=index===plan.length-1?"하차":plan[index+1].route.id===leg.route.id?"구간 변경":"환승";
      detail.textContent=stopName(leg,leg.start)+" → "+stopName(leg,leg.end)+" "+action+" · "+leg.stops+"정거장";
      const target=leg.route.stations[leg.end].name;
      if(!doorInfo(target,false,leg.dir,leg.route.id).side){
        detail.textContent+=" · 문 정보 없음";
      }
      row.append(name,detail);panel.append(row);
    }
    $("begin").disabled=!plan.length;
    $("beginText").textContent=resume?"다음 구간 "+(manual?"조회":"안내 시작"):manual?"문 방향 조회":"실시간 안내 시작";
    $("explain").textContent=!origin||!arrival?"출발역과 도착역을 고르면 노선과 방면을 찾아드려요.":
      origin===arrival?"출발역과 도착역을 다르게 선택해 주세요.":!plan.length?"지원 구간에서 연결 경로를 찾지 못했어요.":
      resume?stopName(plan[resume],plan[resume].start)+"에서 "+lineName(plan[resume])+" 안내를 이어가세요.":
      plan.length>1?(manual?"첫 구간부터 내리는 문을 차례로 확인해요.":"구간이 바뀌면 다음 안내를 직접 시작해 주세요."):
      "일반열차 기준이에요. 탑승 전 열차의 행선지를 확인하세요.";
  }
  let browseLine="",lineScroll=0;
  function stationResults(){
    const q=normalizeQuery($("query").value);
    const list=$("results");
    list.replaceChildren();list.scrollTop=0;
    const browsing=!q&&!!browseLine;
    $("stationBack").hidden=!browsing;
    $("stationLines").hidden=!!q||browsing;
    list.hidden=!$("stationLines").hidden;
    const field=editing==="origin"?"출발역":"도착역";
    $("stationHeading").textContent=browsing?field+" · "+LINE_CATALOG[browseLine].name:field;
    $("searchLine").hidden=!browsing;
    if(list.hidden){
      renderLines($("stationLines"),"",id=>{
        lineScroll=$("stationLines").scrollTop;
        browseLine=id;
        stationResults();
        $("stationHeading").focus({preventScroll:true});
      });
      $("stationLines").scrollTop=lineScroll;
      return;
    }
    const matches=[];
    for(const hub of stations){
      if(browsing&&!hub.lines.has(browseLine)) continue;
      const terms=hub.searchTerms;
      if(!q||terms.some(s=>s.includes(q))){
        const rank=terms.some(s=>s===q||s===q+"역")?0:terms.some(s=>s.startsWith(q))?1:2;
        matches.push({hub,rank});
      }
    }
    matches.sort((a,b)=>a.rank-b.rank);
    if(browsing){
      $("searchLine").style.setProperty("--route-color",LINE_CATALOG[browseLine].color);
      $("searchLine").textContent=matches.length+"개 역 · 가나다순";
    }
    for(const {hub} of matches){
      const btn=document.createElement("button");
      btn.textContent=hub.label;
      if(hub.key===hub.name&&(!browsing||hub.lines.size>1)){
        const labels=document.createElement("small");
        labels.className="stationLines";
        if(browsing) labels.append("환승");
        for(const id of hub.lines){
          if(browsing&&id===browseLine) continue;
          const label=document.createElement("span");
          label.style.setProperty("--route-color",LINE_CATALOG[id].color);
          label.textContent=LINE_CATALOG[id].name;
          labels.append(label);
        }
        btn.append(labels);
      }
      btn.onclick=()=>{
        if(editing==="origin") origin=hub; else arrival=hub;
        $("searchSheet").close();
        calculate();
        if(simple&&plan.length) begin();
      };
      list.append(btn);
    }
    if(!matches.length) list.textContent="일치하는 역이 없어요.";
  }
  $("stationBack").onclick=()=>{
    const previous=browseLine;
    browseLine="";
    stationResults();
    $("stationLines").querySelector('[data-line="'+previous+'"]').focus({preventScroll:true});
  };
  $("originPick").onclick=()=>openSearch("origin");
  $("arrivalPick").onclick=()=>openSearch("arrival");
  $("swapStops").onclick=()=>{[origin,arrival]=[arrival,origin];calculate();if(simple&&plan.length) begin()};
  $("entryMode").onclick=()=>{
    byStations=!byStations;
    applyLineTheme(byStations&&plan.length?LINE_CATALOG[plan[resume].route.id]:activeLine());
    updateForm();
  };
  let saved=read("rides",[]);
  if(!Array.isArray(saved)) saved=[];
  const same=(a,b)=>a.from===b.from&&a.to===b.to&&a.key===b.key&&a.name===b.name&&a.manual===b.manual;
  function remember(){
    if(exact()<0) return;
    const item={key:routeKey(),name:destName,manual,bound:manual?bound:""};
    if(byStations) Object.assign(item,{from:origin.key,to:arrival.key,name:arrival.name,path:plan.map(l=>l.route.key).join(",")});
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
        const from=planner.hubs.get(item.from),to=planner.hubs.get(item.to);
        go.textContent=from&&to?from.label+" → "+to.label:stationLabel(item.name);
        const sub=document.createElement("small");
        sub.style.setProperty("--route-color",LINE_CATALOG[route.id].color);
        sub.textContent=from&&to?LINE_CATALOG[route.id].name+" 출발 · "+(item.manual?"직접 조회":"실시간 안내"):route.title+" · "+(item.manual?(item.direction||"직접 조회"):"자동 안내");
        go.append(sub);
        go.onclick=()=>{
          byStations=Boolean(from&&to);
          if(byStations){
            origin=from;arrival=to;
            calculate(item.path);modeChoice(item.manual);
            $("originPick").scrollIntoView({block:"center"});
            return;
          }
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
  $("advanced").onclick=()=>{
    $("settings").close();
    simple=!simple;
    if(simple) byStations=true;
    modeChoice(true);
    window.scrollTo(0,0);
  };
  function updateForm(){
    document.body.classList.toggle("simple",simple);
    $("advanced").textContent=simple?"상세 경로 찾기 · 최근 이용":"간편 조회로 돌아가기";
    $("explain").hidden=simple&&(!origin||!arrival||!!plan.length);
    $("endpoints").hidden=$("plans").hidden=!byStations;
    $("lineFields").hidden=byStations;
    $("entryMode").textContent=byStations?"노선 직접 선택":"출발역·도착역으로 찾기";
    if(byStations){drawPlan();return;}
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
    renderLines(choices,normalizeQuery(lineQuery.value).replaceAll("-",""),id=>{
      if(LINE_CATALOG[id].routes.length>1) showSegments(id);
      else pickRoute(routes.find(r=>r.id===id));
    });
  }
  function renderLines(container,q,onChoose){
    container.replaceChildren();
    for(const [group,title] of Object.entries(groups)){
      const grid=document.createElement("div");
      grid.className="lineGrid "+group;
      for(const [id,line] of Object.entries(LINE_CATALOG)){
        if(!line.supported||lineGroup(id)!==group) continue;
        const name=normalizeQuery(line.name).replaceAll("-","");
        if(q&&![name,initials(name),normalizeQuery(line.badge),id==="GTXA"?"지티엑스":""].some(n=>n.includes(q))) continue;
        const button=choice(line.name,line.color,id===activeLineId);
        if(container!==choices) button.removeAttribute("aria-pressed");
        button.dataset.line=id;
        const mark=document.createElement("i");
        mark.setAttribute("aria-hidden","true");
        if(group==="numbered") mark.textContent=line.badge;
        button.prepend(mark);
        button.onclick=()=>onChoose(id);
        grid.append(button);
      }
      if(!grid.childElementCount) continue;
      const heading=document.createElement("h3");
      heading.textContent=title;
      container.append(heading,grid);
    }
    if(!container.childElementCount) container.textContent="일치하는 노선이 없어요.";
    container.scrollTop=0;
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
    if(editing){stationResults();return;}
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
  $("searchSheet").addEventListener("close",()=>{
    $("stationLines").replaceChildren();
  });
  function openSearch(field=""){
    editing=field;
    browseLine="";
    lineScroll=0;
    $("stationLines").hidden=$("stationBack").hidden=true;
    $("results").hidden=false;
    $("searchSheet").classList.toggle("endSearch",!!field);
    $("stationHeading").textContent=field==="origin"?"출발역":field==="arrival"?"도착역":"내릴 역";
    $("searchLine").hidden=!!field;
    $("query").value="";
    $("searchLine").textContent=routes.find(r=>r.key===routeKey()).title;
    search();$("searchSheet").showModal();
    $(field?"stationHeading":"query").focus({preventScroll:true});
  }
  $("stationPick").onclick=()=>openSearch();
  function render(){
    const live=autoTracking||state!=="IDLE";
    const show=lookup||live;
    document.body.classList.toggle("inRide",show);
    $("advanced").hidden=show;
    $("scene").hidden=$("form").hidden=show;
    $("journey").hidden=!show;
    if(!show){
      if(byStations&&destDone&&$("heroSource").textContent==="안내 완료"){
        resume=plan[stage+1]?stage+1:0;
        destDone=false;
        applyLineTheme(plan.length?LINE_CATALOG[plan[resume].route.id]:activeLine());
      }
      updateForm();
      if(!resume&&$("heroSource").textContent==="안내 완료") $("explain").textContent="목적지를 지나 안내를 종료했어요.";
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
    const preview=waiting&&dest>=0&&byStations;
    const locating=waiting&&!preview;
    const progress=!waiting&&remaining>0&&target!==dest;
    const ref=preview||progress?dest:target;
    const name=STATIONS[ref]?.name||"";
    const info=doorInfo(name,false,preview?bound:d);
    // 직접 조회는 GPS를 시작하지 않고 선택한 역에 진입하는 구간의 방위를 쓴다.
    if(lookup){
      const prev=neighborIdx(ref,d==="down"?"up":"down");
      doorBearing=info.side&&ref>=0&&prev!==ref
        ? normalizeAngle(bearingBetween(STATIONS[prev],STATIONS[ref])+(info.side==="left"?-90:90))
        : null;
    }
    const pointing=!waiting&&!!info.side&&canPointDoor();
    if(lookup&&pointing) updateArrow(lastHeading);
    const back=d==="down"?"up":"down";
    const near=b=>neighborIdx(ref,b)===ref?"":short(STATIONS[neighborIdx(ref,b)].name);
    const leg=byStations?plan[stage]:null;
    const nextLeg=leg&&plan[stage+1];
    const boarding=leg&&(preview||d===leg.dir)&&(lookup||waiting||curIdx===leg.start);
    $("tripLine").dataset.badge=/^\d$/.test(activeLine().badge)?activeLine().badge:"";
    const direction=boarding&&!(simple&&activeRoute?.circular)?towards(leg):waiting?"":boundText(d);
    $("tripLine").textContent=activeLine().name+(direction?" · "+direction:"");
    $("legStatus").hidden=!leg||simple&&plan.length===1;
    const sameLineNext=nextLeg&&nextLeg.route.id===leg.route.id;
    $("legStatus").textContent=leg?(plan.length>1?(stage+1)+"/"+plan.length+" 구간 · ":"")+stopName(leg,leg.start)+" → "+stopName(leg,leg.end)+(sameLineNext?" 구간 변경":nextLeg?" 환승":" 하차"):"";
    $("nextLeg").hidden=!nextLeg;
    if(nextLeg) $("nextLeg").textContent=(lookup?"다음 구간 보기":"다음 구간 안내 시작")+" · "+lineName(nextLeg);
    const noBearing=lookup&&info.side&&doorBearing===null;
    const checking=!noBearing&&(sensorReason==="방향 확인 중"||sensorReliable);
    $("signal").textContent=pointing?"방향 정상":!info.side||waiting||noBearing?"":checking?"방향 확인 중":"방향 불안정";
    $("signal").dataset.state=pointing?"ready":checking?"waiting":"weak";
    $("board").className=locating?"waiting":"";
    const purpose=sameLineNext?"구간 변경 역":nextLeg?"갈아탈 역":"내릴 역";
    $("phase").textContent=locating?"자동 안내":lookup||preview||progress?purpose:
      target===dest?(moving?"다음 역에서 내려요":"내릴 역에 도착했어요"):moving?"다음 역":"이번 역";
    $("stationTitle").textContent=locating?"위치 찾는 중":short(name);
    $("rail").hidden=locating;
    $("behind").textContent=near(back);
    $("onward").textContent=near(d)?near(d)+" →":"";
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
    $("compassNotice").hidden=waiting||pointing||!info.side;
    $("compassMessage").textContent=noBearing?"진입 구간의 방위를 알 수 없어요.":checking?"나침반 연결 중":$("tiltStatus").textContent;
    $("retryCompass").hidden=checking||noBearing;
    $("compassAction").textContent="나침반 다시 켜기";
    $("diagram").hidden=locating;
    $("diagram").className=info.side||"unknown";
    $("diagram").querySelector(".cabin").setAttribute("viewBox",info.side==="left"?"24 0 204 158":"72 0 204 158");
    $("answer").textContent=info.side?sideWordOf(info.side)+" 문":"문 정보 없음";
    $("proof").textContent=({mine:"내가 기록한 정보",confirmed:"현장 확인",derived:"승강장 구조로 추정",table:"베타 자료"})[info.source]||"열차 안내 방송을 확인하세요";
    $("note").hidden=lookup&&!pointing;
    $("note").textContent=lookup?"도착역 진입 방향을 기준으로 추정한 방위예요.":waiting?"위치 찾는 중 · 지하에서는 확인이 늦어질 수 있어요.":progress?
      (moving?"다음 역 ":"현재 역 ")+stationLabel(STATIONS[target].name)+" · "+remaining+"정거장 남음":
      dest>=0&&remaining<0?"목적지와 방면이 달라요.":$("heroSource").textContent;
    $("changeBound").hidden=lookup?byStations||directions.length<2:waiting||loop();
    $("changeBound").textContent=boundText(back)+(lookup?" 보기":"으로 변경");
    $("fallback").hidden=lookup;
    $("journey").classList.toggle("live",!lookup);
    $("finish").textContent=lookup?"다른 역 찾기":"안내 종료";
    $("reportBar").hidden=lookup||waiting||!activeLine().supported;
  }
  function begin(index=0){
    $("installTip").style.display="none";
    if(byStations){
      if(!plan[index]) return;
      resume=0;
      stage=index;
      const leg=plan[stage];
      selectLine(leg.route.id,leg.route.index);
      bound=leg.dir;
      curIdx=leg.start;
      nextIdx=leg.next;
      setDestination(STATIONS[leg.end].name);
    }
    if(!index) remember();
    lookup=manual;
    if(lookup){
      if(doorInfo(destName,false,bound).side) startCompass();
    }else{
      dir=byStations?bound:"down";dirLocked=false;dirManual=false;
      autoToggle();
    }
    render();window.scrollTo(0,0);
  }
  function finish(){
    if(lookup) stopCompass();
    lookup=false;
    stopAll();state="IDLE";lastFix=null;
    setSource("","대기 중");computeDoor();
    if(byStations&&plan.length) applyLineTheme(LINE_CATALOG[plan[0].route.id]);
    window.scrollTo(0,0);
  }
  $("begin").onclick=()=>begin(byStations?resume:0);
  $("nextLeg").onclick=()=>{
    const next=stage+1;
    finish();begin(next);
  };
  $("finish").onclick=()=>{
    if(simple){
      origin=arrival=null;
      plans=plan=[];
      stage=resume=0;
    }
    finish();
  };
  $("changeBound").onclick=()=>{
    if(!lookup){
      trackedTrainNo=null;
      setDir(dir==="down"?"up":"down",true);
      return;
    }
    bound=bound==="down"?"up":"down";
    remember();
    if(!compassStarted&&doorInfo(destName,false,bound).side) startCompass();
    render();
  };
  $("fallback").onclick=()=>{
    if(byStations){finish();modeChoice(true);begin(stage);return;}
    finish();modeChoice(true);
    if(exact()<0) openSearch();
    else {
      if(directions.includes(dir)) bound=dir;
      begin();
    }
  };
  window.refreshRide=render;
  historyList();render();
})();

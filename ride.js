// The tracking engine owns the live position. A lookup never changes it.
(() => {
  let manual=true, lookup=false, simple=true;
  const cityForLine=line=>line.region||(line.badge.startsWith("인천")?"인천":"서울");
  const setCity=seoulWeather.start(cityForLine(activeLine()));
  let localCity="",chosenCity=false;
  const regionFor=city=>({"서울":"수도권","인천":"수도권","울산":"부산"})[city]||city;
  const cityForStop=(station,line)=>{
    if(line.id==="DONGHAE"&&station.lat>35.33) return "울산";
    if(!LINE_CATALOG[line.id].region&&station.lng<126.755&&station.lat>37.34&&station.lat<37.61) return "인천";
    return cityForLine(LINE_CATALOG[line.id]);
  };
  function showLocalCity(coords){
    localCity=seoulWeather.nearest(coords.latitude,coords.longitude);
    if(!chosenCity) setCity(localCity);
  }
  if(navigator.geolocation&&navigator.permissions?.query){
    navigator.permissions.query({name:"geolocation"}).then(permission=>{
      if(permission.state==="granted") navigator.geolocation.getCurrentPosition(
        pos=>showLocalCity(pos.coords),()=>{},{maximumAge:300000,timeout:5000});
    }).catch(()=>{});
  }
  const read=(key,fallback)=>{
    try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
  };
  const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
  const routes=[];
  for(const [id,line] of Object.entries(LINE_CATALOG)){
    if(!line.supported) continue;
    if(line.region) $("lineSelect").add(new Option(line.name,id));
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
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
  function labelSkyline(){
    $("skyline").setAttribute("aria-label",reducedMotion.matches?"지역 풍경 미리보기":"열차 출발시키기");
  }
  labelSkyline();
  reducedMotion.addEventListener("change",labelSkyline);
  $("skyline").onclick=()=>{
    const train=$("skyline").querySelector(".cityTrain");
    if(!train||reducedMotion.matches){$("skyWeather").click();return;}
    const running=train.getAnimations()[0];
    if(running){
      if(running.animationName==="passing") running.currentTime=1000;
      return;
    }
    train.animate([
      {transform:"translate(-5px,99px)",easing:"ease-in"},
      {transform:"translate(430px,99px)",offset:.5},
      {transform:"translate(-360px,99px)",offset:.5,easing:"ease-out"},
      {transform:"translate(-5px,99px)"}
    ],{duration:2400});
  };
  function previewSky(){
    const preview=$("previewCity");
    preview.replaceChildren(...Object.keys(seoulWeather.cities).map(city=>new Option(city,city)));
    preview.value=document.body.dataset.city;
    const groups=[["계절",["봄","여름","가을","겨울"]],["시간",["아침","낮","저녁","밤"]],["날씨",seoulWeather.names]];
    const values=$("skyWeather").dataset.conditions.split("/").map(Number);
    const color=getComputedStyle(document.body).getPropertyValue("--line").trim();
    const renderSky=()=>{
      $("skyTitle").textContent=preview.value+" 풍경 미리보기";
      const {svg}=drawLandscape(...values,color,null,preview.value);
      $("skyPreview").src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
      $("skyPreview").alt=preview.value+" · "+groups.map(([,items],i)=>items[values[i]]).join(" · ");
    };
    $("skyOptions").replaceChildren();
    groups.forEach(([title,items],i)=>{
      const group=document.createElement("div");
      group.setAttribute("role","group");
      group.setAttribute("aria-label",title);
      items.forEach((item,j)=>{
        const button=document.createElement("button");
        button.textContent=item;
        button.setAttribute("aria-pressed",values[i]===j);
        button.onclick=()=>{
          group.children[values[i]].setAttribute("aria-pressed",false);
          values[i]=j;
          button.setAttribute("aria-pressed",true);
          renderSky();
        };
        group.append(button);
      });
      $("skyOptions").append(group);
    });
    preview.onchange=renderSky;
    renderSky();
  }
  $("skyWeather").onclick=()=>{previewSky();$("skySheet").showModal()};
  $("skyReset").onclick=previewSky;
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
  for(const key of ["buzz","awake","large","learnIcn1"]){
    const input=$(key);
    input.checked=read("setting:"+key,["buzz","awake"].includes(key));
    const apply=()=>{
      if(key==="large") document.body.classList.toggle(key,input.checked);
      if(key==="learnIcn1") window.ICN1_SENSORS?.learn(input.checked);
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
    const {route,i}=hub.nodes[0];
    hub.city=cityForStop(route.stations[i],route);
    const qualified=terms.map(term=>hub.city+term);
    hub.searchTerms=terms.concat(terms.map(initials),qualified);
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
    if(origin||arrival){
      chosenCity=true;
      setCity((origin||arrival).city);
    }
    updateForm();
  }
  function calculate(preferred){
    plans=planner.find(origin,arrival);
    choosePlan(plans.find(legs=>legs.map(l=>l.route.key).join(",")===preferred)||plans[0]||[]);
  }
  function stopList(leg,action){
    const list=document.createElement("ol");
    const stations=leg.route.stations,step=leg.dir==="down"?1:-1;
    for(let i=0;i<=leg.stops;i++){
      const at=(leg.start+i*step+stations.length)%stations.length;
      const item=document.createElement("li"),label=document.createElement("span");
      item.textContent=stopName(leg,at)+(i===leg.stops?" · "+action:"");
      const info=doorInfo(stations[at].name,false,leg.dir,leg.route.id);
      label.textContent=i===0?"승차":info.side?sideWordOf(info.side)+" 문 · "+SOURCE_WORD[info.source]:"문 정보 없음";
      item.append(label);
      list.append(item);
    }
    return list;
  }
  let shownPlan;
  function drawPlan(){
    for(const [id,hub,placeholder] of [["originName",origin,"어디서 타세요?"],["arrivalName",arrival,"어디서 내리세요?"]]){
      $(id).textContent=hub?.label||placeholder;
      $(id).classList.toggle("empty",!hub);
    }
    $("swapStops").disabled=!origin&&!arrival;
    const panel=$("plans");
    const expanded=shownPlan===plan?[...panel.querySelectorAll("details")].map(row=>row.open):[];
    shownPlan=plan;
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
      const row=document.createElement("details"),summary=document.createElement("summary");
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
      summary.append(name,detail);
      row.append(summary);
      row.ontoggle=()=>{
        if(row.open&&!row.querySelector("ol")) row.append(stopList(leg,action));
      };
      row.open=!!expanded[index];
      panel.append(row);
    }
    $("begin").disabled=!plan.length;
    $("beginText").textContent=resume?"다음 구간 "+(manual?"조회":"안내 시작"):manual?"문 방향 조회":"실시간 안내 시작";
    $("explain").textContent=!origin||!arrival?"출발역과 도착역을 고르면 노선과 방면을 찾아드려요.":
      origin===arrival?"출발역과 도착역을 다르게 선택해 주세요.":origin.region!==arrival.region?"서로 다른 권역이에요. 같은 전철망 안에서 역을 선택해 주세요.":!plan.length?"지원 구간에서 연결 경로를 찾지 못했어요.":
      resume?stopName(plan[resume],plan[resume].start)+"에서 "+lineName(plan[resume])+" 안내를 이어가세요.":
      plan.length>1?(manual?"첫 구간부터 내리는 문을 차례로 확인해요.":"구간이 바뀌면 다음 안내를 직접 시작해 주세요."):
      "일반열차 기준이에요. 탑승 전 열차의 행선지를 확인하세요.";
    if(!manual&&plan.length&&origin.region!=="수도권"){
      $("explain").textContent+=" GPS를 사용해 지하에서는 위치 확인이 늦어질 수 있어요.";
    }
  }
  let browseLine="",lineScroll=0;
  let nearStops=[],nearMessage="",locating=false,requestId=0;
  function clearNearby(){
    requestId++;
    nearStops=[];
    nearMessage="";
    locating=false;
    $("nearby").hidden=$("nearStatus").hidden=true;
  }
  function findNearby(){
    if(locating) return;
    const token=++requestId;
    locating=true;
    nearMessage="";
    stationResults();
    const finish=(message,results=[])=>{
      if(token!==requestId) return;
      locating=false;
      nearStops=results;
      nearMessage=message;
      stationResults();
    };
    if(!navigator.geolocation) return finish("이 브라우저에서는 위치를 확인할 수 없어요. 역 이름으로 검색해 주세요.");
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(token!==requestId) return;
      showLocalCity(coords);
      const results=stations.map(hub=>{
        const distance=Math.min(...hub.nodes.map(({route,i})=>{
          const stop=route.stations[i];
          return haversine(coords.latitude,coords.longitude,stop.lat,stop.lng);
        }).filter(Number.isFinite));
        return {hub,distance};
      }).filter(r=>r.distance<=5000).sort((a,b)=>a.distance-b.distance).slice(0,5);
      finish(results.length?"직선거리순 · 반경 5km 이내"+(coords.accuracy>200?" · 위치 오차가 커요":""):
        "5km 안에 지원하는 역이 없어요. 노선이나 역 이름으로 찾아보세요.",results);
    },error=>finish(error.code===1?"위치 권한이 꺼져 있어요. 브라우저 설정에서 위치를 허용하거나 역을 직접 검색해 주세요.":
      "위치를 확인하지 못했어요. 다시 시도하거나 역 이름으로 검색해 주세요."),
      {enableHighAccuracy:true,timeout:8000,maximumAge:30000});
  }
  $("nearby").onclick=findNearby;
  function stationResults(){
    const q=normalizeQuery($("query").value);
    const list=$("results");
    list.replaceChildren();list.scrollTop=0;
    const browsing=!q&&!!browseLine;
    const nearby=!q&&!browsing&&nearStops.length>0;
    $("stationRegion").hidden=!!q||browsing||nearby;
    $("nearby").hidden=!!q||browsing;
    $("nearby").disabled=locating;
    $("nearby").querySelector("span").textContent=locating?"현재 위치 확인 중…":nearby?"위치 새로고침":"내 주변 역 찾기";
    $("nearStatus").hidden=!!q||browsing||!nearMessage;
    $("nearStatus").textContent=nearMessage;
    $("stationBack").hidden=!browsing&&!nearby;
    $("stationLines").hidden=!!q||browsing||nearby;
    list.hidden=!$("stationLines").hidden;
    const field=editing==="origin"?"출발역":"도착역";
    $("stationHeading").textContent=browsing?field+" · "+LINE_CATALOG[browseLine].name:nearby?field+" · 내 주변":field;
    $("searchLine").hidden=!browsing;
    if(list.hidden){
      renderLines($("stationLines"),"",id=>{
        clearNearby();
        lineScroll=$("stationLines").scrollTop;
        browseLine=id;
        stationResults();
        $("stationHeading").focus({preventScroll:true});
      });
      $("stationLines").scrollTop=lineScroll;
      return;
    }
    const matches=nearby?nearStops:[];
    for(const hub of nearby?[]:stations){
      if(browsing&&!hub.lines.has(browseLine)) continue;
      const terms=hub.searchTerms;
      if(!q||terms.some(s=>s.includes(q))){
        const rank=terms.some(s=>s===q||s===q+"역")?0:terms.some(s=>s.startsWith(q))?1:2;
        matches.push({hub,rank});
      }
    }
    const preferred=preferredRegion();
    if(!nearby) matches.sort((a,b)=>a.rank-b.rank||Number(b.hub.region===preferred)-Number(a.hub.region===preferred));
    if(browsing){
      $("searchLine").style.setProperty("--route-color",LINE_CATALOG[browseLine].color);
      $("searchLine").textContent=matches.length+"개 역 · 가나다순";
    }
    for(const {hub,distance} of matches){
      const btn=document.createElement("button");
      btn.textContent=hub.label;
      if(nearby){
        const badge=document.createElement("span");
        badge.className="distance";
        badge.textContent=distance<1000?Math.round(distance)+" m":(distance/1000).toFixed(1)+" km";
        btn.prepend(badge);
      }
      if(!hub.separate&&(!browsing||hub.lines.size>1)){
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
    clearNearby();
    browseLine="";
    stationResults();
    if(!previous){$("nearby").focus({preventScroll:true});return;}
    $("stationLines").querySelector('[data-line="'+previous+'"]').focus({preventScroll:true});
  };
  $("originPick").onclick=()=>openSearch("origin");
  $("arrivalPick").onclick=()=>openSearch("arrival");
  $("swapStops").onclick=()=>{
    [origin,arrival]=[arrival,origin];
    calculate();
    if(simple&&plan.length) return begin();
    if(reducedMotion.matches) return;
    $("swapStops").querySelector("svg").animate([{transform:"rotate(0)"},{transform:"rotate(180deg)"}],260);
    const distance=$("arrivalPick").offsetTop-$("originPick").offsetTop;
    for(const [id,y] of [["originName",distance],["arrivalName",-distance]]){
      $(id).animate([{transform:"translateY("+y+"px)"},{transform:"none"}],{duration:250,easing:"ease-out"});
    }
  };
  $("entryMode").onclick=()=>{
    byStations=!byStations;
    applyLineTheme(byStations&&plan.length?LINE_CATALOG[plan[resume].route.id]:activeLine());
    if(byStations&&(origin||arrival)) setCity((origin||arrival).city);
    else if(!byStations) setCity(cityForLine(activeLine()));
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
    chosenCity=true;
    setCity(cityForLine(activeLine()));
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
    $("explain").textContent=manual?"위치 권한 없이 내릴 역의 문 방향을 확인해요.":"열차 진행 방향 기준으로 좌우를 안내해요. 이동 방향과 나침반이 확인되면 화살표도 보여요.";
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
  const groups={numbered:"수도권 1~9호선",incheon:"인천 도시철도",other:"수도권 광역철도·경전철",부산:"부산·울산·경남",대구:"대구·경북",대전:"대전",광주:"광주"};
  const lineGroup=id=>LINE_CATALOG[id].region||(/^L\d$/.test(id)?"numbered":id.startsWith("ICN")?"incheon":"other");
  const regionSelect=$("stationRegion");
  for(const region of ["","수도권","부산","대구","대전","광주"]){
    regionSelect.add(new Option(groups[region]||region||"전국 노선",region));
  }
  regionSelect.onchange=()=>{lineScroll=0;stationResults()};
  function preferredRegion(){
    const other=editing==="arrival"?origin:arrival;
    return regionSelect.value||other?.region||regionFor(chosenCity?document.body.dataset.city:localCity||document.body.dataset.city);
  }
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
    const filter=container===$("stationLines")?regionSelect.value:"";
    const preferred=container===$("stationLines")?preferredRegion():regionFor(document.body.dataset.city);
    const regionOf=group=>["numbered","incheon","other"].includes(group)?"수도권":group;
    for(const [group,title] of Object.entries(groups).sort(([a],[b])=>Number(regionOf(b)===preferred)-Number(regionOf(a)===preferred))){
      if(filter&&regionOf(group)!==filter) continue;
      const grid=document.createElement("div");
      grid.className="lineGrid "+group;
      for(const [id,line] of Object.entries(LINE_CATALOG)){
        if(!line.supported||lineGroup(id)!==group) continue;
        const name=normalizeQuery(line.name).replaceAll("-","");
        if(q&&![name,initials(name),normalizeQuery(line.badge),normalizeQuery(title),id==="GTXA"?"지티엑스":""].some(n=>n.includes(q))) continue;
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
  const sheets=[lineSheet,$("searchSheet"),$("settings"),$("skySheet"),$("browserSheet"),$("locationSheet"),$("installSheet"),$("feedbackSheet"),$("guide")];
  for(const sheet of sheets){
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
    if(!list.childElementCount) list.textContent="선택한 노선에서 역을 찾지 못했어요.";
  }
  $("query").oninput=()=>{clearNearby();search()};
  $("searchSheet").addEventListener("close",()=>{
    clearNearby();
    $("stationLines").replaceChildren();
    $("results").replaceChildren();
  });
  function openSearch(field=""){
    clearNearby();
    regionSelect.value="";
    regionSelect.hidden=!field;
    editing=field;
    browseLine="";
    lineScroll=0;
    $("stationLines").hidden=$("stationBack").hidden=true;
    $("results").hidden=false;
    $("searchSheet").classList.toggle("endSearch",!!field);
    $("stationHeading").textContent=field==="origin"?"출발역":field==="arrival"?"도착역":"내릴 역";
    $("searchLine").hidden=!!field;
    $("query").value="";
    $("query").placeholder=field?"전국 역 이름 또는 초성 검색":"역 이름 또는 초성 검색";
    $("searchLine").textContent=routes.find(r=>r.key===routeKey()).title;
    search();$("searchSheet").showModal();
    $(field?"stationHeading":"query").focus({preventScroll:true});
    if(field==="origin"&&navigator.permissions?.query){
      const token=requestId;
      navigator.permissions.query({name:"geolocation"}).then(permission=>{
        if(permission.state==="granted"&&token===requestId&&$("searchSheet").open) findNearby();
      }).catch(()=>{});
    }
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
    const track=incheonTrack();
    $("trackCredit").hidden=!track;
    // 직접 조회는 GPS를 시작하지 않고 선택한 역에 진입하는 구간의 방위를 쓴다.
    if(lookup){
      const prev=neighborIdx(ref,d==="down"?"up":"down");
      doorBearing=info.side&&ref>=0&&prev!==ref
        ? normalizeAngle((track?track.stationBearing(d,ref):bearingBetween(STATIONS[prev],STATIONS[ref]))+(info.side==="left"?-90:90))
        : null;
    }
    const uncertain=!lookup&&!byStations&&!dirManual&&!dirLocked&&!loop()&&(moving||dest<0);
    const pointing=!waiting&&!uncertain&&!!info.side&&canPointDoor();
    if(lookup&&pointing) updateArrow(lastHeading);
    const back=d==="down"?"up":"down";
    const near=b=>neighborIdx(ref,b)===ref?"":short(STATIONS[neighborIdx(ref,b)].name);
    const leg=byStations?plan[stage]:null;
    const start=waiting?leg?.start:curIdx;
    const canDepart=track&&autoTracking&&!lookup&&!moving&&start!=null&&start!==dest&&neighborIdx(start,d)!==start;
    $("confirmDeparture").hidden=!canDepart;
    if(canDepart) $("confirmDeparture").textContent=stationLabel(STATIONS[start].name)+"에서 방금 출발 · 시간으로 추정";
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
    if(!lookup&&estimatedArrival) $("phase").textContent=target===dest?"내릴 역 도착 추정 · 확인해 주세요":"추정 도착 · 확인해 주세요";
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
    $("compassMessage").textContent=uncertain?boundText(d)+" 기준 · 방면을 확인해 주세요":noBearing?"진입 구간의 방위를 알 수 없어요.":checking?"나침반 연결 중":$("tiltStatus").textContent;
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
    if(track&&pointing){
      const basis=lookup?"선택한 역의 선로 방향":moving?"GPS 위치와 곡선 선로":"정차역의 선로 방향";
      $("note").textContent=(progress?(moving?"다음 역 ":"현재 역 ")+stationLabel(STATIONS[target].name)+"\n":"")+basis+"으로 추정했어요. 실제 문도 확인하세요.";
    }else if(track&&state==="ESTIMATING"&&!lookup){
      $("note").textContent=stationLabel(STATIONS[nextIdx].name)+"까지 역간 시간으로 추정 중이에요.\n실제 도착은 차내 안내를 확인하세요.";
    }
    $("changeBound").hidden=lookup?byStations||directions.length<2:waiting||loop();
    $("changeBound").textContent=boundText(back)+(lookup?" 보기":"으로 변경");
    $("fallback").hidden=lookup;
    $("journey").classList.toggle("live",!lookup);
    $("finish").textContent=lookup?"다른 역 찾기":"안내 종료";
    $("reportBar").hidden=lookup||waiting||!activeLine().supported;
  }
  function begin(index=0){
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
  $("confirmDeparture").onclick=()=>{
    if(!autoTracking||lookup||!incheonTrack()||$("confirmDeparture").hidden) return;
    if(state==="IDLE"&&byStations) curIdx=plan[stage].start;
    else if(state!=="AT_STATION") return;
    cancelEstimate();
    resetFusionState();
    moveTicks=stopTicks=0;
    approachingKey="";
    bannerMoving("직접 확인한 출발 시각 기준");
    if(state==="MOVING") m3_enterEstimating();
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
  function switchToLookup(){
    if(byStations){finish();modeChoice(true);begin(stage);return;}
    finish();modeChoice(true);
    if(exact()<0) openSearch();
    else {
      if(directions.includes(dir)) bound=dir;
      begin();
    }
  }
  $("fallback").onclick=switchToLookup;
  window.refreshRide=render;
  const isIOS=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
  window.showLocationHelp=(unavailable=false)=>{
    const sheet=$("locationSheet");
    $("locationTitle").textContent=unavailable?"위치를 사용할 수 없어요":"위치 권한이 필요해요";
    const steps=$("locationSteps");
    const safari=isIOS&&/Safari/i.test(navigator.userAgent)&&!/KAKAOTALK|CriOS|FxiOS|EdgiOS/i.test(navigator.userAgent);
    const instructions=safari?[
      "Safari 주소창의 페이지 메뉴 → 더 보기(…) → 이 웹사이트 설정에서 ‘위치’를 ‘허용’으로 바꿔 주세요.",
      "계속 차단되면 설정 → 개인정보 보호 및 보안 → 위치 서비스에서 Safari 웹 사이트의 위치 접근을 허용해 주세요."
    ]:isIOS?["설정 → 개인정보 보호 및 보안 → 위치 서비스에서 현재 앱에 위치 접근을 허용해 주세요."]:
      ["기기의 위치 서비스를 켜고 브라우저 사이트 설정에서 위치 접근을 허용해 주세요."];
    steps.replaceChildren();
    for(const text of instructions){
      const p=document.createElement("p");
      p.textContent=text;
      steps.append(p);
    }
    if(!sheet.open) sheet.showModal();
  };
  $("retryLocation").onclick=()=>{
    $("locationSheet").close();
    begin(byStations?stage:0);
  };
  $("withoutLocation").onclick=()=>{
    $("locationSheet").close();
    switchToLookup();
  };
  historyList();render();
  // Keep only navigation depth in history. Forward navigation must never restart GPS.
  function enableBackNavigation(){
    const session=Date.now();
    const nav=window.history;
    let depth=0,rewinding=false;
    function layers(){
      const stack=[];
      if(!byStations) stack.push(()=>$("entryMode").click());
      if(!$("journey").hidden) stack.push(()=>$("finish").click());
      for(const sheet of sheets){
        if(!sheet.open) continue;
        stack.push(()=>sheet.close());
        if(sheet===$("guide")&&!$("guideTry").hidden) stack.push(showGuideIntro);
        if(sheet===lineSheet&&!$("lineBack").hidden) stack.push(()=>$("lineBack").click());
        if(sheet===$("searchSheet")&&!$("stationBack").hidden) stack.push(()=>$("stationBack").click());
      }
      return stack;
    }
    function back(){
      layers().at(-1)?.();
    }
    function sync(){
      $("pageBack").hidden=byStations&&$("journey").hidden;
      if(rewinding) return;
      const target=layers().length;
      if(target<depth){
        rewinding=true;
        nav.go(target-depth);
        return;
      }
      while(depth<target){
        nav.pushState({rideSession:session,depth:depth+1},"");
        depth++;
      }
    }
    window.addEventListener("popstate",event=>{
      const next=event.state?.rideSession===session?event.state.depth:0;
      if(!rewinding&&next<depth){
        const stack=layers();
        while(stack.length>next) stack.pop()();
      }
      depth=next;
      rewinding=false;
      sync();
    });
    $("pageBack").onclick=back;
    const observer=new MutationObserver(sync);
    for(const sheet of sheets){
      observer.observe(sheet,{attributes:true,attributeFilter:["open"]});
      // Android and Escape can cancel a modal before popstate fires.
      sheet.addEventListener("cancel",event=>{event.preventDefault();back()});
    }
    for(const id of ["journey","lineFields","stationBack","lineBack","guideTry"]){
      observer.observe($(id),{attributes:true,attributeFilter:["hidden"]});
    }
    // Home-screen web apps may lack Safari's native edge gesture.
    if(navigator.standalone){
      let start;
      document.addEventListener("touchstart",event=>{
        const touch=event.touches[0];
        start=event.touches.length===1&&touch.clientX<28?touch:null;
      },{passive:true});
      document.addEventListener("touchcancel",()=>{start=null});
      document.addEventListener("touchend",event=>{
        if(!start) return;
        const end=event.changedTouches[0];
        const dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
        start=null;
        if(dx>72&&dx>2*Math.abs(dy)) back();
      },{passive:true});
    }
    sync();
  }
  enableBackNavigation();
  async function copySiteLink(input,status){
    try{
      await navigator.clipboard.writeText(location.href);
      input.hidden=true;
      status.textContent="링크를 복사했어요.";
    }catch{
      input.value=location.href;
      input.hidden=false;
      input.focus();
      input.select();
      status.textContent="주소를 길게 눌러 복사해 주세요.";
    }
  }
  function setupInstall(){
    const buttons=document.querySelectorAll("[data-install]");
    const standalone=matchMedia("(display-mode: standalone)");
    const android=/Android/i.test(navigator.userAgent);
    const kakao=/KAKAOTALK/i.test(navigator.userAgent);
    const sheet=$("installSheet");
    let promptEvent=null,installed=false;
    function syncInstall(){
      const hide=installed||standalone.matches||navigator.standalone===true;
      for(const button of buttons) button.hidden=hide||(!isIOS&&!android&&!promptEvent);
      if(hide&&sheet.open) sheet.close();
    }
    function showSteps(){
      const steps=[];
      if(kakao) steps.push("아래 링크를 복사해 "+(isIOS?"Safari":"Chrome")+" 주소창에 붙여넣고 열어 주세요.");
      if(isIOS){
        steps.push("Safari에서 공유 버튼을 누르세요. 보이지 않으면 주소창의 페이지 메뉴에서 ‘공유’를 선택하세요.",
          "목록을 아래로 내려 ‘홈 화면에 추가’를 누르세요.",
          "‘웹 앱으로 열기’가 보이면 켜고 ‘추가’를 누르세요.");
      }else{
        steps.push("Chrome 오른쪽 위의 더보기(⋮)를 누르세요.",
          "‘홈 화면에 추가’ 또는 ‘앱 설치’를 선택하세요.",
          "화면에 표시되는 ‘설치’ 또는 ‘추가’를 누르세요.");
      }
      $("installSteps").replaceChildren(...steps.map(text=>{
        const li=document.createElement("li");
        li.textContent=text;
        return li;
      }));
      $("installHint").textContent=isIOS?"목록에 없다면 맨 아래 ‘동작 편집’에서 ‘홈 화면에 추가’를 켜세요.":"설치 메뉴가 없다면 ‘바로가기 만들기’를 선택해도 돼요.";
      $("installCopy").hidden=!kakao;
      $("installAddress").hidden=true;
      $("installStatus").textContent="";
      sheet.showModal();
    }
    $("installCopy").onclick=()=>copySiteLink($("installAddress"),$("installStatus"));
    window.addEventListener("beforeinstallprompt",event=>{
      if(!android||kakao) return;
      event.preventDefault();
      promptEvent=event;
      syncInstall();
    });
    window.addEventListener("appinstalled",()=>{installed=true;promptEvent=null;syncInstall()});
    standalone.addEventListener("change",syncInstall);
    for(const button of buttons) button.onclick=async()=>{
      if(!promptEvent) return showSteps();
      const event=promptEvent;
      promptEvent=null;
      try{
        await event.prompt();
        if((await event.userChoice).outcome==="accepted"){
          installed=true;
          syncInstall();
        }
      }catch{showSteps()}
    };
    syncInstall();
  }
  setupInstall();
  function offerBrowser(){
    const ua=navigator.userAgent;
    const android=/Android/i.test(ua);
    const sheet=$("browserSheet");
    if(!/KAKAOTALK/i.test(ua)||(!android&&!isIOS)||!sheet.showModal||$("form").hidden) return;
    try{if(sessionStorage.getItem("browserDismissed")) return}catch{}
    sheet.onclose=()=>{try{sessionStorage.setItem("browserDismissed","1")}catch{}};
    $("safariHelp").hidden=android;
    $("chromeOpen").hidden=!android;
    if(android){
      const url=new URL(location.href);
      $("chromeOpen").href="intent://"+url.host+url.pathname+url.search+
        "#Intent;scheme=https;package=com.android.chrome;end";
      $("chromeOpen").onclick=()=>{$("browserHelp").hidden=false};
      $("browserSteps").textContent="Chrome이 열리지 않으면 카카오톡 메뉴(⋮)에서 ‘다른 브라우저로 열기’를 선택하거나 링크를 복사해 Chrome에 붙여넣으세요.";
    }else{
      $("safariHelp").onclick=()=>{
        const help=$("browserHelp");
        help.hidden=!help.hidden;
        $("safariHelp").setAttribute("aria-expanded",!help.hidden);
      };
      $("browserSteps").textContent="상단 주소나 더보기(…)를 누르고 ‘다른 브라우저로 열기’를 선택하세요. Safari가 열리지 않으면 링크를 복사해 Safari 주소창에 붙여넣으세요.";
    }
    $("copyAddress").onclick=()=>copySiteLink($("manualAddress"),$("copyStatus"));
    sheet.showModal();
  }
  // Practice is deliberately isolated from live position and orientation sensors.
  const guide=$("guide"),dial=$("guideDial"),angle=$("guideAngle");
  function showGuideIntro(){
    $("guideTry").hidden=true;
    $("guideIntro").hidden=false;
    $("guideTag").textContent="내리는 문 사용법";
    $("guideTitle").textContent="어느 쪽 문이 열릴까요?";
    $("guideAction").textContent="화살표 체험하기";
    $("guideSkip").textContent="건너뛰기";
    guide.scrollTop=0;
  }
  function openGuide(){
    if($("browserSheet").open) $("browserSheet").close();
    showGuideIntro();
    guide.showModal();
  }
  function turnGuide(){
    const delta=90-Number(angle.value);
    const done=delta<=ALIGN_THRESHOLD;
    $("guideArrow").style.transform="rotate("+delta+"deg)";
    $("guideDemo").classList.toggle("done",done);
    $("guideTitle").textContent=done?"방향이 맞았어요!":"화살표를 위로 맞춰 보세요";
    $("guideExplanation").textContent=done?"실제 안내에서는 휴대폰을 돌려 맞춰요.":"연습용 슬라이더를 오른쪽으로 밀어 보세요.";
    $("guideAction").textContent=done?"시작하기":"자동으로 맞춰 보기";
    $("guideSkip").textContent=done?"다시 체험하기":"건너뛰기";
    const hint=$("guideHint");
    if(hint.dataset.done!==String(done)){
      hint.dataset.done=String(done);
      hint.innerHTML=done?"지금 바라보는 쪽이<b>문 방향이에요</b>":"오른쪽으로 돌려 보세요 →";
    }
  }
  function practice(){
    $("guideIntro").hidden=true;
    $("guideTry").hidden=false;
    $("guideTag").textContent="화살표 체험";
    angle.value=0;
    turnGuide();
    guide.scrollTop=0;
  }
  function dragGuide(event){
    const box=dial.getBoundingClientRect();
    const direction=Math.atan2(event.clientX-box.left-box.width/2,box.top+box.height/2-event.clientY)*180/Math.PI;
    if(direction>=-15){
      angle.value=90-Math.max(0,direction);
      turnGuide();
    }
  }
  $("guideTicks").innerHTML=Array.from({length:36},(_,i)=>
    '<path d="M72 6v'+(i%3?3:6)+'" stroke="var(--edge)" stroke-width="1.6" transform="rotate('+i*10+' 72 72)"/>').join("");
  dial.onpointerdown=e=>{dial.setPointerCapture(e.pointerId);dragGuide(e)};
  dial.onpointermove=e=>{if(dial.hasPointerCapture(e.pointerId)) dragGuide(e)};
  angle.oninput=turnGuide;
  $("guideAction").onclick=()=>{
    if($("guideTry").hidden) practice();
    else if($("guideDemo").classList.contains("done")) guide.close();
    else {angle.value=90;turnGuide()}
  };
  $("guideSkip").onclick=()=>{
    if(!$("guideTry").hidden&&$("guideDemo").classList.contains("done")) practice();
    else guide.close();
  };
  for(const button of document.querySelectorAll("[data-guide]")) button.onclick=openGuide;
  guide.onclose=()=>save("guideSeen",true);
  offerBrowser();
  if(guide.showModal&&!/KAKAOTALK/i.test(navigator.userAgent)&&!read("guideSeen",false)&&!document.querySelector("dialog[open]")&&!$("form").hidden){
    openGuide();
  }
})();

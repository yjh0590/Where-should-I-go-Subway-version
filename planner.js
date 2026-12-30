// One node per route and stop. Shared station hubs connect transfer platforms.
function buildPlanner(routes,catalog){
  const hubs=new Map();
  const names={"총신대입구":"이수","뚝섬유원지":"자양"};
  for(const route of routes){
    const path=catalog[route.id].routes[route.index];
    const nodes=route.stations.map((station,i)=>{
      const raw=station.name.split("(")[0];
      const name=names[raw]||raw;
      const region=catalog[route.id].region||"수도권";
      const separate=name==="신촌"||name==="양평"||
        (route.id==="DONGHAE"&&["동래","좌천","부전"].includes(name));
      const key=(region==="수도권"?"":region+":")+name+(separate?"@"+route.id:"");
      if(!hubs.has(key)){
        const label=(name.endsWith("역")?name:name+"역")+(separate?" · "+catalog[route.id].name:"");
        hubs.set(key,{key,name,label,region,separate,nodes:[],lines:new Set(),terms:new Set([name])});
      }
      const hub=hubs.get(key);
      hub.lines.add(route.id);
      hub.terms.add(station.name);
      const node={hub,route,i,edges:[]};
      hub.nodes.push(node);
      return node;
    });
    for(const node of nodes){
      const i=node.i;
      if(i+1<nodes.length||path.circular) node.edges.push({to:nodes[(i+1)%nodes.length],dir:"down"});
      if(path.id!=="eungam-loop"&&(i>0||path.circular)) node.edges.push({to:nodes[(i+nodes.length-1)%nodes.length],dir:"up"});
    }
  }
  const duplicates=new Set(),seen=new Set();
  for(const hub of hubs.values()){
    if(seen.has(hub.name)) duplicates.add(hub.name);
    seen.add(hub.name);
  }
  for(const hub of hubs.values()){
    if(!hub.separate&&duplicates.has(hub.name)) hub.label+=" · "+hub.region;
  }
  // A transfer costs five stops for ranking. No claim about timetable or travel time.
  function best(from,to,allowTransfers){
    const costs=new Map(),prev=new Map(),queue=[];
    function offer(node,cost,parent,dir){
      if(cost>=(costs.get(node)??Infinity)) return;
      costs.set(node,cost);
      prev.set(node,{parent,dir});
      (queue[cost]??=[]).push(node);
    }
    for(const node of from.nodes) offer(node,0,null,null);
    for(let cost=0;cost<queue.length;cost++){
      for(const node of queue[cost]||[]){
        if(costs.get(node)!==cost) continue;
        if(node.hub===to){
          const legs=[];
          for(let n=node;prev.get(n).parent;){
            const {parent,dir}=prev.get(n);
            if(dir){
              if(legs[0]?.route!==n.route) legs.unshift({route:n.route,dir,end:n.i,stops:0});
              Object.assign(legs[0],{from:parent.hub.key,start:parent.i,next:n.i,stops:legs[0].stops+1});
            }
            n=parent;
          }
          return legs;
        }
        for(const {to,dir} of node.edges) offer(to,cost+1,node,dir);
        if(allowTransfers) for(const other of node.hub.nodes) offer(other,cost+5,node,null);
      }
    }
    return [];
  }
  function find(from,to){
    if(!from||!to||from===to||from.region!==to.region) return [];
    const options=[];
    for(const id of from.lines){
      if(!to.lines.has(id)) continue;
      const direct=best({nodes:from.nodes.filter(n=>n.route.id===id)},to,false);
      if(direct.length) options.push(direct);
    }
    options.sort((a,b)=>a[0].stops-b[0].stops);
    const weighted=best(from,to,true);
    if(weighted.length>1) options.push(weighted);
    return options;
  }
  return {hubs,find};
}

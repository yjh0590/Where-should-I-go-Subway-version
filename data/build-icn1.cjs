// node data/build-icn1.cjs <19425645-full.json> <19425646-full.json>
// https://api.openstreetmap.org/api/0.6/relation/{id}/full.json
const fs=require("node:fs"),assert=require("node:assert/strict");
global.window={};
require("./metro.js");
const points=window.METRO_EXTENSIONS.points;
function route(file,reverse){
  const elements=JSON.parse(fs.readFileSync(file,"utf8")).elements;
  const nodes=new Map(elements.filter(x=>x.type==="node").map(x=>[x.id,x]));
  const ways=new Map(elements.filter(x=>x.type==="way").map(x=>[x.id,x.nodes]));
  const {members}=elements.find(x=>x.type==="relation"&&x.id===(reverse?19425646:19425645));
  const stops=members.filter(m=>m.role==="stop").map(m=>m.ref);
  assert.equal(stops.length,33);
  const path=[stops[0]];
  for(const m of members.filter(m=>m.type==="way"&&!m.role)){
    const ids=ways.get(m.ref);
    if(ids[0]!==path.at(-1)) ids.reverse();
    assert.equal(ids[0],path.at(-1));
    path.push(...ids.slice(1));
  }
  if(reverse){path.reverse();stops.reverse()}
  const indices=stops.map((id,i)=>{
    const n=nodes.get(id),[name,lat,lng]=points[3107+i];
    assert.equal(n.tags.name,name);
    const offset=Math.hypot((n.lat-lat)*111000,(n.lon-lng)*88400);
    assert(offset<150,name+" "+offset);
    return path.indexOf(id);
  });
  return indices.slice(1).map((end,i)=>{
    assert(indices[i]>=0&&end>indices[i]);
    return path.slice(indices[i],end+1).map(id=>{
      const n=nodes.get(id);
      return [n.lat,n.lon];
    });
  });
}
const data={down:route(process.argv[2],false),up:route(process.argv[3],true)};
fs.writeFileSync(__dirname+"/icn1-track.js",
  "// © OpenStreetMap contributors, ODbL 1.0 https://www.openstreetmap.org/copyright\n"+
  "// Relations 19425645, 19425646. Both arrays ordered from station 3107 to 3139.\n"+
  "window.ICN1_TRACK="+JSON.stringify(data)+";\n");

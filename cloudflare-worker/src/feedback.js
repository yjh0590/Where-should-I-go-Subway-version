const origin="https://subway.oddz.click";
const headers={
  "Access-Control-Allow-Origin":origin,
  "Access-Control-Allow-Methods":"POST, OPTIONS",
  "Access-Control-Allow-Headers":"Content-Type, Authorization",
  "Cache-Control":"private, no-store",
  "X-Content-Type-Options":"nosniff"
};
const reply=(data,status=200)=>Response.json(data,{headers,status});
const statuses=["미확인","검토 중","반영 완료"];
async function handle(req,env){
  if(req.headers.get("Origin")!==origin) return reply({},403);
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers});
  if(req.method!=="POST"||req.headers.get("Content-Type")!=="application/json") return reply({},405);
  const path=new URL(req.url).pathname;
  const submit=path==="/send";
  if(!submit){
    const supplied=req.headers.get("Authorization")||"";
    const expected="Bearer "+env.ADMIN_KEY;
    const bytes=new TextEncoder();
    if(!env.ADMIN_KEY||supplied.length!==expected.length||!crypto.subtle.timingSafeEqual(bytes.encode(supplied),bytes.encode(expected))) return reply({},401);
  }
  if(submit&&!(await env.LIMIT.limit({key:req.headers.get("CF-Connecting-IP")||"unknown"})).success) return reply({},429);
  const size=Number(req.headers.get("Content-Length"));
  if(!size||size>(submit?750000:512)) return reply({},413);
  const data=await req.json().catch(()=>null);
  if(!data||typeof data!=="object") return reply({},400);
  const db=env.DB;
  if(submit){
    const {category,rating,message,image="",device=""}=data;
    if(!["오류 제보","기능 제안","디자인","기타"].includes(category)||![0,1,2,3].includes(rating)||
       typeof message!=="string"||!message.trim()||message.length>1000||
       typeof device!=="string"||device.length>80||typeof image!=="string"||
       (image&&!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(image))) return reply({},400);
    await db.prepare("INSERT INTO feedback(created,category,rating,message,device,image) VALUES (?,?,?,?,?,?)")
      .bind(Date.now(),category,rating,message.trim(),device,image).run();
    return reply({ok:true},201);
  }
  if(path==="/list"){
    const before=Number.isSafeInteger(data.before)?data.before:Number.MAX_SAFE_INTEGER;
    const [rows,stats]=await db.batch([
      db.prepare("SELECT id,created,category,rating,message,device,status,image!='' AS attached FROM feedback WHERE id<? ORDER BY id DESC LIMIT 50").bind(before),
      db.prepare("SELECT rating,count(*) AS total FROM feedback GROUP BY rating")
    ]);
    return reply({rows:rows.results,stats:stats.results});
  }
  if(!Number.isSafeInteger(data.id)) return reply({},400);
  if(path==="/image") return reply(await db.prepare("SELECT image FROM feedback WHERE id=?").bind(data.id).first()||{});
  if(path==="/status"&&statuses.includes(data.status)){
    await db.prepare("UPDATE feedback SET status=? WHERE id=?").bind(data.status,data.id).run();
    return reply({ok:true});
  }
  if(path==="/delete"){
    await db.prepare("DELETE FROM feedback WHERE id=?").bind(data.id).run();
    return reply({ok:true});
  }
  return reply({},404);
}
export default {async fetch(req,env){
  try{return await handle(req,env)}catch{return reply({},500)}
}};
(()=>{
  const el=id=>document.getElementById(id);
  const form=el("feedbackForm"),done=el("feedbackDone"),error=el("feedbackError");
  const send=form.querySelector('[type=submit]'),fields=form.elements;
  el("feedbackOpen").onclick=()=>{
    done.hidden=true;
    form.hidden=false;
    el("feedbackSheet").showModal();
  };
  el("clearPicture").onclick=()=>fields.picture.value="";
  function device(){
    const ua=navigator.userAgent;
    const os=ua.match(/iPhone|iPad|Android|Windows|Macintosh/i)?.[0]||"기타";
    const browser=ua.match(/KAKAOTALK|SamsungBrowser|Edg|CriOS|Chrome|Firefox|FxiOS|Safari/i)?.[0]||"기타";
    return os+" · "+browser;
  }
  async function jpeg(file){
    if(!file)return "";
    const img=new Image(),url=URL.createObjectURL(file);
    try{
      img.src=url;
      await img.decode();
      const canvas=document.createElement("canvas");
      const scale=Math.min(1,1280/Math.max(img.width,img.height));
      canvas.width=Math.max(1,Math.round(img.width*scale));
      canvas.height=Math.max(1,Math.round(img.height*scale));
      canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
      for(const q of [.76,.55,.35]){
        const data=canvas.toDataURL("image/jpeg",q);
        if(data.length<700000&&data.startsWith("data:image/jpeg"))return data;
      }
      throw Error();
    }finally{URL.revokeObjectURL(url)}
  }
  form.onsubmit=async e=>{
    e.preventDefault();
    if(send.disabled)return;
    if(!window.FEEDBACK_API_BASE_URL){error.textContent="페이지를 새로고침한 뒤 다시 시도해 주세요.";return}
    const message=fields.message.value.trim();
    if(!message){error.textContent="의견을 입력해 주세요.";return}
    const payload={message,category:fields.category.value,rating:Number(fields.rating.value),device:fields.device.checked?device():""};
    error.textContent="";
    for(const field of fields)field.disabled=true;
    send.textContent="보내는 중…";
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),20000);
    try{
      try{payload.image=await jpeg(fields.picture.files[0])}
      catch{error.textContent="사진을 읽을 수 없어요. 다른 사진으로 시도해 주세요.";return}
      const res=await fetch(window.FEEDBACK_API_BASE_URL+"/send",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:controller.signal});
      if(res.status===429){error.textContent="잠시 후 다시 보내 주세요.";return}
      if(!res.ok||!(await res.json()).ok)throw Error();
      form.reset();
      form.querySelector("details").open=false;
      form.hidden=true;
      done.hidden=false;
      done.querySelector("button").focus();
    }catch{error.textContent="전송을 확인하지 못했어요. 연결을 확인하고 다시 시도해 주세요."}
    finally{
      clearTimeout(timer);
      for(const field of fields)field.disabled=false;
      send.textContent="보내기";
    }
  };
})();

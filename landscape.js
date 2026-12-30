// Indices follow the preview controls. Spring to winter, dawn to night,
// then clear, cloudy, rain, snow, fog and clearing after rain.
const drawLandscape=(()=>{
const multi=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
function mix(a,b,t){
 const rgb=h=>h.slice(1).match(/../g).map(x=>parseInt(x,16));
 const B=rgb(b);
 return '#'+rgb(a).map((x,i)=>Math.round(x*(1-t)+B[i]*t).toString(16).padStart(2,'0')).join('');
}
function palette(base,s,t,w){
 const season=[
 ['#ffd7e8','#ffe8cb','#d792b3','#fa9fbb','#ae5c82','#ffcada'],
 ['#9bdeff','#fff9db','#52b893','#32a780','#126d5c','#85cf60'],
 ['#ffd8a3','#ffdc8e','#db8250','#ce4f2b','#9b3a30','#ffc443'],
 ['#afccec','#effaff','#93a7cc','#7192b6','#325177','#bbd3e7']][s];
 const c=base.slice();
 const dark=t===3;
 const dim=dark ? .55:t===2 ? .22:t===0 ? .12:0;
 const shade=h=>mix(h,dark?'#101d40':t===2?'#813856':'#685483',dim);
 c[0]=mix(c[0],season[0],dark ? .04:t===1 ? .34:.17);
 c[1]=mix(c[1],season[1],dark ? .04:t===1 ? .4:.12);
 c[3]=mix(c[3],shade(season[2]),.65);
 c[8]=shade(season[4]);c[9]=shade(season[5]);
 c[7]=mix(c[7],shade(season[2]),.17);
 const cloudiness=[0,.36,.74,.54,.63,.12][w];
 const grey=dark?'#243957':w===2?'#758da9':w===3?'#b6cce5':w===4?'#d0e0de':'#afc5d8';
 for(let i=0;i<10;i++) c[i]=mix(c[i],grey,cloudiness*(i===0 ? .91:i===1 ? .78:i>=8 ? .22:.47));
 if(w===3&&!dark)c[1]=mix(c[1],'#ffffff',.42);
 if(w===2||w===3)c[11]='#ffe6b1';
 return c;
}
function decorations(s,t,w,c,x,y){
 const [sky,haze,far,hill,city,near,river,bank,tree,leaf,orb,light]=c;
 const dark=t===3;
 let seed=116+s;
 const r=n=>Math.floor(((seed=seed*16807%2147483647)/2147483647)*n);
 const circle=(a,b,n,f,o=1)=>'<circle cx="'+a+'" cy="'+b+'" r="'+n+'" fill="'+f+'" opacity="'+o+'"/>';
 const path=(d,f,o=1)=>'<path d="'+d+'" fill="'+f+'" opacity="'+o+'"/>';
 const stroke=(d,f,n,o=1)=>'<path d="'+d+'" stroke="'+f+'" stroke-width="'+n+'" opacity="'+o+'" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
 const group=(a,b,k,deg,z)=>'<g transform="translate('+a+' '+b+') rotate('+deg+') scale('+k+')">'+z+'</g>';
 const cloud=(a,b,k,col,o=1)=>group(a,b,k,0,path('M0 0Q-4-14 12-15Q20-34 39-27Q55-37 79-27Q94-27 99-12Q117-12 122 0Z',col,o));
 const pale=dark?'#adbce1':t===2?'#fff0d2':'#ffffff';
 const star=(a,b,n)=>group(a,b,n,0,path('M0-6L1.5-1.5 6 0 1.5 1.5 0 6-1.5 1.5-6 0-1.5-1.5Z','#fff8c8'));
 let air='',side='',farSide='',front='',mist='',ripples='';
 if(dark&&[0,1,5].includes(w)){
   air+=multi(w===1?10:35,()=>circle(r(420),r(53),.45+r(9)/10,'#fff',.82))+star(89,13,1)+star(244,35,.68);
 }
 if(![2,3].includes(w)){
   const radius=dark?18:t===2?28:20;
   air+=circle(x,y,radius+11,orb,.12)+circle(x,y,radius+5,orb,.19);
   air+=dark?group(x,y,1,0,path('M4-17a18 18 0 1 0 13 26A19 19 0 0 1 4-17',orb)):circle(x,y,radius,orb,w===4 ? .65:1);
 }
 if(w===0){
   if(!dark) air+=cloud(-20,37,.62,pale,.87)+cloud(232,26,.49,pale,.9)+cloud(372,46,.66,pale,.82)+stroke('M105 17q6-1 10 5 3-6 9-7m6 15q4 0 7 4 2-4 7-5',near,1.7);
 }else if(w<=3){
   const under=mix(sky,near,w===2 ? .49:.2),top=mix(sky,pale,w===2 ? .16:dark ? .27:.83);
   air+=cloud(-28,38,1.09,top)+cloud(54,49,.73,top)+cloud(298,42,1.19,top)+cloud(225,45,.83,top);
   air+=cloud(-55,51,1.22,under)+cloud(29,53,.64,under)+cloud(315,52,1.08,under)+cloud(215,20,.43,under,.76);
 }else if(w===5){
   if(!dark)air+=['#ff7f83','#ffb351','#f9e473','#65d8a1','#67b4f1','#bba2f4'].map((col,i)=>{
     const a=86-i*4.6;
     return stroke('M'+(285-a)+' 95a'+a+' '+a+' 0 0 1 '+(a*2)+' 0',col,4.9,.87);
   }).join('');
   else ripples+=multi(8,i=>stroke('M'+(54+i*42)+' 166h10m-6 4h9m-6 4h4m-8 4h11',['#faafcf','#f4c98b','#e3f2ff'][i%3],1.7,.74));
   air+=cloud(-34,39,.95,pale,.85)+cloud(186,47,.55,pale,.9)+cloud(339,45,.87,pale,.9)+star(124,19,1)+star(380,12,.8);
   ripples+=multi(15,()=>star(30+r(360),165+r(24),.22+r(5)/10));
 }
 if(w===2||w===5){
   ripples+=multi(w===5?10:32,()=>'<ellipse cx="'+r(420)+'" cy="'+(164+r(26))+'" rx="'+(3+r(8))+'" ry="1.3" stroke="'+pale+'" fill="none" opacity=".48"/>');
 }
 if(w===2) front+=multi(151,()=>{const n=5+r(11);return stroke('M'+r(430)+' '+r(190)+'l-'+(n*.38)+' '+n,'#e5f6ff',.8+r(7)/10,.32+r(4)/10)});
 if(w===3){
   front+=stroke('M0 101h93m9 0h96m8 0h96m7 0h18m24 36h69','#fff',3.7);
   front+=multi(154,()=>circle(r(420),r(189),.65+r(20)/10,'#fff',.58+r(43)/100));
   front+=multi(6,i=>group(19+i*69,8+r(65),.72+r(6)/10,15,stroke('M0-5v10M-4.33-2.5l8.66 5m0-5-8.66 5','#fff',1.6)));
 }
 if(w===4){
   const fog=dark?'#9dadd3':'#f8ffff';
   mist+='<defs><linearGradient id="veil" x2="0" y2="1"><stop stop-color="'+fog+'" stop-opacity="0"/><stop offset=".8" stop-color="'+fog+'" stop-opacity=".88"/><stop offset="1" stop-color="'+fog+'" stop-opacity=".23"/></linearGradient></defs><rect y="14" width="420" height="88" fill="url(#veil)"/>';
   mist+=stroke('M-5 43h99m-51 11h96m-56 17h96m78-19h96m-35-11h99m-173 27h76m-295 15h72',fog,4,.8)+stroke('M25 34h41m223 28h109m-235 14h50',fog,2.2,.85);
 }
 if(dark||t===2||w===2)ripples+=multi(16,i=>stroke('M'+(15+i*26)+' 165h5m-7 4h9m-6 5h4',light,1.5,.55));
 const bark=dark?'#25213b':'#684457';
 function blossom(a,b,k){
   const petal=dark?'#ecadcb':'#fff0f4';
   return group(a,b,k,r(72),multi(5,i=>group(0,0,1,i*72,path('M0 0Q-5-3-2-7L0-6 2-7Q5-3 0 0',petal)))+circle(0,0,1.65,'#ee8792'));
 }
 function maple(a,b,k){
   return group(a,b,k,r(260),path('M0-11 2-5 6-7 5-1 10-3 8 1 11 2 3 5 4 8 0 6-4 8-3 5-11 2-8 1-10-3-5-1-6-7-2-5Z',[leaf,'#f47e32','#e84929','#ffc545'][r(4)])+stroke('M0-6V9',bark,.8,.6));
 }
 for(const edge of [0,1]){
   let g='';
   if(s===0||s===2){
     g+=stroke('M-8 -7Q8 29 55 33L90 23M12 15Q9 39 35 60M33 29L56 9M62 30L83 40',bark,3.2);
     for(const [a,b] of [[3,6],[15,16],[20,32],[10,41],[37,25],[48,14],[56,29],[75,31],[91,23],[28,56]]){
       g+=circle(a,b,9+r(6),r(2)?tree:leaf,.92);
       g+=multi(5,()=>s===0?blossom(a+r(20)-10,b+r(18)-9,.54+r(7)/10):maple(a+r(20)-10,b+r(18)-9,.55+r(7)/10));
     }
   }else if(s===1){
     for(let i=0;i<7;i++){
       const u=i*11,h=73-i*8;
       g+=stroke('M'+u+' -3q-4 10 0 '+h,tree,1.25);
       g+=multi(Math.floor(h/5),j=>group(u-2,1+j*5,.78,j%2?16:-24,path('M0 0Q-9 6-3 14Q3 6 0 0',r(2)?leaf:tree)));
     }
     g+=multi(16,()=>circle(r(71),r(10)-5,r(9)+5,tree));
   }else{
     const twigs='M-8 -5Q10 31 51 31L83 17M16 19L26 48 41 60M28 24L54 6M54 30L77 37M24 46L10 61M69 24L71 10M40 16L38 4M30 53L33 39';
     g+=stroke(twigs,near,2.8)+group(0,-2,1,0,stroke(twigs,'#f4fbff',2));
   }
   side+='<g transform="translate('+(edge?420:0)+' 0) scale('+(edge?-.72:1)+' '+(edge ? .84:1)+')">'+g+'</g>';
   let shrubs='';
   if(s===3){
     for(const [a,b,k] of [[51,163,.69],[13,146,1.1],[32,155,.9]]){
       shrubs+=group(a,b,k,0,multi(3,j=>path('M0 '+(j*8)+'l-'+(9+j*3)+' 15h'+(18+j*6)+'Z',tree)+path('M0 '+(j*8)+'l-'+(7+j*2)+' 10 5-1 2 2 3-2 6 1Z','#edf8ff')));
     }
   }else{
     shrubs+=multi(35,i=>circle(r(77),186-r(12),5+r(11),i%3?tree:leaf));
     if(s===0)shrubs+=multi(22,()=>blossom(r(80),165+r(28),.4+r(7)/10));
     if(s===1)shrubs+=multi(12,()=>group(r(70),174+r(17),1,r(160),path('M0 0Q-13-6 0-17Q7-5 0 0',r(2)?leaf:hill)));
     if(s===2)shrubs+=multi(21,()=>maple(r(80),168+r(22),.5+r(6)/10));
   }
   side+='<g transform="translate('+(edge?420:0)+' 0) scale('+(edge?-1:1)+' 1)">'+shrubs+'</g>';
 }
 if(w!==3&&s!==3)side+=multi(s===0?14:8,()=>s===2?maple(18+r(390),12+r(82),.25+r(3)/10):group(12+r(396),12+r(82),.6+r(5)/10,r(360),path('M0 0Q-5-4 0-8Q5-3 0 0',s===0?'#ffb7d1':leaf)));
 farSide+=multi(92,i=>circle(i*4.7,95-r(3),2+r(4),s===3||w===3?'#edf9ff':r(2)?leaf:tree,.84));
 return {air,side,front,mist,ripples,farSide};
}

// A fixed seed keeps buildings and reflections in place as the light changes.
function landscape(s,t,w,stripe="var(--line)",skyFill="var(--sky)"){
  const phase=["dawn","day","sunset","night"][t];
  const base={
    dawn:['#e4e5ff','#ffdfbd','#c2badb','#a596c2','#817da7','#555883','#c4beda','#656993','#4c5477','#877fa2','#ff987c','#ffe5a8'],
    day:['#dbf4ff','#fff9dd','#b8dce1','#8bc5c3','#62aaa9','#367885','#8cd8e4','#407f85','#176d68','#6cbd89','#ffce56','#dcf7ff'],
    sunset:['#ffe0d7','#ffb367','#e7968c','#c37986','#935e80','#604675','#e98c7f','#704a73','#523859','#ad5b69','#fff5c2','#ffe6a4'],
    night:['#101f43','#6264a5','#4d5892','#3e477c','#2c3d6c','#19294e','#345287','#263966','#142343','#284876','#fff3bf','#ffe697']
  }[phase];
  const colors=palette(base,s,t,w);
  const [sky,haze,far,hill,city,near,river,bank,tree,leaf,orb,light]=colors;
  const lit=t>1||w===2||w===3;
  const night=phase==='night';
  let seed=773;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const many=(n,make)=>Array.from({length:n},(_,i)=>make(i)).join('');
  const gradient=(id,a,b)=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  function blocks(from,to,y,base){
    let s='';
    for(let x=from;x<to;){
      const w=6+Math.floor(rand()*12), h=base+Math.floor(rand()*26);
      s+=`<g transform="translate(${x} ${y-h})"><rect width="${w}" height="${h}" fill="${rand()>.45?city:hill}"/><path d="M0 0h4v${h}H0" fill="${near}" opacity=".24"/>
      <path d="M2 0v-3h${w-5}v3" fill="${city}"/>${many(7,()=>`<rect x="${2+3*Math.floor(rand()*((w-3)/3))}" y="${3+4*Math.floor(rand()*((h-5)/4))}" width="1.8" height="2" fill="${light}" opacity="${lit ? .92 : .34}"/>`)}</g>`;
      x+=w+Math.floor(rand()*4);
    }
    return s;
  }
  const x={dawn:94,day:325,sunset:307,night:338}[phase],y={dawn:58,day:27,sunset:53,night:23}[phase];
  const {air,side,front,mist,ripples,farSide}=decorations(s,t,w,colors,x,y);
  const svg=`<svg viewBox="0 0 420 190" class="city" width="1260" height="570" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <defs>
    ${gradient('air',skyFill||sky,haze)}${gradient('water',river,bank)}${gradient('metal',night?'#bcc7e3':'#ffffff',t>=2?'#b9b8ce':'#d8ebee')}
    <radialGradient id="halo"><stop stop-color="${orb}" stop-opacity=".64"/><stop offset="1" stop-color="${orb}" stop-opacity="0"/></radialGradient>
    <pattern id="truss" width="42" height="17" patternUnits="userSpaceOnUse" y="144"><path d="M0 0l21 17L42 0M21 0v17" fill="none" stroke="${near}" stroke-width="3"/></pattern>
    <g id="coach">
      <rect y="3" width="102" height="32" rx="3" fill="url(#metal)"/>
      <path d="M12 3V0h20l5 3m26 0 5-3h20v3" fill="#8da6b6"/>
      <path d="M0 29h102" stroke="${stripe}" stroke-width="5"/>
      ${[9,74].map(t=>`<path d="M${t} 34V8h18v26m-9 0V8" stroke="#8ba2b4" stroke-width=".8" fill="none"/>`).join('')}
      <g fill="${lit?'#ffe7a6':'#22435a'}">${[[0,6],[11,6],[19,6],[31,18],[53,17],[76,6],[84,6],[95,7]].map(([a,b])=>`<rect x="${a}" y="10" width="${b}" height="12" rx="1.4"/>`).join('')}</g>
      <path fill="white" opacity=".24" d="M39 10h6l-7 12h-6zm24 0h3l-7 12h-3z"/>
      <path d="M3 35h97v3H3zM100 7h5v27h-5" fill="#23354e"/>
    </g>
    </defs>
    <rect width="420" height="105" fill="url(#air)"/>
    ${air}
    <path d="M0 72Q36 44 50 53T108 60Q130 48 161 65T223 54Q248 36 284 66T348 59Q381 39 420 54V108H0" fill="${far}"/>
    <g transform="translate(190 6) scale(1 .89)" fill="${near}">
    <path d="M-3 56l2-31h2l3 31zM-5 25l-2-7H7l-2 7zM-4 17v-4h8v4z"/><path d="M0 15V1" stroke="${near}" stroke-width="1.5"/><circle cy="2" r="1.6" fill="#f65b53"/><path d="M-5 20H5" stroke="${light}" stroke-width="1.6"/></g>
    <path d="M0 86Q53 59 99 71C143 76 154 48 191 49S246 83 301 71T420 67V106H0" fill="${hill}"/>
    ${blocks(-8,122,100,18)}${blocks(119,252,101,6)}${blocks(253,430,100,17)}
    <path d="M348 93q3-47 12-65 7 26 7 65" fill="${near}"/><path d="M360 32l-4 56m6-50 2 48" stroke="${light}" opacity=".5"/>
    <path d="M0 95q27-9 58 0t62-3 70 0 75 0 79 0 76 0v17H0" fill="${bank}"/>
    ${farSide}${mist}
    <rect y="98" width="420" height="92" fill="url(#water)"/>
    <g stroke-linecap="round">${many(104,()=>`<path d="M${Math.floor(rand()*418)} ${98+Math.floor(rand()*92)}h${3+Math.floor(rand()*25)}" stroke="${rand()>.38?haze:near}" stroke-width="${rand()+.6}" opacity=".45"/>`)}
    ${many(w===0?25:0,i=>`<path d="M${x-19+rand()*26} ${99+i*3.7}h${6+rand()*19}" stroke="${orb}" opacity=".68" stroke-width="2"/>`)}</g>
    ${ripples}
    <g fill="${near}"><path d="M0 137h420v7H0zm0 23h420v3H0z"/><rect y="144" width="420" height="17" fill="url(#truss)"/>
    <path d="M65 162h44l-11 9v19H76v-19zm218 0h44l-11 9v19h-22v-19z"/></g>
    <path d="M0 142h420M77 166h20m197 0h20" stroke="${hill}" stroke-width="2"/>
    <g class="metro-train" transform="translate(-5 99)"><use href="#coach"/><use href="#coach" x="104"/><use href="#coach" x="208"/>
    <path d="M308 3h22q10 0 15 10l7 14q4 9-6 9h-38z" fill="${stripe}"/>
    <path d="M321 8h13q5 0 8 6l5 10h-26z" fill="#19324b"/><path d="M324 10h8l-6 11h-2z" fill="#4e7388"/>
    <path d="M318 30h8m14 0h8" stroke="#fffbd3" stroke-width="3" stroke-linecap="round"/></g>
    ${side}${front}
  </svg>`;
  return {sky,svg};
}
return landscape;
})();

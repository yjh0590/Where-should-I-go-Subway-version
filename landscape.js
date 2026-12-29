// A fixed seed keeps buildings and reflections in place as the light changes.
function landscape(phase){
  const [sky,haze,far,hill,city,near,river,bank,tree,leaf,orb,light] = {
    dawn:['#e4e5ff','#ffdfbd','#c2badb','#a596c2','#817da7','#555883','#c4beda','#656993','#4c5477','#877fa2','#ff987c','#ffe5a8'],
    day:['#dbf4ff','#fff9dd','#b8dce1','#8bc5c3','#62aaa9','#367885','#8cd8e4','#407f85','#176d68','#6cbd89','#ffce56','#dcf7ff'],
    sunset:['#ffe0d7','#ffb367','#e7968c','#c37986','#935e80','#604675','#e98c7f','#704a73','#523859','#ad5b69','#fff5c2','#ffe6a4'],
    night:['#101f43','#6264a5','#4d5892','#3e477c','#2c3d6c','#19294e','#345287','#263966','#142343','#284876','#fff3bf','#ffe697']
  }[phase];
  const night=phase==='night',late=night||phase==='sunset';
  let seed=773;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const many=(n,make)=>Array.from({length:n},(_,i)=>make(i)).join('');
  const gradient=(id,a,b)=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  function blocks(from,to,y,base){
    let s='';
    for(let x=from;x<to;){
      const w=6+Math.floor(rand()*12), h=base+Math.floor(rand()*26);
      s+=`<g transform="translate(${x} ${y-h})"><rect width="${w}" height="${h}" fill="${rand()>.45?city:hill}"/><path d="M0 0h4v${h}H0" fill="${near}" opacity=".24"/>
      <path d="M2 0v-3h${w-5}v3" fill="${city}"/>${many(7,()=>`<rect x="${2+3*Math.floor(rand()*((w-3)/3))}" y="${3+4*Math.floor(rand()*((h-5)/4))}" width="1.8" height="2" fill="${light}" opacity="${late ? .92 : .34}"/>`)}</g>`;
      x+=w+Math.floor(rand()*4);
    }
    return s;
  }
  const x={dawn:94,day:325,sunset:307,night:338}[phase],y={dawn:58,day:27,sunset:53,night:23}[phase];
  const svg=`<svg viewBox="0 0 420 190" class="city" style="overflow:visible" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <defs>
    ${gradient('air','var(--sky)',haze)}${gradient('water',river,bank)}${gradient('metal',night?'#bcc7e3':'#ffffff',late?'#b9b8ce':'#d8ebee')}
    <radialGradient id="halo"><stop stop-color="${orb}" stop-opacity=".64"/><stop offset="1" stop-color="${orb}" stop-opacity="0"/></radialGradient>
    <pattern id="truss" width="42" height="17" patternUnits="userSpaceOnUse" y="144"><path d="M0 0l21 17L42 0M21 0v17" fill="none" stroke="${near}" stroke-width="3"/></pattern>
    <g id="coach">
      <rect y="3" width="102" height="32" rx="3" fill="url(#metal)"/>
      <path d="M12 3V0h20l5 3m26 0 5-3h20v3" fill="#8da6b6"/>
      <path d="M0 29h102" stroke="var(--line)" stroke-width="5"/>
      ${[9,74].map(t=>`<path d="M${t} 34V8h18v26m-9 0V8" stroke="#8ba2b4" stroke-width=".8" fill="none"/>`).join('')}
      <g fill="${late?'#ffe7a6':'#22435a'}">${[[0,6],[11,6],[19,6],[31,18],[53,17],[76,6],[84,6],[95,7]].map(([a,b])=>`<rect x="${a}" y="10" width="${b}" height="12" rx="1.4"/>`).join('')}</g>
      <path fill="white" opacity=".24" d="M39 10h6l-7 12h-6zm24 0h3l-7 12h-3z"/>
      <path d="M3 35h97v3H3zM100 7h5v27h-5" fill="#23354e"/>
    </g>
    </defs>
    <rect width="420" height="105" fill="url(#air)"/>
    <circle cx="${x}" cy="${y}" r="46" fill="url(#halo)" opacity=".35"/>
    ${night?`<path fill="${orb}" d="M342 6a18 18 0 1 0 14 27A19 19 0 0 1 342 6"/>${many(40,()=>`<circle cx="${rand()*420}" cy="${rand()*55}" r="${rand()+.28}" fill="#fff"/>`)}<path d="M75 10l2 6 6 2-6 2-2 6-2-6-6-2 6-2zm193 15 1 4 4 1-4 1-1 4-1-4-4-1 4-1z" fill="#fff4bb"/>`:`<circle cx="${x}" cy="${y}" r="${late?32:21}" fill="${orb}"/>
    <g fill="white" opacity=".8"><path d="M-20 39q12-14 28-9 19-25 38-5 15-5 28 9h27q5 0 5 5zM225 26q7-8 18-8 16-20 34 0 15-1 21 8zM344 48q9-10 23-9 19-24 40-4 10-3 23 4v9z"/>
    <path d="M19 45h39m187-14h21" stroke="white" stroke-width="2" stroke-linecap="round"/></g>
    <path d="M111 22q6-1 10 5 2-6 9-7m6 16q4-1 7 3 2-4 6-5" stroke="${near}" stroke-width="1.8" stroke-linecap="round" fill="none"/>`}
    <path d="M0 72Q36 44 50 53T108 60Q130 48 161 65T223 54Q248 36 284 66T348 59Q381 39 420 54V108H0" fill="${far}"/>
    <g transform="translate(190 6) scale(1 .89)" fill="${near}">
    <path d="M-3 56l2-31h2l3 31zM-5 25l-2-7H7l-2 7zM-4 17v-4h8v4z"/><path d="M0 15V1" stroke="${near}" stroke-width="1.5"/><circle cy="2" r="1.6" fill="#f65b53"/><path d="M-5 20H5" stroke="${light}" stroke-width="1.6"/></g>
    <path d="M0 86Q53 59 99 71C143 76 154 48 191 49S246 83 301 71T420 67V106H0" fill="${hill}"/>
    ${blocks(-8,122,100,18)}${blocks(119,252,101,6)}${blocks(253,430,100,17)}
    <path d="M348 93q3-47 12-65 7 26 7 65" fill="${near}"/><path d="M360 32l-4 56m6-50 2 48" stroke="${light}" opacity=".5"/>
    <path d="M0 95q27-9 58 0t62-3 70 0 75 0 79 0 76 0v17H0" fill="${bank}"/>
    <rect y="98" width="420" height="92" fill="url(#water)"/>
    <g stroke-linecap="round">${many(104,()=>`<path d="M${Math.floor(rand()*418)} ${98+Math.floor(rand()*92)}h${3+Math.floor(rand()*25)}" stroke="${rand()>.38?haze:near}" stroke-width="${rand()+.6}" opacity=".45"/>`)}
    ${many(25,i=>`<path d="M${x-19+rand()*26} ${99+i*3.7}h${6+rand()*19}" stroke="${orb}" opacity=".68" stroke-width="2"/>`)}</g>
    <g fill="${near}"><path d="M0 137h420v7H0zm0 23h420v3H0z"/><rect y="144" width="420" height="17" fill="url(#truss)"/>
    <path d="M65 162h44l-11 9v19H76v-19zm218 0h44l-11 9v19h-22v-19z"/></g>
    <path d="M0 142h420M77 166h20m197 0h20" stroke="${hill}" stroke-width="2"/>
    <g transform="translate(-5 99)"><use href="#coach"/><use href="#coach" x="104"/><use href="#coach" x="208"/>
    <path d="M308 3h22q10 0 15 10l7 14q4 9-6 9h-38z" fill="var(--line)"/>
    <path d="M321 8h13q5 0 8 6l5 10h-26z" fill="#19324b"/><path d="M324 10h8l-6 11h-2z" fill="#4e7388"/>
    <path d="M318 30h8m14 0h8" stroke="#fffbd3" stroke-width="3" stroke-linecap="round"/></g>
    ${[0,420].map((a,i)=>`<g transform="translate(${a} 190) scale(${i?-1:1} 1)">${many(23,j=>`<circle cx="${rand()*53}" cy="${-rand()*17}" r="${rand()*13+4}" fill="${j<10?leaf:tree}"/>`)}<path d="M0-38q26 0 35 39H0" fill="${tree}"/></g>`).join('')}
  </svg>`;
  return {sky,svg};
}

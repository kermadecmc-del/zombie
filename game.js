(() => {
  const canvas = document.querySelector('#game'), ctx = canvas.getContext('2d');
  const music = new Audio('./King of Crud.mp3'); music.loop = true; music.volume = 0.35;
  const $ = s => document.querySelector(s);
  const ui = {level:$('#level'),floor:$('#floor'),coins:$('#coins'),lives:$('#lives'),ammo:$('#ammo'),objective:$('#objective'),stairGuide:$('#stairGuide'),overlay:$('#overlay'),title:$('#overlayTitle'),text:$('#overlayText'),start:$('#startBtn'),shop:$('#shop'),best:$('#best'),toast:$('#toast'),flash:$('#hitFlash'),sound:$('#soundBtn'),localPlace:$('#localPlace'),localWeather:$('#localWeather'),localTime:$('#localTime'),viewBtn:$('#viewBtn'),sideView:$('#sideView')};
  let currentWeather=0,currentTemperature=null;
  ui.stage=document.querySelector('.stage-wrap');
  const timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  function updateLocalTime(){ui.localTime.textContent=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',timeZone}).format(new Date());}
  updateLocalTime();setInterval(updateLocalTime,15000);
  function getLocalContext(){
    if(!navigator.geolocation){ui.localPlace.textContent=`Local time · ${timeZone.replaceAll('_',' ')}`;ui.localWeather.textContent='Location unavailable';return;}
    navigator.geolocation.getCurrentPosition(async ({coords})=>{
      const {latitude,longitude}=coords;
      try{const r=await fetch(`https://geocoding-api.open-meteo.com/v1/reverse?latitude=${latitude}&longitude=${longitude}&language=en&format=json`);if(!r.ok)throw Error();const d=await r.json(),p=d.results?.[0];ui.localPlace.textContent=p?[p.name,p.admin1,p.country].filter((v,i,a)=>v&&a.indexOf(v)===i).join(', '):`Near ${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`;}
      catch{ui.localPlace.textContent=`Near ${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`;}
      try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&temperature_unit=celsius`);if(!r.ok)throw Error();const d=await r.json(),codes={0:'Clear sky',1:'Mostly clear',2:'Partly cloudy',3:'Overcast',45:'Foggy',48:'Foggy',51:'Light drizzle',53:'Drizzle',55:'Heavy drizzle',61:'Light rain',63:'Rain',65:'Heavy rain',71:'Light snow',73:'Snow',75:'Heavy snow',80:'Rain showers',81:'Rain showers',82:'Heavy showers',95:'Thunderstorm',96:'Thunderstorm',99:'Thunderstorm'};const c=d.current;currentWeather=c.weather_code;currentTemperature=c.temperature_2m;ui.localWeather.textContent=`${codes[c.weather_code]||'Current weather'} · ${Math.round(c.temperature_2m)}°C`;}
      catch{ui.localWeather.textContent='Weather unavailable';}
    },()=>{ui.localPlace.textContent=`Local time · ${timeZone.replaceAll('_',' ')}`;ui.localWeather.textContent='Allow location for local weather';},{timeout:10000,maximumAge:600000});
  }
  getLocalContext();
  // A damaged or unavailable browser save must not stop the game from starting.
  let saved={};
  try{const value=JSON.parse(localStorage.getItem('dead-end-save')||'{}');if(value&&typeof value==='object'&&!Array.isArray(value))saved=value;}catch{}
  const state = {level:saved.level||1,best:saved.best||1,coins:saved.coins||0,damage:saved.damage||1,rate:saved.rate||1,lives:3,ammo:12,maxAmmo:12,reloading:false,active:false,angle:0,last:0,shotAt:0,invulnerable:0,kills:0,zombies:[],keys:{},sound:true,floor:0,stairReady:true,jump:0,jumpCooldown:0,sideView:false,weatherTime:0};
  const buildings=[[
    {name:'GROUND FLOOR',map:['############','#..........#','#..#.......#','#..........#','#......#...#','#..........#','#...#......#','#..........#','#.......#..#','#..........#','#..........#','############'],tint:[164,153,76]},
    {name:'UPPER FLOOR',map:['############','#..........#','#..#.......#','#..........#','#...#......#','#..........#','#......#...#','#..........#','#..#.......#','#..........#','#..........#','############'],tint:[158,150,82]},
    {name:'ATTIC',map:['############','#..........#','#......#...#','#..........#','#..#.......#','#..........#','#.......#..#','#..........#','#....#.....#','#..........#','#..........#','############'],tint:[169,154,79]}
  ],[
    {name:'SUBWAY PLATFORM',map:['############','#..........#','#.##.......#','#..........#','#.......##.#','#..........#','#.#........#','#..........#','#....##....#','#..........#','#..........#','############'],tint:[164,153,76]},
    {name:'TICKET HALL',map:['############','#..........#','#....#.....#','#..........#','#.##.......#','#..........#','#......#...#','#..........#','#...#......#','#..........#','#..........#','############'],tint:[158,150,82]},
    {name:'SERVICE TUNNEL',map:['############','#..........#','#...#......#','#..........#','#......#...#','#..........#','#..#.......#','#..........#','#.......#..#','#..........#','#..........#','############'],tint:[169,154,79]}
  ]];
  let floors=buildings[0];
  const stairwell={x:5.5,y:5.5};
  const chests=[{x:8.45,y:2.55,torch:true,opened:false},{x:3.55,y:5.45,torch:true,opened:false},{x:9.5,y:8.5,torch:false,opened:false}];
  const torches=[{x:5.5,y:1.12},{x:10.86,y:5.5},{x:1.12,y:7.5},{x:6.5,y:10.86}];
  const player={x:2.5,y:2.5};
  function save(){try{localStorage.setItem('dead-end-save',JSON.stringify({level:state.level,best:state.best,coins:state.coins,damage:state.damage,rate:state.rate}));}catch{}}
  function updateHud(){ui.level.textContent=state.level;ui.floor.textContent=`${state.floor+1} / ${floors.length}`;ui.coins.textContent=state.coins;ui.lives.textContent=state.lives;ui.ammo.textContent=state.reloading?'RELOADING…':`${state.ammo} / ${state.maxAmmo}`;const remaining=state.zombies.filter(z=>z.hp>0).length,onFloor=state.zombies.filter(z=>z.hp>0&&z.floor===state.floor).length,nearChest=state.active&&chests.some(c=>!c.opened&&Math.hypot(c.x-player.x,c.y-player.y)<1.35),stairDx=stairwell.x-player.x,stairDy=stairwell.y-player.y,distance=Math.hypot(stairDx,stairDy),relative=Math.atan2(stairDy,stairDx)-state.angle,direction=['↑','↗','→','↘','↓','↙','←','↖'][((Math.round(relative/(Math.PI/4))+8)%8)];ui.objective.textContent=nearChest?'E - OPEN WEAPON CACHE':state.active?`${onFloor} HERE · ${remaining} LEFT IN BUILDING`:'CLEAR THE AREA';ui.stairGuide.textContent=state.active&&distance<1.35?(state.floor===floors.length-1?'Q · DOWN STAIRS':'E · UP STAIRS'):`STAIRS ${direction}  ${distance.toFixed(1)}m  ·  E UP / Q DOWN`;ui.best.innerHTML=`BEST LEVEL&nbsp; ${state.best}`;}
  function blocked(f,x,y){const layout=floors[f].map;return y<0||y>=layout.length||x<0||x>=layout[0].length||layout[Math.floor(y)][Math.floor(x)]==='#'||chests.some(c=>!c.opened&&Math.hypot(c.x-x,c.y-y)<.34)||Math.hypot(stairwell.x-x,stairwell.y-y)<.38;}
  function isWall(x,y){return blocked(state.floor,x,y);}
  function lootChest(){const chest=chests.find(c=>!c.opened&&Math.hypot(c.x-player.x,c.y-player.y)<1.35);if(!chest)return false;chest.opened=true;state.damage++;state.rate=Math.min(3,state.rate+1);state.ammo=state.maxAmmo;save();toast('WEAPON CACHE: DAMAGE +1 · FIRE RATE UP');updateHud();return true;}
  function useStairs(direction){if(!state.active||!state.stairReady||Math.hypot(stairwell.x-player.x,stairwell.y-player.y)>1.35)return;const next=state.floor+direction;if(next<0||next>=floors.length)return;state.floor=next;player.x=stairwell.x+1.05;player.y=stairwell.y;state.angle=Math.PI;state.stairReady=false;setTimeout(()=>state.stairReady=true,650);toast(floors[state.floor].name);updateHud();}
  function startWave(){floors=buildings[(state.level-1)%buildings.length];state.active=true;ui.stage.classList.add('playing');chests.forEach(c=>c.opened=false);state.kills=0;state.zombies=[];state.lives=3;state.ammo=state.maxAmmo;state.floor=0;player.x=1.5;player.y=1.5;const count=3+state.level*2;for(let i=0;i<count;i++){const floor=i%floors.length;let x,y,n=0;do{x=1.5+Math.random()*9;y=1.5+Math.random()*9;n++;}while((blocked(floor,x,y)||(floor===0&&Math.hypot(x-player.x,y-player.y)<4))&&n<200);state.zombies.push({x,y,floor,hp:1+Math.floor((state.level-1)/4),speed:.38+Math.random()*.11,hit:0});}ui.overlay.classList.add('hidden');updateHud();requestLock();}
  function requestLock(){if(document.pointerLockElement!==canvas&&canvas.requestPointerLock){try{const request=canvas.requestPointerLock();request?.catch?.(()=>{});}catch{}}}
  function endWave(){state.active=false;ui.stage.classList.remove('playing');state.level++;state.best=Math.max(state.best,state.level);save();updateHud();ui.title.innerHTML='AREA<br><em>SECURED.</em>';ui.text.textContent=`Wave cleared. You picked up ${state.kills*5} coins. Prepare for level ${state.level}.`;showShop();ui.start.innerHTML='NEXT LEVEL <span>→</span>';ui.overlay.classList.remove('hidden');document.exitPointerLock?.();}
  function gameOver(){state.active=false;ui.stage.classList.remove('playing');document.exitPointerLock?.();ui.title.innerHTML='YOU<br><em>FELL.</em>';ui.text.textContent=`You reached level ${state.level} and collected ${state.coins} coins. Spend them on upgrades and try again.`;showShop();ui.start.innerHTML='TRY AGAIN <span>→</span>';ui.overlay.classList.remove('hidden');}
  function showShop(){ui.shop.innerHTML='';ui.shop.classList.remove('hidden');const upgrades=[['damage','DAMAGE',20,()=>state.damage++],['rate','FIRE RATE',25,()=>state.rate=Math.min(3,state.rate+1)]];for(const [key,label,cost,fn] of upgrades){const b=document.createElement('button');b.textContent=`${label} · ${cost}¢`;b.disabled=state.coins<cost||(key==='rate'&&state.rate>=3);b.onclick=()=>{if(state.coins<cost)return;state.coins-=cost;fn();save();updateHud();showShop();toast(`${label} UPGRADED`);};ui.shop.append(b);} }
  function toast(s){ui.toast.textContent=s;ui.toast.classList.add('show');setTimeout(()=>ui.toast.classList.remove('show'),1000);}
  ui.start.onclick=()=>{ui.shop.classList.add('hidden');if(state.sound){music.play().catch(()=>{});}startWave();};
  function move(dx,dy){const nx=player.x+dx,ny=player.y+dy;if(!isWall(nx+Math.sign(dx)*.18,player.y))player.x=nx;if(!isWall(player.x,ny+Math.sign(dy)*.18))player.y=ny;}
  const movementKeys={KeyW:'KeyW',ArrowUp:'KeyW',KeyS:'KeyS',ArrowDown:'KeyS',KeyA:'KeyA',ArrowLeft:'KeyA',KeyD:'KeyD',ArrowRight:'KeyD'};
  document.addEventListener('keydown',e=>{const movement=movementKeys[e.code];if(movement){state.keys[movement]=true;e.preventDefault();}if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();if(e.code==='Space'&&state.active&&!state.jump&&!state.jumpCooldown){state.jump=.52;state.jumpCooldown=.65;}if(e.code==='KeyR')reload();if(e.code==='KeyE'){if(!lootChest())useStairs(1);}if(e.code==='KeyQ')useStairs(-1);if(e.code==='KeyV')toggleSideView();});
  document.addEventListener('keyup',e=>{const movement=movementKeys[e.code];if(movement)state.keys[movement]=false;});
  window.addEventListener('blur',()=>{state.keys={};});
  document.addEventListener('mousemove',e=>{if(!state.active)return;state.angle+=e.movementX*.0025;});
  function toggleSideView(){state.sideView=!state.sideView;ui.sideView.classList.toggle('hidden',!state.sideView);ui.viewBtn.setAttribute('aria-pressed',String(state.sideView));ui.viewBtn.textContent=state.sideView?'FIRST PERSON':'SIDE VIEW';}ui.viewBtn.onclick=toggleSideView;
  canvas.addEventListener('click',()=>{if(state.active){if(document.pointerLockElement!==canvas)requestLock();shoot();}});
  document.addEventListener('pointerlockchange',()=>{});
  function reload(){if(!state.active||state.reloading||state.ammo===state.maxAmmo)return;state.reloading=true;updateHud();setTimeout(()=>{state.ammo=state.maxAmmo;state.reloading=false;updateHud();},850);}
  function shoot(){if(!state.active||state.reloading)return;if(!state.ammo){reload();return;}const now=performance.now();if(now-state.shotAt<330/state.rate)return;state.shotAt=now;state.ammo--;updateHud();if(state.sound){try{const ac=new AudioContext(),o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=90;g.gain.setValueAtTime(.07,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.09);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+.1);}catch{}}
    let target=null,best=Infinity;for(const z of state.zombies){if(z.hp<=0||z.floor!==state.floor)continue;const dx=z.x-player.x,dy=z.y-player.y,d=Math.hypot(dx,dy),a=Math.atan2(dy,dx)-state.angle,da=Math.atan2(Math.sin(a),Math.cos(a));if(Math.abs(da)<.16&&d<best&&d<9){best=d;target=z;}}
    if(target){target.hp-=state.damage;target.hit=.18;if(target.hp<=0){state.coins+=5;state.kills++;save();toast('+5 COINS');if(state.zombies.every(z=>z.hp<=0))setTimeout(endWave,500);}}else{$('#game').style.filter='brightness(1.3)';setTimeout(()=>$('#game').style.filter='',65);}updateHud();
  }
  ui.sound.onclick=()=>{state.sound=!state.sound;ui.sound.textContent=state.sound?'♪':'×';if(state.sound){if(state.active)music.play().catch(()=>{});}else{music.pause();}};
  const FOV=Math.PI/3, W=canvas.width,H=canvas.height;
  const ceilingHeight=Math.floor(H/2),floorHeight=H-ceilingHeight,ceilingPixels=ctx.createImageData(W,ceilingHeight),floorPixels=ctx.createImageData(W,floorHeight),ceilingTileSize=3.2,ceilingFocal=W/(2*Math.tan(FOV/2));
  const ceilingOffsets=Array.from({length:W},(_,x)=>(x/W-.5)*FOV);
  function drawCeiling(){
    const data=ceilingPixels.data,rayX=new Float32Array(W),rayY=new Float32Array(W),ca=Math.cos(state.angle),sa=Math.sin(state.angle);
    for(let x=0;x<W;x++){rayX[x]=ca*Math.cos(ceilingOffsets[x])-sa*Math.sin(ceilingOffsets[x]);rayY[x]=sa*Math.cos(ceilingOffsets[x])+ca*Math.sin(ceilingOffsets[x]);}
    for(let y=0;y<ceilingHeight;y++){
      const depth=Math.min(22,ceilingFocal/(ceilingHeight-y)),rowOffset=y*W*4;
      for(let x=0;x<W;x++){
        const wx=player.x+rayX[x]*depth,wy=player.y+rayY[x]*depth,tx=Math.floor(wx/ceilingTileSize),ty=Math.floor(wy/ceilingTileSize),lx=wx-tx*ceilingTileSize,ly=wy-ty*ceilingTileSize;
        const edge=Math.min(lx,ly,ceilingTileSize-lx,ceilingTileSize-ly),variation=((tx*17+ty*31)%7+7)%7,shade=variation*2-(edge<.055?27:0),px=(tx*13+ty*7)%5===0,light=px&&Math.abs(lx-ceilingTileSize/2)<.55&&Math.abs(ly-ceilingTileSize/2)<.38;
        const i=rowOffset+x*4;if(light){data[i]=255;data[i+1]=251;data[i+2]=218;}else{const edgeShade=px&&Math.abs(lx-ceilingTileSize/2)<.64&&Math.abs(ly-ceilingTileSize/2)<.47?-36:0;data[i]=Math.max(0,104+shade+edgeShade);data[i+1]=Math.max(0,96+shade+edgeShade);data[i+2]=Math.max(0,55+shade+edgeShade);}data[i+3]=255;
      }
    }
    ctx.putImageData(ceilingPixels,0,0);
  }
  function drawWorldFloor(){
    const data=floorPixels.data,rayX=new Float32Array(W),rayY=new Float32Array(W),ca=Math.cos(state.angle),sa=Math.sin(state.angle);
    for(let x=0;x<W;x++){rayX[x]=ca*Math.cos(ceilingOffsets[x])-sa*Math.sin(ceilingOffsets[x]);rayY[x]=sa*Math.cos(ceilingOffsets[x])+ca*Math.sin(ceilingOffsets[x]);}
    for(let y=0;y<floorHeight;y++){
      const depth=Math.min(22,ceilingFocal/(y+1)),rowOffset=y*W*4;
      for(let x=0;x<W;x++){
        const wx=player.x+rayX[x]*depth,wy=player.y+rayY[x]*depth,gx=Math.floor(wx*18),gy=Math.floor(wy*18),noise=(((gx*17+gy*31)%5+5)%5-2)*2,lightY=depth/22,shade=-lightY*24+noise,i=rowOffset+x*4;
        data[i]=Math.max(0,133+shade);data[i+1]=Math.max(0,122+shade);data[i+2]=Math.max(0,67+shade*.75);data[i+3]=255;
      }
    }
    ctx.putImageData(floorPixels,0,ceilingHeight);
  }
  function drawVoxelCube(cx,top,width,height,depth,front,side,topColor){
    const dx=depth*.58,dy=depth*.28,left=cx-width/2,right=cx+width/2;
    ctx.fillStyle=topColor;ctx.beginPath();ctx.moveTo(left,top+dy);ctx.lineTo(left+dx,top);ctx.lineTo(right+dx,top);ctx.lineTo(right,top+dy);ctx.closePath();ctx.fill();
    ctx.fillStyle=front;ctx.fillRect(left,top+dy,width,height);
    ctx.fillStyle=side;ctx.beginPath();ctx.moveTo(right,top+dy);ctx.lineTo(right+dx,top);ctx.lineTo(right+dx,top+height);ctx.lineTo(right,top+height);ctx.closePath();ctx.fill();
  }
  function drawSideView(){if(!state.sideView)return;const c=ui.sideView, g=c.getContext('2d'),w=c.width,h=c.height;g.clearRect(0,0,w,h);const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#263743');bg.addColorStop(1,'#131a1b');g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle='rgba(205,224,225,.12)';for(let i=0;i<6;i++)g.fillRect(i*52+8,20,25,54);g.fillStyle='#4a4334';g.fillRect(0,112,w,38);g.fillStyle='#94805b';g.fillRect(0,110,w,3);g.fillStyle='#d5f36a';g.beginPath();g.ellipse(54,75,12,13,0,0,Math.PI*2);g.fill();g.fillStyle='#52664d';g.fillRect(44,88,20,21);g.fillStyle='#25251f';g.fillRect(45,106,8,12);g.fillRect(56,106,8,12);g.fillStyle='#c0aa77';g.fillRect(60,91,19,5);g.fillStyle='#151a18';g.fillRect(76,90,11,3);let n=0;for(const z of state.zombies){if(z.hp<=0||z.floor!==state.floor)continue;const forward=(z.x-player.x)*Math.cos(state.angle)+(z.y-player.y)*Math.sin(state.angle);if(forward<0)continue;const x=Math.max(100,Math.min(w-20,96+forward*24));g.fillStyle=z.hit?'#f08378':'#c9434a';g.fillRect(x-7,79,14,17);g.fillRect(x-6,68,12,13);g.fillStyle='#ed7777';g.fillRect(x-9,69,4,10);g.fillRect(x+5,69,4,10);g.fillStyle='#f39a91';g.fillRect(x+6,71,2,6);g.fillStyle='#a82e39';g.fillRect(x-6,95,4,10);g.fillRect(x+2,95,4,10);g.fillStyle='#f4d9d2';g.fillRect(x-6,104,4,2);g.fillRect(x+2,104,4,2);g.fillStyle='#879e2d';g.fillRect(x-6,66,12,3);g.fillStyle='#a8bd3d';g.fillRect(x-4,63,4,4);g.fillRect(x+1,62,4,5);g.fillStyle='#17191a';g.fillRect(x-4,72,2,2);g.fillStyle='#fff5e9';g.fillRect(x-4,72,1,1);g.fillStyle='#ed706f';g.fillRect(x-1,76,5,8);g.fillStyle='#f58a82';g.fillRect(x,78,5,3);g.fillRect(x+2,82,5,3);g.fillStyle='#b8323d';g.fillRect(x+6,84,2,2);n++;}g.fillStyle='#d5f36a';g.font='10px monospace';g.fillText(`SIDE CAMERA - FLOOR ${state.floor+1}`,10,14);}  function render(){
    const sky=ctx.createLinearGradient(0,0,0,H/2);sky.addColorStop(0,'#5d5839');sky.addColorStop(.62,'#777047');sky.addColorStop(1,'#928653');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H/2);drawCeiling();
    drawWorldFloor();
    const depth=new Float32Array(W);
    for(let x=0;x<W;x+=1){const ray=state.angle+(x/W-.5)*FOV,rx=Math.cos(ray),ry=Math.sin(ray);let d=0,hitX=0,hitY=0;while(d<16){d+=.035;hitX=player.x+rx*d;hitY=player.y+ry*d;if(isWall(hitX,hitY))break;}d*=Math.cos(ray-state.angle);depth[x]=depth[x+1]=d;const h=Math.min(H,H/d*.72),top=(H-h)/2;
      let light=.66;for(const t of torches){const td=Math.hypot(hitX-t.x,hitY-t.y);light=Math.max(light,.9*Math.exp(-td*.7));}for(const c of chests)if(c.torch){const td=Math.hypot(hitX-c.x,hitY-c.y);light=Math.max(light,.75*Math.exp(-td*.95));}
      const tile=floors[state.floor].map[Math.floor(hitY)]?.[Math.floor(hitX)]||'#',variation=((Math.floor(hitX*5)+Math.floor(hitY*7))%3)*3,tint=floors[state.floor].tint;const red=Math.min(255,Math.floor((tile==='#'?tint[0]:tint[0]*.72)*light*1.28+variation)),green=Math.min(255,Math.floor((tile==='#'?tint[1]:tint[1]*.82)*light*1.28+variation)),blue=Math.min(255,Math.floor((tile==='#'?tint[2]:tint[2]*.68)*light*1.28+variation));ctx.fillStyle=`rgb(${red},${green},${blue})`;ctx.fillRect(x,top,1,h);
      // Dark ceiling trim and soft contact shadow emphasize wall height.
      ctx.fillStyle='rgba(35,31,17,.42)';ctx.fillRect(x,top,1,Math.max(1,h*.035));
      ctx.fillStyle=`rgba(24,22,14,${Math.min(.24,.06+d*.012)})`;ctx.fillRect(x,top,1,h);
    }
    const objects=[{kind:'stairs',obj:stairwell,x:stairwell.x,y:stairwell.y},...chests.map(c=>({kind:'chest',obj:c,x:c.x,y:c.y})),...torches.map(t=>({kind:'torch',obj:t,x:t.x,y:t.y})),...state.zombies.filter(z=>z.hp>0&&z.floor===state.floor).map(z=>({kind:'zombie',obj:z,x:z.x,y:z.y}))].map(o=>({...o,d:Math.hypot(o.x-player.x,o.y-player.y),a:Math.atan2(o.y-player.y,o.x-player.x)-state.angle})).sort((a,b)=>b.d-a.d);
    for(const s of objects){const a=Math.atan2(Math.sin(s.a),Math.cos(s.a));if(Math.abs(a)>FOV*.72||s.d<.15)continue;const sx=(.5+a/FOV)*W,col=Math.max(0,Math.min(W-1,Math.floor(sx)));const surfaceDepth=s.kind==='chest'?depth[col]+.48:depth[col];if(s.d>surfaceDepth)continue;
      if(s.kind==='stairs'){
        const sc=H/s.d,w=sc*.58,h=sc*.5,base=H/2+sc*.24;
        const glow=ctx.createRadialGradient(sx,base,1,sx,base,Math.max(12,w));glow.addColorStop(0,'rgba(213,243,106,.5)');glow.addColorStop(1,'rgba(213,243,106,0)');ctx.fillStyle=glow;ctx.fillRect(sx-w,base-h,w*2,h*1.2);
        ctx.fillStyle='rgba(5,7,6,.72)';ctx.beginPath();ctx.ellipse(sx,base,w*.75,h*.23,0,0,Math.PI*2);ctx.fill();
        for(let step=0;step<6;step++){const sw=w*(.82-step*.09),sh=h*.105,y=base-h*.49+step*sh*.78;ctx.fillStyle=step%2?'#697543':'#d5f36a';ctx.beginPath();ctx.moveTo(sx-sw/2,y);ctx.lineTo(sx+sw/2,y);ctx.lineTo(sx+sw/2,y+sh);ctx.lineTo(sx-sw/2,y+sh);ctx.closePath();ctx.fill();ctx.strokeStyle='#f1ffd0';ctx.lineWidth=Math.max(1,sc*.009);ctx.beginPath();ctx.moveTo(sx-sw/2,y+sh);ctx.lineTo(sx+sw/2,y+sh);ctx.stroke();}
        ctx.fillStyle='#f1ffd0';ctx.font=`bold ${Math.max(10,sc*.075)}px monospace`;ctx.textAlign='center';ctx.fillText(state.floor===floors.length-1?'↓':'↑',sx,base-h*.63);continue;
      }
      if(s.kind==='torch'){
        const sc=H/s.d,base=H/2+sc*.22,flame=18*sc/5;
        const glow=ctx.createRadialGradient(sx,base-flame*.6,1,sx,base-flame*.4,flame*2.2);glow.addColorStop(0,'rgba(255,166,57,.42)');glow.addColorStop(1,'rgba(255,115,24,0)');ctx.fillStyle=glow;ctx.fillRect(sx-flame*2.2,base-flame*2.6,flame*4.4,flame*4.4);
        ctx.fillStyle='#21180f';ctx.fillRect(sx-3*sc/5,base-flame*.1,6*sc/5,flame*.55);ctx.fillStyle='#88512a';ctx.fillRect(sx-2*sc/5,base-flame*.35,4*sc/5,flame*.32);
        ctx.fillStyle='#ff8c2c';ctx.beginPath();ctx.moveTo(sx,base-flame*1.55);ctx.quadraticCurveTo(sx+flame*.8,base-flame*.7,sx,base-flame*.25);ctx.quadraticCurveTo(sx-flame*.65,base-flame*.8,sx,base-flame*1.55);ctx.fill();ctx.fillStyle='#ffe79b';ctx.beginPath();ctx.ellipse(sx,base-flame*.68,flame*.19,flame*.44,0,0,Math.PI*2);ctx.fill();continue;
      }
      if(s.kind==='chest'){
        const sc=H/s.d,w=sc*.36,h=sc*.25,base=H/2+sc*.28;
        if(s.obj.torch){const glow=ctx.createRadialGradient(sx,base-h,1,sx,base-h,sc*.7);glow.addColorStop(0,'rgba(255,149,45,.32)');glow.addColorStop(1,'rgba(255,135,38,0)');ctx.fillStyle=glow;ctx.fillRect(sx-sc*.7,base-sc*.8,sc*1.4,sc*1.2);}
        ctx.fillStyle='#160f0b';ctx.fillRect(sx-w*.56,base-h*.72,w*1.12,h*.85);ctx.fillStyle='#57361e';ctx.fillRect(sx-w*.5,base-h*.65,w,h*.72);ctx.fillStyle='#79502b';ctx.fillRect(sx-w*.5,base-h*.65,w,h*.18);ctx.fillStyle='#2b2117';ctx.fillRect(sx-w*.05,base-h*.55,w*.1,h*.6);
        ctx.fillStyle='#b18a4b';for(const edge of [-.46,.38])ctx.fillRect(sx+w*edge,base-h*.67,w*.08,h*.76);ctx.fillStyle='#cfaa5d';ctx.fillRect(sx-w*.065,base-h*.4,w*.13,h*.13);ctx.fillStyle='#e3c677';ctx.fillRect(sx-w*.02,base-h*.37,w*.04,h*.07);if(s.obj.opened){ctx.strokeStyle='#a77b40';ctx.lineWidth=Math.max(2,sc*.025);ctx.beginPath();ctx.moveTo(sx-w*.43,base-h*.66);ctx.lineTo(sx-w*.34,base-h*1.05);ctx.lineTo(sx+w*.42,base-h*1.05);ctx.lineTo(sx+w*.5,base-h*.66);ctx.stroke();ctx.fillStyle='#c4a15f';ctx.fillRect(sx-w*.18,base-h*.84,w*.40,h*.055);ctx.fillStyle='#d6d0b8';ctx.fillRect(sx+w*.13,base-h*.852,w*.19,h*.03);ctx.fillStyle='#4c5d50';ctx.fillRect(sx-w*.08,base-h*.9,w*.14,h*.12);ctx.fillStyle='#7a6040';ctx.fillRect(sx-w*.16,base-h*.83,w*.08,h*.13);}
        if(s.obj.torch){const flameY=base-h*1.05,flame=flameY?Math.max(5,sc*.055):5;ctx.fillStyle='#6c4526';ctx.fillRect(sx-w*.09,flameY-flame*.45,w*.18,flame*.7);ctx.fillStyle='#ff8429';ctx.beginPath();ctx.moveTo(sx,flameY-flame*1.9);ctx.quadraticCurveTo(sx+flame*.85,flameY-flame*.7,sx,flameY);ctx.quadraticCurveTo(sx-flame*.7,flameY-flame*.6,sx,flameY-flame*1.9);ctx.fill();ctx.fillStyle='#ffe08a';ctx.fillRect(sx-flame*.14,flameY-flame*.9,flame*.28,flame*.7);}
        continue;
      }
      const z=s.obj,scale=H/s.d*.43,sy=H/2+scale*.54,w=scale*.78,h=scale*1.38;
      ctx.save();ctx.translate(sx,sy);ctx.scale(z.hit?1.08:1,1);
      const hide=z.hit?'#f08378':'#c9434a',mid=z.hit?'#ff9b8c':'#e45a5e',light='#f27b76',dark='#a82e39';
      // Short square legs and chunky hooves.
      drawVoxelCube(-w*.2,-h*.34,w*.22,h*.29,w*.1,mid,dark,light);drawVoxelCube(w*.23,-h*.34,w*.22,h*.29,w*.1,mid,dark,light);
      ctx.fillStyle='#f4d9d2';ctx.fillRect(-w*.35,-h*.08,w*.23,h*.075);ctx.fillRect(w*.12,-h*.08,w*.23,h*.075);
      // Squared strawberry body with a shaded side face.
      drawVoxelCube(0,-h*.71,w*.84,h*.43,w*.2,hide,dark,light);
      // Elephant ears frame the blocky head.
      drawVoxelCube(-w*.45,-h*.99,w*.27,h*.37,w*.09,'#ed7777','#b83b45','#f39a91');drawVoxelCube(w*.45,-h*.99,w*.27,h*.37,w*.09,'#ed7777','#b83b45','#f39a91');ctx.fillStyle='#f39a91';ctx.fillRect(w*.39,-h*.94,w*.11,h*.24);
      // Block head under its leafy crown.
      drawVoxelCube(0,-h*.99,w*.94,h*.38,w*.2,mid,dark,light);ctx.fillStyle=light;ctx.fillRect(-w*.4,-h*.92,w*.72,h*.045);
      // Small square eyes and a long, segmented elephant trunk.
      const eye=Math.max(2,w*.085);ctx.fillStyle='#17191a';ctx.fillRect(-w*.27,-h*.88,eye,eye);ctx.fillRect(w*.17,-h*.88,eye,eye);ctx.fillStyle='#fff5e9';ctx.fillRect(-w*.25,-h*.865,eye*.35,eye*.35);ctx.fillRect(w*.19,-h*.865,eye*.35,eye*.35);
      drawVoxelCube(w*.05,-h*.78,w*.2,h*.34,w*.11,'#ed706f','#b8323d','#f58a82');drawVoxelCube(w*.15,-h*.50,w*.19,h*.09,w*.1,'#ed706f','#b8323d','#f58a82');drawVoxelCube(w*.23,-h*.43,w*.17,h*.09,w*.09,'#ed706f','#b8323d','#f58a82');
      // Mossy green patches grow across the top of the head.
      ctx.fillStyle='#879e2d';ctx.fillRect(-w*.38,-h*1.11,w*.76,h*.085);ctx.fillStyle='#a8bd3d';ctx.fillRect(-w*.3,-h*1.16,w*.22,h*.11);ctx.fillRect(-w*.02,-h*1.19,w*.25,h*.13);ctx.fillRect(w*.24,-h*1.14,w*.18,h*.09);ctx.fillStyle='#c2d44b';ctx.fillRect(-w*.26,-h*1.16,w*.13,h*.035);ctx.fillRect(w*.025,-h*1.19,w*.14,h*.04);ctx.fillRect(w*.27,-h*1.14,w*.1,h*.03);
      // A few square flecks give the red hide a low-resolution, voxel texture.
      ctx.fillStyle='#ffd994';for(let row=0;row<5;row++)for(let col=0;col<6;col++){if((row*7+col*3)%4===0)ctx.fillRect(-w*.36+col*w*.12,-h*.65+row*h*.065,Math.max(1,w*.035),Math.max(1,h*.022));}
      ctx.fillStyle='#ffd994';for(let row=0;row<3;row++)for(let col=0;col<5;col++){if((row*3+col*2)%3===0)ctx.fillRect(-w*.34+col*w*.13,-h*.94+row*h*.075,Math.max(1,w*.03),Math.max(1,h*.02));}
      if(z.hp>1){ctx.fillStyle='#201819';ctx.fillRect(-w*.36,-h*1.23,w*.72,Math.max(2,scale*.045));ctx.fillStyle='#b9cc48';ctx.fillRect(-w*.36,-h*1.23,w*.72*(z.hp/(1+Math.floor((state.level-1)/4))),Math.max(2,scale*.045));}ctx.restore();z.hit=Math.max(0,z.hit-.04);
    }
    // First-person weapon and a low, dark vignette.
    const jumpLift=state.jump>0?Math.sin((.52-state.jump)/.52*Math.PI)*34:0;ctx.fillStyle='#111713';ctx.beginPath();ctx.moveTo(W*.42,H);ctx.lineTo(W*.435,H*.82-jumpLift);ctx.lineTo(W*.565,H*.82-jumpLift);ctx.lineTo(W*.6,H);ctx.fill();ctx.fillStyle='#342c20';ctx.fillRect(W*.475,H*.72-jumpLift,W*.07,H*.2);ctx.fillStyle='#20231d';ctx.fillRect(W*.49,H*.68-jumpLift,W*.035,H*.14);
    if(currentWeather>=45&&currentWeather<=48){ctx.fillStyle='rgba(165,184,180,.18)';ctx.fillRect(0,0,W,H);}if((currentWeather>=51&&currentWeather<=67)||(currentWeather>=80&&currentWeather<=82)||(currentWeather>=95&&currentWeather<=99)){ctx.strokeStyle='rgba(160,196,220,.33)';ctx.lineWidth=1;for(let i=0;i<92;i++){const x=(i*137+Math.sin(i)*35)%W,y=(i*73+state.weatherTime*430)%H;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-5,y+13);ctx.stroke();}}if(currentWeather>=71&&currentWeather<=86){ctx.fillStyle='rgba(220,230,230,.72)';for(let i=0;i<38;i++){const x=(i*83+Math.sin(i*2)*20+state.weatherTime*14)%W,y=(i*67+state.weatherTime*28)%H;ctx.beginPath();ctx.arc(x,y,1.5+(i%3),0,Math.PI*2);ctx.fill();}}if(currentWeather>=1&&currentWeather<=3){ctx.fillStyle='rgba(120,155,164,.055)';ctx.fillRect(0,0,W,H);}
    const vignette=ctx.createRadialGradient(W/2,H/2,H*.16,W/2,H/2,H*.82);vignette.addColorStop(0,'rgba(0,0,0,.02)');vignette.addColorStop(1,'rgba(0,0,0,.28)');ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
    drawSideView();if(state.invulnerable>performance.now()){ctx.fillStyle='rgba(230,70,55,.12)';ctx.fillRect(0,0,W,H);}
  }
  function update(dt){if(!state.active)return;if(state.jump>0)state.jump=Math.max(0,state.jump-dt);if(state.jumpCooldown>0)state.jumpCooldown=Math.max(0,state.jumpCooldown-dt);state.weatherTime+=dt;let forward=(state.keys.KeyW?1:0)-(state.keys.KeyS?1:0),side=(state.keys.KeyD?1:0)-(state.keys.KeyA?1:0);const len=Math.hypot(forward,side)||1,speed=2.7*dt;move((Math.cos(state.angle)*forward+Math.cos(state.angle+Math.PI/2)*side)/len*speed,(Math.sin(state.angle)*forward+Math.sin(state.angle+Math.PI/2)*side)/len*speed);
    for(const z of state.zombies){if(z.hp<=0||z.floor!==state.floor)continue;const dx=player.x-z.x,dy=player.y-z.y,d=Math.hypot(dx,dy);if(d>.6){const step=z.speed*dt;let nx=z.x+dx/d*step,ny=z.y+dy/d*step;if(!isWall(nx,ny)){z.x=nx;z.y=ny;}else if(!isWall(nx,z.y))z.x=nx;else if(!isWall(z.x,ny))z.y=ny;}else if(state.jump<=0&&performance.now()>state.invulnerable){state.lives--;state.invulnerable=performance.now()+1100;ui.flash.style.opacity='.23';setTimeout(()=>ui.flash.style.opacity='0',120);updateHud();if(state.lives<=0){gameOver();break;}}}
    updateHud();
  }
  function frame(t){const dt=Math.min(.04,(t-state.last)/1000||0);state.last=t;update(dt);render();requestAnimationFrame(frame);}requestAnimationFrame(frame);
  ui.title.innerHTML='THE DEAD<br><em>ARE WALKING.</em>';ui.text.textContent='Clear each wave, collect coins, and hold on for one more level.';ui.shop.classList.add('hidden');updateHud();
  if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();

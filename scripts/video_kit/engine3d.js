/* ===== 3D classroom stage (three.js r149, drawn live by the viewer's GPU) =====
   Same interface as the 2D engine: mount(host), setScene(anim), apply(lineIndex, instant).
   A beat is [line, {sp, board, screen, rb, cam, act, emo, bars, big, mv}]:
     sp     who speaks (prof | maya | leo)        board  whiteboard lines ('# ' heading, '= ' answer, '! ' warning)
     screen index of the figure on the wall screen  rb     ribbon text
     cam    wide | board | screen | props | prof | maya | leo
     act    {id: wave|point|jump|shake|bow|slump|puff}   emo {id: idea|?|!|sparkle|sweat}
     bars   [[label, value], ...] 3D bar chart (null clears)   big  short text that pops up in 3D */
var ANIM=(function(){
var C={prof:{n:'Prof',h:0.95,g:'f',coat:'#2b4c7e',skin:'#e8c4a4',hair:'#9a9a9a',hs:'bun',x:['specs']},
       maya:{n:'Maya',h:0.86,g:'f',coat:'#d9590f',skin:'#b98466',hair:'#24170f',hs:'bun'},
       leo:{n:'Leo',h:0.92,g:'m',coat:'#15803d',leg:'#2e3a48',skin:'#f0c8a8',hair:'#5a3a1a',hs:'short',x:['notebook']}};
var SPOT={prof:[-2.35,0.35,0.55],maya:[1.25,0.75,-0.45],leo:[2.0,0.65,-0.6]}; // x, z, facing (rad)
var BOARD={x:-0.45,y:1.62,z:-1.42,w:2.7,h:1.38}, SCREEN={x:2.25,y:2.02,z:-1.43,w:1.5,h:0.98}, PROPS={x:-0.25,z:1.25};
if(window.THREE&&THREE.ColorManagement)THREE.ColorManagement.legacyMode=false; // colours are sRGB, as in CSS
var T=window.THREE,host,R,scene,cam,clock,ok=false,sc=null,beats=[],actors={},boardTex,boardCtx,screenMat,screenTex,screenCtx,figs=[],
    rib,fallback,curK=-1,lastBoard='',lastScreen=-1,lastBars='',barsGroup,bigSprite=null,sprites=[],shot=null,camFrom=null,
    camT=0,side=1,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,visible=true,speaker=null,acts={};
function css(){if(document.getElementById('t3dcss'))return;var s=document.createElement('style');s.id='t3dcss';
 s.textContent='.theatre.t3d{position:relative;aspect-ratio:16/9;background:#141824}.theatre.t3d canvas{display:block;width:100%;height:100%}'+
 '.t3d .rib{position:absolute;left:12px;top:10px;background:rgba(15,23,41,.82);color:#fff;font:700 13px/1.2 system-ui,sans-serif;padding:7px 12px;border-radius:6px;pointer-events:none;max-width:70%}'+
 '.t3d .rib:empty{display:none}.t3d .fb{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:18px;background:#fdfdfb;color:#1f2937;font:600 15px/1.5 system-ui,sans-serif;white-space:pre-line}';
 document.head.appendChild(s)}
function mat(c,o){return new T.MeshStandardMaterial(Object.assign({color:c,roughness:.62,metalness:0},o||{}))}
function mesh(g,m,x,y,z,sh){var o=new T.Mesh(g,m);o.position.set(x||0,y||0,z||0);if(sh!==false){o.castShadow=true;o.receiveShadow=true}return o}
function canvasTex(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=8;return [c.getContext('2d'),t]}
function room(){
 var floorC=canvasTex(512,512),g=floorC[0];g.fillStyle='#a3825f';g.fillRect(0,0,512,512);
 for(var i=0;i<8;i++){g.fillStyle=i%2?'#9a7955':'#a98a66';g.fillRect(0,i*64,512,62);g.fillStyle='rgba(0,0,0,.12)';g.fillRect(0,i*64+62,512,2)}
 floorC[1].wrapS=floorC[1].wrapT=T.RepeatWrapping;floorC[1].repeat.set(3,3);
 var floor=mesh(new T.PlaneGeometry(10,8),mat('#ffffff',{map:floorC[1],roughness:.8}),0,0,1.5);floor.rotation.x=-Math.PI/2;floor.castShadow=false;scene.add(floor);
 var wallM=mat('#d9d1c2',{roughness:.95});
 var back=mesh(new T.PlaneGeometry(10,3.4),wallM,0,1.7,-1.5);back.castShadow=false;scene.add(back);
 var left=mesh(new T.PlaneGeometry(8,3.4),wallM,-3.9,1.7,2.3);left.rotation.y=Math.PI/2;left.castShadow=false;scene.add(left);
 scene.add(mesh(new T.BoxGeometry(10,.14,.04),mat('#cbbfa9'),0,.07,-1.48,false));
 // window with daylight
 var win=mesh(new T.PlaneGeometry(1.3,1.05),new T.MeshBasicMaterial({color:'#cfe6f7'}),-3.88,1.85,0.9,false);win.rotation.y=Math.PI/2;scene.add(win);
 var fr=mesh(new T.BoxGeometry(.06,1.15,1.4),mat('#8a7f70'),-3.87,1.85,0.9,false);fr.material.transparent=true;fr.material.opacity=0;scene.add(fr);
 // whiteboard
 scene.add(mesh(new T.BoxGeometry(BOARD.w+.12,BOARD.h+.12,.05),mat('#9aa0a8',{metalness:.4,roughness:.4}),BOARD.x,BOARD.y,BOARD.z-.02));
 var b=canvasTex(2048,1048);boardCtx=b[0];boardTex=b[1];
 var bm=new T.MeshStandardMaterial({map:boardTex,roughness:.35,emissive:'#ffffff',emissiveMap:boardTex,emissiveIntensity:.18});
 scene.add(mesh(new T.PlaneGeometry(BOARD.w,BOARD.h),bm,BOARD.x,BOARD.y,BOARD.z+.012,false));
 scene.add(mesh(new T.BoxGeometry(BOARD.w*.9,.04,.12),mat('#9aa0a8'),BOARD.x,BOARD.y-BOARD.h/2-.05,BOARD.z+.06));
 ['#1240e0','#b42318','#15803d'].forEach(function(c,i){var m=mesh(new T.CylinderGeometry(.018,.018,.16,12),mat(c),BOARD.x-.9+i*.22,BOARD.y-BOARD.h/2-.01,BOARD.z+.08);m.rotation.z=Math.PI/2;scene.add(m)});
 // wall screen for graphs
 scene.add(mesh(new T.BoxGeometry(SCREEN.w+.1,SCREEN.h+.1,.06),mat('#1b1f27',{roughness:.3}),SCREEN.x,SCREEN.y,SCREEN.z-.01));
 var s=canvasTex(1600,1045);screenCtx=s[0];screenTex=s[1];
 screenMat=new T.MeshBasicMaterial({map:screenTex,toneMapped:false});
 scene.add(mesh(new T.PlaneGeometry(SCREEN.w,SCREEN.h),screenMat,SCREEN.x,SCREEN.y,SCREEN.z+.025,false));
 // desk, mug, plant, clock
 var desk=new T.Group();desk.add(mesh(new T.BoxGeometry(1.3,.06,.7),mat('#7a5a3c'),0,.76,0));
 [[-.58,-.28],[.58,-.28],[-.58,.28],[.58,.28]].forEach(function(p){desk.add(mesh(new T.BoxGeometry(.06,.76,.06),mat('#5b4330'),p[0],.38,p[1]))});
 desk.add(mesh(new T.CylinderGeometry(.045,.04,.11,16),mat('#d9590f'),.35,.84,.05));
 desk.add(mesh(new T.BoxGeometry(.32,.03,.24),mat('#f4f1ea'),-.2,.805,0));
 desk.position.set(-3.0,0,1.25);desk.rotation.y=.25;scene.add(desk);
 var pot=mesh(new T.CylinderGeometry(.17,.13,.34,18),mat('#b7653b'),3.3,.17,-0.95);scene.add(pot);
 [[0,.55,0,.26],[.12,.75,.05,.18],[-.1,.72,-.05,.2]].forEach(function(p){scene.add(mesh(new T.IcosahedronGeometry(p[3],1),mat('#3f7d4a',{flatShading:true}),3.3+p[0],p[1],-0.95+p[2]))});
 var clk=mesh(new T.CylinderGeometry(.2,.2,.04,32),mat('#ffffff'),-2.6,2.55,-1.47,false);clk.rotation.x=Math.PI/2;scene.add(clk);
 var hand=mesh(new T.BoxGeometry(.015,.13,.01),mat('#222'),-2.6,2.6,-1.44,false);scene.add(hand);
 barsGroup=new T.Group();barsGroup.position.set(PROPS.x,0,PROPS.z);scene.add(barsGroup);
}
function person(id){
 var o=C[id],g=new T.Group(),coat=mat(o.coat),skin=mat(o.skin),hair=mat(o.hair,{roughness:.8}),leg=mat(o.leg||'#2b2f3a'),dark=mat('#1b1b1f',{roughness:.3});
 var body=new T.Group();g.add(body);
 [-.1,.1].forEach(function(x){body.add(mesh(new T.CylinderGeometry(.07,.065,.78,14),leg,x,.39,0));body.add(mesh(new T.BoxGeometry(.13,.07,.22),dark,x,.035,.04))});
 if(o.g==='f')body.add(mesh(new T.CylinderGeometry(.2,.32,.5,24),coat,0,.82,0));
 var torso=mesh(new T.CapsuleGeometry(.23,.42,8,20),coat,0,1.2,0);body.add(torso);
 body.add(mesh(new T.CylinderGeometry(.06,.07,.1,12),skin,0,1.56,0));
 var head=new T.Group();head.position.set(0,1.76,0);body.add(head);
 head.add(mesh(new T.SphereGeometry(.17,32,24),skin));
 var cap=mesh(new T.SphereGeometry(.178,32,16,0,Math.PI*2,0,Math.PI*.52),hair);cap.rotation.x=-.25;cap.position.set(0,.012,-.012);head.add(cap);
 if(o.hs==='bun')head.add(mesh(new T.SphereGeometry(.075,20,16),hair,0,.1,-.15));
 [-.06,.06].forEach(function(x){head.add(mesh(new T.SphereGeometry(.022,14,10),dark,x,.02,.152));head.add(mesh(new T.SphereGeometry(.007,8,6),mat('#ffffff',{emissive:'#ffffff'}),x+.008,.03,.17,false))});
 head.add(mesh(new T.SphereGeometry(.022,12,10),mat(o.skin,{roughness:.5}),0,-.015,.168));
 var mouth=mesh(new T.CapsuleGeometry(.008,.05,4,8),mat('#4a1c1c',{roughness:.4}),0,-.075,.158);mouth.rotation.z=Math.PI/2;head.add(mouth);
 if((o.x||[]).indexOf('specs')>-1){var gm=mat('#222',{metalness:.6,roughness:.3});[-.062,.062].forEach(function(x){head.add(mesh(new T.TorusGeometry(.036,.006,8,24),gm,x,.02,.168))});head.add(mesh(new T.BoxGeometry(.05,.008,.008),gm,0,.025,.17))}
 var arms=[];[-1,1].forEach(function(s){var piv=new T.Group();piv.position.set(s*.29,1.5,0);body.add(piv);
  var a=mesh(new T.CapsuleGeometry(.06,.42,6,12),coat,0,-.27,0);piv.add(a);piv.add(mesh(new T.SphereGeometry(.06,14,10),skin,0,-.55,0));
  piv.rotation.z=s*.12;arms.push(piv)});
 if((o.x||[]).indexOf('notebook')>-1)arms[0].add(mesh(new T.BoxGeometry(.2,.26,.03),mat('#1240e0'),.02,-.58,.08));
 g.scale.setScalar(o.h||1);
 return {g:g,body:body,head:head,mouth:mouth,arms:arms,base:0,emo:null,act:null,actT:0};
}
function drawBoard(lines){
 var g=boardCtx,W=2048,H=1048;g.fillStyle='#fdfdfb';g.fillRect(0,0,W,H);
 g.fillStyle='rgba(0,0,0,.035)';for(var i=0;i<6;i++)g.fillRect(0,(i+1)*H/7,W,2);
 var y=150,lh=Math.min(128,(H-120)/Math.max(lines.length,1));
 lines.forEach(function(L){var col='#1f2937',wt=600,t=L;
  if(L.indexOf('# ')===0){col='#1240e0';wt=800;t=L.slice(2)}else if(L.indexOf('= ')===0){col='#15803d';wt=800;t=L.slice(2)}else if(L.indexOf('! ')===0){col='#b42318';wt=700;t=L.slice(2)}
  var size=82,mono=/  /.test(t);
  do{g.font=wt+' '+size+'px '+(mono?'ui-monospace,Menlo,Consolas,monospace':'"Segoe Print","Comic Sans MS","Chalkboard SE",system-ui,sans-serif');size-=4}while(g.measureText(t).width>W-150&&size>40);
  g.fillStyle=col;g.fillText(t,80,y);y+=lh});
 boardTex.needsUpdate=true}
function drawScreen(i){
 var g=screenCtx,W=1600,H=1045;g.fillStyle='#ffffff';g.fillRect(0,0,W,H);
 var im=figs[i];if(!im||!im.complete||!im.naturalWidth){screenTex.needsUpdate=true;return}
 var r=Math.min((W-60)/im.naturalWidth,(H-60)/im.naturalHeight),w=im.naturalWidth*r,h=im.naturalHeight*r;
 try{g.drawImage(im,(W-w)/2,(H-h)/2,w,h);g.getImageData(0,0,1,1)}catch(e){g.fillStyle='#ffffff';g.fillRect(0,0,W,H)}
 screenTex.needsUpdate=true}
function label(text,opt){opt=opt||{};var c=document.createElement('canvas'),g=c.getContext('2d'),fs=opt.size||96;
 g.font='800 '+fs+'px system-ui,sans-serif';var w=Math.ceil(g.measureText(text).width)+fs*.9,h=Math.ceil(fs*1.5);c.width=w;c.height=h;
 g.font='800 '+fs+'px system-ui,sans-serif';if(opt.bg){g.fillStyle=opt.bg;var r=h/2.4;g.beginPath();g.moveTo(r,0);g.arcTo(w,0,w,h,r);g.arcTo(w,h,0,h,r);g.arcTo(0,h,0,0,r);g.arcTo(0,0,w,0,r);g.fill()}
 g.fillStyle=opt.color||'#fff';g.textBaseline='middle';g.textAlign='center';g.fillText(text,w/2,h/2+fs*.04);
 var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;var s=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthTest:opt.depth!==false}));
 var k=(opt.height||.3)/h;s.scale.set(w*k,h*k,1);return s}
var EMO={idea:['!','#f5c400','#3a2a00'],'?':['?','#1240e0','#fff'],'!':['!','#b42318','#fff'],sparkle:['★','#f5c400','#3a2a00'],sweat:['…','#6fb6e8','#0f2a3d']};
function emote(id,e){var a=actors[id];if(!a||!EMO[e])return;var d=EMO[e],s=label(d[0],{bg:d[1],color:d[2],height:.26,size:110});
 s.position.set(a.g.position.x+.18,(C[id].h||1)*2.05,a.g.position.z);s.userData={t0:clock.getElapsedTime(),life:1.8};scene.add(s);sprites.push(s)}
function setBars(bars,instant){
 while(barsGroup.children.length)barsGroup.remove(barsGroup.children[0]);
 if(!bars||!bars.length)return;
 var max=Math.max.apply(null,bars.map(function(b){return Math.abs(+b[1])||0}))||1,n=bars.length,gap=n<=3?.95:.7,cols=['#1240e0','#d9590f','#15803d','#6d28d9','#0f766e'];
 barsGroup.add(mesh(new T.CylinderGeometry(n*gap*.6+.3,n*gap*.6+.35,.08,40),mat('#2b3245',{roughness:.4}),0,.04,0));
 bars.forEach(function(b,i){var hgt=.12+1.05*Math.abs(+b[1]||0)/max,x=(i-(n-1)/2)*gap;
  var m=mesh(new T.BoxGeometry(.34,1,.34),mat(cols[i%cols.length],{roughness:.35}),x,.08,0);m.scale.y=instant?hgt:.001;m.position.y=.08+m.scale.y/2;
  m.userData={h:hgt,t0:instant?-100:clock.getElapsedTime()+i*.12};barsGroup.add(m);
  var v=label(String(b[2]||b[1]),{color:'#ffffff',bg:'rgba(15,23,41,.85)',height:.16,size:80});v.position.set(x,.08+hgt+.16,0);v.userData={bar:m};barsGroup.add(v);
  var l=label(String(b[0]),{color:'#1f2937',bg:'rgba(255,255,255,.92)',height:.11,size:70});l.position.set(x,.22,.34);barsGroup.add(l)})}
function setBig(text){if(bigSprite){scene.remove(bigSprite);bigSprite=null}if(!text)return;
 bigSprite=label(text,{color:'#ffffff',bg:'rgba(18,64,224,.92)',height:.34,size:120,depth:false});bigSprite.position.set(PROPS.x,2.05,PROPS.z);bigSprite.userData={t0:clock.getElapsedTime(),s0:bigSprite.scale.clone()};scene.add(bigSprite)}
function headPos(id){var a=actors[id],h=(C[id].h||1);return new T.Vector3(a.g.position.x,1.72*h,a.g.position.z)}
function shotFor(name){
 if(name==='board')return [[BOARD.x+.05,1.62,1.95],[BOARD.x,1.6,BOARD.z]];
 if(name==='screen')return [[SCREEN.x-.15,1.95,1.75],[SCREEN.x,1.98,SCREEN.z]];
 if(name==='props')return [[PROPS.x+.25,1.85,PROPS.z+3.6],[PROPS.x,.72,PROPS.z]];
 if(actors[name]){var p=headPos(name);side=-side;return [[p.x+.62*side,p.y+.05,p.z+1.75],[p.x,p.y-.08,p.z]]}
 return [[.1,1.8,6.3],[.05,1.3,-.6]]}
function setShot(name,instant){var s=shotFor(name||'wide');shot={pos:new T.Vector3().fromArray(s[0]),look:new T.Vector3().fromArray(s[1]),t0:clock.getElapsedTime(),name:name};
 cam.position.copy(shot.pos);cam.lookAt(shot.look)}
function mount(h){
 host=h;css();host.classList.add('t3d');host.innerHTML='';
 rib=document.createElement('div');rib.className='rib';
 try{if(!T)throw 0;R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});ok=true}catch(e){ok=false}
 if(!ok){fallback=document.createElement('div');fallback.className='fb';fallback.textContent='3D is not available in this browser: the whiteboard is shown instead.';host.appendChild(fallback);host.appendChild(rib);return}
 R.setPixelRatio(Math.min(devicePixelRatio||1,1.6));R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.0;
 R.domElement.setAttribute('role','img');R.domElement.setAttribute('aria-label','3D animated classroom scene');host.appendChild(R.domElement);host.appendChild(rib);
 scene=new T.Scene();scene.background=new T.Color('#1c2232');scene.fog=new T.Fog('#1c2232',9,16);
 cam=new T.PerspectiveCamera(38,16/9,.05,40);clock=new T.Clock();
 scene.add(new T.HemisphereLight('#fff6e8','#6b5a48',.85));
 var sun=new T.DirectionalLight('#fff1dc',1.6);sun.position.set(-3.5,4.6,3.8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
 var sh=sun.shadow.camera;sh.left=-5;sh.right=5;sh.top=4;sh.bottom=-2;sh.near=.5;sh.far=14;sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;scene.add(sun);
 var fill=new T.PointLight('#cfe0ff',.35,14);fill.position.set(3,2.6,3);scene.add(fill);
 var spot=new T.SpotLight('#ffffff',.55,8,.6,.5);spot.position.set(BOARD.x,3.2,1.2);spot.target.position.set(BOARD.x,BOARD.y,BOARD.z);scene.add(spot);scene.add(spot.target);
 room();Object.keys(C).forEach(function(id){var a=person(id);actors[id]=a;scene.add(a.g)});
 new ResizeObserver(size).observe(host);size();
 if('IntersectionObserver' in window)new IntersectionObserver(function(e){visible=e[0].isIntersecting}).observe(host);
 setShot('wide',true);loop()}
function size(){if(!ok)return;var w=host.clientWidth||640,h=Math.round(w*9/16);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
function setScene(a){
 sc=a;beats=(a&&a.beats)||[];lastBoard='';lastScreen=-1;lastBars='';curK=-1;speaker=null;
 figs=((a&&a.screens)||[]).map(function(u,i){var im=new Image();im.onload=function(){if(lastScreen===i)drawScreen(i)};im.src=u;return im});
 if(!ok){return}
 Object.keys(actors).forEach(function(id){var a=actors[id],p=SPOT[id];a.g.position.set(p[0],0,p[1]);a.g.rotation.y=p[2];a.act=null;a.g.visible=true});
 drawBoard([]);drawScreen(-1);setBars(null);setBig(null);rib.textContent='';
 sprites.forEach(function(s){scene.remove(s)});sprites=[]}
function stateAt(k){var st={board:[],screen:-1,rb:'',bars:null,cam:'wide',sp:null};
 beats.forEach(function(b){if(b[0]>k)return;var o=b[1];if(o.board)st.board=o.board;if('screen' in o)st.screen=o.screen;if(o.rb)st.rb=o.rb;
  if('bars' in o)st.bars=o.bars;if(o.cam)st.cam=o.cam;if(b[0]===k)st.sp=o.sp||null});
 return st}
function beatAt(k){for(var i=0;i<beats.length;i++)if(beats[i][0]===k)return beats[i][1];return null}
function apply(k,instant){
 curK=k;if(!sc)return;var st=stateAt(k);rib.textContent=st.rb;
 if(!ok){if(fallback)fallback.textContent=(st.board.map(function(l){return l.replace(/^[#=!] /,'')}).join('\n'))||'';return}
 var key=st.board.join('\n');if(key!==lastBoard){lastBoard=key;drawBoard(st.board)}
 var si=st.screen<0&&figs.length?0:st.screen;if(si!==lastScreen){lastScreen=si;drawScreen(si)}
 var bk=JSON.stringify(st.bars);if(bk!==lastBars){lastBars=bk;setBars(st.bars,instant)}
 speaker=k>=0?st.sp:null;var b=beatAt(k);
 if(!instant&&b){if(b.act)Object.keys(b.act).forEach(function(id){if(actors[id]){actors[id].act=b.act[id];actors[id].actT=clock.getElapsedTime()}});
  if(b.emo)Object.keys(b.emo).forEach(function(id){emote(id,b.emo[id])});setBig(b.big||null)}else setBig(null);
 setShot(k<0?'wide':st.cam,instant)}
function loop(){requestAnimationFrame(loop);if(!visible||document.hidden)return;
 var t=clock.getElapsedTime();
 Object.keys(actors).forEach(function(id){var a=actors[id],p=SPOT[id],h=C[id].h||1;
  a.body.position.y=reduce?0:Math.sin(t*1.6+p[0])*.006;
  var talking=speaker===id;a.mouth.scale.x=talking?1+2.2*Math.abs(Math.sin(t*13+Math.sin(t*4.7)*2)):1;
  var tgt=speaker&&speaker!==id?headPos(speaker):cam.position.clone();
  var dx=tgt.x-a.g.position.x,dz=tgt.z-a.g.position.z,yaw=Math.atan2(dx,dz)-a.g.rotation.y;yaw=Math.max(-.7,Math.min(.7,yaw));
  a.head.rotation.y+=(yaw-a.head.rotation.y)*.08;a.head.rotation.x=talking?Math.sin(t*3)*.04:0;
  var e=t-a.actT,L=a.arms[0],Rr=a.arms[1];L.rotation.x+=(0-L.rotation.x)*.12;Rr.rotation.x+=(0-Rr.rotation.x)*.12;L.rotation.z+=(-.12-L.rotation.z)*.12;Rr.rotation.z+=(.12-Rr.rotation.z)*.12;
  a.g.position.y=0;a.body.rotation.x=0;
  if(talking&&!a.act){Rr.rotation.x=-.35-Math.sin(t*2.4)*.2;Rr.rotation.z=.25}
  if(a.act&&e<1.6&&!reduce){var q=Math.sin(Math.min(1,e/1.6)*Math.PI);
   if(a.act==='point'){Rr.rotation.x=-1.9*q;Rr.rotation.z=(id==='prof'?.55:-.3)*q}
   else if(a.act==='wave'){Rr.rotation.z=2.5*q+Math.sin(e*14)*.25*q}
   else if(a.act==='jump'){a.g.position.y=Math.abs(Math.sin(e*Math.PI*1.25))*.22*q;L.rotation.z=-1.2*q;Rr.rotation.z=1.2*q}
   else if(a.act==='shake'){a.head.rotation.y+=Math.sin(e*18)*.35*q}
   else if(a.act==='bow'||a.act==='slump'){a.body.rotation.x=.35*q}
   else if(a.act==='puff'){L.rotation.z=-.5*q;Rr.rotation.z=.5*q}}
  else if(a.act&&e>=1.6)a.act=null});
 barsGroup.children.forEach(function(m){var u=m.userData;if(u&&u.h){var p=Math.max(0,Math.min(1,(t-u.t0)/.7)),ease=1-Math.pow(1-p,3);m.scale.y=Math.max(.001,u.h*ease);m.position.y=.08+m.scale.y/2}
  if(u&&u.bar){m.position.y=.08+u.bar.scale.y+.16}});
 if(bigSprite){var p=Math.min(1,(t-bigSprite.userData.t0)/.35),s=.6+.4*(1-Math.pow(1-p,3));bigSprite.material.opacity=p;bigSprite.position.y=2.05+(reduce?0:Math.sin(t*2)*.02);bigSprite.scale.copy(bigSprite.userData.s0).multiplyScalar(s)}
 sprites=sprites.filter(function(s){var u=s.userData,e=t-u.t0;if(e>u.life){scene.remove(s);return false}s.position.y+=.0025;s.material.opacity=e<.2?e/.2:Math.max(0,1-(e-1.2)/.6);return true});
 if(shot&&!reduce){var e2=t-shot.t0,dir=shot.look.clone().sub(shot.pos),push=Math.min(e2/14,1)*(shot.name==='wide'?.14:.09);
  cam.position.copy(shot.pos).addScaledVector(dir,push);cam.position.x+=Math.sin(e2*.25)*.03;cam.lookAt(shot.look)}
 R.render(scene,cam)}
function cast(o){Object.keys(o).forEach(function(k){C[k]=Object.assign(C[k]||{},o[k])})}
return {mount:mount,setScene:setScene,apply:apply,cast:cast,C:C,BG:{},P:{},E:EMO,is3d:true};
})();

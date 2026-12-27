/* ===== 3D stage: a classroom that dissolves into an open "void" space for worked examples =====
   three.js r149 (global THREE) + vendor/gltf-loader.js, drawn live by the viewer's GPU.
   Same interface as the 2D engine: mount(host), setScene(anim), apply(lineIndex, instant), plus bindAudio(audio)
   and bindSpeech(fn): fn() → {playing, text, p} says how far through the current line the voice is (for lip-sync).
   The people come from people.js; the simple figures drawn here are only the fallback if those files can't load.
   anim = {beats, screens: [figure urls], env: base64 loudness (25/s) for lip-sync, assets: 'assets/', models: {name: spec}}
   A beat is [line, {...}]:
     sp     who speaks (prof | maya | leo)          board  whiteboard / slate lines ('# ' heading, '= ' answer, '! ' warning)
     space  true: dissolve into the void space; false: back to the classroom
     screen figure index on the wall screen         rb     ribbon text
     cam    wide | board | screen | props | plot | space | prof | maya | leo
     act    {id: wave|point|jump|shake|bow|slump|puff}   emo {id: idea|?|!|sparkle|sweat}
     bars   [[label, value, text], ...] 3D bars (null clears)       big   short text that pops up in 3D
     plot   {x:[min,max,label], y:[min,max,label], curves:[{label,color,pts}], points:[{x,y,label}], areas:[{pts,color,label}]}
     show   [{m: model name, n: count, layout: row|stack|grid|ring, h: height, at: [x, z], anim: clip}]   (null clears) */
var ANIM=(function(){
if(window.THREE&&THREE.ColorManagement)THREE.ColorManagement.legacyMode=false; // colours are sRGB, as in CSS
var C={prof:{n:'Prof',h:0.95,g:'f',coat:'#2b4c7e',skin:'#e8c4a4',hair:'#9a9a9a',hs:'bun',x:['specs']},
       maya:{n:'Maya',h:0.86,g:'f',coat:'#d9590f',skin:'#b98466',hair:'#24170f',hs:'bun'},
       leo:{n:'Leo',h:0.92,g:'m',coat:'#15803d',leg:'#2e3a48',skin:'#f0c8a8',hair:'#5a3a1a',hs:'short',x:['notebook']}};
var SPOT={prof:[-2.2,-0.45,0.5],maya:[1.3,0.55,-0.45],leo:[1.98,0.35,-0.6]};
var BOARD={x:-0.45,y:1.62,z:-1.42,w:2.7,h:1.38},SCREEN={x:2.25,y:2.02,z:-1.43,w:1.5,h:0.98},PROPS={x:-0.25,z:1.25},PLOT={x:-0.4,y:0.62,z:0.45,w:2.3,h:1.55};
var T=window.THREE,stars,host,R,scene,cam,clock,ok=false,sc=null,beats=[],actors={},roomG,voidG,stageG,barsG,plotG,showG,
    boardTex,boardCtx,boardMesh,screenTex,screenCtx,screenMesh,glowMesh,figs=[],rib,flash,fallback,
    lastBoard='',lastScreen=-1,lastBars='',lastPlot='',lastShow='',bigSprite=null,sprites=[],shot=null,side=1,
    reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,visible=true,speaker=null,space=false,
    audio=null,speech=null,humans=null,peopleAsked=false,mood={},turn=0,env=null,mixers=[],gltf={},loader=null,assetBase='assets/',models={};
function css(){if(document.getElementById('t3dcss'))return;var s=document.createElement('style');s.id='t3dcss';
 s.textContent='.theatre.t3d{position:relative;aspect-ratio:16/9;background:#0b1020}.theatre.t3d canvas{display:block;width:100%;height:100%}'+
 '.t3d .rib{position:absolute;left:12px;top:10px;background:rgba(15,23,41,.82);color:#fff;font:700 13px/1.2 system-ui,sans-serif;padding:7px 12px;border-radius:6px;pointer-events:none;max-width:70%}'+
 '.t3d .rib:empty{display:none}.t3d .flash{position:absolute;inset:0;background:#05070f;opacity:0;pointer-events:none;transition:opacity .32s ease}'+
 '.t3d .fb{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:18px;background:#fdfdfb;color:#1f2937;font:600 15px/1.5 system-ui,sans-serif;white-space:pre-line}';
 document.head.appendChild(s)}
function mat(c,o){return new T.MeshStandardMaterial(Object.assign({color:c,roughness:.6,metalness:0},o||{}))}
function mesh(g,m,x,y,z,sh){var o=new T.Mesh(g,m);o.position.set(x||0,y||0,z||0);if(sh!==false){o.castShadow=true;o.receiveShadow=true}return o}
function canvasTex(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=8;return [c.getContext('2d'),t]}
function envLight(){ // soft image-based lighting: a warm room with bright panels, prefiltered once
 var pm=new T.PMREMGenerator(R),es=new T.Scene();
 es.add(new T.Mesh(new T.BoxGeometry(12,6,12),new T.MeshBasicMaterial({color:'#6e6a64',side:T.BackSide})));
 [[0,2.9,0,6,.1,3,'#ffffff'],[-5.9,1.5,0,.1,2,3,'#dfeaff'],[5.9,1.6,-1,.1,2.4,2,'#fff3e0']].forEach(function(p){var m=new T.Mesh(new T.BoxGeometry(p[3],p[4],p[5]),new T.MeshBasicMaterial({color:p[6]}));m.position.set(p[0],p[1],p[2]);m.material.color.multiplyScalar(4);es.add(m)});
 scene.environment=pm.fromScene(es,.035).texture;pm.dispose()}
function room(){
 roomG=new T.Group();scene.add(roomG);
 var floorC=canvasTex(1024,1024),g=floorC[0];
 for(var i=0;i<16;i++){var base=[163,130,95];g.fillStyle='rgb('+base.map(function(v){return v+(i%3-1)*7}).join(',')+')';g.fillRect(0,i*64,1024,63);
  g.fillStyle='rgba(0,0,0,.18)';g.fillRect(0,i*64+62,1024,2);for(var k=0;k<3;k++){g.fillStyle='rgba(0,0,0,.05)';g.fillRect(((i*397+k*311)%1024),i*64,2,62)}}
 floorC[1].wrapS=floorC[1].wrapT=T.RepeatWrapping;floorC[1].repeat.set(2.5,2.5);
 var floor=mesh(new T.PlaneGeometry(10,8),mat('#ffffff',{map:floorC[1],roughness:.55}),0,0,1.5);floor.rotation.x=-Math.PI/2;floor.castShadow=false;roomG.add(floor);
 var wallM=mat('#d6cdbd',{roughness:.95});
 var back=mesh(new T.PlaneGeometry(10,3.4),wallM,0,1.7,-1.5);back.castShadow=false;roomG.add(back);
 var left=mesh(new T.PlaneGeometry(8,3.4),wallM,-3.9,1.7,2.3);left.rotation.y=Math.PI/2;left.castShadow=false;roomG.add(left);
 roomG.add(mesh(new T.BoxGeometry(10,.14,.04),mat('#b9ab92'),0,.07,-1.48,false));
 roomG.add(mesh(new T.BoxGeometry(10,.08,.06),mat('#b9ab92'),0,3.0,-1.47,false));
 var win=mesh(new T.PlaneGeometry(1.3,1.05),new T.MeshBasicMaterial({color:'#d7ecfa'}),-3.88,1.85,0.9,false);win.rotation.y=Math.PI/2;roomG.add(win);
 [[-3.86,2.4,.9,.06,.06,1.4],[-3.86,1.3,.9,.06,.06,1.4],[-3.86,1.85,.2,.06,1.15,.06],[-3.86,1.85,1.6,.06,1.15,.06],[-3.86,1.85,.9,.04,1.1,.04]].forEach(function(p){roomG.add(mesh(new T.BoxGeometry(p[3],p[4],p[5]),mat('#f4f1ea'),p[0],p[1],p[2],false))});
 // whiteboard frame (the board surface itself stays in both spaces)
 roomG.add(mesh(new T.BoxGeometry(BOARD.w+.12,BOARD.h+.12,.05),mat('#9aa0a8',{metalness:.6,roughness:.35}),BOARD.x,BOARD.y,BOARD.z-.02));
 roomG.add(mesh(new T.BoxGeometry(BOARD.w*.9,.04,.12),mat('#9aa0a8',{metalness:.5,roughness:.4}),BOARD.x,BOARD.y-BOARD.h/2-.05,BOARD.z+.06));
 ['#1240e0','#b42318','#15803d'].forEach(function(c,i){var m=mesh(new T.CylinderGeometry(.018,.018,.16,12),mat(c,{roughness:.3}),BOARD.x-.9+i*.22,BOARD.y-BOARD.h/2-.01,BOARD.z+.08);m.rotation.z=Math.PI/2;roomG.add(m)});
 roomG.add(mesh(new T.BoxGeometry(SCREEN.w+.1,SCREEN.h+.1,.06),mat('#1b1f27',{roughness:.25,metalness:.3}),SCREEN.x,SCREEN.y,SCREEN.z-.01));
 // desk with a mug and papers, bookshelf, plant, clock, ceiling lights, poster
 var desk=new T.Group();desk.add(mesh(new T.BoxGeometry(1.3,.06,.7),mat('#7a5a3c',{roughness:.45}),0,.76,0));
 [[-.58,-.28],[.58,-.28],[-.58,.28],[.58,.28]].forEach(function(p){desk.add(mesh(new T.BoxGeometry(.06,.76,.06),mat('#5b4330'),p[0],.38,p[1]))});
 desk.add(mesh(new T.CylinderGeometry(.045,.04,.11,20),mat('#d9590f',{roughness:.3}),.35,.84,.05));
 desk.add(mesh(new T.BoxGeometry(.32,.03,.24),mat('#f4f1ea'),-.2,.805,0));desk.add(mesh(new T.BoxGeometry(.3,.02,.22),mat('#e8ecf5'),-.18,.83,.02));
 desk.position.set(-3.0,0,1.25);desk.rotation.y=.25;roomG.add(desk);
 var shelf=new T.Group(),wood=mat('#6b4c33',{roughness:.5});shelf.add(mesh(new T.BoxGeometry(1.1,1.6,.32),mat('#5a3f2a'),0,.8,0));
 [.25,.75,1.25].forEach(function(y,r){shelf.add(mesh(new T.BoxGeometry(1.02,.03,.3),wood,0,y,.01));
  for(var b=0;b<9;b++){var h=.26+((b*37+r*11)%10)/100,w=.07+((b*13)%4)/100,cols=['#1240e0','#b42318','#15803d','#d9a400','#6d28d9','#0f766e','#7a5a3c'];
   shelf.add(mesh(new T.BoxGeometry(w,h,.22),mat(cols[(b+r*3)%cols.length],{roughness:.7}),-.45+b*.105,y+.015+h/2,.09))}});
 shelf.position.set(3.3,0,-1.25);roomG.add(shelf);
 var pot=mesh(new T.CylinderGeometry(.17,.13,.34,24),mat('#b7653b',{roughness:.5}),-3.35,.17,-0.95);roomG.add(pot);
 [[0,.55,0,.26],[.12,.75,.05,.18],[-.1,.72,-.05,.2],[.05,.9,-.02,.14]].forEach(function(p){roomG.add(mesh(new T.IcosahedronGeometry(p[3],1),mat('#3f7d4a',{flatShading:true,roughness:.8}),-3.35+p[0],p[1],-0.95+p[2]))});
 var clk=mesh(new T.CylinderGeometry(.2,.2,.04,40),mat('#ffffff'),-2.6,2.55,-1.47,false);clk.rotation.x=Math.PI/2;roomG.add(clk);
 roomG.add(mesh(new T.BoxGeometry(.015,.13,.01),mat('#222'),-2.6,2.6,-1.44,false));
 [-1.5,1.5].forEach(function(x){var l=mesh(new T.BoxGeometry(1.4,.04,.3),new T.MeshBasicMaterial({color:'#fffdf5'}),x,3.15,.6,false);roomG.add(l)});
 var pc=canvasTex(512,700),pg=pc[0];pg.fillStyle='#0f1b4d';pg.fillRect(0,0,512,700);pg.fillStyle='#ffffff';pg.font='800 64px system-ui,sans-serif';pg.fillText('SHOW',60,180);pg.fillText('YOUR',60,260);pg.fillStyle='#ffb347';pg.fillText('WORK',60,340);
 pg.strokeStyle='#8fb0ff';pg.lineWidth=8;pg.beginPath();pg.moveTo(60,600);pg.quadraticCurveTo(250,380,450,450);pg.stroke();
 var poster=mesh(new T.PlaneGeometry(.55,.75),mat('#ffffff',{map:pc[1],roughness:.8}),1.3,2.0,-1.47,false);roomG.add(poster);
}
function voidSpace(){
 voidG=new T.Group();voidG.visible=false;scene.add(voidG);
 var grid=new T.GridHelper(40,80,'#3b5bdb','#1c2a55');grid.material.transparent=true;grid.material.opacity=.55;voidG.add(grid);
 var catcher=new T.Mesh(new T.PlaneGeometry(40,40),new T.ShadowMaterial({opacity:.35}));catcher.rotation.x=-Math.PI/2;catcher.position.y=.002;catcher.receiveShadow=true;voidG.add(catcher);
 var disc=new T.Mesh(new T.CircleGeometry(3.2,64),new T.MeshBasicMaterial({color:'#2a4bd6',transparent:true,opacity:.12}));disc.rotation.x=-Math.PI/2;disc.position.set(-0.2,.004,.6);voidG.add(disc);
 var n=500,pos=new Float32Array(n*3);for(var i=0;i<n;i++){pos[i*3]=(Math.random()-.5)*30;pos[i*3+1]=Math.random()*9;pos[i*3+2]=(Math.random()-.8)*24}
 var pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pos,3));
 voidG.add(stars=new T.Points(pg,new T.PointsMaterial({color:'#9db4ff',size:.035,transparent:true,opacity:.75})));
 glowMesh=mesh(new T.PlaneGeometry(BOARD.w+.16,BOARD.h+.16),new T.MeshBasicMaterial({color:'#4c7dff',transparent:true,opacity:.35}),BOARD.x,BOARD.y,BOARD.z-.02,false);voidG.add(glowMesh);
 var sg=mesh(new T.PlaneGeometry(SCREEN.w+.12,SCREEN.h+.12),new T.MeshBasicMaterial({color:'#4c7dff',transparent:true,opacity:.35}),SCREEN.x,SCREEN.y,SCREEN.z-.005,false);voidG.add(sg);
}
function person(id){
 var o=C[id],g=new T.Group(),coat=new T.MeshPhysicalMaterial({color:o.coat,roughness:.75,sheen:.6,sheenRoughness:.6,sheenColor:new T.Color('#ffffff')}),
     skin=new T.MeshPhysicalMaterial({color:o.skin,roughness:.48,clearcoat:.15,clearcoatRoughness:.6}),hair=mat(o.hair,{roughness:.75}),leg=mat(o.leg||'#2b2f3a',{roughness:.8}),dark=mat('#1b1b1f',{roughness:.3}),white=mat('#ffffff',{roughness:.2});
 var body=new T.Group();g.add(body);
 [-.1,.1].forEach(function(x){body.add(mesh(new T.CylinderGeometry(.07,.062,.78,16),leg,x,.39,0));body.add(mesh(new T.CapsuleGeometry(.055,.09,4,10),dark,x,.045,.05)).rotation.x=Math.PI/2});
 if(o.g==='f')body.add(mesh(new T.CylinderGeometry(.2,.32,.52,28),coat,0,.82,0));
 body.add(mesh(new T.CapsuleGeometry(.23,.42,10,24),coat,0,1.2,0));
 body.add(mesh(new T.TorusGeometry(.085,.022,8,20),coat,0,1.52,0)).rotation.x=Math.PI/2;
 body.add(mesh(new T.CylinderGeometry(.058,.068,.12,14),skin,0,1.57,0));
 var head=new T.Group();head.position.set(0,1.76,0);body.add(head);
 head.add(mesh(new T.SphereGeometry(.17,40,30),skin));
 [-1,1].forEach(function(s){head.add(mesh(new T.SphereGeometry(.035,14,10),skin,s*.165,-.005,0)).scale.set(.6,1,1)});
 var cap=mesh(new T.SphereGeometry(.178,40,20,0,Math.PI*2,0,Math.PI*.5),hair);cap.rotation.x=-.28;cap.position.set(0,.014,-.014);head.add(cap);
 if(o.hs==='bun')head.add(mesh(new T.SphereGeometry(.075,24,18),hair,0,.1,-.15));
 else{var fr=mesh(new T.SphereGeometry(.12,20,12,0,Math.PI*2,0,Math.PI*.35),hair,0,.1,.06);fr.rotation.x=.55;head.add(fr)}
 var lids=[];[-.06,.06].forEach(function(x){head.add(mesh(new T.SphereGeometry(.026,16,12),white,x,.02,.145,false));
  var iris=mesh(new T.SphereGeometry(.017,14,10),mat('#2a1d14',{roughness:.2}),x,.02,.163,false);head.add(iris);
  head.add(mesh(new T.SphereGeometry(.005,8,6),mat('#ffffff',{emissive:'#ffffff'}),x+.006,.028,.178,false));
  var lid=mesh(new T.SphereGeometry(.028,16,10,0,Math.PI*2,0,Math.PI/2),skin,x,.02,.146,false);lid.rotation.x=-1.25;lid.scale.y=.15;head.add(lid);lids.push(lid);
  var brow=mesh(new T.CapsuleGeometry(.006,.045,4,8),mat(o.hair==='#9a9a9a'?'#7d7d7d':o.hair),x,.068,.158,false);brow.rotation.z=Math.PI/2+(x<0?-.12:.12);head.add(brow)});
 head.add(mesh(new T.SphereGeometry(.022,14,10),skin,0,-.012,.17)).scale.set(.9,1,1.1);
 var mouth=new T.Group();mouth.position.set(0,-.075,.157);head.add(mouth);
 var lip=mesh(new T.CapsuleGeometry(.009,.05,4,10),mat('#8c3b3b',{roughness:.4}),0,0,0,false);lip.rotation.z=Math.PI/2;mouth.add(lip);
 var inner=mesh(new T.SphereGeometry(.026,16,10),mat('#3a1414',{roughness:.6}),0,-.004,-.006,false);inner.scale.set(1,.05,.5);mouth.add(inner);
 if((o.x||[]).indexOf('specs')>-1){var gm=mat('#222',{metalness:.7,roughness:.25});[-.062,.062].forEach(function(x){head.add(mesh(new T.TorusGeometry(.036,.006,10,28),gm,x,.02,.172,false))});head.add(mesh(new T.BoxGeometry(.05,.008,.008),gm,0,.025,.174,false))}
 var arms=[];[-1,1].forEach(function(s){var piv=new T.Group();piv.position.set(s*.29,1.5,0);body.add(piv);
  piv.add(mesh(new T.CapsuleGeometry(.062,.4,8,14),coat,0,-.26,0));var hand=new T.Group();hand.position.set(0,-.53,0);piv.add(hand);
  hand.add(mesh(new T.SphereGeometry(.058,16,12),skin)).scale.set(.85,1.1,.7);hand.add(mesh(new T.CapsuleGeometry(.017,.035,4,8),skin,s*-.045,.0,.03)).rotation.z=s*.6;
  piv.rotation.z=s*.12;arms.push(piv)});
 if((o.x||[]).indexOf('notebook')>-1)arms[0].add(mesh(new T.BoxGeometry(.2,.26,.03),mat('#1240e0'),.02,-.58,.08));
 g.scale.setScalar(o.h||1);
 return {g:g,body:body,head:head,mouth:mouth,inner:inner,lids:lids,arms:arms,act:null,actT:0,blinkAt:1+Math.random()*3}}
function drawBoard(lines){
 var g=boardCtx,W=2048,H=1048;
 if(space){g.clearRect(0,0,W,H);g.fillStyle='rgba(10,18,44,.88)';g.fillRect(0,0,W,H);g.strokeStyle='rgba(143,176,255,.5)';g.lineWidth=6;g.strokeRect(3,3,W-6,H-6)}
 else{g.fillStyle='#fdfdfb';g.fillRect(0,0,W,H);g.fillStyle='rgba(0,0,0,.035)';for(var i=0;i<6;i++)g.fillRect(0,(i+1)*H/7,W,2)}
 var y=160,lh=Math.min(142,(H-130)/Math.max(lines.length,1));
 lines.forEach(function(L){var col=space?'#eef2ff':'#1f2937',wt=600,t=L;
  if(L.indexOf('# ')===0){col=space?'#8fb0ff':'#1240e0';wt=800;t=L.slice(2)}else if(L.indexOf('= ')===0){col=space?'#5ee0a0':'#15803d';wt=800;t=L.slice(2)}else if(L.indexOf('! ')===0){col=space?'#ff8f7a':'#b42318';wt=700;t=L.slice(2)}
  var size=lines.length>6?96:108,mono=/  /.test(t);
  do{g.font=wt+' '+size+'px '+(mono?'ui-monospace,Menlo,Consolas,monospace':'"Segoe Print","Bradley Hand","Chalkboard SE",system-ui,sans-serif');size-=4}while(g.measureText(t).width>W-150&&size>40);
  g.fillStyle=col;g.fillText(t,80,y);y+=lh});
 boardTex.needsUpdate=true;boardMesh.material.opacity=space?.94:1;boardMesh.material.emissiveIntensity=space?.85:.18}
function drawScreen(i){
 var g=screenCtx,W=1600,H=1045;g.fillStyle='#ffffff';g.fillRect(0,0,W,H);
 var im=figs[i];if(im&&im.complete&&im.naturalWidth){var r=Math.min((W-60)/im.naturalWidth,(H-60)/im.naturalHeight),w=im.naturalWidth*r,h=im.naturalHeight*r;
  try{g.drawImage(im,(W-w)/2,(H-h)/2,w,h);g.getImageData(0,0,1,1)}catch(e){g.fillStyle='#ffffff';g.fillRect(0,0,W,H)}}
 screenTex.needsUpdate=true}
function label(text,opt){opt=opt||{};var c=document.createElement('canvas'),g=c.getContext('2d'),fs=opt.size||96;
 g.font='800 '+fs+'px system-ui,sans-serif';var w=Math.ceil(g.measureText(text).width)+fs*.9,h=Math.ceil(fs*1.5);c.width=w;c.height=h;
 g.font='800 '+fs+'px system-ui,sans-serif';if(opt.bg){g.fillStyle=opt.bg;var r=h/2.4;g.beginPath();g.moveTo(r,0);g.arcTo(w,0,w,h,r);g.arcTo(w,h,0,h,r);g.arcTo(0,h,0,0,r);g.arcTo(0,0,w,0,r);g.fill()}
 g.fillStyle=opt.color||'#fff';g.textBaseline='middle';g.textAlign='center';g.fillText(text,w/2,h/2+fs*.04);
 var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;var s=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthTest:opt.depth!==false}));
 var k=(opt.height||.3)/h;s.scale.set(w*k,h*k,1);return s}
var EMO={idea:['!','#f5c400','#3a2a00'],'?':['?','#1240e0','#fff'],'!':['!','#b42318','#fff'],sparkle:['★','#f5c400','#3a2a00'],sweat:['…','#6fb6e8','#0f2a3d']};
function emote(id,e){var a=actors[id];if(!a||!EMO[e])return;
 if(humans){mood[id]=[{idea:'smile',sparkle:'smile','?':'ask','!':'ask',sweat:'worry'}[e],clock.getElapsedTime()+3];return}
 var d=EMO[e],s=label(d[0],{bg:d[1],color:d[2],height:.26,size:110});
 s.position.set(a.g.position.x+.18,(C[id].h||1)*2.05,a.g.position.z);s.userData={t0:clock.getElapsedTime(),life:1.8};scene.add(s);sprites.push(s)}
function clear(g){while(g.children.length){var c=g.children[0];g.remove(c)}}
function setBars(bars,instant){clear(barsG);if(!bars||!bars.length)return;
 var max=Math.max.apply(null,bars.map(function(b){return Math.abs(+b[1])||0}))||1,n=bars.length,gap=n<=3?.95:.7,cols=['#1240e0','#d9590f','#15803d','#6d28d9','#0f766e'];
 barsG.add(mesh(new T.CylinderGeometry(n*gap*.6+.3,n*gap*.6+.35,.08,48),mat('#2b3245',{roughness:.3,metalness:.4}),0,.04,0));
 bars.forEach(function(b,i){var hgt=.12+1.05*Math.abs(+b[1]||0)/max,x=(i-(n-1)/2)*gap;
  var m=mesh(new T.BoxGeometry(.34,1,.34),new T.MeshPhysicalMaterial({color:cols[i%cols.length],roughness:.25,clearcoat:.6}),x,.08,0);m.scale.y=instant?hgt:.001;m.position.y=.08+m.scale.y/2;
  m.userData={h:hgt,t0:instant?-100:clock.getElapsedTime()+i*.12};barsG.add(m);
  var v=label(String(b[2]||b[1]),{color:'#ffffff',bg:'rgba(15,23,41,.85)',height:.16,size:80});v.position.set(x,.08+hgt+.16,0);v.userData={bar:m};barsG.add(v);
  var l=label(String(b[0]),{color:'#1f2937',bg:'rgba(255,255,255,.92)',height:.11,size:70});l.position.set(x,.22,.34);barsG.add(l)})}
function setBig(text){if(bigSprite){scene.remove(bigSprite);bigSprite=null}if(!text)return;
 bigSprite=label(text,{color:'#ffffff',bg:'rgba(18,64,224,.92)',height:.34,size:120,depth:false});bigSprite.position.set(PROPS.x,1.2,PROPS.z);
 bigSprite.userData={t0:clock.getElapsedTime(),s0:bigSprite.scale.clone()};scene.add(bigSprite)}
function setPlot(p,instant){clear(plotG);if(!p)return;
 var X=p.x||[0,1,''],Y=p.y||[0,1,''],W=PLOT.w,H=PLOT.h,ox=-W/2,now=clock.getElapsedTime(),k=0;
 var sx=function(v){return ox+(v-X[0])/((X[1]-X[0])||1)*W},sy=function(v){return (v-Y[0])/((Y[1]-Y[0])||1)*H};
 var ax=mat('#e8ecf7',{roughness:.3,metalness:.2});
 plotG.add(mesh(new T.BoxGeometry(W+.12,.022,.022),ax,0,0,0));plotG.add(mesh(new T.BoxGeometry(.022,H+.12,.022),ax,ox,H/2,0));
 var xl=label(X[2]||'',{color:'#e8ecf7',height:.12,size:80});xl.position.set(W/2+.18,-.02,0);plotG.add(xl);
 var yl=label(Y[2]||'',{color:'#e8ecf7',height:.12,size:80});yl.position.set(ox+yl.scale.x/2+.06,H+.1,0);plotG.add(yl);
 (p.areas||[]).forEach(function(a){var sh=new T.Shape();a.pts.forEach(function(q,i){var px=sx(q[0]),py=sy(q[1]);i?sh.lineTo(px,py):sh.moveTo(px,py)});
  var m=new T.Mesh(new T.ShapeGeometry(sh),new T.MeshBasicMaterial({color:a.color||'#15803d',transparent:true,opacity:.0,side:T.DoubleSide,depthWrite:false}));m.position.z=-.01;
  m.userData={fade:.42,t0:instant?-100:now+.6};plotG.add(m);
  if(a.label){var cx=0,cy=0;a.pts.forEach(function(q){cx+=sx(q[0]);cy+=sy(q[1])});var l=label(a.label,{color:'#ffffff',height:.12,size:80});l.position.set(cx/a.pts.length,cy/a.pts.length,.02);plotG.add(l)}});
 (p.curves||[]).forEach(function(c,ci){var pts=c.pts.map(function(q){return new T.Vector3(sx(q[0]),sy(q[1]),0)});if(pts.length<2)return;
  var path=new T.CatmullRomCurve3(pts,false,'catmullrom',0),geo=new T.TubeGeometry(path,Math.max(24,pts.length*3),.022,10,false);
  var m=new T.Mesh(geo,new T.MeshPhysicalMaterial({color:c.color||['#8fb0ff','#ffb347','#5ee0a0','#ff8f7a'][ci%4],roughness:.25,clearcoat:.8,emissive:c.color||'#3050c0',emissiveIntensity:.25}));
  m.castShadow=true;m.userData={draw:geo.index.count,t0:instant?-100:now+ci*.35};geo.setDrawRange(0,instant?Infinity:0);plotG.add(m);
  if(c.label){var e=pts[pts.length-1],l=label(c.label,{color:'#0b1020',bg:c.color||'#8fb0ff',height:.12,size:70});l.position.set(e.x+.12,e.y+.08,0);plotG.add(l)}});
 (p.points||[]).forEach(function(q,i){var px=sx(q.x),py=sy(q.y),d=new T.Mesh(new T.SphereGeometry(.045,20,14),new T.MeshPhysicalMaterial({color:'#ffd84d',emissive:'#ffb000',emissiveIntensity:.6,roughness:.2}));
  d.position.set(px,py,0);d.userData={pop:1,t0:instant?-100:now+1+i*.25};d.scale.setScalar(instant?1:.001);plotG.add(d);
  var dm=new T.LineDashedMaterial({color:'#9db4ff',dashSize:.04,gapSize:.03,transparent:true,opacity:.8});
  [[px,py,px,0],[px,py,ox,py]].forEach(function(s){var lg=new T.BufferGeometry().setFromPoints([new T.Vector3(s[0],s[1],0),new T.Vector3(s[2],s[3],0)]);var ln=new T.Line(lg,dm);ln.computeLineDistances();plotG.add(ln)});
  if(q.label){var l=label(q.label,{color:'#0b1020',bg:'#ffd84d',height:.11,size:70});l.position.set(px+.16,py+.12,.02);plotG.add(l)}})}
function loadModel(name,cb){var spec=models[name];if(!spec||!loader)return;
 if(gltf[name]){if(gltf[name].scene)cb(gltf[name]);else gltf[name].push(cb);return}
 gltf[name]=[cb];
 var done=function(g){var q=gltf[name];g.scene.traverse(function(o){if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  var bb=new T.Box3().setFromObject(g.scene),sz=bb.getSize(new T.Vector3());g.h0=sz.y||1;g.c0=bb.getCenter(new T.Vector3());g.b0=bb.min.y;gltf[name]=g;q.forEach(function(f){f(g)})},fail=function(){gltf[name]=null};
 if(spec.js){ // models ship as .js (base64 GLB): artifacts serve scripts, not .glb
  var go=function(){try{var s=atob((window.__GLB||{})[name]||''),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);PEOPLE.parseGLB(u.buffer,done,fail)}catch(e){fail()}};
  if(window.__GLB&&window.__GLB[name])go();else{var el=document.createElement('script');el.src=spec.js;el.onload=go;el.onerror=fail;document.head.appendChild(el)}}
 else loader.load(assetBase+spec.file,done,undefined,fail)}
function setShow(list,instant){clear(showG);mixers=[];if(!list||!list.length)return;var now=clock.getElapsedTime();
 list.forEach(function(it,ii){var n=Math.max(1,Math.min(it.n||1,60)),lay=it.layout||(n>12?'grid':'row'),h=it.h||(models[it.m]||{}).h||.4,at=it.at||[PROPS.x,PROPS.z];
  loadModel(it.m,function(g){for(var i=0;i<n;i++){var o=(T.SkeletonUtils&&g.animations.length)?T.SkeletonUtils.clone(g.scene):g.scene.clone(true),s=h/g.h0;o.scale.setScalar(s);
   var x=0,y=-g.b0*s,z=0,cols=Math.ceil(Math.sqrt(n*1.6));
   if(lay==='stack'){x=(Math.random()-.5)*.02;y+=i*h*.55}else if(lay==='ring'){var a=i/n*Math.PI*2;x=Math.cos(a)*.9;z=Math.sin(a)*.9}
   else if(lay==='grid'){x=(i%cols-(cols-1)/2)*h*1.1;z=(Math.floor(i/cols))*h*1.1-.4}else{x=(i-(n-1)/2)*h*1.4}
   o.position.set(at[0]+x,y,at[1]+z);o.rotation.y=lay==='grid'?(Math.random()-.5)*.6:0;o.userData={pop:s,t0:instant?-100:now+ii*.2+i*.05};o.scale.setScalar(instant?s:.001);showG.add(o);
   if(g.animations.length&&it.anim){var mx=new T.AnimationMixer(o),clip=T.AnimationClip.findByName(g.animations,it.anim)||g.animations[0];mx.clipAction(clip).play();mixers.push(mx)}}})})}
function setSpace(on,instant){if(on===space)return;
 var swap=function(){space=on;roomG.visible=!on;voidG.visible=on;var bg=on?'#070b1c':'#1c2232';scene.background=new T.Color(bg);scene.fog.color.set(bg);scene.fog.near=on?10:9;scene.fog.far=on?26:16;
  drawBoard(lastBoard?lastBoard.split('\n'):[]);};
 if(instant||reduce||!flash){swap();return}
 flash.style.opacity='1';setTimeout(function(){swap();flash.style.opacity='0'},330)}
function headPos(id){if(humans&&humans[id])return humans[id].head();var a=actors[id],h=(C[id].h||1);return new T.Vector3(a.g.position.x,1.72*h,a.g.position.z)}
function shotFor(name){
 if(name==='board')return humans?[[-.95,1.56,2.2],[-1.02,1.46,BOARD.z]]:[[BOARD.x+.05,1.62,1.95],[BOARD.x,1.6,BOARD.z]]; // the teacher stays in frame beside the board
 if(name==='screen')return [[SCREEN.x-.15,1.95,1.75],[SCREEN.x,1.98,SCREEN.z]];
 if(name==='props')return [[PROPS.x+.25,1.75,PROPS.z+4.0],[PROPS.x,1.0,PROPS.z]];
 if(name==='plot')return [[PLOT.x+.1,PLOT.y+PLOT.h*.6,PLOT.z+3.35],[PLOT.x,PLOT.y+PLOT.h*.55,PLOT.z]];
 if(name==='space')return [[3.4,2.6,5.6],[-.3,1.2,-.2]];
 if(actors[name]){var p=headPos(name);side=-side;if(humans)return [[p.x+(name==='prof'?.5:-.45)+.2*side,p.y+.03,p.z+1.5],[p.x+(name==='prof'?.12:-.08),p.y-.13,p.z]];return [[p.x+.62*side,p.y+.05,p.z+1.75],[p.x,p.y-.08,p.z]]}
 return humans?[[-.05,1.62,5.3],[-.1,1.24,-.6]]:[[.1,1.8,6.3],[.05,1.3,-.6]]}
function setShot(name){var s=shotFor(name||'wide');shot={pos:new T.Vector3().fromArray(s[0]),look:new T.Vector3().fromArray(s[1]),t0:clock.getElapsedTime(),name:name};
 cam.position.copy(shot.pos);cam.lookAt(shot.look)}
function mount(h){
 host=h;css();host.classList.add('t3d');host.innerHTML='';
 rib=document.createElement('div');rib.className='rib';flash=document.createElement('div');flash.className='flash';
 try{if(!T)throw 0;R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});ok=true}catch(e){ok=false}
 if(!ok){fallback=document.createElement('div');fallback.className='fb';fallback.textContent='3D is not available in this browser: the whiteboard is shown instead.';host.appendChild(fallback);host.appendChild(rib);return}
 R.setPixelRatio(Math.min(devicePixelRatio||1,1.75));R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.0;R.physicallyCorrectLights=false;
 R.domElement.setAttribute('role','img');R.domElement.setAttribute('aria-label','3D animated lesson');host.appendChild(R.domElement);host.appendChild(rib);host.appendChild(flash);
 scene=new T.Scene();scene.background=new T.Color('#1c2232');scene.fog=new T.Fog('#1c2232',9,16);
 cam=new T.PerspectiveCamera(38,16/9,.05,60);clock=new T.Clock();
 try{envLight()}catch(e){}
 scene.add(new T.HemisphereLight('#fff6e8','#6b5a48',.45));
 var sun=new T.DirectionalLight('#fff1dc',1.5);sun.position.set(-3.5,4.6,3.8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 var sh=sun.shadow.camera;sh.left=-5;sh.right=5;sh.top=4;sh.bottom=-2;sh.near=.5;sh.far=14;sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;sun.shadow.radius=4;scene.add(sun);
 var rim=new T.DirectionalLight('#9db4ff',.45);rim.position.set(3,3,-3);scene.add(rim);
 var spot=new T.SpotLight('#ffffff',.5,8,.6,.5);spot.position.set(BOARD.x,3.2,1.2);spot.target.position.set(BOARD.x,BOARD.y,BOARD.z);scene.add(spot);scene.add(spot.target);
 room();voidSpace();
 var b=canvasTex(2048,1048);boardCtx=b[0];boardTex=b[1];
 boardMesh=mesh(new T.PlaneGeometry(BOARD.w,BOARD.h),new T.MeshStandardMaterial({map:boardTex,roughness:.35,emissive:'#ffffff',emissiveMap:boardTex,emissiveIntensity:.18,transparent:true}),BOARD.x,BOARD.y,BOARD.z+.012,false);scene.add(boardMesh);
 var s=canvasTex(1600,1045);screenCtx=s[0];screenTex=s[1];
 screenMesh=mesh(new T.PlaneGeometry(SCREEN.w,SCREEN.h),new T.MeshBasicMaterial({map:screenTex,toneMapped:false}),SCREEN.x,SCREEN.y,SCREEN.z+.025,false);scene.add(screenMesh);
 stageG=new T.Group();scene.add(stageG);barsG=new T.Group();barsG.position.set(PROPS.x,0,PROPS.z);stageG.add(barsG);
 plotG=new T.Group();plotG.position.set(PLOT.x,PLOT.y,PLOT.z);stageG.add(plotG);showG=new T.Group();stageG.add(showG);
 if(T.GLTFLoader)loader=new T.GLTFLoader();
 Object.keys(C).forEach(function(id){var a=person(id);actors[id]=a;scene.add(a.g)});
 new ResizeObserver(size).observe(host);size();
 if('IntersectionObserver' in window)new IntersectionObserver(function(e){visible=e[0].isIntersecting}).observe(host);
 setShot('wide');loop()}
function size(){if(!ok)return;var w=host.clientWidth||640,h=Math.round(w*9/16);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
function people(specs){ // swap in the realistic people once their files are here (the simple figures stay if they can't load)
 if(peopleAsked||!ok||!window.PEOPLE&&typeof PEOPLE==='undefined')return;peopleAsked=true;
 Object.keys(actors).forEach(function(id){actors[id].g.visible=false});
 var wait=document.createElement('div');wait.className='rib';wait.style.cssText='left:50%;top:auto;bottom:14px;transform:translateX(-50%)';wait.textContent='Bringing in the class…';host.appendChild(wait);
 PEOPLE.load(specs,function(ps){Object.keys(ps).forEach(function(id){var p=SPOT[id],h=ps[id];h.g.position.set(p[0],0,p[1]);h.g.rotation.y=p[2];scene.add(h.g);h.pose()});humans=ps;wait.remove();if(shot)setShot(shot.name)},
  function(){Object.keys(actors).forEach(function(id){actors[id].g.visible=true});wait.remove()})}
function speak(){var s=speech&&speech();if(s)return s;return {playing:!!(audio&&!audio.paused),text:'',p:0}}
function moveHumans(dt,t,lv){
 var sp=speak(),board=new T.Vector3(BOARD.x,BOARD.y,BOARD.z),eye=cam.position;
 Object.keys(humans).forEach(function(id){var h=humans[id],talking=speaker===id&&sp.playing,look;
  if(talking){var glance=(t+turn*2.3)%9;look=h.one&&h.one===h.acts.point&&h.one.time<1.8?board:id==='prof'?(glance>7?headPos('maya'):eye):(glance>5.5?eye:headPos('prof'))}
  else look=speaker&&sp.playing?(shot&&(shot.name==='board'||shot.name==='plot')&&id!=='prof'?board:headPos(speaker)):eye;
  var md=mood[id];h.update(dt,t,{talking:talking,playing:sp.playing,text:sp.text,p:sp.p,level:talking?lv:-1,look:look,mood:md&&t<md[1]?md[0]:'',still:reduce})})}
function decodeEnv(b64){try{var s=atob(b64||''),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.length?u:null}catch(e){return null}}
function setScene(a){
 sc=a;beats=(a&&a.beats)||[];lastBoard='';lastScreen=-1;lastBars='';lastPlot='';lastShow='';speaker=null;env=decodeEnv(a&&a.env);
 if(a&&a.assets)assetBase=a.assets;if(a&&a.models)models=a.models;
 figs=((a&&a.screens)||[]).map(function(u,i){var im=new Image();im.onload=function(){if(lastScreen===i)drawScreen(i)};im.src=u;return im});
 if(!ok)return;
 Object.keys(actors).forEach(function(id){var a=actors[id],p=SPOT[id];a.g.position.set(p[0],0,p[1]);a.g.rotation.y=p[2];a.act=null});
 mood={};if(a&&a.people)people(a.people);if(humans)Object.keys(humans).forEach(function(id){humans[id].pose()});
 setSpace(false,true);drawBoard([]);drawScreen(-1);setBars(null);setBig(null);setPlot(null);setShow(null);rib.textContent='';
 sprites.forEach(function(s){scene.remove(s)});sprites=[];
 beats.forEach(function(b){(b[1].show||[]).forEach(function(it){loadModel(it.m,function(){})})})}
function stateAt(k){var st={board:[],screen:-1,rb:'',bars:null,cam:'wide',sp:null,space:false,plot:null,show:null};
 beats.forEach(function(b){if(b[0]>k)return;var o=b[1];if(o.board)st.board=o.board;if('screen' in o)st.screen=o.screen;if(o.rb)st.rb=o.rb;
  if('bars' in o)st.bars=o.bars;if('plot' in o)st.plot=o.plot;if('show' in o)st.show=o.show;if('space' in o)st.space=o.space;if(o.cam)st.cam=o.cam;if(b[0]===k)st.sp=o.sp||null});
 return st}
function beatAt(k){for(var i=0;i<beats.length;i++)if(beats[i][0]===k)return beats[i][1];return null}
function apply(k,instant){
 if(!sc)return;var st=stateAt(k);if(rib)rib.textContent=st.rb;
 if(!ok){if(fallback)fallback.textContent=(st.board.map(function(l){return l.replace(/^[#=!] /,'')}).join('\n'))||'';return}
 setSpace(k>=0&&st.space,instant);
 var key=st.board.join('\n');if(key!==lastBoard){lastBoard=key;drawBoard(st.board)}
 var si=st.screen<0&&figs.length?0:st.screen;if(si!==lastScreen){lastScreen=si;drawScreen(si)}
 var bk=JSON.stringify(st.bars);if(bk!==lastBars){lastBars=bk;setBars(st.bars,instant)}
 boardMesh.visible=!(st.plot&&space);glowMesh.visible=boardMesh.visible; // one thing to look at: the graph replaces the board
 var pk=JSON.stringify(st.plot);if(pk!==lastPlot){lastPlot=pk;setPlot(st.plot,instant)}
 var sk=JSON.stringify(st.show);if(sk!==lastShow){lastShow=sk;setShow(st.show,instant)}
 speaker=k>=0?st.sp:null;var b=beatAt(k);
 if(!instant&&b){turn++;if(b.act)Object.keys(b.act).forEach(function(id){if(humans&&humans[id]){if(!reduce)humans[id].act(b.act[id]);return}if(actors[id]){actors[id].act=b.act[id];actors[id].actT=clock.getElapsedTime()}});
  if(b.emo)Object.keys(b.emo).forEach(function(id){emote(id,b.emo[id])});setBig(b.big||null)}else setBig(null);
 setShot(k<0?'wide':st.cam)}
function level(){if(!audio||audio.paused||!env)return -1; // no recording playing: lip-sync comes from the words alone
 var i=Math.floor(audio.currentTime*25);return i<env.length?env[i]/255:0}
function loop(){requestAnimationFrame(loop);if(!visible||document.hidden)return;
 var dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime,lv=level(),playing=!!(audio&&!audio.paused);
 mixers.forEach(function(m){m.update(dt)});
 if(humans)moveHumans(dt,t,lv);
 Object.keys(actors).forEach(function(id){var a=actors[id],p=SPOT[id];if(!a.g.visible)return;
  a.body.position.y=reduce?0:Math.sin(t*1.6+p[0])*.006;a.body.rotation.z=reduce?0:Math.sin(t*.7+p[0])*.012;
  var talking=speaker===id&&(playing||!audio),open=0;
  if(talking)open=lv>=0?Math.min(1,lv*1.6):Math.abs(Math.sin(t*13+Math.sin(t*4.7)*2))*.7;
  a.inner.scale.y+=((.05+open*.9)-a.inner.scale.y)*.45;a.mouth.scale.x+=((1+open*.25)-a.mouth.scale.x)*.4;
  if(t>a.blinkAt){var bt=t-a.blinkAt;a.lids.forEach(function(l){l.scale.y=bt<.07?.15+bt/.07*.85:bt<.16?1-(bt-.07)/.09*.85:.15});if(bt>.16)a.blinkAt=t+2+Math.random()*3.5}
  var tgt=speaker&&speaker!==id?headPos(speaker):cam.position.clone();
  var dx=tgt.x-a.g.position.x,dz=tgt.z-a.g.position.z,yaw=Math.atan2(dx,dz)-a.g.rotation.y;yaw=Math.max(-.7,Math.min(.7,yaw));
  a.head.rotation.y+=(yaw-a.head.rotation.y)*.08;a.head.rotation.x+=((talking?Math.sin(t*2.6)*.05+open*.04:0)-a.head.rotation.x)*.2;
  var e=t-a.actT,L=a.arms[0],Rr=a.arms[1];L.rotation.x+=(0-L.rotation.x)*.1;Rr.rotation.x+=(0-Rr.rotation.x)*.1;L.rotation.z+=(-.12-L.rotation.z)*.1;Rr.rotation.z+=(.12-Rr.rotation.z)*.1;
  a.g.position.y=0;a.body.rotation.x=0;
  if(talking&&!a.act){Rr.rotation.x=-.3-Math.sin(t*2.2)*.22-open*.15;Rr.rotation.z=.25+Math.sin(t*1.3)*.05;L.rotation.x=-.12-Math.sin(t*1.7+1)*.08}
  if(a.act&&e<1.6&&!reduce){var q=Math.sin(Math.min(1,e/1.6)*Math.PI);
   if(a.act==='point'){Rr.rotation.x=-1.9*q;Rr.rotation.z=(id==='prof'?.55:-.3)*q}
   else if(a.act==='wave'){Rr.rotation.z=2.5*q+Math.sin(e*14)*.25*q}
   else if(a.act==='jump'){a.g.position.y=Math.abs(Math.sin(e*Math.PI*1.25))*.22*q;L.rotation.z=-1.2*q;Rr.rotation.z=1.2*q}
   else if(a.act==='shake'){a.head.rotation.y+=Math.sin(e*18)*.35*q}
   else if(a.act==='bow'||a.act==='slump'){a.body.rotation.x=.35*q}
   else if(a.act==='puff'){L.rotation.z=-.5*q;Rr.rotation.z=.5*q}}
  else if(a.act&&e>=1.6)a.act=null});
 barsG.children.forEach(function(m){var u=m.userData;if(u&&u.h){var p=Math.max(0,Math.min(1,(t-u.t0)/.7)),ease=1-Math.pow(1-p,3);m.scale.y=Math.max(.001,u.h*ease);m.position.y=.08+m.scale.y/2}
  if(u&&u.bar)m.position.y=.08+u.bar.scale.y+.16});
 plotG.children.forEach(function(m){var u=m.userData;if(!u)return;var p=Math.max(0,Math.min(1,(t-u.t0)/1.4));
  if(u.draw)m.geometry.setDrawRange(0,Math.floor(u.draw*(1-Math.pow(1-p,2))/3)*3);if(u.fade)m.material.opacity=u.fade*p;if(u.pop){var q=Math.max(0,Math.min(1,(t-u.t0)/.4));m.scale.setScalar(Math.max(.001,1-Math.pow(1-q,3)))}});
 showG.children.forEach(function(o){var u=o.userData;if(u&&u.pop){var q=Math.max(0,Math.min(1,(t-u.t0)/.45));o.scale.setScalar(Math.max(.001,u.pop*(1-Math.pow(1-q,3))))}});
 if(bigSprite){var pp=Math.min(1,(t-bigSprite.userData.t0)/.35),s=.6+.4*(1-Math.pow(1-pp,3));bigSprite.material.opacity=pp;bigSprite.position.y=1.2+(reduce?0:Math.sin(t*2)*.02);bigSprite.scale.copy(bigSprite.userData.s0).multiplyScalar(s)}
 sprites=sprites.filter(function(s){var u=s.userData,e=t-u.t0;if(e>u.life){scene.remove(s);return false}s.position.y+=.0025;s.material.opacity=e<.2?e/.2:Math.max(0,1-(e-1.2)/.6);return true});
 if(space&&!reduce)stars.rotation.y=t*.01;
 if(shot&&!reduce){var e2=t-shot.t0,dir=shot.look.clone().sub(shot.pos),push=Math.min(e2/14,1)*(shot.name==='wide'||shot.name==='space'?.14:.09);
  cam.position.copy(shot.pos).addScaledVector(dir,push);
  if(shot.name==='space'||(space&&shot.name==='plot')){var ang=Math.sin(e2*.12)*.18,v=cam.position.clone().sub(shot.look);v.applyAxisAngle(new T.Vector3(0,1,0),ang);cam.position.copy(shot.look).add(v)}
  cam.position.x+=Math.sin(e2*.25)*.03;cam.position.y+=Math.sin(e2*.37)*.01;cam.lookAt(shot.look)}
 R.render(scene,cam)}
function cast(o){Object.keys(o).forEach(function(k){C[k]=Object.assign(C[k]||{},o[k])})}
function bindAudio(a){audio=a}
function bindSpeech(f){speech=f}
return {mount:mount,setScene:setScene,apply:apply,cast:cast,bindAudio:bindAudio,bindSpeech:bindSpeech,ready:function(){return !!humans},faces:function(){return humans?Object.keys(humans).map(function(id){return id+':'+humans[id].range('AA').toFixed(3)}):[]},C:C,BG:{},P:{},E:EMO,is3d:true};
})();

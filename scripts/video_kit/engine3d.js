/* ===== 3D stage: a daylit classroom (students at desks, a teacher at the board) that can open into a "void" space =====
   three.js r149 (global THREE) + vendor/gltf-loader.js + people.js, drawn live by the viewer's GPU. The room and its light
   are prepared ahead by classroom.py, so a phone only has to show them.
   mount(host) · setScene(anim) · apply(lineIndex, instant) · bindAudio(audio) · bindSpeech(fn → {playing, text, p})
   anim = {beats, screens: [figure urls], env: base64 loudness (25/s), models, people, room: {js, light}, font: [[url, range]]}
   A beat is [line, {...}]:
     sp     who speaks (prof | maya | leo | sam)     board  whiteboard lines ('# ' heading, '= ' answer, '! ' warning), written by hand
     graph  {x, y, curves, points, areas} or {bars: [[label, value, text]], y}: drawn stroke by stroke on the right half of the board
     hand   true (the speaker raises a hand first) or [ids]     screen  figure index on the wall screen      rb  ribbon text
     cam    wide | class | board | graph | screen | props | prof | maya | leo | sam | over (over a student's shoulder) | plot | space
     act    {id: nod|no|think|shrug|wave}     emo {id: idea|?|!|sparkle|sweat}     big  a key phrase, low on the screen
     space  true: open the void space; false: back to class.   In the void: plot (3D graph), bars (3D), show (models) */
var ANIM=(function(){
if(window.THREE&&THREE.ColorManagement)THREE.ColorManagement.legacyMode=false; // colours are sRGB, as in CSS
var T=window.THREE,ROW=[1.96,3.41,4.86],MARK={L:[-2.6,-.78,.42],R:[1.62,-.72,-.42],V:[-2.3,-.2,.5]};
var SEAT={maya:[-.75,ROW[0]],leo:[.75,ROW[0]],sam:[2.25,ROW[0]],d1:[-2.25,ROW[1]],d2:[.75,ROW[1]],d3:[-.75,ROW[2]]};
var BOARD={x:-.55,y:1.72,z:-1.485,w:3.2,h:1.64},SCREEN={x:2.55,y:1.85,z:-1.44,w:1.9,h:1.24},PLOT={x:-.4,y:.62,z:.45,w:2.3,h:1.55},DESK={x:2.75,y:.752,z:-.22},PROPS={x:-.25,z:1.25};
var host,R,scene,cam,clock,ok=false,sc=null,beats=[],roomG,voidG,stageG,barsG,plotG,showG,stars,sun,
    boardTex,boardCtx,boardMesh,screenTex,screenCtx,screenMesh,glowMesh,figs=[],rib,flash,fallback,cap,wait,
    ink=[],graph=null,graphT=0,boardLive=false,lastBoard='',lastGraph='null',lastScreen=-1,lastBars='null',lastPlot='null',lastShow='null',
    shot=null,cur=-1,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,visible=true,speaker=null,lastStudent='maya',space=false,mark='L',
    audio=null,speech=null,humans={},asked=false,isReady=false,mood={},turn=0,writeAt=-9,target=null,env=null,mixers=[],gltf={},assetBase='assets/',models={},FONT='"Marker","Segoe Print","Bradley Hand",system-ui,sans-serif',cut=false,raised=null,lineT=-99;
function css(){if(document.getElementById('t3dcss'))return;var s=document.createElement('style');s.id='t3dcss';
 s.textContent='.theatre.t3d{position:relative;aspect-ratio:16/9;background:#20242c}.theatre.t3d canvas{display:block;width:100%;height:100%}'+
 '.t3d .rib{position:absolute;left:12px;top:10px;background:rgba(15,23,41,.82);color:#fff;font:700 13px/1.2 system-ui,sans-serif;padding:7px 12px;border-radius:6px;pointer-events:none;max-width:70%}.t3d .rib:empty{display:none}'+
 '.t3d .key{position:absolute;left:50%;bottom:7%;transform:translate(-50%,12px);opacity:0;background:rgba(255,255,255,.96);color:#14161c;font:800 clamp(17px,3.4vw,30px)/1.15 system-ui,sans-serif;padding:.45em .8em;border-radius:10px;pointer-events:none;transition:opacity .35s,transform .35s;white-space:nowrap;max-width:94%}.t3d .key.on{opacity:1;transform:translate(-50%,0)}'+
 '.t3d .load{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);background:rgba(15,23,41,.82);color:#fff;font:600 13px/1.2 system-ui,sans-serif;padding:8px 14px;border-radius:999px;white-space:nowrap}'+
 '.t3d .flash{position:absolute;inset:0;background:#05070f;opacity:0;pointer-events:none;transition:opacity .32s ease}'+
 '.t3d .fb{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:18px;background:#fdfdfb;color:#1f2937;font:600 15px/1.5 system-ui,sans-serif;white-space:pre-line}';
 document.head.appendChild(s)}
function mat(c,o){return new T.MeshStandardMaterial(Object.assign({color:c,roughness:.6,metalness:0},o||{}))}
function mesh(g,m,x,y,z,sh){var o=new T.Mesh(g,m);o.position.set(x||0,y||0,z||0);if(sh!==false){o.castShadow=true;o.receiveShadow=true}return o}
function canvasTex(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=8;return [c.getContext('2d'),t]}
function ease(x){return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}
function out(x){return 1-Math.pow(1-Math.max(0,Math.min(1,x)),3)}
function script(url){return new Promise(function(yes,no){var e=document.createElement('script');e.src=url;e.onload=yes;e.onerror=function(){no(new Error('could not load '+url))};document.head.appendChild(e)})}
/* ---- the room: small tiling textures × one picture of the light, traced ahead of time (square-root coded, 0–4) ---- */
function loadRoom(spec){
 return Promise.all([script(spec.js).then(function(){return new Promise(function(yes,no){var s=atob(window.__GLB.room),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);delete window.__GLB.room;PEOPLE.parseGLB(u.buffer,yes,no)})}),
  new Promise(function(yes,no){new T.TextureLoader().load(spec.light,yes,undefined,no)})]).then(function(r){
  var room=r[0].scene,lm=r[1],shade=[];lm.flipY=false;lm.encoding=T.LinearEncoding;lm.anisotropy=4;
  room.traverse(function(o){if(!o.isMesh)return;var g=o.geometry;if(!g.attributes.uv2&&g.attributes.uv1)g.setAttribute('uv2',g.attributes.uv1);
   var m=o.material,b=new T.MeshBasicMaterial({map:m.map||null,side:T.DoubleSide,color:m.map?0xffffff:m.color});b.name=m.name;
   if(m.name==='sky'||m.name==='lamp'){b.map=m.emissiveMap||null;b.color=new T.Color(m.emissiveMap?0xffffff:0xfffdf6).multiplyScalar(m.name==='sky'?1.7:1.9)}
   else{b.lightMap=lm;b.onBeforeCompile=function(s){s.fragmentShader=s.fragmentShader.replace('#include <lightmap_fragment>','').replace(/vec4 lightMapTexel[^;]*;/,'vec4 lightMapTexel=texture2D(lightMap,vUv2);').replace(/reflectedLight\.indirectDiffuse \+= lightMapTexel\.rgb[^;]*;/,'reflectedLight.indirectDiffuse+=lightMapTexel.rgb*lightMapTexel.rgb*4.0*0.62;')}}
   if(b.map)b.map.anisotropy=8;o.material=b;if(/^(floor|desk|chair2?)$/.test(m.name))shade.push(o)});
  shade.forEach(function(o){var s=new T.Mesh(o.geometry,new T.ShadowMaterial({opacity:.34,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));s.receiveShadow=true;o.add(s)});
  try{var pm=new T.PMREMGenerator(R),es=new T.Scene();room.position.set(0,-1.35,-1.6);es.add(room);room.updateMatrixWorld(true);scene.environment=pm.fromScene(es,.02,.05,30).texture;pm.dispose()}catch(e){}
  room.position.set(0,0,0);roomG.add(room);room.updateMatrixWorld(true)})}
function voidSpace(){
 voidG=new T.Group();voidG.visible=false;scene.add(voidG);
 var grid=new T.GridHelper(40,80,'#3b5bdb','#1c2a55');grid.material.transparent=true;grid.material.opacity=.55;voidG.add(grid);
 var catcher=new T.Mesh(new T.PlaneGeometry(40,40),new T.ShadowMaterial({opacity:.35}));catcher.rotation.x=-Math.PI/2;catcher.position.y=.002;catcher.receiveShadow=true;voidG.add(catcher);
 var n=500,pos=new Float32Array(n*3);for(var i=0;i<n;i++){pos[i*3]=(Math.random()-.5)*30;pos[i*3+1]=Math.random()*9;pos[i*3+2]=(Math.random()-.8)*24}
 var pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pos,3));
 voidG.add(stars=new T.Points(pg,new T.PointsMaterial({color:'#9db4ff',size:.035,transparent:true,opacity:.75})));
 glowMesh=mesh(new T.PlaneGeometry(BOARD.w+.12,BOARD.h+.12),new T.MeshBasicMaterial({color:'#4c7dff',transparent:true,opacity:.35}),BOARD.x,BOARD.y,BOARD.z-.02,false);voidG.add(glowMesh)}
/* ---- the whiteboard: lines are written left to right, graphs are drawn stroke by stroke ---- */
function inks(){return space?{tx:'#eef2ff',h:'#8fb0ff',a:'#5ee0a0',w:'#ff8f7a',ax:'#c9d6ff',c:['#8fb0ff','#ffb347','#5ee0a0','#ff8f7a']}:{tx:'#23262d',h:'#1746c8',a:'#13793b',w:'#c02a1c',ax:'#3a3f49',c:['#1746c8','#d2590f','#13793b','#8a2fb0']}}
function drawBoard(t){
 if(!boardCtx)return;var g=boardCtx,W=2048,H=1050,K=inks(),done=true;
 if(space){g.clearRect(0,0,W,H);g.fillStyle='rgba(10,18,44,.88)';g.fillRect(0,0,W,H)}
 else{var gr=g.createLinearGradient(0,0,W*.4,H);gr.addColorStop(0,'#f4f6f6');gr.addColorStop(.5,'#fbfbfa');gr.addColorStop(1,'#eceeee');g.fillStyle=gr;g.fillRect(0,0,W,H)}
 var X=70,maxW=graph?840:W-150,n=ink.length,lh=Math.min(150,(H-90)/Math.max(n,1)),y=60+lh*.62,size=n>6?104:122;
 g.textBaseline='alphabetic';g.textAlign='left';
 ink.forEach(function(L){g.font=size+'px '+FONT;var w=g.measureText(L.t).width;L.s=w>maxW?Math.max(54,size*maxW/w):size});
 ink.forEach(function(L){var p=Math.max(0,Math.min(1,(t-L.t0)/L.d));if(p<1)done=false;
  if(p>0){g.font=L.s+'px '+FONT;var w=g.measureText(L.t).width;g.save();g.beginPath();g.rect(X-12,y-L.s*1.05,(w+30)*p+12,L.s*1.5);g.clip();
   g.fillStyle=L.k==='#'?K.h:L.k==='='?K.a:L.k==='!'?K.w:K.tx;g.fillText(L.t,X,y);if(L.k==='#')g.fillRect(X,y+L.s*.16,w,5);g.restore();if(p<1)target=[X+w*p,y-L.s*.3]}
  y+=lh});
 if(graph&&!drawGraph(g,t-graphT,K))done=false;
 boardTex.needsUpdate=true;boardLive=!done}
function nice(lo,hi,n){var span=hi-lo||1,raw=span/n,mag=Math.pow(10,Math.floor(Math.log10(raw))),st=[1,2,2.5,5,10].map(function(k){return k*mag}).sort(function(a,b){return Math.abs(a-raw)-Math.abs(b-raw)})[0],v=Math.ceil(lo/st-1e-9)*st,o=[];while(v<=hi+1e-9){o.push(+v.toFixed(8));v+=st}return o}
function fmt(v){return (Math.round(v*100)/100).toLocaleString('en-US').replace('-','−')}
function stroke(g,pts,p,c,w){ // the first share p of a line, as a marker would draw it
 var tot=0,seg=[],i;for(i=1;i<pts.length;i++){var d=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);seg.push(d);tot+=d}
 var left=tot*Math.max(0,Math.min(1,p));if(left<=0)return;g.strokeStyle=c;g.lineWidth=w;g.lineCap=g.lineJoin='round';g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
 for(i=1;i<pts.length&&left>0;i++){var k=Math.min(1,left/(seg[i-1]||1)),x=pts[i-1][0]+(pts[i][0]-pts[i-1][0])*k,y=pts[i-1][1]+(pts[i][1]-pts[i-1][1])*k;g.lineTo(x,y);left-=seg[i-1];if(p<1)target=[x,y]}
 g.stroke()}
function drawGraph(g,t,K){ // the right half of the board; returns true when the drawing is finished
 var L=1130,Tp=120,W=830,H=740,q=graph,f=function(s){g.font=s+'px '+FONT};
 stroke(g,[[L,Tp-20],[L,Tp+H],[L+W+20,Tp+H]],t/.7,K.ax,8);
 if(q.bars){var hi=Math.max.apply(null,q.bars.map(function(b){return +b[1]}))||1,sl=W/q.bars.length,bw=Math.min(170,sl*.56);
  q.bars.forEach(function(b,i){var p=out((t-.6-i*.55)/.8),h=(H-90)*(+b[1])/hi*p,x=L+sl*(i+.5)-bw/2;if(p<=0)return;g.globalAlpha=space?.9:.82;g.fillStyle=K.c[i%4];g.fillRect(x,Tp+H-4-h,bw,h);g.globalAlpha=1;g.textAlign='center';g.fillStyle=K.tx;
   if(p>.9){f(66);g.fillText(String(b[2]!=null?b[2]:fmt(b[1])),x+bw/2,Tp+H-h-26)}f(56);var lw=g.measureText(b[0]).width;if(lw>sl*.9)f(56*sl*.9/lw);g.fillText(b[0],x+bw/2,Tp+H+62);if(p<1)target=[x+bw/2,Tp+H-h]});
  if(q.y){f(46);g.textAlign='left';g.fillStyle=K.ax;g.fillText(q.y,L-40,Tp-46)}g.textAlign='left';return t>.6+q.bars.length*.55+.9}
 var Xr=q.x,Y=q.y,sx=function(v){return L+(v-Xr[0])/((Xr[1]-Xr[0])||1)*W},sy=function(v){return Tp+H-(v-Y[0])/((Y[1]-Y[0])||1)*H},years=/year/i.test(Xr[2]||'');
 if(t>.5){g.fillStyle=K.ax;f(40);g.textAlign='right';nice(Y[0],Y[1],4).forEach(function(v){g.fillText(fmt(v),L-16,sy(v)+13);g.globalAlpha=.14;g.fillRect(L,sy(v)-1,W,3);g.globalAlpha=1});
  g.textAlign='center';nice(Xr[0],Xr[1],5).forEach(function(v){g.fillText(years?String(v):fmt(v),sx(v),Tp+H+48)});
  f(46);g.textAlign='left';g.fillText(Y[2]||'',L-60,Tp-46);g.textAlign='right';g.fillText(Xr[2]||'',L+W+30,Tp+H+100)}
 var over=function(cs,a,b){var m=1e9;cs.forEach(function(c){for(var i=1;i<c.pts.length;i++)for(var k=0;k<=8;k++){var P=c.pts[i-1],Q=c.pts[i],u=sx(P[0]+(Q[0]-P[0])*k/8);if(u>=a&&u<=b)m=Math.min(m,sy(P[1]+(Q[1]-P[1])*k/8))}});return m}; // the highest a curve gets between two places
 (q.areas||[]).forEach(function(a,i){var p=out((t-1.6)/.8);if(p<=0)return;g.globalAlpha=.22*p;g.fillStyle=K.c[(i+2)%4];g.beginPath();a.pts.forEach(function(z,j){j?g.lineTo(sx(z[0]),sy(z[1])):g.moveTo(sx(z[0]),sy(z[1]))});g.fill();g.globalAlpha=1;
  if(a.label){f(48);g.textAlign='center';g.fillStyle=K.tx;var mx=0,my=0;a.pts.forEach(function(z){mx+=sx(z[0]);my+=sy(z[1])});g.fillText(a.label,mx/a.pts.length,my/a.pts.length)}});
 var end=.8;(q.curves||[]).forEach(function(c,i){var t0=.8+i*1.5,p=(t-t0)/1.4;end=t0+1.4;if(p<=0)return;stroke(g,c.pts.map(function(z){return [sx(z[0]),sy(z[1])]}),ease(Math.min(1,p)),K.c[i%4],11);
  if(p>=1&&c.label){f(52);g.fillStyle=K.c[i%4];g.textAlign='right';var e=c.pts[c.pts.length-1],ex=Math.min(L+W+30,sx(e[0])+10);g.fillText(c.label,ex,Math.max(Tp+30,Math.min(sy(e[1]),over([c],ex-g.measureText(c.label).width-14,ex))-26))}});
 (q.points||[]).forEach(function(z,i){var p=out((t-end-.1-i*.45)/.45);if(p<=0)return;var x=sx(z.x),y=sy(z.y);
  if(z.drop!==false){g.setLineDash([16,14]);g.strokeStyle=K.ax;g.lineWidth=4;g.globalAlpha=.6*p;g.beginPath();g.moveTo(x,y);g.lineTo(x,Tp+H);g.moveTo(x,y);g.lineTo(L,y);g.stroke();g.setLineDash([]);g.globalAlpha=1}
  g.fillStyle=space?'#ffd84d':'#c02a1c';g.beginPath();g.arc(x,y,17*p,0,7);g.fill();
  if(p>.6&&z.label){f(56);var w=g.measureText(z.label).width,rt=x+w+40<L+W+60&&!z.left;if(rt&&over(q.curves||[],x+20,x+30+w)<y+4&&x-w-14>L+6)rt=false;/* keep the words off the line */g.textAlign=rt?'left':'right';g.fillStyle=K.tx;g.fillText(z.label,x+(rt?26:-14),y-24)}if(p<1)target=[x,y]});
 g.textAlign='left';return t>end+.6+(q.points||[]).length*.45}
function setInk(lines,t,instant){ // keep what's already on the board; write what's new, one line after another
 var before=ink.slice(),old=before.map(function(L){return L.k+L.t}),at=t+.15;
 ink=lines.map(function(l){var m=/^([#=!]) /.exec(l),k=m?m[1]:'',x=m?l.slice(2):l,i=old.indexOf(k+x);if(instant||i>=0)return {k:k,t:x,t0:instant?-99:before[i].t0,d:instant?.1:before[i].d};
  var L={k:k,t:x,t0:at,d:Math.min(1.7,.35+x.length*.045)};at+=L.d+.12;return L});
 if(at>t+.2)writeAt=t}
function drawScreen(i){
 var g=screenCtx,W=1600,H=1045;g.fillStyle='#ffffff';g.fillRect(0,0,W,H);
 if(i<0){var gr=g.createLinearGradient(0,0,W,H);gr.addColorStop(0,'#16305c');gr.addColorStop(1,'#0c1a35');g.fillStyle=gr;g.fillRect(0,0,W,H);g.fillStyle='#dfe8fb'; // the lesson's title, or the heading of the graph on the board
  var hd=i===-1?(sc&&sc.title)||'':i<-2?'':((ink.filter(function(l){return l.k==='#'})[0]||{}).t||'');
  if(hd){var ws=String(hd).split(' '),ls=[''],fs=i===-1?118:132,mw=i===-1?W-260:W*.56,top=i===-1?H/2:310;g.font='700 '+fs+'px system-ui,sans-serif';ws.forEach(function(w){var l=ls.length-1,n=ls[l]?ls[l]+' '+w:w;if(g.measureText(n).width>mw&&ls[l])ls.push(w);else ls[l]=n});g.textAlign='left';ls.forEach(function(l,j){g.fillText(l,130,top-(ls.length-1)*fs*.62+j*fs*1.24+fs*.35)});g.fillStyle='#f5b921';g.fillRect(130,top-(ls.length-1)*fs*.62-fs*1.15,190,14)}
  screenTex.needsUpdate=true;return}
 var im=figs[i];if(im&&im.complete&&im.naturalWidth){var r=Math.min((W-60)/im.naturalWidth,(H-60)/im.naturalHeight),w=im.naturalWidth*r,h=im.naturalHeight*r;
  try{g.drawImage(im,(W-w)/2,(H-h)/2,w,h);g.getImageData(0,0,1,1)}catch(e){g.fillStyle='#ffffff';g.fillRect(0,0,W,H)}}
 screenTex.needsUpdate=true}
function label(text,opt){opt=opt||{};var c=document.createElement('canvas'),g=c.getContext('2d'),fs=opt.size||96;
 g.font='800 '+fs+'px system-ui,sans-serif';var w=Math.ceil(g.measureText(text).width)+fs*.9,h=Math.ceil(fs*1.5);c.width=w;c.height=h;
 g.font='800 '+fs+'px system-ui,sans-serif';if(opt.bg){g.fillStyle=opt.bg;var r=h/2.4;g.beginPath();g.moveTo(r,0);g.arcTo(w,0,w,h,r);g.arcTo(w,h,0,h,r);g.arcTo(0,h,0,0,r);g.arcTo(0,0,w,0,r);g.fill()}
 g.fillStyle=opt.color||'#fff';g.textBaseline='middle';g.textAlign='center';g.fillText(text,w/2,h/2+fs*.04);
 var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;var s=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthTest:opt.depth!==false}));
 var k=(opt.height||.3)/h;s.scale.set(w*k,h*k,1);return s}
function clear(g){while(g.children.length){var c=g.children[0];g.remove(c)}}
function setBars(bars,instant){clear(barsG);if(!bars||!bars.length)return;
 var max=Math.max.apply(null,bars.map(function(b){return Math.abs(+b[1])||0}))||1,n=bars.length,gap=n<=3?.95:.7,cols=['#1240e0','#d9590f','#15803d','#6d28d9','#0f766e'];
 barsG.add(mesh(new T.CylinderGeometry(n*gap*.6+.3,n*gap*.6+.35,.08,48),mat('#2b3245',{roughness:.3,metalness:.4}),0,.04,0));
 bars.forEach(function(b,i){var hgt=.12+1.05*Math.abs(+b[1]||0)/max,x=(i-(n-1)/2)*gap;
  var m=mesh(new T.BoxGeometry(.34,1,.34),new T.MeshPhysicalMaterial({color:cols[i%cols.length],roughness:.25,clearcoat:.6}),x,.08,0);m.scale.y=instant?hgt:.001;m.position.y=.08+m.scale.y/2;
  m.userData={h:hgt,t0:instant?-100:clock.getElapsedTime()+i*.12};barsG.add(m);
  var v=label(String(b[2]||b[1]),{color:'#ffffff',bg:'rgba(15,23,41,.85)',height:.16,size:80});v.position.set(x,.08+hgt+.16,0);v.userData={bar:m};barsG.add(v);
  var l=label(String(b[0]),{color:'#1f2937',bg:'rgba(255,255,255,.92)',height:.11,size:70});l.position.set(x,.22,.34);barsG.add(l)})}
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
  if(c.label){var e=pts[pts.length-1],l=label(c.label,{color:'#0b1020',bg:c.color||'#8fb0ff',height:.12,size:70}),near=(p.points||[]).some(function(q){return Math.abs(sx(q.x)-e.x)<.4&&Math.abs(sy(q.y)-e.y)<.3});
   if(near){e=pts[Math.floor(pts.length*.6)];l.position.set(e.x-l.scale.x/2-.08,e.y+.1,0)}else l.position.set(e.x+.12,e.y+.08,0);plotG.add(l)}});
 (p.points||[]).forEach(function(q,i){var px=sx(q.x),py=sy(q.y),d=new T.Mesh(new T.SphereGeometry(.045,20,14),new T.MeshPhysicalMaterial({color:'#ffd84d',emissive:'#ffb000',emissiveIntensity:.6,roughness:.2}));
  d.position.set(px,py,0);d.userData={pop:1,t0:instant?-100:now+1+i*.25};d.scale.setScalar(instant?1:.001);plotG.add(d);
  var dm=new T.LineDashedMaterial({color:'#9db4ff',dashSize:.04,gapSize:.03,transparent:true,opacity:.8});
  [[px,py,px,0],[px,py,ox,py]].forEach(function(s){var lg=new T.BufferGeometry().setFromPoints([new T.Vector3(s[0],s[1],0),new T.Vector3(s[2],s[3],0)]);var ln=new T.Line(lg,dm);ln.computeLineDistances();plotG.add(ln)});
  if(q.label){var l=label(q.label,{color:'#0b1020',bg:'#ffd84d',height:.11,size:70});l.position.set(px+.16,py+.12,.02);plotG.add(l)}})}
function loadModel(name,cb){var spec=models[name];if(!spec)return;
 if(gltf[name]){if(gltf[name].scene)cb(gltf[name]);else gltf[name].push(cb);return}
 gltf[name]=[cb];
 var done=function(g){var q=gltf[name];g.scene.traverse(function(o){if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  var bb=new T.Box3().setFromObject(g.scene),sz=bb.getSize(new T.Vector3());g.h0=sz.y||1;g.c0=bb.getCenter(new T.Vector3());g.b0=bb.min.y;gltf[name]=g;q.forEach(function(f){f(g)})},fail=function(){gltf[name]=null};
 if(spec.js){ // models ship as .js (base64 GLB): artifacts serve scripts, not .glb
  var go=function(){try{var s=atob((window.__GLB||{})[name]||''),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);PEOPLE.parseGLB(u.buffer,done,fail)}catch(e){fail()}};
  if(window.__GLB&&window.__GLB[name])go();else{var el=document.createElement('script');el.src=spec.js;el.onload=go;el.onerror=fail;document.head.appendChild(el)}}
}
function setShow(list,instant){clear(showG);mixers=[];if(!list||!list.length)return;var now=clock.getElapsedTime();
 list.forEach(function(it,ii){var n=Math.max(1,Math.min(it.n||1,60)),lay=it.layout||(n>12?'grid':'row'),h=it.h||(models[it.m]||{}).h||.4,at=it.at||[PROPS.x,PROPS.z];
  loadModel(it.m,function(g){for(var i=0;i<n;i++){var o=(T.SkeletonUtils&&g.animations.length)?T.SkeletonUtils.clone(g.scene):g.scene.clone(true),s=h/g.h0;o.scale.setScalar(s);
   var x=0,y=-g.b0*s,z=0,cols=Math.ceil(Math.sqrt(n*1.6));
   if(lay==='stack'){x=(Math.random()-.5)*.02;y+=i*h*.55}else if(lay==='ring'){var a=i/n*Math.PI*2;x=Math.cos(a)*.9;z=Math.sin(a)*.9}
   else if(lay==='grid'){x=(i%cols-(cols-1)/2)*h*1.1;z=(Math.floor(i/cols))*h*1.1-.4}else{x=(i-(n-1)/2)*h*1.4}
   o.position.set(at[0]+x,y,at[1]+z);o.rotation.y=lay==='grid'?(Math.random()-.5)*.6:0;o.userData={pop:s,t0:instant?-100:now+ii*.2+i*.05};o.scale.setScalar(instant?s:.001);showG.add(o);
   if(g.animations.length&&it.anim){var mx=new T.AnimationMixer(o),clip=T.AnimationClip.findByName(g.animations,it.anim)||g.animations[0];mx.clipAction(clip).play();mixers.push(mx)}}})})}
/* ---- places, shots and people ---- */
function setSpace(on,instant){if(on===space)return;
 var swap=function(){space=on;roomG.visible=!on;voidG.visible=on;var bg=on?'#070b1c':'#20242c';scene.background=new T.Color(bg);scene.fog.color.set(bg);scene.fog.near=on?10:40;scene.fog.far=on?26:60;screenMesh.visible=!on;
  Object.keys(SEAT).forEach(function(id){if(humans[id])humans[id].g.visible=!on});drawBoard(clock.elapsedTime);place()};
 if(instant||reduce||!flash){swap();return}
 flash.style.opacity='1';setTimeout(function(){swap();flash.style.opacity='0'},330)}
function place(){var h=humans.prof,m=MARK[space?'V':mark];if(h){h.g.position.set(m[0],0,m[1]);h.yaw=m[2]}
 showG.position.set(space?0:DESK.x-PROPS.x,space?0:DESK.y,space?0:DESK.z-PROPS.z)}
function headPos(id){if(humans[id])return humans[id].head();var s=SEAT[id];return s?new T.Vector3(s[0],1.22,s[1]):new T.Vector3(MARK[mark][0],1.6,MARK[mark][1])}
function shotFor(name){
 if(name==='board')return mark==='L'||space?[[-1.1,1.56,2.15],[-1.12,1.5,BOARD.z]]:[[-.12,1.56,2.0],[-.1,1.5,BOARD.z]];
 if(name==='graph')return [[1.08,1.66,1.36],[1.1,1.68,BOARD.z]]; // the graph, with the teacher beside it
 if(name==='screen')return [[2.3,1.7,.7],[SCREEN.x,1.84,SCREEN.z]];
 if(name==='props')return space?[[PROPS.x+.25,1.75,PROPS.z+4],[PROPS.x,1,PROPS.z]]:[[2.35,1.35,1.15],[DESK.x-.05,.92,DESK.z]];
 if(name==='plot')return [[PLOT.x+.1,PLOT.y+PLOT.h*.6,PLOT.z+3.35],[PLOT.x,PLOT.y+PLOT.h*.55,PLOT.z]];
 if(name==='space')return [[3.4,2.6,5.6],[-.3,1.2,-.2]];
 if(name==='class')return [[-2.0,1.78,-1.02],[.6,.98,3.1]];
 if(name==='over'){var s=headPos(lastStudent),p=headPos('prof');return [[s.x+.42,s.y+.26,s.z+.95],[p.x*.72+s.x*.1,1.42,p.z]]}
 if(name==='prof'){var h=headPos('prof'),d=mark==='L'||space?1:-1;if(!space)return [[h.x+.9*d,h.y+.02,h.z+.95],[h.x-.1*d,h.y-.13,h.z]];return [[h.x+.5*d,h.y,h.z+1.6],[h.x+.16*d,h.y-.14,h.z]]}
 if(SEAT[name]){var q=headPos(name),e=name==='sam'?-1:turn%2?1:-1;if(raised===name)return [[q.x+.5*e,q.y+.22,q.z-1.95],[q.x-.04*e,q.y+.02,q.z]];return [[q.x+.4*e,q.y+.1,q.z-1.42],[q.x+.09*e,q.y-.12,q.z]]}
 return [[.7,1.98,5.35],[-.3,1.22,BOARD.z]]}
function setShot(name){var s=shotFor(name||'wide');shot={pos:new T.Vector3().fromArray(s[0]),look:new T.Vector3().fromArray(s[1]),t0:clock.elapsedTime,name:name};cam.position.copy(shot.pos);cam.lookAt(shot.look)}
function mount(h){
 host=h;css();host.classList.add('t3d');host.innerHTML='';var el=function(c){var d=document.createElement('div');d.className=c;return d};
 rib=el('rib');flash=el('flash');cap=el('key');wait=el('load');wait.textContent='Opening the classroom…';
 try{if(!T)throw 0;R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});ok=true}catch(e){ok=false}
 if(!ok){fallback=el('fb');fallback.textContent='3D is not available in this browser: the whiteboard is shown instead.';host.appendChild(fallback);host.appendChild(rib);isReady=true;return}
 R.setPixelRatio(Math.min(devicePixelRatio||1,1.75));R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1;R.physicallyCorrectLights=false;
 R.domElement.setAttribute('role','img');R.domElement.setAttribute('aria-label','3D animated lesson');[R.domElement,rib,cap,wait,flash].forEach(function(e){host.appendChild(e)});
 scene=new T.Scene();scene.background=new T.Color('#20242c');scene.fog=new T.Fog('#20242c',40,60);
 cam=new T.PerspectiveCamera(40,16/9,.05,60);clock=new T.Clock();
 scene.add(new T.HemisphereLight('#fffaf0','#b39c80',.4));
 sun=new T.DirectionalLight('#fff3df',1.05);sun.position.set(-3.4,5.4,-.6);sun.target.position.set(.2,.5,2);scene.add(sun.target);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 var sh=sun.shadow.camera;sh.left=-5;sh.right=5;sh.top=5;sh.bottom=-4.5;sh.near=.5;sh.far=13;sun.shadow.bias=-.0005;sun.shadow.normalBias=.02;sun.shadow.radius=5;scene.add(sun);
 roomG=new T.Group();scene.add(roomG);voidSpace();
 var b=canvasTex(2048,1050);boardCtx=b[0];boardTex=b[1];
 boardMesh=mesh(new T.PlaneGeometry(BOARD.w,BOARD.h),new T.MeshBasicMaterial({map:boardTex,transparent:true,toneMapped:false}),BOARD.x,BOARD.y,BOARD.z+.012,false);scene.add(boardMesh);
 var s=canvasTex(1600,1045);screenCtx=s[0];screenTex=s[1];
 screenMesh=mesh(new T.PlaneGeometry(SCREEN.w,SCREEN.h),new T.MeshBasicMaterial({map:screenTex,toneMapped:false}),SCREEN.x,SCREEN.y,SCREEN.z+.006,false);scene.add(screenMesh);
 stageG=new T.Group();scene.add(stageG);barsG=new T.Group();barsG.position.set(PROPS.x,0,PROPS.z);stageG.add(barsG);
 plotG=new T.Group();plotG.position.set(PLOT.x,PLOT.y,PLOT.z);stageG.add(plotG);showG=new T.Group();stageG.add(showG);
 new ResizeObserver(size).observe(host);size();
 if('IntersectionObserver' in window)new IntersectionObserver(function(e){visible=e[0].isIntersecting}).observe(host);
 setShot('wide');loop()}
function size(){if(!ok)return;var w=host.clientWidth||640,h=Math.round(w*9/16);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
function start(a){ // the room first, then the people who speak, then the classmates
 if(asked||!ok)return;asked=true;
 if(window.FontFace&&a.font)Promise.all(a.font.map(function(f){return new FontFace('Marker','url('+f[0]+')',{unicodeRange:f[1]}).load().then(function(x){document.fonts.add(x)})})).then(function(){drawBoard(clock.elapsedTime)}).catch(function(){});
 var cast=a.people.cast,first={},rest={};Object.keys(cast).forEach(function(id){(/^d\d$/.test(id)?rest:first)[id]=cast[id]});
 var add=function(ps){Object.keys(ps).forEach(function(id){var h=ps[id],s=SEAT[id];humans[id]=h;h.seated=!!s;h.yaw=s?Math.PI:0;if(s){h.g.position.set(s[0],0,s[1]-(/^(maya|d1|d3)$/.test(id)?.055:0));h.g.rotation.y=Math.PI;h.g.visible=!space}scene.add(h.g);h.pose()});place()};
 (a.room?loadRoom(a.room):Promise.resolve()).catch(function(e){if(window.console)console.warn('room:',e&&e.message)}).then(function(){wait.textContent='The class is coming in…';
  PEOPLE.load({cast:first,moves:a.people.moves},function(ps){add(ps);wait.remove();isReady=true;if(shot)setShot(shot.name);
   if(Object.keys(rest).length)PEOPLE.load({cast:rest,moves:a.people.moves},add,function(){})},function(){wait.remove();isReady=true})})}
function speak(){var s=speech&&speech();if(s)return s;return {playing:!!(audio&&!audio.paused),text:'',p:0}}
function boardPoint(){var c=target||[500,400];return new T.Vector3(BOARD.x+(c[0]/2048-.5)*BOARD.w,BOARD.y-(c[1]/1050-.5)*BOARD.h,BOARD.z)}
function moveHumans(dt,t,lv){
 var sp=speak(),eye=cam.position,nx=beatAt(cur+1),here=beatAt(cur)||{},up={},writing=t-writeAt<3.2||boardLive;
 var raise=function(b,who){if(b.hand===true)up[who]=1;else if(b.hand)b.hand.forEach(function(i){up[i]=1})};
 if(nx&&nx.hand&&sp.playing&&sp.p>.68){raise(nx,nx.sp);if(!cut&&sp.p>.76&&nx.hand===true&&!('board' in here)&&!here.graph&&!space&&!reduce){cut=true;raised=nx.sp;setShot(nx.cam)}} // cut to the student as the hand goes up
 if(here.hand&&(t-lineT<1.7||Array.isArray(here.hand)))raise(here,here.sp);
 Object.keys(humans).forEach(function(id){var h=humans[id],talking=speaker===id&&sp.playing,look,glance=(t+turn*2.3)%9,point=0;
  if(id==='prof'){var asks=Object.keys(up)[0];look=asks?headPos(asks):speaker&&speaker!=='prof'?headPos(speaker):writing&&t-writeAt<2.4?boardPoint():glance>6.6&&!space?headPos(['maya','leo','sam'][turn%3]):glance>4.4&&!space?new T.Vector3(.2,1.2,3.6):eye;
   point=writing&&!space&&talking?1:0;h.turnTo=(h.yaw||0)+(point?(mark==='L'?.62:-.62):0)}
  else{var mate=/^d\d$/.test(id);look=talking?(glance>7.2?eye:headPos('prof')):speaker&&speaker!=='prof'?(mate&&turn%2?headPos('prof'):headPos(speaker)):writing?boardPoint():mate&&(t*.13+h.n)%3<.8?new T.Vector3(h.g.position.x-.1,.74,h.g.position.z-.45):sp.playing||!(shot&&SEAT[shot.name])?headPos('prof'):eye}
  var md=mood[id];h.update(dt,t,{talking:talking,playing:sp.playing,text:sp.text,p:sp.p,level:talking?lv:-1,look:look,mood:md&&t<md[1]?md[0]:'',still:reduce,hand:up[id]?1:0,point:point?boardPoint():null,side:mark==='L'?'L':'R'})})}
function decodeEnv(b64){try{var s=atob(b64||''),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.length?u:null}catch(e){return null}}
function setScene(a){
 sc=a;beats=(a&&a.beats)||[];lastBoard='';lastGraph=lastBars=lastPlot=lastShow='null';lastScreen=-9;speaker=null;env=decodeEnv(a&&a.env);cur=-1;ink=[];graph=null;target=null;mark='L';
 if(a&&a.assets)assetBase=a.assets;if(a&&a.models)models=a.models;
 figs=((a&&a.screens)||[]).map(function(u,i){var im=new Image();im.onload=function(){if(lastScreen===i)drawScreen(i)};im.src=u;return im});
 if(!ok)return;if(a&&a.people)start(a);
 mood={};Object.keys(humans).forEach(function(id){humans[id].pose()});
 setSpace(false,true);place();drawBoard(0);drawScreen(-1);setBars(null);setPlot(null);setShow(null);cap.classList.remove('on');rib.textContent='';
 beats.forEach(function(b){(b[1].show||[]).forEach(function(it){loadModel(it.m,function(){})})})}
function stateAt(k){var st={board:[],graph:null,screen:-1,rb:'',bars:null,cam:'wide',sp:null,space:false,plot:null,show:null};
 beats.forEach(function(b){if(b[0]>k)return;var o=b[1];['board','screen','graph','bars','plot','show','space'].forEach(function(f){if(f in o)st[f]=o[f]});if(o.rb)st.rb=o.rb;if(o.cam)st.cam=o.cam;if(b[0]===k)st.sp=o.sp||null});
 return st}
function beatAt(k){for(var i=0;i<beats.length;i++)if(beats[i][0]===k)return beats[i][1];return null}
function apply(k,instant){
 if(!sc)return;cur=k;var st=stateAt(k);if(rib)rib.textContent=st.rb;
 if(!ok){if(fallback)fallback.textContent=(st.board.map(function(l){return l.replace(/^[#=!] /,'')}).join('\n'))||'';return}
 var t=clock.elapsedTime,gk=JSON.stringify(st.space?null:st.graph),key=st.board.join('\n');setSpace(k>=0&&st.space,instant);
 var m=st.graph&&!st.space?'R':'L';if(m!==mark){mark=m;place()}
 if(key!==lastBoard||gk!==lastGraph){
  if(gk!==lastGraph){lastGraph=gk;graph=st.space?null:st.graph;graphT=instant?-99:t+(key!==lastBoard?.9:.1);if(graph&&!instant)writeAt=t+1.2}
  lastBoard=key;setInk(st.board,t,instant);boardLive=true;drawBoard(t)}
 var si=st.graph&&!st.space?(st.cam==='prof'?-3:-2):st.screen;if(si!==lastScreen||si===-2){lastScreen=si;drawScreen(si)}
 boardMesh.visible=!(st.plot&&st.space);glowMesh.visible=boardMesh.visible; // one thing to look at: the 3D graph replaces the board
 var bk=JSON.stringify(st.bars);if(bk!==lastBars){lastBars=bk;setBars(st.bars,instant)}
 var pk=JSON.stringify(st.plot);if(pk!==lastPlot){lastPlot=pk;setPlot(st.plot,instant)}
 var sk=JSON.stringify(st.show);if(sk!==lastShow){lastShow=sk;setShow(st.show,instant)}
 speaker=k>=0?st.sp:null;if(speaker&&SEAT[speaker])lastStudent=speaker;var b=beatAt(k);cap.classList.remove('on');
 var kept=cut&&shot&&b&&shot.name===st.cam&&raised===speaker;cut=false;lineT=instant?-99:t;raised=b&&b.hand===true?b.sp:null;
 if(!instant&&b){if(!kept)turn++;if(b.act&&!reduce)Object.keys(b.act).forEach(function(id){if(humans[id])humans[id].act(b.act[id])});
  if(b.emo)Object.keys(b.emo).forEach(function(id){mood[id]=[{idea:'smile',sparkle:'smile','?':'ask','!':'ask',sweat:'worry'}[b.emo[id]]||'',t+3]});
  if(b.big){cap.textContent=b.big;cap.classList.add('on')}}
 if(!kept)setShot(k<0?'wide':st.cam)}
function level(){if(!audio||audio.paused||!env)return -1; // no recording playing: lip-sync comes from the words alone
 var i=Math.floor(audio.currentTime*25);return i<env.length?env[i]/255:0}
function loop(){requestAnimationFrame(loop);if(!visible||document.hidden)return;
 var dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime,lv=level();
 mixers.forEach(function(m){m.update(dt)});if(boardLive)drawBoard(t);moveHumans(dt,t,lv);
 barsG.children.forEach(function(m){var u=m.userData;if(u&&u.h){m.scale.y=Math.max(.001,u.h*out((t-u.t0)/.7));m.position.y=.08+m.scale.y/2}if(u&&u.bar)m.position.y=.08+u.bar.scale.y+.16});
 plotG.children.forEach(function(m){var u=m.userData;if(!u)return;var p=Math.max(0,Math.min(1,(t-u.t0)/1.4));
  if(u.draw)m.geometry.setDrawRange(0,Math.floor(u.draw*(1-Math.pow(1-p,2))/3)*3);if(u.fade)m.material.opacity=u.fade*p;if(u.pop)m.scale.setScalar(Math.max(.001,out((t-u.t0)/.4)))});
 showG.children.forEach(function(o){var u=o.userData;if(u&&u.pop)o.scale.setScalar(Math.max(.001,u.pop*out((t-u.t0)/.45)))});
 if(space&&!reduce)stars.rotation.y=t*.01;
 if(shot&&!reduce){var e=t-shot.t0,dir=shot.look.clone().sub(shot.pos),far=shot.name==='wide'||shot.name==='space'||shot.name==='class',push=ease(Math.min(1,e/13))*(far?.13:shot.name==='graph'||shot.name==='board'?.05:.08);
  cam.position.copy(shot.pos).addScaledVector(dir,push);
  if(shot.name==='space'||(space&&shot.name==='plot')){var v=cam.position.clone().sub(shot.look);v.applyAxisAngle(new T.Vector3(0,1,0),Math.sin(e*.12)*.18);cam.position.copy(shot.look).add(v)}
  cam.position.x+=Math.sin(e*.25)*.02;cam.position.y+=Math.sin(e*.37)*.008;cam.lookAt(shot.look)}
 R.render(scene,cam)}
return {mount:mount,setScene:setScene,apply:apply,bindAudio:function(a){audio=a},bindSpeech:function(f){speech=f},ready:function(){return isReady},people:function(){return Object.keys(humans).length},faces:function(){return Object.keys(humans).map(function(id){return id+':'+humans[id].range('AA').toFixed(3)})},is3d:true};
})();

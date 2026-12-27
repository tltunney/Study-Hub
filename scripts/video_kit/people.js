/* ===== Realistic people for the 3D stage =====
   Microsoft Rocketbox people (MIT): real skin and clothes, 15 mouth shapes, blinks, brows, smile, and gestures
   recorded from real people. Files: people/<id>.js and people/moves-<f|m>.js (base64 GLB, made by build_video.py).
   PEOPLE.load(specs, onReady, onFail) → {id: person}.  person.update(dt, t, state) once per frame, with
   state = {talking, playing, text, p (0–1 through the line), level (0–1 loudness, or -1), look: Vector3, mood,
            hand: raise a hand, point: Vector3 to point at with the arm on "side"}.  Seated people use the sit-* clips. */
var PEOPLE=(function(){
var T=window.THREE;
// Spelling → mouth shapes. Not a dictionary: close enough that lips close on b/p/m, bite on f/v, round on o/u.
var RULES=[['tion',['CH','NN']],['sion',['CH','NN']],['ough',['O']],['igh',['AA','I']],['tch',['CH']],['th',['TH']],['sh',['CH']],['ch',['CH']],['ph',['FF']],['wh',['U']],['ck',['KK']],['ng',['NN']],['qu',['KK','U']],
 ['ee',['I']],['ea',['I']],['oo',['U']],['ou',['AA','U']],['ow',['O','U']],['oa',['O']],['ai',['E','I']],['ay',['E','I']],['oi',['O','I']],['oy',['O','I']],['au',['O']],['aw',['O']],['er',['RR']],['ir',['RR']],['ur',['RR']],
 ['b',['PP']],['p',['PP']],['m',['PP']],['f',['FF']],['v',['FF']],['t',['DD']],['d',['DD']],['k',['KK']],['g',['KK']],['c',['KK']],['x',['KK','SS']],['s',['SS']],['z',['SS']],['j',['CH']],['l',['NN']],['n',['NN']],['r',['RR']],['w',['U']],['h',[]],
 ['a',['AA']],['e',['E']],['i',['I']],['o',['O']],['u',['U']],['y',['I']]];
var VOWEL={AA:1,E:1,I:1,O:1,U:1},cache={};
function mouthTrack(text){ // [[start, end, shape], …] with times as a fraction of the line
 if(cache[text])return cache[text];
 var out=[],t=0;
 String(text).toLowerCase().split(/\s+/).forEach(function(w){
  var c=w.replace(/[^a-z]/g,''),end=/[.!?…]["'”’]?$/.test(w)?4.2:/[,;:]$/.test(w)?2.2:.25;
  if(c.length>3)c=c.replace(/([^aeiou])e$/,'$1');
  while(c.length){for(var i=0;i<RULES.length;i++){var r=RULES[i];if(c.indexOf(r[0])===0){r[1].forEach(function(v){var d=VOWEL[v]?1.35:.8;out.push([t,t+d,v]);t+=d});c=c.slice(r[0].length);break}}if(i===RULES.length)c=c.slice(1)}
  t+=end});
 var total=Math.max(t-(t>4?3.6:0),.001);return cache[text]=out.map(function(o){return [o[0]/total,o[1]/total,o[2]]})}
function shapeAt(tr,p){var lo=0,hi=tr.length-1;while(lo<=hi){var m=(lo+hi)>>1;if(p<tr[m][0])hi=m-1;else if(p>=tr[m][1])lo=m+1;else return tr[m][2]}return null}
// textures go through <img>: a published page may not fetch() the blob: addresses that the default loader uses
function parseGLB(buf,ok,no){var keep=window.createImageBitmap;try{window.createImageBitmap=undefined;new T.GLTFLoader().parse(buf,'',ok,no)}finally{window.createImageBitmap=keep}}
function script(name,url){return new Promise(function(ok,no){
 function parse(){try{var s=atob(window.__GLB[name]),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);delete window.__GLB[name];parseGLB(u.buffer,ok,no)}catch(e){no(e)}}
 if(window.__GLB&&window.__GLB[name])return parse();
 var el=document.createElement('script');el.src=url;el.onload=parse;el.onerror=function(){no(new Error('could not load '+url))};document.head.appendChild(el)})}
var AMP={PP:.95,FF:.85,TH:.6,DD:.5,KK:.5,CH:.7,SS:.6,NN:.45,RR:.6,AA:.5,E:.55,I:.55,O:.7,U:.8}; // everyday speech, not singing
var ACTS={wave:'wave',nod:'nod',no:'no',shake:'no',think:'think',shrug:'shrug',bow:'nod',jump:'nod',slump:'think',puff:'shrug'};
var q1=new T.Quaternion(),q2=new T.Quaternion(),q3=new T.Quaternion(),v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3(),ONE=new T.Quaternion();
function Person(id,g,clips){
 var self=this,b={};this.g=new T.Group();this.g.add(g.scene);this.faces=[];
 g.scene.traverse(function(o){if(o.isBone)b[o.name]=o;if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;if(o.morphTargetInfluences)self.faces.push(o);
  var m=o.material;m.envMapIntensity=.55;
  if(/opacity/.test(m.name)){m.transparent=false;m.alphaTest=.28;m.alphaToCoverage=true;m.side=T.DoubleSide;m.roughness=.62}
  if(/glasses/.test(m.name)){m.transparent=true;m.depthWrite=false;m.side=T.DoubleSide}
  if(m.map)m.map.anisotropy=8}});
 this.b=b;this.g.updateMatrixWorld(true);
 // which way each bone faces at rest, so heads and eyes can be aimed
 this.aim=[['Bip01_Neck',.3,.5],['Bip01_Head',.75,.75],['Bip01_LEye',.9,.38],['Bip01_REye',.9,.38]].map(function(a){var n=b[a[0]];if(!n)return null;
  n.getWorldQuaternion(q1);return {n:n,w:a[1],max:a[2],fwd:new T.Vector3(0,0,1).applyQuaternion(q1.invert())}}).filter(Boolean);
 this.mx=new T.AnimationMixer(g.scene);this.acts={};clips.forEach(function(c){self.acts[c.name]=self.mx.clipAction(c)});
 this.cur=null;this.one=null;this.w={};this.lookAt=null;this.blink=1+Math.random()*3;this.n=Math.floor(Math.random()*3);this.saccade=0;this.jit=new T.Vector3();this.hand=0;this.pointW=0;this.nodT=-9;this.lookEye=null;
 var arm=function(s){return ['UpperArm','Forearm','Hand','Finger2'].map(function(n){return b['Bip01_'+s+'_'+n]})};this.arms={L:arm('L'),R:arm('R')};
 this.mx.addEventListener('finished',function(){self.one=null;self.base(self.want||'idle',.5)})}
Person.prototype.head=function(){var h=this.b.Bip01_Head;if(!h)return new T.Vector3(this.g.position.x,1.6,this.g.position.z);h.getWorldPosition(v3);return new T.Vector3(v3.x,v3.y+.07,v3.z)};
Person.prototype.range=function(shape){var best=0;this.faces.forEach(function(f){var a=(f.geometry.morphAttributes.position||[])[f.morphTargetDictionary[shape]];if(a)for(var i=0;i<a.count;i++)best=Math.max(best,Math.abs(a.getX(i)),Math.abs(a.getY(i)),Math.abs(a.getZ(i)))});return best}; // for the page test: does the mouth really move?
Person.prototype.base=function(name,fade){
 var a=this.acts[name];if(!a||(this.cur===a&&!this.one))return;var old=this.cur;
 a.reset();a.setLoop(T.LoopRepeat,Infinity);a.enabled=true;a.time=name.indexOf('talk')===0?Math.random()*2:Math.random()*a.getClip().duration*.5;a.play();
 Object.keys(this.acts).forEach(function(k){var x=this.acts[k];if(x!==a&&x.isRunning()&&x!==old)x.fadeOut(fade||.5)},this);
 if(old&&old!==a)a.crossFadeFrom(old,fade||.6,false);else a.fadeIn(fade||.4);this.cur=a};
// swing one bone so that it points along a direction, by a share w (for raising a hand and pointing at the board)
function swing(bone,child,dir,w){if(!bone||!child||w<.01)return;bone.getWorldPosition(v1);child.getWorldPosition(v2);v2.sub(v1).normalize();q2.setFromUnitVectors(v2,v3.copy(dir).normalize());q3.copy(ONE).slerp(q2,w);bone.getWorldQuaternion(q1);q3.multiply(q1);bone.parent.getWorldQuaternion(q1);bone.quaternion.copy(q1.invert().multiply(q3));bone.updateMatrixWorld(true)}
Person.prototype.act=function(name){if(this.seated&&/^(nod|bow|jump|no|shake)$/.test(name)){this.nodT=performance.now()/1000;this.nodK=name==='no'||name==='shake'?'x':'y';return}
 var a=this.acts[ACTS[name]||name];if(!a)return;var old=this.cur;a.reset();a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.enabled=true;a.play();
 if(old&&old!==a)a.crossFadeFrom(old,.4,false);this.cur=a;this.one=a};
Person.prototype.pose=function(){Object.keys(this.acts).forEach(function(k){this.acts[k].stop()},this);this.cur=this.one=this.want=this.mode=null;if(!this.seated)this.base('idle',.01)};
Person.prototype.update=function(dt,t,s){
 // body: talk with gestures, listen when someone else talks, breathe when paused; swap clips before they end
 var seat=this.seated,want=seat?'sit':s.talking?'talk':s.playing?'listen':'idle';
 if(this.one&&this.one.getClip().duration-this.one.time<.45){this.one=null;this.want=null}
 if(!this.one){var c=this.cur&&this.cur.getClip(),near=c&&c.name!=='idle'&&c.duration-this.cur.time<.8;
  if(this.mode!==want||!this.want||near){this.mode=want;var nm=seat?['sit1','sit2','breathe','relax'][this.n++%4]:want==='talk'?['talk1','talk2','talk3','talk4'][this.n++%4]:want==='listen'?(near&&c.name==='listen'?'idle':'listen'):'idle';
   if(!this.acts[nm])nm=seat?'sit1':'talk1';this.want=nm;this.base(nm,.7)}}
 this.mx.update(s.still?0:dt);
 if(this.turnTo!==undefined)this.g.rotation.y+=(this.turnTo-this.g.rotation.y)*(1-Math.exp(-dt*3.2));
 // eyes and head: aim at the viewer, the board or whoever is speaking, within what a neck can do
 this.g.updateMatrixWorld(true);
 if(!this.lookAt){this.lookAt=s.look.clone();this.lookEye=s.look.clone()}this.lookAt.lerp(s.look,1-Math.exp(-dt*3.6));this.lookEye.lerp(s.look,1-Math.exp(-dt*11)); // the eyes get there first
 var nt=performance.now()/1000-this.nodT,nod=nt<1.1?Math.sin(nt*11.4)*.16*Math.sin(nt/1.1*Math.PI):0;
 // arms: a raised hand, a pointing arm, small hand movements while talking at a desk
 var ya=this.g.rotation.y,sx=Math.cos(ya),sz=-Math.sin(ya),fx=Math.sin(ya),fz=Math.cos(ya),dir=function(r,u,f){return new T.Vector3(r*sx+f*fx,u,r*sz+f*fz)};
 this.hand+=((s.hand?1:0)-this.hand)*(1-Math.exp(-dt*5));this.pointW+=((s.point?1:0)-this.pointW)*(1-Math.exp(-dt*4));if(s.point)this.pointAt=s.point;
 if(this.hand>.02){var w=this.hand,A=this.arms.R;swing(A[0],A[1],dir(-.42,1,.18),w);swing(A[1],A[2],dir(.1+Math.sin(t*2.1)*.03,1,.1),w);swing(A[2],A[3],dir(.02,1,.12),w)}
 else if(seat&&s.talking&&!s.still){var B=this.arms[this.n%2?'R':'L'],k=this.n%2?-1:1,amp=.38+.3*Math.sin(t*1.7)*Math.sin(t*.61);swing(B[1],B[2],dir(k*(.25+.2*Math.sin(t*2.3)),.75,.75),Math.max(0,amp))}
 if(this.pointW>.02&&this.pointAt){var C=this.arms[s.side||'L'],wv=this.pointW,aim=this.pointAt,from=new T.Vector3();C[0].getWorldPosition(from);swing(C[0],C[1],aim.clone().sub(from).add(new T.Vector3(0,-.23,.2)),wv);C[1].getWorldPosition(from);swing(C[1],C[2],aim.clone().sub(from),wv);C[2].getWorldPosition(from);swing(C[2],C[3],aim.clone().sub(from),wv*.9)}
 if(t>this.saccade){this.saccade=t+.7+Math.random()*2;this.jit.set((Math.random()-.5)*.12,(Math.random()-.5)*.07,0)}
 this.aim.forEach(function(a,i){var n=a.n;n.getWorldQuaternion(q1);n.getWorldPosition(v1);v2.copy(i>1?this.lookEye:this.lookAt);if(i>1)v2.add(this.jit);else if(nod){if(this.nodK==='x')v2.x+=nod*2.4;else v2.y+=nod*1.6}v2.sub(v1).normalize();
  v3.copy(a.fwd).applyQuaternion(q1);var ang=v3.angleTo(v2);if(ang<1e-4)return;q2.setFromUnitVectors(v3,v2);
  q3.copy(ONE).slerp(q2,Math.min(a.w,a.max/ang));q3.multiply(q1);n.parent.getWorldQuaternion(q1);n.quaternion.copy(q1.invert().multiply(q3));n.updateMatrixWorld(true)},this);
 // face
 var g={},k=s.talking&&s.text?shapeAt(mouthTrack(s.text),s.p):null,loud=s.level>=0?Math.min(1,s.level*1.7):.85;
 if(s.talking&&s.p>1)k=['E','NN','AA','DD','O','SS'][Math.floor(t*8)%6];
 if(k)g[k]=(AMP[k]||.7)*(k==='PP'||k==='FF'?1:.25+.75*loud);
 var m=s.mood||'';g.smile=m==='smile'?.75:m==='worry'?0:s.talking?.16:.24;g.cheek=g.smile*.7;
 g.browUp=m==='ask'?.75:m==='smile'?.35:s.talking?Math.max(0,Math.sin(t*1.9)*Math.sin(t*.73))*.55:.05;if(m==='worry')g.browDown=.35;
 if(t>this.blink){var bt=t-this.blink;g.blink=bt<.06?bt/.06:bt<.1?1:Math.max(0,1-(bt-.1)/.09);if(bt>.19)this.blink=t+1.8+Math.random()*3.6}
 this.faces.forEach(function(f){var d=f.morphTargetDictionary,inf=f.morphTargetInfluences;Object.keys(d).forEach(function(n){var x=g[n]||0,r=n.indexOf('blink')===0?1:1-Math.exp(-dt*(x>inf[d[n]]?26:17));inf[d[n]]+=(x-inf[d[n]])*r})})};
var PACK={};
function load(specs,onReady,onFail){
 var packs={},ids=Object.keys(specs.cast);
 Object.keys(specs.moves).forEach(function(k){packs[k]=PACK[k]||(PACK[k]=script(k,specs.moves[k]))});
 Promise.all(ids.map(function(id){var c=specs.cast[id];return Promise.all([script(id,c.js),packs[c.moves]]).then(function(r){return new Person(id,r[0],r[1].animations)})}))
  .then(function(ps){var o={};ids.forEach(function(id,i){o[id]=ps[i]});onReady(o)}).catch(function(e){if(window.console)console.warn('people:',e&&e.message);onFail(e)})}
return {load:load,parseGLB:parseGLB,mouthTrack:mouthTrack,shapeAt:shapeAt};
})();

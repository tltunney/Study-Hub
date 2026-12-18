/* ===== 2D cartoon theatre: characters act out each scene, driven by line index ===== */
var ANIM=(function(){
var NS='http://www.w3.org/2000/svg';
/* character sheet: h=height scale, w=width scale, g='m'|'f', colours, hair style, extras */
var C={
 kid:{n:'',h:0.5,w:0.8,g:'m',coat:'#6f8fb0',leg:'#3d4a5a',skin:'#f0c8a8',hair:'#6b4a2f',hs:'short'},
 kid2:{n:'',h:0.46,w:0.8,g:'f',coat:'#c98fb0',skin:'#f0c8a8',hair:'#3a2a1a',hs:'plain'},
 ho:{n:'',h:0.9,w:1,g:'m',coat:'#6a7280',leg:'#3b404a',skin:'#e6c0a0',hair:'#4a3a2a',hs:'short'},
 ho2:{n:'',h:0.88,w:1.1,g:'f',coat:'#a07a5a',skin:'#efc8aa',hair:'#5a3a2a',hs:'bun'}
};
function el(s){return s}
function drawChar(id){
 var c=C[id],w=c.w,o='',sk=c.skin,cx=c.coat;
 var dark=shade(cx,-0.25);
 // legs / skirt
 if(c.g==='m'){
  o+='<g class="legs"><rect class="lgA" x="'+(-8*w)+'" y="-38" width="7" height="38" rx="3" fill="'+c.leg+'"/><rect class="lgB" x="'+(1*w)+'" y="-38" width="7" height="38" rx="3" fill="'+c.leg+'"/></g>';
  o+='<ellipse cx="'+(-4*w+2)+'" cy="0" rx="7" ry="3" fill="#1d1d1d"/><ellipse cx="'+(4*w+3)+'" cy="0" rx="7" ry="3" fill="#1d1d1d"/>';
  o+='<rect x="'+(-15*w)+'" y="-84" width="'+(30*w)+'" height="52" rx="'+(10*w)+'" fill="'+cx+'"/>';
  o+='<line x1="'+(3*w)+'" y1="-80" x2="'+(3*w)+'" y2="-36" stroke="'+dark+'" stroke-width="2"/>';
 }else{
  o+='<ellipse cx="-6" cy="0" rx="6" ry="3" fill="#2a2a2a"/><ellipse cx="7" cy="0" rx="6" ry="3" fill="#2a2a2a"/>';
  o+='<path d="M'+(-12*w)+',-82 L'+(12*w)+',-82 L'+(24*w)+',-2 Q0,4 '+(-24*w)+',-2 Z" fill="'+cx+'"/>';
  o+='<path d="M'+(-12*w)+',-60 L'+(12*w)+',-60" stroke="'+dark+'" stroke-width="2"/>';
 }
 // back arm
 o+='<rect x="'+(-17*w-3)+'" y="-80" width="8" height="36" rx="4" fill="'+dark+'"/>';
 // accessories held behind
 var x=c.x||[];
 if(x.indexOf('stick')>-1)o+='<line x1="24" y1="-46" x2="30" y2="0" stroke="#5a3a1a" stroke-width="3"/>';
 // front arm (class arm for gestures)
 o+='<g class="arm"><rect x="'+(13*w-4)+'" y="-80" width="8" height="36" rx="4" fill="'+dark+'"/><circle cx="'+(13*w)+'" cy="-43" r="4.5" fill="'+sk+'"/>';
 if(x.indexOf('notebook')>-1)o+='<rect x="'+(13*w-2)+'" y="-52" width="10" height="13" rx="1" fill="#e9e1c8" stroke="#555" stroke-width="1"/>';
 if(x.indexOf('reticule')>-1)o+='<ellipse cx="'+(13*w+2)+'" cy="-34" rx="9" ry="8" fill="#8d8a80" stroke="#5e5b54" stroke-width="1.5"/>';
 if(x.indexOf('keys')>-1)o+='<circle cx="'+(13*w+3)+'" cy="-38" r="5" fill="none" stroke="#c9a23a" stroke-width="2"/><rect x="'+(13*w+5)+'" y="-36" width="3" height="10" fill="#c9a23a"/>';
 o+='</g>';
 // neck + head
 var hy=-97;
 o+='<rect x="-4" y="-90" width="8" height="8" fill="'+sk+'"/>';
 if(c.hs==='patriarch')o+='<path d="M-14,-96 Q-20,-70 -16,-64 L-6,-74 Z M14,-96 Q20,-72 16,-64 L8,-76 Z" fill="'+c.hair+'"/>';
 if(c.hs==='curls')o+='<circle cx="-12" cy="-86" r="6" fill="'+c.hair+'"/><circle cx="-14" cy="-78" r="5" fill="'+c.hair+'"/><circle cx="12" cy="-86" r="5" fill="'+c.hair+'"/>';
 o+='<circle cx="0" cy="'+hy+'" r="13.5" fill="'+sk+'"/>';
 // hair styles
 var hc=c.hair;
 switch(c.hs){
  case 'short':o+='<path d="M-14,-97 A14,14 0 0 1 13,-102 Q4,-106 -4,-103 Q-9,-100 -11,-90 Z" fill="'+hc+'"/>';break;
  case 'spiky':o+='<path d="M-14,-96 L-17,-112 L-9,-104 L-7,-120 L-1,-106 L3,-121 L6,-106 L13,-117 L12,-102 L18,-106 L13,-96 Q0,-104 -14,-96 Z" fill="'+hc+'"/>';break;
  case 'patriarch':o+='<path d="M-13,-100 Q0,-117 13,-100" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>';break;
  case 'curls':o+='<circle cx="-8" cy="-108" r="6" fill="'+hc+'"/><circle cx="0" cy="-111" r="6" fill="'+hc+'"/><circle cx="8" cy="-108" r="6" fill="'+hc+'"/><circle cx="-13" cy="-99" r="5" fill="'+hc+'"/><path d="M-6,-118 Q6,-128 16,-116" stroke="#e05c8a" stroke-width="3" fill="none"/>';break;
  case 'bonnet':o+='<path d="M-17,-90 Q-20,-118 0,-117 Q18,-116 17,-96 L12,-96 Q10,-110 -2,-110 Q-12,-108 -12,-90 Z" fill="#3b3940"/><path d="M-10,-104 Q0,-110 10,-104" fill="'+hc+'"/>';break;
  case 'plain':o+='<path d="M-14,-95 A14,14 0 0 1 14,-97 Q8,-104 -2,-104 Q-10,-100 -12,-86 Z" fill="'+hc+'"/><circle cx="-12" cy="-90" r="5" fill="'+hc+'"/>';break;
  case 'bun':o+='<path d="M-14,-96 A14,14 0 0 1 14,-97 Q6,-105 -4,-104 Z" fill="'+hc+'"/><circle cx="-12" cy="-104" r="6" fill="'+hc+'"/>';break;
  case 'bigcap':o+='<ellipse cx="0" cy="-106" rx="19" ry="10" fill="#f7f3ea" stroke="#d8d0be" stroke-width="1.5"/><circle cx="-16" cy="-100" r="4" fill="#f7f3ea"/><circle cx="16" cy="-100" r="4" fill="#f7f3ea"/>';break;
  case 'velvet':o+='<path d="M-13,-101 Q0,-118 13,-101 Z" fill="#111"/><path d="M-14,-96 Q-14,-90 -12,-88" stroke="'+hc+'" stroke-width="4"/>';break;
  case 'cap':o+='<path d="M-14,-100 Q0,-116 14,-100 Z" fill="#4d4a42"/><rect x="2" y="-102" width="18" height="4" rx="2" fill="#4d4a42"/>';break;
  case 'broom':o+='<path d="M-14,-98 L-18,-112 L-10,-106 L-8,-119 L-2,-107 L2,-120 L5,-107 L11,-118 L11,-104 L17,-110 L14,-97 Z" fill="'+hc+'"/>';break;
  case 'scrub':o+='<path d="M-14,-96 Q-16,-114 0,-113 Q15,-112 14,-98 Q6,-106 -6,-103 L-13,-86 Z" fill="'+hc+'"/><circle cx="-13" cy="-84" r="4" fill="'+hc+'"/>';break;
  case 'curly':o+='<circle cx="-9" cy="-107" r="5" fill="'+hc+'"/><circle cx="-1" cy="-110" r="5" fill="'+hc+'"/><circle cx="7" cy="-108" r="5" fill="'+hc+'"/><circle cx="-13" cy="-99" r="4.5" fill="'+hc+'"/><circle cx="12" cy="-103" r="4" fill="'+hc+'"/>';break;
  case 'crown':o+='<path d="M-14,-96 A14,14 0 0 1 14,-97 Q8,-104 -2,-104 Q-10,-100 -13,-80 Z" fill="'+hc+'"/><path d="M-9,-109 L-9,-120 L-4,-114 L0,-122 L4,-114 L9,-120 L9,-109 Z" fill="#f2c14e" stroke="#b8862b" stroke-width="1"/>';break;
 }
 if(x.indexOf('tophat')>-1)o+='<rect x="-12" y="-128" width="24" height="20" rx="2" fill="#2b2b2b"/><rect x="-17" y="-110" width="34" height="4" rx="2" fill="#2b2b2b"/>';
 // face
 o+='<circle cx="3" cy="-99" r="1.8" fill="#222"/><circle cx="9" cy="-99" r="1.8" fill="#222"/>';
 if(x.indexOf('frown')>-1)o+='<path d="M0,-104 L6,-102 M8,-102 L13,-104" stroke="#222" stroke-width="1.6"/>';
 if(x.indexOf('specs')>-1)o+='<circle cx="3" cy="-99" r="4" fill="none" stroke="#444" stroke-width="1.2"/><circle cx="10" cy="-99" r="4" fill="none" stroke="#444" stroke-width="1.2"/>';
 if(x.indexOf('blush')>-1)o+='<circle cx="11" cy="-93" r="3" fill="#ef8f8f" opacity=".55"/>';
 if(x.indexOf('spots')>-1)o+='<circle cx="2" cy="-92" r="1.2" fill="#b8862b"/><circle cx="9" cy="-94" r="1.2" fill="#b8862b"/><circle cx="6" cy="-104" r="1.2" fill="#b8862b"/><circle cx="-4" cy="-96" r="1.2" fill="#b8862b"/>';
 o+='<ellipse class="mouth" cx="7" cy="-91" rx="'+(x.indexOf('grin')>-1?4:3)+'" ry="1.3" fill="#7a2e2e"/>';
 return o;
}
function shade(hex,f){var n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;
 r=Math.round(r*(1+f));g=Math.round(g*(1+f));b=Math.round(b*(1+f));
 var c=function(v){v=Math.max(0,Math.min(255,v));return ('0'+v.toString(16)).slice(-2)};return '#'+c(r)+c(g)+c(b)}

/* ---------- backgrounds (640 x 280, floor at y=250) ---------- */
var GR=250;
function floor(c){return '<rect x="0" y="'+GR+'" width="640" height="30" fill="'+c+'"/>'}
var BG={
 office:function(){return '<rect width="640" height="280" fill="#d9cbb3"/><rect x="0" y="0" width="640" height="16" fill="#bfae92"/><rect x="430" y="40" width="130" height="110" fill="#a9c3d6" stroke="#7a6347" stroke-width="6"/><line x1="495" y1="40" x2="495" y2="150" stroke="#7a6347" stroke-width="4"/><line x1="430" y1="95" x2="560" y2="95" stroke="#7a6347" stroke-width="4"/><rect x="60" y="170" width="150" height="10" fill="#6b4f33"/><rect x="70" y="180" width="8" height="70" fill="#6b4f33"/><rect x="192" y="180" width="8" height="70" fill="#6b4f33"/>'+floor('#8a6d4d')},
 works:function(){return '<rect width="640" height="280" fill="#c9c2b6"/><rect x="0" y="0" width="640" height="20" fill="#9e968a"/>'+
  '<polygon class="shaft" points="300,0 360,0 420,250 260,250" fill="#fff6c8" opacity=".35"/>'+
  gear(90,90,46,'#7d7a73')+gear(160,130,28,'#8e8a82',1)+gear(560,80,36,'#7d7a73',1)+
  '<line x1="90" y1="90" x2="560" y2="80" stroke="#5c5850" stroke-width="3" stroke-dasharray="8 6" class="belt"/>'+
  '<rect x="440" y="120" width="190" height="130" fill="#e8f0f4" opacity=".55" stroke="#7a6a52" stroke-width="5"/><line x1="535" y1="120" x2="535" y2="250" stroke="#7a6a52" stroke-width="4"/>'+
  '<rect x="455" y="200" width="70" height="8" fill="#6b4f33"/>'+
  '<g stroke="#6b4f33" stroke-width="4"><line x1="20" y1="250" x2="44" y2="150"/><line x1="44" y1="250" x2="68" y2="150"/><line x1="25" y1="230" x2="49" y2="230"/><line x1="30" y1="210" x2="54" y2="210"/><line x1="35" y1="190" x2="59" y2="190"/><line x1="40" y1="170" x2="64" y2="170"/></g>'+floor('#6f6458')},
 yard:function(){return '<rect width="640" height="280" fill="#cfd6dc"/>'+
  '<rect x="0" y="40" width="200" height="210" fill="#9c5b45"/><rect x="440" y="30" width="200" height="220" fill="#8f5240"/>'+
  win(30,70)+win(110,70)+win(30,150)+win(110,150)+win(470,60)+win(550,60)+win(470,140)+win(550,140)+
  '<path d="M200,110 Q320,140 440,110" stroke="#555" stroke-width="1.5" fill="none"/><rect x="250" y="118" width="16" height="22" fill="#f2f2f2"/><rect x="300" y="124" width="20" height="18" fill="#e3c9a0"/><rect x="360" y="122" width="14" height="24" fill="#c9d9ef"/>'+
  '<g fill="#7d7468"><rect x="250" y="210" width="140" height="10"/><rect x="262" y="220" width="116" height="10"/><rect x="274" y="230" width="92" height="10"/><rect x="286" y="240" width="68" height="10"/></g>'+floor('#8d8478')},
 parlor:function(){return '<rect width="640" height="280" fill="#e8d6c4"/><rect x="0" y="180" width="640" height="70" fill="#d8c0a6"/>'+
  '<rect x="40" y="130" width="110" height="120" fill="#8c6e58"/><rect x="62" y="170" width="66" height="80" fill="#2b2220"/><path d="M75,250 Q95,205 115,250" fill="#e8823a"/><rect x="30" y="124" width="130" height="10" fill="#6b4f3f"/>'+
  '<g><rect x="480" y="40" width="80" height="96" fill="#c9a64a"/><rect x="487" y="47" width="66" height="82" fill="#d6c7b2"/><circle cx="520" cy="86" r="16" fill="#efc9a8"/><ellipse cx="520" cy="72" rx="22" ry="16" fill="#efc9a8"/><rect x="505" y="100" width="30" height="29" fill="#3a3a3a"/><text x="520" y="150" text-anchor="middle" font-size="10" fill="#6b4f3f">Mr. F</text></g>'+
  '<rect x="250" y="40" width="120" height="100" fill="#bcd3e0" stroke="#fff" stroke-width="6"/>'+
  '<rect x="300" y="196" width="150" height="10" fill="#7a5a40"/><rect x="310" y="206" width="8" height="44" fill="#7a5a40"/><rect x="432" y="206" width="8" height="44" fill="#7a5a40"/><circle cx="345" cy="190" r="7" fill="#fff"/><rect x="390" y="182" width="20" height="14" rx="3" fill="#9a8a72"/>'+floor('#8d6a4c')},
 dining:function(){return '<rect width="640" height="280" fill="#d7c4ad"/><rect x="0" y="0" width="640" height="14" fill="#a68c6c"/>'+
  '<rect x="170" y="180" width="300" height="12" fill="#6b4a30"/><rect x="185" y="192" width="10" height="58" fill="#6b4a30"/><rect x="445" y="192" width="10" height="58" fill="#6b4a30"/><rect x="170" y="170" width="300" height="10" fill="#f3efe6"/>'+
  '<rect x="40" y="50" width="90" height="70" fill="#93a8b8" stroke="#6b4a30" stroke-width="5"/><rect x="520" y="60" width="70" height="90" fill="#7a5a40"/>'+floor('#7b5f44')},
 prison:function(){return '<rect width="640" height="280" fill="#b9c3cc"/>'+
  '<rect x="0" y="60" width="640" height="190" fill="#7d7066"/>'+spikes(0,60,640)+
  '<rect x="40" y="120" width="120" height="130" fill="#5f544c"/><rect x="70" y="160" width="60" height="90" fill="#3b332d"/><text x="100" y="146" text-anchor="middle" font-size="13" fill="#e8dccb">LODGE</text>'+
  '<g stroke="#2f2a26" stroke-width="4"><line x1="80" y1="160" x2="80" y2="250"/><line x1="100" y1="160" x2="100" y2="250"/><line x1="120" y1="160" x2="120" y2="250"/></g>'+
  win(400,110)+win(480,110)+win(560,110)+floor('#8b8279')},
 garret:function(){return '<rect width="640" height="280" fill="#c4b9a8"/><polygon points="0,0 640,0 640,40 0,90" fill="#a99b86"/>'+
  '<rect x="380" y="50" width="200" height="140" fill="url(#sunset)" stroke="#5a4a3a" stroke-width="7"/>'+spikes(380,150,200,'#3a3a3a')+'<line x1="480" y1="50" x2="480" y2="190" stroke="#5a4a3a" stroke-width="5"/>'+
  '<rect x="80" y="205" width="70" height="45" fill="#7a5a3a"/>'+floor('#7f6b55')},
 story:function(){return '<rect width="640" height="280" fill="#f4ead2"/><rect x="8" y="8" width="624" height="264" fill="none" stroke="#b8862b" stroke-width="4" stroke-dasharray="2 6"/>'+
  '<g opacity=".95"><rect x="40" y="70" width="140" height="180" fill="#d9cfe8"/><rect x="40" y="40" width="30" height="50" fill="#c8bce0"/><rect x="150" y="40" width="30" height="50" fill="#c8bce0"/><polygon points="40,40 55,15 70,40" fill="#9d8fd0"/><polygon points="150,40 165,15 180,40" fill="#9d8fd0"/><rect x="92" y="190" width="36" height="60" rx="18" fill="#9d8fd0"/></g>'+
  '<g><rect x="430" y="150" width="150" height="100" fill="#d8b98a"/><polygon points="420,152 505,90 590,152" fill="#9a6b3e"/><rect x="455" y="180" width="34" height="30" fill="#f6e7b8" stroke="#7a5a3a" stroke-width="3"/><rect x="520" y="190" width="30" height="60" fill="#7a5a3a"/></g>'+
  '<path d="M190,250 Q320,236 430,250" stroke="#c9b68a" stroke-width="8" fill="none"/>'+floor('#d9c79e')},
 street:function(){return '<rect width="640" height="280" fill="#cfe0ea"/><rect x="0" y="200" width="640" height="80" fill="#6f8fa6"/>'+
  '<path d="M0,190 Q320,120 640,190" stroke="#4a4a4a" stroke-width="10" fill="none"/><path d="M0,198 Q320,128 640,198" stroke="#4a4a4a" stroke-width="3" fill="none"/>'+
  '<g stroke="#4a4a4a" stroke-width="3"><line x1="120" y1="168" x2="120" y2="250"/><line x1="320" y1="148" x2="320" y2="250"/><line x1="520" y1="168" x2="520" y2="250"/></g>'+
  '<rect x="0" y="250" width="640" height="30" fill="#7a7368"/>'},
 pent:function(){return '<rect width="640" height="280" fill="#e2d3bd"/><rect x="470" y="92" width="156" height="58" rx="4" fill="#3a2e24"/><text x="548" y="116" text-anchor="middle" font-size="16" fill="#f2c14e" font-weight="700">RUGG</text><text x="548" y="136" text-anchor="middle" font-size="11" fill="#f2e6c8">Debts Recovered</text>'+
  '<rect x="180" y="180" width="280" height="12" fill="#6b4a30"/><rect x="195" y="192" width="10" height="58" fill="#6b4a30"/><rect x="435" y="192" width="10" height="58" fill="#6b4a30"/><rect x="180" y="170" width="280" height="10" fill="#f3efe6"/>'+
  '<rect x="40" y="60" width="80" height="100" fill="#a9bccb" stroke="#6b4a30" stroke-width="5"/>'+floor('#7b5f44')},
 attic:function(){return '<rect width="640" height="280" fill="#cbbfae"/><polygon points="0,0 640,0 640,30 0,110" fill="#ad9e88"/>'+
  '<rect x="420" y="60" width="70" height="60" fill="#d9e6ef" stroke="#6b5440" stroke-width="5"/>'+
  '<rect x="40" y="232" width="150" height="18" rx="4" fill="#d8d0c0"/><rect x="40" y="226" width="34" height="12" rx="4" fill="#efe9dd"/>'+
  '<rect x="300" y="196" width="100" height="8" fill="#6b4a30"/><rect x="306" y="204" width="7" height="46" fill="#6b4a30"/><rect x="388" y="204" width="7" height="46" fill="#6b4a30"/>'+floor('#7f6b55')},
 theatre:function(){return '<rect width="640" height="280" fill="#2d2533"/><rect x="0" y="0" width="640" height="26" fill="#7a2230"/>'+
  '<path d="M0,0 L70,0 Q50,140 70,250 L0,250 Z" fill="#8f2a38"/><path d="M640,0 L570,0 Q590,140 570,250 L640,250 Z" fill="#8f2a38"/>'+
  '<ellipse cx="320" cy="250" rx="240" ry="16" fill="#f6e7b8" opacity=".25"/>'+floor('#5a3d2b')}
};
function gear(x,y,r,c,rev){var t='';for(var i=0;i<10;i++){var a=i*36;t+='<rect x="-5" y="'+(-r-8)+'" width="10" height="12" fill="'+c+'" transform="rotate('+a+')"/>'}
 return '<g transform="translate('+x+','+y+')"><g class="spin'+(rev?' rev':'')+'">'+t+'<circle r="'+r+'" fill="'+c+'"/><circle r="'+(r*0.35)+'" fill="#c9c2b6"/></g></g>'}
function win(x,y){return '<rect x="'+x+'" y="'+y+'" width="44" height="54" fill="#d6e2ea" stroke="#5a3a2a" stroke-width="4"/><line x1="'+(x+22)+'" y1="'+y+'" x2="'+(x+22)+'" y2="'+(y+54)+'" stroke="#5a3a2a" stroke-width="3"/>'}
function spikes(x,y,w,c){var o='<g fill="'+(c||'#3e3a36')+'">';for(var i=x;i<x+w;i+=14)o+='<polygon points="'+i+','+y+' '+(i+7)+','+(y-16)+' '+(i+14)+','+y+'"/>';return o+'</g>'}

/* ---------- props ---------- */
var P={
 keys:function(){return '<circle r="9" fill="none" stroke="#c9a23a" stroke-width="3"/><rect x="6" y="2" width="16" height="4" fill="#c9a23a"/><rect x="-22" y="2" width="16" height="4" fill="#c9a23a"/>'},
 books:function(){return '<rect x="-24" y="-30" width="16" height="30" fill="#7a3b2e"/><rect x="-8" y="-34" width="16" height="34" fill="#2f5d4f"/><rect x="8" y="-28" width="16" height="28" fill="#6b5a2e"/>'},
 sealed:function(){return '<rect x="-18" y="-12" width="36" height="24" fill="#f3ead6" stroke="#8a7a5a"/><circle r="6" fill="#b2402c"/>'},
 sign:function(){return '<rect x="-110" y="-16" width="220" height="32" rx="4" fill="#2c2c2c"/><text y="6" text-anchor="middle" font-size="16" fill="#f2c14e" font-weight="700" letter-spacing="2">DOYCE AND CLENNAM</text>'},
 feast:function(){return '<rect x="-70" y="-6" width="140" height="10" fill="#6b4a30"/><ellipse cx="-30" cy="-12" rx="18" ry="8" fill="#b06a3a"/><ellipse cx="20" cy="-12" rx="14" ry="7" fill="#d9a441"/><circle cx="50" cy="-12" r="6" fill="#c0392b"/>'},
 coins:function(){return '<ellipse cx="0" cy="0" rx="10" ry="4" fill="#e0b04f" stroke="#a37a1f"/><ellipse cx="4" cy="-5" rx="10" ry="4" fill="#e0b04f" stroke="#a37a1f"/><ellipse cx="-2" cy="-10" rx="10" ry="4" fill="#e0b04f" stroke="#a37a1f"/>'},
 bond:function(){return '<rect x="-30" y="-20" width="60" height="40" rx="3" fill="#f3ead6" stroke="#8a7a5a"/><text y="6" text-anchor="middle" font-size="14" font-weight="700" fill="#b2402c">BOND</text>'},
 abc:function(){return '<text y="0" text-anchor="middle" font-size="22" font-weight="700" fill="#2c2c2c">A·B·C·D…</text><text y="26" text-anchor="middle" font-size="22" font-weight="700" fill="#b2402c">DORRIT</text>'},
 legs:function(){return '<g stroke="#8a6a3a" stroke-width="7" stroke-linecap="round"><line x1="-30" y1="-40" x2="-34" y2="0"/><line x1="-14" y1="-40" x2="-10" y2="0"/><line x1="14" y1="-40" x2="10" y2="0"/><line x1="30" y1="-40" x2="34" y2="0"/></g><text y="-50" text-anchor="middle" font-size="12" fill="#2c2c2c">4 wooden legs</text>'},
 ship:function(){return '<path d="M-50,0 L50,0 L38,18 L-38,18 Z" fill="#3c5f99"/><rect x="-4" y="-50" width="5" height="50" fill="#5a3a1a"/><path d="M1,-48 L34,-20 L1,-12 Z" fill="#f4f4f4"/><text y="36" text-anchor="middle" font-size="12" fill="#2c2c2c">the ship Casby</text>'},
 tug:function(){return '<path d="M-26,0 L26,0 L20,12 L-20,12 Z" fill="#2e2e33"/><rect x="-6" y="-18" width="12" height="18" fill="#2e2e33"/><circle cx="2" cy="-28" r="6" fill="#bbb" class="puff"/><text y="30" text-anchor="middle" font-size="12" fill="#2c2c2c">the tug Pancks</text>'},
 rope:function(){return '<path d="M0,0 Q40,12 80,0" stroke="#7a5a3a" stroke-width="3" fill="none"/>'},
 basket:function(){return '<path d="M-20,-14 L20,-14 L15,4 L-15,4 Z" fill="#b08a4a"/><rect x="-16" y="-20" width="32" height="8" fill="#fff"/>'},
 teacup:function(){return '<path d="M-8,-8 L8,-8 L6,2 L-6,2 Z" fill="#fff" stroke="#999"/><path d="M8,-6 Q14,-4 8,0" stroke="#999" fill="none"/>'},
 bottle:function(){return '<rect x="-5" y="-22" width="10" height="22" rx="3" fill="#6a3d1d"/><rect x="-2" y="-30" width="4" height="9" fill="#6a3d1d"/>'},
 palm:function(){return '<g transform="scale(1.6)"><path d="M-14,10 L-14,-6 Q-14,-12 -10,-12 L-10,-22 Q-7,-26 -4,-22 L-4,-26 Q-1,-30 2,-26 L2,-24 Q5,-28 8,-24 L8,-14 Q12,-16 13,-12 L10,4 Q6,12 -2,12 Z" fill="#f5d6c0" stroke="#b07a5a"/><path d="M-10,-2 Q0,-8 8,-4 M-10,4 Q0,0 8,2" stroke="#b07a5a" fill="none"/></g>'},
 bars:function(){return '<g stroke="#3a3a3a" stroke-width="3"><line x1="-20" y1="-30" x2="-20" y2="0"/><line x1="-6" y1="-30" x2="-6" y2="0"/><line x1="8" y1="-30" x2="8" y2="0"/><line x1="22" y1="-30" x2="22" y2="0"/><line x1="-26" y1="-30" x2="28" y2="-30"/></g>'},
 clarionet:function(){return '<rect x="-3" y="-30" width="6" height="30" fill="#2a2a2a"/><path d="M-6,0 L6,0 L4,-6 L-4,-6 Z" fill="#2a2a2a"/>'},
 ale:function(){return '<rect x="-14" y="-24" width="28" height="24" rx="3" fill="#a0672e"/><rect x="-14" y="-28" width="28" height="6" fill="#fff"/><text y="-34" text-anchor="middle" font-size="11" fill="#2c2c2c">5 gallons!</text>'},
 shrimp:function(){return '<text font-size="20">🦐</text>'},
 wheel:function(){return '<g class="spin"><circle r="26" fill="none" stroke="#7a5a3a" stroke-width="4"/><g stroke="#7a5a3a" stroke-width="2"><line x1="-26" y1="0" x2="26" y2="0"/><line x1="0" y1="-26" x2="0" y2="26"/><line x1="-18" y1="-18" x2="18" y2="18"/><line x1="18" y1="-18" x2="-18" y2="18"/></g></g><rect x="-3" y="0" width="6" height="40" fill="#7a5a3a"/>'},
 wheelstill:function(){return '<circle r="26" fill="none" stroke="#7a5a3a" stroke-width="4"/><g stroke="#7a5a3a" stroke-width="2"><line x1="-26" y1="0" x2="26" y2="0"/><line x1="0" y1="-26" x2="0" y2="26"/></g><rect x="-3" y="0" width="6" height="40" fill="#7a5a3a"/>'},
 shadow:function(){return '<g class="glow"><circle r="18" fill="#ffe08a" opacity=".55"/><circle r="10" fill="#fff4c2"/></g><path d="M-6,4 Q0,-10 6,4 L4,14 L-4,14 Z" fill="#6a5a8a" opacity=".55"/>'},
 carriage:function(){return '<rect x="-46" y="-50" width="92" height="40" rx="10" fill="#7a6fd0"/><circle cx="-26" cy="-8" r="12" fill="none" stroke="#3a2a5a" stroke-width="4"/><circle cx="26" cy="-8" r="12" fill="none" stroke="#3a2a5a" stroke-width="4"/><rect x="-20" y="-44" width="40" height="20" fill="#e8e0ff"/>'},
 grave:function(){return '<path d="M-16,0 L-16,-30 Q0,-46 16,-30 L16,0 Z" fill="#9a9a9a"/><text y="-14" text-anchor="middle" font-size="9" fill="#444">R.I.P.</text>'},
 sunset:function(){return ''},
 mutton:function(){return '<ellipse cx="0" cy="-8" rx="26" ry="12" fill="#b0603a"/><rect x="22" y="-12" width="14" height="5" fill="#f3efe6"/>'},
 rum:function(){return '<rect x="-30" y="-18" width="10" height="18" fill="#c9862b" opacity=".85"/><rect x="-8" y="-18" width="10" height="18" fill="#c9862b" opacity=".85"/><rect x="14" y="-18" width="10" height="18" fill="#c9862b" opacity=".85"/>'},
 slips:function(){var o='',t=['Churchyard, Beds','Enquiry, York','Church, London','Family Bible','Clerk, Durham','Old sailor','A stone','Still-born baby'];
  for(var i=0;i<8;i++){var x=(i%4)*112-168,y=Math.floor(i/4)*28-14;o+='<g transform="translate('+x+','+y+')"><rect x="-52" y="-11" width="104" height="22" rx="3" fill="#f6efdc" stroke="#8a7a5a"/><text y="4" text-anchor="middle" font-size="10" fill="#2c2c2c">'+t[i]+'</text></g>'}return o},
 bag:function(){return '<path d="M-14,0 Q-18,-20 0,-22 Q18,-20 14,0 Z" fill="#c2b28a"/><path d="M-6,-22 L0,-28 L6,-22" stroke="#8a7a5a" fill="none" stroke-width="2"/>'},
 flower:function(){return '<g fill="#c0702a"><circle cx="0" cy="-8" r="5"/><circle cx="7" cy="0" r="5"/><circle cx="0" cy="8" r="5"/><circle cx="-7" cy="0" r="5"/></g><circle r="4" fill="#f2c14e"/>'},
 teapot:function(){return '<ellipse cx="0" cy="-10" rx="16" ry="12" fill="#5a7ab0"/><path d="M14,-12 L26,-20" stroke="#5a7ab0" stroke-width="5"/><text y="-30" text-anchor="middle" font-size="12" fill="#2c2c2c">teapot!</text>'},
 dustpan:function(){return '<path d="M-14,-12 L14,-12 L18,0 L-18,0 Z" fill="#888"/><rect x="-3" y="-30" width="5" height="18" fill="#6b4a30"/><text y="-36" text-anchor="middle" font-size="12" fill="#2c2c2c">dust-pan!</text>'},
 knife:function(){return '<text y="0" text-anchor="middle" font-size="13" fill="#2c2c2c">“he’ll have a knife!”</text>'},
 note:function(){return '<rect x="-14" y="-18" width="28" height="36" rx="2" fill="#e9e1c8" stroke="#555"/><line x1="-8" y1="-8" x2="8" y2="-8" stroke="#999"/><line x1="-8" y1="0" x2="8" y2="0" stroke="#999"/><line x1="-8" y1="8" x2="4" y2="8" stroke="#999"/>'},
 tallow:function(){return '<rect x="-4" y="-22" width="8" height="22" fill="#f1e9c8"/><path d="M0,-34 Q6,-26 0,-22 Q-6,-26 0,-34" fill="#f2a33a" class="flick"/>'},
 picture:function(){return '<rect x="-30" y="-24" width="60" height="48" fill="#f6efdc" stroke="#8a7a5a" stroke-width="2"/><text y="-6" text-anchor="middle" font-size="10" fill="#555">picture-book:</text><text y="10" text-anchor="middle" font-size="10" fill="#555">Cain &amp; Abel</text>'},
 seven:function(){return '<text y="0" text-anchor="middle" font-size="12" fill="#2c2c2c">7 proposals: coach · boat · pew · donkey · knees</text>'},
 qmark:function(){return '<text y="0" text-anchor="middle" font-size="40" font-weight="700" fill="#b2402c">?</text>'},
 wall:function(){var o='';for(var r=0;r<5;r++)for(var c=0;c<4;c++)o+='<rect x="'+(c*22-44+(r%2?11:0))+'" y="'+(-(r+1)*14)+'" width="21" height="13" fill="#a5543c" stroke="#7a3a28"/>';return o},
 papers:function(){var o='<text y="-58" text-anchor="middle" font-size="11" fill="#2c2c2c">Circumlocution Office</text>';for(var i=0;i<4;i++)o+='<rect x="'+(i*26-52)+'" y="'+(-30-i*8)+'" width="24" height="'+(30+i*8)+'" fill="#efe6cf" stroke="#8a7a5a"/>';return o},
 label:function(){return ''}
};

/* ---------- emotes ---------- */
var E={
 '!':'<text x="0" y="0" text-anchor="middle" font-size="26" font-weight="800" fill="#d94a2a">!</text>',
 '?':'<text x="0" y="0" text-anchor="middle" font-size="24" font-weight="800" fill="#3a6ab0">?</text>',
 tear:'<path d="M8,10 Q12,18 8,22 Q4,18 8,10" fill="#5aa0e0" class="drip"/><path d="M16,8 Q20,16 16,20 Q12,16 16,8" fill="#5aa0e0" class="drip d2"/>',
 zz:'<text x="0" y="0" font-size="16" font-weight="700" fill="#6a6a9a" class="float">z z Z</text>',
 heart:'<path d="M0,6 C-12,-4 -6,-14 0,-6 C6,-14 12,-4 0,6" fill="#e05c8a" class="float"/>',
 steam:'<g class="puff"><circle cx="-6" cy="0" r="7" fill="#d8d8d8"/><circle cx="5" cy="-6" r="8" fill="#e6e6e6"/><circle cx="14" cy="2" r="6" fill="#d0d0d0"/></g>',
 anger:'<g stroke="#d94a2a" stroke-width="3" fill="none"><path d="M-8,-8 L-2,-2 M8,-8 L2,-2 M-8,8 L-2,2 M8,8 L2,2"/></g>',
 music:'<text x="0" y="0" font-size="20" fill="#3a6ab0" class="float">♪ ♫</text>',
 idea:'<circle r="9" fill="#f2c14e"/><rect x="-4" y="8" width="8" height="6" fill="#999"/>',
 sweat:'<path d="M-14,6 Q-10,14 -14,18 Q-18,14 -14,6" fill="#7fc0e8"/>',
 sparkle:'<text x="0" y="0" font-size="20" fill="#e0b04f" class="float">✦ ✧</text>'
};

/* ---------- runtime ---------- */
var root,layer={},actors={},sc=null,lastKey='',curBg='';
var host0=null,curK=0;
function isBig(){return root&&root.getBoundingClientRect().width<560}
function mount(host){
 host0=host;window.addEventListener('resize',function(){lastKey='';apply(curK,true)});
 host.innerHTML='<svg viewBox="0 0 640 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Animated scene"><defs><linearGradient id="sunset" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6b26b"/><stop offset=".7" stop-color="#f7d79a"/><stop offset="1" stop-color="#b4c7d6"/></linearGradient></defs><g id="bgL"></g><g id="propL"></g><g id="actL"></g><g id="fxL"></g><g id="bubL"></g><g id="ribL"></g></svg>';
 root=host.querySelector('svg');['bgL','propL','actL','fxL','bubL','ribL'].forEach(function(k){layer[k]=root.querySelector('#'+k)});
}
function setScene(a){
 sc=a;lastKey='';actors={};
 layer.bgL.innerHTML=a?(BG[a.bg]||BG.office)():'';curBg=a?a.bg:'';
 layer.actL.innerHTML='';layer.propL.innerHTML='';layer.fxL.innerHTML='';layer.bubL.innerHTML='';layer.ribL.innerHTML='';
 if(!a)return;
 // create every actor that appears anywhere in this scene
 var ids={};Object.keys(a.cast||{}).forEach(function(k){ids[k]=1});
 (a.beats||[]).forEach(function(b){var m=b[1].mv||{};Object.keys(m).forEach(function(k){ids[k]=1})});
 Object.keys(ids).forEach(function(id){
  var g=document.createElementNS(NS,'g');g.setAttribute('class','actor');
  var base=id.replace(/[0-9]+$/,'');var key=C[id]?id:base;
  g.innerHTML='<g class="pose"><g class="bob"><g class="flip">'+drawChar(key)+'</g></g></g>'+(C[key]&&C[key].n?'<text class="nm" y="18" text-anchor="middle">'+C[key].n+'</text>':'');
  g.style.transform='translate(-120px,'+GR+'px)';
  layer.actL.appendChild(g);actors[id]={g:g,x:-120,f:1,pose:''};
 });
}
function stateAt(k){
 var st={pos:{},props:{},rib:'',say:null,emo:{},act:{},bg:sc.bg};
 var c=sc.cast||{};Object.keys(c).forEach(function(id){st.pos[id]=c[id]});
 Object.keys(actors).forEach(function(id){if(!st.pos[id])st.pos[id]=[-120,1]});
 var bs=sc.beats||[],cur=null;
 for(var i=0;i<bs.length;i++){if(bs[i][0]>k)break;var b=bs[i][1];cur=bs[i];
  if(b.mv)Object.keys(b.mv).forEach(function(id){st.pos[id]=b.mv[id]});
  if(b.rb!=null)st.rib=b.rb;if(b.bg)st.bg=b.bg;
  if(b.fx)b.fx.forEach(function(p){if(typeof p==='string'&&p[0]==='-'){delete st.props[p.slice(1)]}else if(p==='*clear'){st.props={}}else{st.props[p[3]||p[0]]=p}});
 }
 if(cur&&cur[0]===lastBeatLine(k)){st.say=cur[1].say||null;st.emo=cur[1].emo||{};st.act=cur[1].act||{}}
 return st;
}
function lastBeatLine(k){var bs=sc.beats||[],r=-1;for(var i=0;i<bs.length;i++){if(bs[i][0]<=k)r=bs[i][0]}return r}
function apply(k,instant){
 if(!sc)return;curK=k;var big=isBig();if(host0)host0.classList.toggle('small',!!big);var key=k+'|'+(instant?1:0)+'|'+big;if(key===lastKey)return;lastKey=key;
 var st=stateAt(k);
 if(st.bg!==curBg){layer.bgL.innerHTML=(BG[st.bg]||BG.office)();curBg=st.bg}
 Object.keys(actors).forEach(function(id){
  var a=actors[id],p=st.pos[id]||[-120,1],x=p[0],f=p[1]||1,pose=p[2]||'';
  var moved=Math.abs(x-a.x)>4;
  a.g.classList.toggle('walk',moved&&!instant);
  a.g.style.transition=instant?'none':'';
  var y=GR;
  a.g.style.transform='translate('+x+'px,'+y+'px)';
  a.g.querySelector('.flip').style.transform='scaleX('+f+')';
  a.g.classList.toggle('sit',pose==='sit');a.g.classList.toggle('small',pose==='far');
  if(moved&&!instant){clearTimeout(a.t);a.t=setTimeout(function(){a.g.classList.remove('walk')},1300)}
  a.x=x;a.f=f;
  a.g.classList.toggle('talk',!!(st.say&&(id in st.say)));
  var act=st.act[id]||'';a.g.setAttribute('data-act',act);
 });
 // props
 var ph='';Object.keys(st.props).forEach(function(n){var p=st.props[n];var fn=P[p[0]];if(fn)ph+='<g class="prop" transform="translate('+p[1]+','+p[2]+')">'+fn()+'</g>'});
 layer.propL.innerHTML=ph;
 // emotes
 var eh='';Object.keys(st.emo).forEach(function(id){var a=actors[id];if(!a)return;var h=hOf(id);eh+='<g transform="translate('+(a.x+16)+','+(GR-h-8)+')">'+(E[st.emo[id]]||'')+'</g>'});
 layer.fxL.innerHTML=eh;
 // bubbles
 var bh='';if(st.say)Object.keys(st.say).forEach(function(id){var a=actors[id];if(!a||!st.say[id])return;bh+=bubble(a.x,GR-hOf(id)-14,st.say[id],big)});
 layer.bubL.innerHTML=bh;
 // ribbon
 var rf=big?23:14,rw=big?12.4:7.6;layer.ribL.innerHTML=st.rib?'<g class="rib"><rect x="8" y="8" rx="6" width="'+Math.min(624,st.rib.length*rw+28)+'" height="'+(rf+18)+'" fill="#18222e" opacity=".86"/><text x="22" y="'+(rf+12)+'" font-size="'+rf+'" fill="#fff" font-weight="600">'+st.rib+'</text></g>':'';
}
function hOf(id){var key=C[id]?id:id.replace(/[0-9]+$/,'');var c=C[key]||{h:1};var a=actors[id];return 120*c.h+(a&&a.g.classList.contains('sit')?-18:0)}
function wrap(t,n){var w=t.split(' '),L=[],cur='';w.forEach(function(x){if((cur+' '+x).trim().length>n){if(cur)L.push(cur);cur=x}else cur=(cur+' '+x).trim()});if(cur)L.push(cur);return L}
function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;')}
function bubble(x,yb,t,big){
 var fs=big?22:13.5,cw=big?11.6:7.1,lh=big?26:17,L=wrap(t,big?19:26).slice(0,4),w=Math.max.apply(null,L.map(function(s){return s.length}))*cw+22,h=L.length*lh+12;
 var bx=Math.max(6,Math.min(634-w,x-w/2)),by=Math.max(big?50:46,yb-h);
 var tx=Math.max(bx+12,Math.min(bx+w-12,x));
 var o='<g class="bub"><path d="M'+(tx-7)+','+(by+h-1)+' L'+tx+','+(by+h+10)+' L'+(tx+7)+','+(by+h-1)+'" fill="#fff" stroke="#3a3a3a" stroke-width="1.5"/><rect x="'+bx+'" y="'+by+'" width="'+w+'" height="'+h+'" rx="10" fill="#fff" stroke="#3a3a3a" stroke-width="1.5"/><rect x="'+(tx-6)+'" y="'+(by+h-3)+'" width="12" height="4" fill="#fff"/>';
 L.forEach(function(s,i){o+='<text x="'+(bx+11)+'" y="'+(by+(big?27:20)+i*lh)+'" font-size="'+fs+'" fill="#1d1d1d">'+esc(s)+'</text>'});
 return o+'</g>';
}
function cast(o){Object.keys(o).forEach(function(k){C[k]=o[k]})}
return {mount:mount,setScene:setScene,apply:apply,cast:cast,C:C,BG:BG,P:P,E:E};
})();

/* Icônes et graphiques (SVG, sans dépendance) */
(function(){
'use strict';
var P={
 home:'M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
 train:'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11',
 prog:'M4 20V11M10 20V4M16 20v-6M22 20H2',
 tools:'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6',
 user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
 plus:'M12 5v14M5 12h14', gear:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z', pin:'M12 21s-6-5.2-6-10a6 6 0 0 1 12 0c0 4.8-6 10-6 10zM12 12.5a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z', check2:'M5 12.5l4.5 4.5L19 7', flag:'M5 21V4M5 4h11l-2 4 2 4H5', grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', lock:'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', camera:'M4 8h3l2-2.5h6L17 8h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
 run:'M3 12h4l3-8 4 16 3-8h4',
 moon:'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
 timer:'M12 8v4l3 2M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM9 2h6',
 check:'M5 12.5 10 17.5 19 7.5',
 trash:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
 flame:'M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
 x:'M6 6l12 12M18 6 6 18',
 left:'M15 5l-7 7 7 7',
 right:'M9 5l7 7-7 7',up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
 info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
 heart:'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
 scale:'M12 4v16M5 20h14M6 8h12M6 8l-3 6a3 3 0 0 0 6 0zM18 8l-3 6a3 3 0 0 0 6 0z',
 food:'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-3 4-3 7h3v11',
 trophy:'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8 21h8M10 17h4',
 search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
 bolt:'M13 3 5 14h6l-1 7 8-11h-6z',
 users:'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.2a6.5 6.5 0 0 1 3.5 5.8'
};
function icon(n,s,cls){s=s||22;return '<svg class="ic'+(cls?' '+cls:'')+'" width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(P[n]||'')+'"/></svg>'}
/* anneau de progression */
function ring(p,size,color,sw){
  size=size||132;sw=sw||12;var r=(size-sw)/2,c=2*Math.PI*r,o=c*(1-Math.max(0,Math.min(1,p)));
  return '<svg class="ring" width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" aria-hidden="true"><circle cx="'+size/2+'" cy="'+size/2+'" r="'+r+'" fill="none" stroke="#1b2623" stroke-width="'+sw+'"/><circle class="ring-v" cx="'+size/2+'" cy="'+size/2+'" r="'+r+'" fill="none" stroke="'+color+'" stroke-width="'+sw+'" stroke-linecap="round" stroke-dasharray="'+c.toFixed(1)+'" stroke-dashoffset="'+o.toFixed(1)+'" style="--c:'+c.toFixed(1)+'" transform="rotate(-90 '+size/2+' '+size/2+')"/></svg>';
}
/* mini courbe */
function spark(vals,color,w,h){
  w=w||96;h=h||34;color=color||'#35ff84';
  if(!vals.length||Math.max.apply(null,vals)===0)return '<svg width="'+w+'" height="'+h+'" aria-hidden="true"><line x1="0" y1="'+(h-2)+'" x2="'+w+'" y2="'+(h-2)+'" stroke="#1e2a27" stroke-width="2" stroke-dasharray="3 4"/></svg>';
  var mx=Math.max.apply(null,vals),n=vals.length,pts=vals.map(function(v,i){return [n===1?w/2:i*(w-4)/(n-1)+2,h-4-(v/mx)*(h-8)]});
  var d='M'+pts.map(function(p){return p[0].toFixed(1)+' '+p[1].toFixed(1)}).join(' L');
  var last=pts[n-1];
  return '<svg width="'+w+'" height="'+h+'" aria-hidden="true"><path d="'+d+' L'+last[0]+' '+h+' L'+pts[0][0]+' '+h+'z" fill="'+color+'" opacity=".12"/><path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="'+last[0].toFixed(1)+'" cy="'+last[1].toFixed(1)+'" r="3" fill="'+color+'"/></svg>';
}
/* barres (ex. 8 semaines) */
function bars(vals,labels,color,fmtv){
  var w=320,h=150,pad=22,mx=Math.max.apply(null,vals.concat([1])),n=vals.length,bw=Math.min(28,(w-pad)/n-8),g=(w-pad)/n,s='';
  for(var i=0;i<n;i++){
    var bh=Math.max(vals[i]>0?3:0,(vals[i]/mx)*(h-46)),x=pad/2+i*g+(g-bw)/2,y=h-24-bh,cur=i===n-1;
    s+='<rect x="'+x.toFixed(1)+'" y="'+(h-24-(h-46)).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+(h-46)+'" rx="5" fill="#0f1514"/>';
    s+='<rect class="bar" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+bh.toFixed(1)+'" rx="5" fill="'+color+'" opacity="'+(cur?1:.55)+'" style="animation-delay:'+(i*40)+'ms"/>';
    if(vals[i]>0)s+='<text x="'+(x+bw/2).toFixed(1)+'" y="'+(y-5).toFixed(1)+'" text-anchor="middle" fill="'+(cur?'#fff':'#8d9a96')+'" font-size="10" font-weight="700">'+(fmtv?fmtv(vals[i]):vals[i])+'</text>';
    s+='<text x="'+(x+bw/2).toFixed(1)+'" y="'+(h-6)+'" text-anchor="middle" fill="'+(cur?'#fff':'#66726e')+'" font-size="10">'+labels[i]+'</text>';
  }
  return '<svg viewBox="0 0 '+w+' '+h+'" width="100%" role="img">'+s+'</svg>';
}
/* courbe avec points : pts=[{x:ts,y:val,l:label}] */
function line(pts,color,fmtv){
  var w=320,h=170,pl=34,pr=12,pt=14,pb=26;
  if(!pts.length)return '';
  var xs=pts.map(function(p){return p.x}),ys=pts.map(function(p){return p.y}),x0=Math.min.apply(null,xs),x1=Math.max.apply(null,xs),y0=Math.min.apply(null,ys),y1=Math.max.apply(null,ys);
  var span=y1-y0||Math.max(1,y1*0.1);y0-=span*0.25;y1+=span*0.25;
  var X=function(x){return x1===x0?(pl+(w-pl-pr)/2):pl+(x-x0)/(x1-x0)*(w-pl-pr)},Y=function(y){return pt+(1-(y-y0)/(y1-y0))*(h-pt-pb)};
  var grid='';for(var g=0;g<3;g++){var gy=y0+(y1-y0)*g/2;grid+='<line x1="'+pl+'" x2="'+(w-pr)+'" y1="'+Y(gy).toFixed(1)+'" y2="'+Y(gy).toFixed(1)+'" stroke="#1a2421"/><text x="'+(pl-6)+'" y="'+(Y(gy)+3).toFixed(1)+'" text-anchor="end" fill="#66726e" font-size="10">'+(fmtv?fmtv(gy):Math.round(gy))+'</text>'}
  var d=pts.map(function(p,i){return (i?'L':'M')+X(p.x).toFixed(1)+' '+Y(p.y).toFixed(1)}).join(' ');
  var area=d+' L'+X(pts[pts.length-1].x).toFixed(1)+' '+(h-pb)+' L'+X(pts[0].x).toFixed(1)+' '+(h-pb)+'z';
  var dots=pts.map(function(p,i){return '<circle cx="'+X(p.x).toFixed(1)+'" cy="'+Y(p.y).toFixed(1)+'" r="'+(i===pts.length-1?5:3)+'" fill="'+(i===pts.length-1?color:'#0b100f')+'" stroke="'+color+'" stroke-width="2"/>'}).join('');
  var lab='<text x="'+pl+'" y="'+(h-6)+'" fill="#66726e" font-size="10">'+pts[0].l+'</text>'+(pts.length>1?'<text x="'+(w-pr)+'" y="'+(h-6)+'" text-anchor="end" fill="#66726e" font-size="10">'+pts[pts.length-1].l+'</text>':'');
  return '<svg viewBox="0 0 '+w+' '+h+'" width="100%" role="img"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+color+'" stop-opacity=".28"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs>'+grid+'<path d="'+area+'" fill="url(#lg)"/><path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'+dots+lab+'</svg>';
}
window.HC_UI={icon:icon,ring:ring,spark:spark,bars:bars,line:line};
})();

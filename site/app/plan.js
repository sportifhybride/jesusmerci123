/* Mon programme : programme avec suivi dans l'application (ouverture semaine par semaine) */
(function(){
'use strict';
var A=window.HC_APP,t=A.t,esc=A.esc,U=window.HC_UI,P=null,loaded=false,loading=false,sheet=null;
function ic(n,s){return U.icon(n,s||20)}
function $(id){return document.getElementById(id)}
function load(){if(loading)return;loading=true;var lq=A.lang();A.api('app/plan?lang='+lq).then(function(d){P=d.plan||null;if(P)P._l=lq}).catch(function(){}).then(function(){loaded=true;loading=false;A.refresh()})}
function reload(){loaded=false;loading=false;P=null;load()}
function close(){if(sheet){sheet.close();sheet=null}}
function open(id){close();sheet=window.HC_TRAIN.u.openSheet(true,id);sheet.sh.classList.add('pad');sheet.bg.onclick=close;return sheet}
function head(title){return '<div class="grab"></div><div class="sh-head"><h2>'+esc(title)+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>'}
function lvl(n){var L={fr:{debutant:'Débutant',intermediaire:'Intermédiaire',avance:'Avancé'},en:{debutant:'Beginner',intermediaire:'Intermediate',avance:'Advanced'},es:{debutant:'Principiante',intermediaire:'Intermedio',avance:'Avanzado'}};return (L[A.lang()]||L.fr)[n]||n}
function daysTo(w){return Math.max(0,(w-1)*7-P.day)}
function results(){
  var js={};P.tests.forEach(function(r){(js[r.jump]=js[r.jump]||{})[r.week]=r.cm});
  var keys=Object.keys(js);if(!keys.length)return '';
  return '<div class="card"><div class="lbl">'+esc(t('pl_res'))+'</div><div class="kv head"><span></span><span>S1</span><span>S9</span><b>'+esc(t('pl_diff'))+'</b></div>'
   +keys.map(function(k){var a=js[k][1],b=js[k][9],d=(a!=null&&b!=null)?(b-a):null;return '<div class="kv" style="font-size:13px"><span style="flex:1">'+esc(k)+'</span><span>'+(a!=null?a+' cm':'–')+'</span><span>'+(b!=null?b+' cm':'–')+'</span><b>'+(d!=null?(d>=0?'+':'')+d.toFixed(1)+' cm':'–')+'</b></div>'}).join('')+'</div>';
}
var px='';
function parseKg(v){
  var best=0,m,rx=/(\d+(?:[.,]\d+)?)\s*[×x]\s*\d+/g;v=String(v||'');
  while((m=rx.exec(v))){var k=parseFloat(m[1].replace(',','.'));if(k>best)best=k}
  if(!best){var o=/^\s*(\d+(?:[.,]\d+)?)\s*(?:kg)?\s*$/i.exec(v);if(o)best=parseFloat(o[1].replace(',','.'))}
  return best;
}
function progress(){
  if(!P||!P.started||!P.weeks)return '';
  var logs={};(P.logs||[]).forEach(function(l){logs[l.week+'|'+l.k]=l.v});
  var ex={},done={};
  P.weeks.forEach(function(w){if(w.locked||!w.sessions)return;
    w.sessions.forEach(function(se,i){var j=0;se.blocks.forEach(function(b){b.rows.forEach(function(r){
      var v=logs[w.w+'|s'+i+'r'+(j++)];if(!v)return;done[w.w]=1;var kg=parseKg(v);if(kg>0){var e=ex[r.n]=ex[r.n]||{};if(!e[w.w]||kg>e[w.w])e[w.w]=kg}})})});
  });
  var names=Object.keys(ex).sort(function(a,b){return Object.keys(ex[b]).length-Object.keys(ex[a]).length});
  var nd=Object.keys(done).length;
  var h='<div class="sechead"><h2>'+esc(t('pp_t'))+'</h2></div><div class="card"><div class="lbl">'+esc(t('pp_weeks').replace('{n}',String(nd)).replace('{t}',String(P.total||9)))+'</div><div class="pbar">';
  for(var w=1;w<=(P.total||9);w++)h+='<span class="'+(done[w]?'on':w<=P.unlocked?'open':'')+'"><i>'+w+'</i></span>';
  h+='</div></div>';
  if(!names.length)h+='<div class="card"><p class="small muted" style="margin:0">'+esc(t('pp_none'))+'</p></div>';
  else{
    if(!ex[px])px=names[0];
    var pts=Object.keys(ex[px]).map(Number).sort(function(a,b){return a-b}).map(function(w){return {x:w,y:ex[px][w],l:t('pp_wk')+w}});
    var last=pts[pts.length-1],first=pts[0],d=last.y-first.y,nf=function(v){return String(Math.round(v*10)/10).replace('.',',')};
    h+='<div class="card"><div class="field"><label for="plpx">'+esc(t('pp_ex'))+'</label><select id="plpx">'+names.map(function(n){return '<option value="'+esc(n)+'"'+(n===px?' selected':'')+'>'+esc(n)+'</option>'}).join('')+'</select></div>'
     +'<div class="row2"><div><div class="lbl">'+esc(t('pp_best'))+'</div><div class="big2" style="color:var(--sig)">'+nf(Math.max.apply(null,pts.map(function(p){return p.y})))+'<small> kg</small></div></div>'
     +(pts.length>1?'<div><div class="lbl">'+esc(t('pp_gain').replace('{w}',String(first.x)))+'</div><div class="big2" style="color:'+(d>=0?'#6fe39a':'#ff9a3c')+'">'+(d>=0?'+':'−')+nf(Math.abs(d))+'<small> kg</small></div></div>':'')+'</div>'
     +(pts.length>1?'<div class="chart">'+U.line(pts,'#42ff8b',nf)+'</div>':'')+'</div>';
  }
  if(P.jumps)h+=results();
  return h;
}
function card(){
  if(loaded&&P&&P._l&&P._l!==A.lang()&&!loading){loaded=false}
  if(!loaded&&!loading)load();
  if(!P)return '';
  var h='<div class="sechead"><h2>'+esc(t('pl_title'))+'</h2></div>';
  var nm=esc(P.name)+' · '+esc(lvl(P.niveau));
  if(P.ended){
    return h+'<div class="card"><div class="lbl">'+nm+'</div><p style="margin:6px 0">'+esc(t('pl_end'))+'</p></div>'+(P.jumps?results():'')
     +'<div class="card"><div class="lbl">'+esc(t('pl_next'))+'</div><a class="btn alt" href="/programmes.html" target="_blank" rel="noopener" style="margin:8px 0">'+esc(t('pl_o1'))+'</a><a class="btn alt" href="/programmes.html#objectif" target="_blank" rel="noopener" style="margin:8px 0">'+esc(t('pl_o2'))+'</a><a class="btn alt" href="/coaching.html" target="_blank" rel="noopener" style="margin:8px 0">'+esc(t('pl_o3'))+'</a></div>'
     +advBtn();
  }
  if(!P.started){
    return h+'<div class="card"><div class="lbl">'+nm+'</div><p class="small" style="margin:8px 0">'+esc(t('pl_gen'))+'</p><p class="small" style="margin:8px 0">'+esc(t('pl_how'))+'</p>'+(P.rhythm?'<p class="small muted" style="margin:8px 0">'+esc(P.rhythm)+'</p>':'')+'<button class="btn" id="plgo" type="button">'+esc(t('pl_start'))+'</button></div>';
  }
  h+='<div class="card"><div class="lbl">'+nm+'</div><p class="small muted" style="margin:6px 0">'+esc(t('pl_week').replace('{n}',String(P.unlocked)))+(P.newWeek?' · <span class="pill" style="height:22px">'+esc(t('pl_new'))+'</span>':'')+'</p>'+(P.rhythm?'<p class="small muted" style="margin:6px 0">'+esc(P.rhythm)+'</p>':'')+'</div>';
  h+=P.weeks.map(function(w){
    if(w.locked)return '<div class="item" style="opacity:.55;cursor:default"><span class="ib">'+ic('train',20)+'</span><span class="tx"><b>'+esc(t('pl_w'))+' '+w.w+' · '+esc(w.label||'')+'</b><span>'+esc(t('pl_opens').replace('{n}',String(daysTo(w.w))))+'</span></span></div>';
    return '<div class="item" data-plw="'+w.w+'"><span class="ib f">'+ic('train',20)+'</span><span class="tx"><b>'+esc(t('pl_w'))+' '+w.w+' · '+esc(w.label||'')+'</b><span>'+esc(w.kind==='test'?t('pl_test'):w.kind==='deload'?t('pl_deload'):w.kind==='taper'?t('pl_taper'):t('pl_work'))+'</span></span><span class="chev">'+ic('right',16)+'</span></div>';
  }).join('');
  h+=progress();
  if(P.jumps)h+='<div class="item" data-go="tools" data-tool-go="jump"><span class="ib r">'+ic('bolt',20)+'</span><span class="tx"><b>'+esc(t('tl_jump'))+'</b><span>'+esc(t('tl_jump_d'))+'</span></span><span class="chev">'+ic('right',16)+'</span></div><div class="item" id="plvid"><span class="ib">'+ic('plus',20)+'</span><span class="tx"><b>'+esc(t('pl_vid'))+'</b><span>'+P.videos.length+'/3</span></span><span class="chev">'+ic('right',16)+'</span></div>'+results();
  return h+advBtn();
}
function advBtn(){return '<div class="item" id="pladv"><span class="ib r">'+ic('heart',20)+'</span><span class="tx"><b>'+esc(t('pl_adv'))+'</b><span>'+(P.advice.length?P.advice.length+' '+esc(t('pl_advn')):esc(t('pl_adv_none')))+'</span></span>'+(P.unseenAdvice?'<span class="pill" style="height:22px">'+P.unseenAdvice+'</span>':'<span class="chev">'+ic('right',16)+'</span>')+'</div>'}
function logVal(w,k){var r=P.logs.filter(function(x){return x.week===w&&x.k===k})[0];return r?r.v:''}
function restSec(x){var m=/^(\d+)\s*min(?:\s*(\d+))?/.exec(x||'');if(m)return +m[1]*60+(+m[2]||0);m=/^(\d+)\s*s/.exec(x||'');return m?+m[1]:0}
function parseRow(r,blockName){
  var m=/(\d+)\s*[×x]\s*(\d+)(?:\s*[-–]\s*(\d+))?/.exec(r.p||'');if(!m)return null;
  var sets=Math.min(+m[1],8),reps=+m[2];if(!(sets>=1&&reps>=1&&reps<=40))return null;
  var abs=/abdo|\babs\b/i.test(blockName||''),rest=abs?45:reps<=5?180:reps<=8?120:90;
  var rm=/(?:repos|récup\w*|rest|descanso)\s*(\d+)\s*(min|s)/i.exec((r.p||'')+' '+(r.c||''));if(rm)rest=Math.min(300,rm[2].toLowerCase()==='min'?+rm[1]*60:+rm[1]);
  var rr=restSec(r.r);if(rr)rest=Math.min(300,rr);
  return {name:r.n,sets:sets,reps:reps,rest:rest};
}
function guide(n,se,i){
  var list=[],keys=[],j=0;
  se.blocks.forEach(function(b){b.rows.forEach(function(r){var k='s'+i+'r'+(j++),x=parseRow(r,b.h);if(x){list.push(x);keys.push(k)}})});
  if(!list.length)return A.toast(t('pg_none'));
  close();
  window.HC_TRAIN.openStrengthWith(list,{title:se.title,rest:list[0].rest,onSaved:function(exs){
    exs.forEach(function(e){var ix=-1;list.forEach(function(x,q){if(ix<0&&x.name===e.name)ix=q});if(ix<0)return;
      var v=e.sets.filter(function(s){return s.done&&s.reps}).map(function(s){return (s.kg?String(s.kg).replace('.',','):'0')+'×'+s.reps}).join(' · ').slice(0,60);if(!v)return;
      A.api('app/plan-log',{week:n,k:keys[ix],v:v}).then(function(){var r=P.logs.filter(function(x){return x.week===n&&x.k===keys[ix]})[0];if(r)r.v=v;else P.logs.push({week:n,k:keys[ix],v:v})}).catch(function(){})})
  }});
}
function openWeek(n){
  var w=P.weeks.filter(function(x){return x.w===n})[0];if(!w||w.locked)return;
  var s=open('plw');
  s.sh.innerHTML=head(t('pl_w')+' '+n+' · '+(w.label||''))+w.sessions.map(function(se,i){
    var j=0;
    return '<div class="card"><div class="lbl">'+esc(se.title)+(se.day?' · '+esc(se.day):'')+'</div>'+(se.note?'<p class="small muted" style="margin:6px 0">'+esc(se.note)+'</p>':'')
     +se.blocks.map(function(b){return '<div class="lbl" style="margin-top:12px;color:var(--sig)">'+esc(b.h)+'</div>'+b.rows.map(function(r){var k='s'+i+'r'+(j++);
       return '<div style="padding:8px 0;border-bottom:1px solid #18221f"><b style="font-size:14.5px">'+esc(r.n)+'</b><div class="small" style="color:var(--mut)">'+esc(r.p||'')+(r.c?' — '+esc(r.c):'')+'</div>'
        +(r.r?'<div class="rrow"><span class="rtag">'+esc(t('pl_rest'))+' '+esc(r.r)+'</span>'+(restSec(r.r)?'<button class="rchr" type="button" data-chr="'+restSec(r.r)+'" aria-label="'+esc(t('pl_chrono'))+'">'+esc(t('pl_chrono'))+'</button>':'')+'</div>':'')
        +(se.test?'':'<input class="plin" data-k="'+k+'" type="text" maxlength="60" inputmode="decimal" placeholder="'+esc(t('pl_load'))+'" value="'+esc(logVal(n,k))+'" style="margin-top:6px;height:38px;width:100%">')+'</div>'}).join('')}).join('')
     +(se.test?'':'<button class="btn" type="button" data-guide="'+i+'" style="margin-top:12px">'+esc(t('pl_guide'))+'</button><p class="small muted" style="margin:6px 0 0">'+esc(t('pl_guide_d'))+'</p>')+(se.test&&P.jumps?'<button class="btn" type="button" data-go="tools" data-tool-go="jump" style="margin-top:12px">'+esc(t('tl_jump'))+'</button>':'')+'</div>';
  }).join('');
  s.sh.onclick=function(e){if(e.target.closest('[data-x]'))return close();var ch=e.target.closest('[data-chr]');if(ch){window.HC_TRAIN.startRest(+ch.dataset.chr);return}var gd=e.target.closest('[data-guide]');if(gd)return guide(n,w.sessions[+gd.dataset.guide],+gd.dataset.guide);var g=e.target.closest('[data-go]');if(g){close();A.go('tools');}};
  s.sh.onchange=function(e){var i=e.target.closest('.plin');if(!i)return;A.api('app/plan-log',{week:n,k:i.dataset.k,v:i.value}).then(function(){var r=P.logs.filter(function(x){return x.week===n&&x.k===i.dataset.k})[0];if(r)r.v=i.value;else P.logs.push({week:n,k:i.dataset.k,v:i.value})}).catch(function(x){A.toast(x.message)})};
  if(P.newWeek&&n===P.unlocked)A.api('app/plan-seen',{}).then(function(){P.newWeek=false}).catch(function(){});
}
function openAdvice(){
  var s=open('pla');
  s.sh.innerHTML=head(t('pl_adv'))+(P.advice.length?P.advice.map(function(a){
    function f(l,v){return v?'<div class="lbl" style="margin-top:10px">'+esc(t(l))+'</div><p class="small" style="margin:4px 0;white-space:pre-wrap">'+esc(v)+'</p>':''}
    return '<div class="card"><div class="lbl" style="color:var(--sig)">'+esc(String(a.created_at).slice(0,10))+'</div>'+f('pl_a1',a.strengths)+f('pl_a2',a.weak)+f('pl_a3',a.advice)+f('pl_a4',a.focus)+'</div>'}).join(''):'<p class="muted">'+esc(t('pl_adv_empty'))+'</p>');
  s.sh.onclick=function(e){if(e.target.closest('[data-x]'))close()};
  if(P.unseenAdvice)A.api('app/advice-seen',{}).then(function(){P.unseenAdvice=0;P.advice.forEach(function(a){a.seen=1});A.refresh()}).catch(function(){});
}
function openVideos(){
  var s=open('plv');
  function draw(msg){
    s.sh.innerHTML=head(t('pl_vid'))+'<p class="small muted">'+esc(t('pl_vid_d'))+'</p>'
     +P.videos.map(function(v){return '<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span class="small">'+esc(v.name||'vidéo')+' · '+(v.size/1048576).toFixed(1)+' Mo</span><button class="btn alt sm" type="button" data-vd="'+v.id+'">'+esc(t('pl_vdel'))+'</button></div>'}).join('')
     +(P.videos.length<3?'<label class="btn" style="cursor:pointer;margin-top:8px">'+esc(t('pl_vup'))+'<input id="plvf" type="file" accept="video/*" hidden></label>':'<p class="small muted">'+esc(t('pl_vfull'))+'</p>')
     +'<div class="small" id="plvm" style="margin-top:10px;color:var(--mut)">'+esc(msg||'')+'</div>';
  }
  draw();
  s.sh.onclick=function(e){if(e.target.closest('[data-x]'))return close();var d=e.target.closest('[data-vd]');if(d)A.api('app/plan-video-del',{id:+d.dataset.vd}).then(function(){P.videos=P.videos.filter(function(v){return v.id!==+d.dataset.vd});draw()}).catch(function(x){draw(x.message)})};
  s.sh.onchange=function(e){
    var f=e.target.files&&e.target.files[0];if(!f)return;
    var vv=document.createElement('video'),url=URL.createObjectURL(f);vv.preload='metadata';
    vv.onloadedmetadata=function(){var dur=vv.duration;URL.revokeObjectURL(url);if(dur>31){draw(t('pl_vlong'));return}
      $('plvm').textContent=t('pl_vsend');
      fetch('/api/app/plan-video',{method:'POST',credentials:'same-origin',headers:{'content-type':f.type||'video/mp4','x-name':encodeURIComponent(f.name||'video'),'x-duration':String(Math.round(dur*10)/10)},body:f}).then(function(r){return r.json().catch(function(){return{error:'?'}}).then(function(d){if(!r.ok)throw new Error(d.error||'?');return d})})
       .then(function(){return A.api('app/plan?lang='+A.lang())}).then(function(d){P=d.plan;if(P)P._l=A.lang();draw(t('pl_vok'));A.refresh()}).catch(function(x){draw(x.message)});
    };
    vv.onerror=function(){draw(t('pl_vbad'))};vv.src=url;
  };
}
function bind(root){
  var g=$('plgo');if(g)g.onclick=function(){g.disabled=true;A.api('app/plan-start',{}).then(function(){reload()}).catch(function(e){g.disabled=false;A.toast(e.message)})};
  [].forEach.call(root.querySelectorAll('[data-plw]'),function(b){b.onclick=function(){openWeek(+b.dataset.plw)}});
  var a=$('pladv');if(a)a.onclick=openAdvice;
  var v=$('plvid');if(v)v.onclick=openVideos;
  var x=$('plpx');if(x)x.onchange=function(){px=x.value;A.refresh()};
}
function reset(){P=null;loaded=false;loading=false}
window.HC_PLAN={progress:progress,slug:function(){return P?P.slug:null},card:card,bind:bind,reload:reload,reset:reset,badge:function(){return P?((P.newWeek?1:0)+(P.unseenAdvice||0)):0}};
})();

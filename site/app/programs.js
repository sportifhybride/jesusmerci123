/* Programmes : catalogue Victor (contenu à venir) + programmes importés par photo */
(function(){
'use strict';
var A=window.HC_APP,t=A.t,esc=A.esc,U=window.HC_UI,sheet=null,mine=[],loaded=false,failed=false,loading=false;
var CAT=[['force',['sbd','squat','bench','deadlift']],['detente',['detente_salle','detente_ext']],['perf',['perf_salle','perf_ext']],['muscu',['full','double','gymbro','jambe','popeye','homebody']]];
var FORCE=['sbd','squat','bench','deadlift','detente_salle','detente_ext','perf_salle','perf_ext','full','double','gymbro','jambe','popeye','homebody'];
var PAGE={sbd:'force.html',squat:'force.html',bench:'force.html',deadlift:'force.html',detente_salle:'detente.html',detente_ext:'detente.html',perf_salle:'performance-athletique.html',perf_ext:'performance-athletique.html',full:'musculation.html',double:'musculation.html',gymbro:'musculation.html',jambe:'musculation.html',popeye:'musculation.html',homebody:'musculation.html'};
function ic(n,s){return U.icon(n,s||20)}
function $(id){return document.getElementById(id)}
function T(){return window.HC_TRAIN.u}
function load(){if(loading)return;loading=true;failed=false;A.api('app/programs').then(function(d){mine=d.programs||[];loaded=true}).catch(function(){failed=true;loaded=true}).then(function(){loading=false;A.refresh()})}
function reset(){mine=[];loaded=false;failed=false;if(window.HC_PLAN)window.HC_PLAN.reset()}
var OWN={'detente-salle':'detente_salle','detente-maison':'detente_ext','performance-salle':'perf_salle','performance-maison':'perf_ext'};
function ownId(){var sl=window.HC_PLAN&&window.HC_PLAN.slug&&window.HC_PLAN.slug();return sl?(OWN[sl]||String(sl).replace(/-/g,'_')):null}
function body(){
  if(!loaded&&!loading)load();
  var h=(window.HC_PLAN?window.HC_PLAN.card():'')+'<p class="small muted" style="margin:0 0 12px">'+esc(t('pg_intro'))+'</p>';
  if(mine.length){
    h+='<div class="sechead"><h2>'+esc(t('pg_mine'))+'</h2></div>'+mine.map(function(p){return '<div class="item" data-pm="'+p.id+'" style="cursor:pointer"><span class="ib">'+ic('train',20)+'</span><span class="tx"><b>'+esc(p.name)+'</b><span>'+p.days.length+' '+esc(t('pg_days'))+'</span></span><span class="chev">'+ic('right',16)+'</span></div>'}).join('');
  }
  var own=ownId();
  var groups=CAT.map(function(g){return [g[0],own&&g[1].indexOf(own)>=0?[own].concat(g[1].filter(function(x){return x!==own})):g[1]]});
  if(own)groups.sort(function(a,b){return (a[1][0]===own?0:1)-(b[1][0]===own?0:1)});
  h+=groups.map(function(g){return '<div class="sechead"><h2>'+esc(t('pgg_'+g[0]))+'</h2></div>'+g[1].map(function(id){var mineP=id===own;return '<div class="item'+(mineP?' own':'')+'" data-pc="'+id+'"'+(mineP?' data-own="1"':'')+' style="cursor:pointer"><span class="ib f">'+ic('train',20)+'</span><span class="tx"><b>'+esc(t('pg_'+id))+'</b><span>'+esc(t('pg_'+id+'_d'))+'</span></span><span class="pill'+(mineP||FORCE.indexOf(id)>=0?'':' none')+'">'+esc(mineP?({en:'Your program',es:'Tu programa'}[document.documentElement.lang]||'Ton programme'):t(FORCE.indexOf(id)>=0?'pg_avail':'pg_soon'))+'</span></div>'}).join('')}).join('');
  h+='<p class="small muted" style="margin:22px 2px 0;text-align:center">'+esc(t('pg_scan_q'))+' <a href="#" data-pscan="1" style="color:var(--mut);text-decoration:underline">'+esc(t('pg_scan_a'))+'</a></p>';
  return h;
}
function closeSheet(){if(sheet){sheet.close();sheet=null}}
function openSoon(id){
  if(sheet)return;sheet=T().openSheet(false,'pgs');
  sheet.sh.innerHTML='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('pg_'+id))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>'+(FORCE.indexOf(id)>=0?'<p class="muted">'+esc(t('pg_avail_d'))+'</p><a class="btn" href="/'+PAGE[id]+'" target="_blank" rel="noopener">'+esc(t('pg_buy'))+'</a><a class="btn alt" href="/espace.html" target="_blank" rel="noopener" style="margin-top:10px">'+esc(t('pg_have'))+'</a><p class="small muted" style="margin-top:12px"><a href="/niveau.html" target="_blank" rel="noopener" style="color:var(--mut);text-decoration:underline">'+esc(t('pg_lvl'))+'</a></p>':'<p class="muted">'+esc(t('pg_soon_d'))+'</p><a class="btn" href="/'+PAGE[id]+'" target="_blank" rel="noopener">'+esc(t('pg_see'))+'</a>');
  sheet.bg.onclick=closeSheet;sheet.sh.onclick=function(e){if(e.target.closest('[data-x]'))closeSheet()};
}
function exLine(e){return esc(e.name)+' · '+e.sets+' × '+esc(e.reps)+(e.rest?' · '+esc(e.rest):'')+(e.note?' — '+esc(e.note):'')}
function openMine(id){
  var p=mine.filter(function(x){return x.id===id})[0];if(!p||sheet)return;
  sheet=T().openSheet(true,'pgm');sheet.sh.classList.add('pad');
  sheet.sh.innerHTML='<div class="grab"></div><div class="sh-head"><h2>'+esc(p.name)+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>'
   +p.days.map(function(d,i){return '<div class="card"><div class="lbl">'+esc(d.name)+'</div>'+d.exercises.map(function(e){return '<p class="small" style="margin:6px 0">'+exLine(e)+'</p>'}).join('')+'<button class="btn sm" type="button" data-start="'+i+'" style="margin-top:8px">'+esc(t('pg_start'))+'</button></div>'}).join('')
   +'<button class="btn alt" type="button" data-del="1" style="margin-top:8px">'+ic('trash',18)+' '+esc(t('pg_del'))+'</button>';
  sheet.bg.onclick=closeSheet;
  sheet.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return closeSheet();
    var s=e.target.closest('[data-start]');
    if(s){var d=p.days[+s.dataset.start];closeSheet();window.HC_TRAIN.openStrengthWith(d.exercises.map(function(x){return {name:x.name,sets:x.sets}}));return}
    if(e.target.closest('[data-del]')){var b=e.target.closest('[data-del]');if(!b.dataset.armed){b.dataset.armed='1';b.textContent=t('pg_del_c');return}A.api('app/program-del',{id:p.id}).then(function(){closeSheet();loaded=false;load()}).catch(function(){A.toast(t('net_err'))})}
  };
}
function shrink(file){
  return new Promise(function(ok,ko){
    var img=new Image(),url=URL.createObjectURL(file);
    img.onload=function(){var m=1600,k=Math.min(1,m/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);c.toBlob(function(b){b?ok(b):ko(new Error('img'))},'image/jpeg',0.85)};
    img.onerror=function(){URL.revokeObjectURL(url);ko(new Error('img'))};img.src=url;
  });
}
function openScan(){
  if(sheet)return;sheet=T().openSheet(true,'pgx');sheet.sh.classList.add('pad');
  var prog=null;
  function draw(msg,err){
    var h='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('pg_scan_t'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>';
    if(!prog){
      h+='<p class="muted small">'+esc(t('pg_scan_d'))+'</p><label class="btn" style="cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px">'+ic('plus',18)+' '+esc(t('pg_scan_pick'))+'<input id="pgf" type="file" accept="image/*" hidden></label><p class="small muted" style="margin-top:10px">'+esc(t('pg_scan_pdf'))+'</p>';
    }else{
      h+='<div class="field"><label for="pgn">'+esc(t('pg_name'))+'</label><input id="pgn" type="text" maxlength="60" value="'+esc(prog.name)+'"></div>'
       +prog.days.map(function(d){return '<div class="card"><div class="lbl">'+esc(d.name)+'</div>'+d.exercises.map(function(e){return '<p class="small" style="margin:6px 0">'+exLine(e)+'</p>'}).join('')+'</div>'}).join('')
       +'<p class="small muted">'+esc(t('pg_scan_check'))+'</p><button class="btn" type="button" id="pgsave">'+esc(t('save'))+'</button>';
    }
    h+='<div class="small" id="pgmsg" style="margin-top:10px;color:'+(err?'#ff7b85':'var(--mut)')+'">'+esc(msg||'')+'</div>';
    sheet.sh.innerHTML=h;
  }
  draw();sheet.bg.onclick=closeSheet;
  sheet.sh.onchange=function(e){
    var f=e.target.files&&e.target.files[0];if(!f)return;
    $('pgmsg').textContent=t('sc_wait');
    shrink(f).then(function(b){return fetch('/api/app/program-scan',{method:'POST',credentials:'same-origin',headers:{'content-type':'image/jpeg'},body:b}).then(function(r){return r.json().catch(function(){return{error:'?'}}).then(function(d){if(!r.ok)throw new Error(d.error||'?');return d})})})
      .then(function(d){prog=d.program;draw()}).catch(function(x){draw((x instanceof TypeError)?t('net_err'):x.message,true)});
  };
  sheet.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return closeSheet();
    if(e.target.closest('#pgsave')){
      var b=$('pgsave');b.disabled=true;prog.name=$('pgn').value||prog.name;
      A.api('app/program-save',prog).then(function(){closeSheet();A.toast(t('saved'));loaded=false;load()}).catch(function(x){b.disabled=false;$('pgmsg').textContent=x.message})
    }
  };
}
function bind(root){
  if(window.HC_PLAN)window.HC_PLAN.bind(root);
  [].forEach.call(root.querySelectorAll('[data-pc]'),function(b){b.onclick=function(){if(b.dataset.own){window.scrollTo({top:0,behavior:'smooth'});return}openSoon(b.dataset.pc)}});
  [].forEach.call(root.querySelectorAll('[data-pm]'),function(b){b.onclick=function(){openMine(+b.dataset.pm)}});
  var s=root.querySelector('[data-pscan]');if(s)s.onclick=function(e){e.preventDefault();openScan()};
}
window.HC_PROG={body:body,bind:bind,reset:reset};
})();

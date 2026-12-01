/* Suivi du cycle : données privées, jamais visibles par l'administration */
(function(){
'use strict';
var A=window.HC_APP,t=A.t,esc=A.esc,U=window.HC_UI,C=[],loaded=false,failed=false,sheet=null;
function T(){return window.HC_TRAIN.u}
function ic(n,s){return U.icon(n,s||20)}
function $(id){return document.getElementById(id)}
function eligible(){var u=A.user()||{};return u.sexe==='f'||(u.prefs&&u.prefs.cycle===1)}
function load(){failed=false;return A.api('app/cycle').then(function(d){C=d.cycles||[];loaded=true}).catch(function(){failed=true;loaded=true})}
function ready(){return loaded}
function reset(){C=[];loaded=false;failed=false}
function dn(a,b){return Math.round((T().pd(b)-T().pd(a))/86400000)}
function addD(day,n){return T().ymd(T().addDays(T().pd(day),n))}
function stats(){
  var s=C.slice().sort(function(a,b){return a.start_day<b.start_day?-1:1}),lens=[],pl=[];
  for(var i=1;i<s.length;i++){var d=dn(s[i-1].start_day,s[i].start_day);if(d>=18&&d<=60)lens.push(d)}
  s.forEach(function(c){if(c.end_day){var p=dn(c.start_day,c.end_day)+1;if(p>=1&&p<=12)pl.push(p)}});
  var avg=function(a,def){a=a.slice(-6);return a.length?Math.round(a.reduce(function(x,y){return x+y},0)/a.length):def};
  return {len:avg(lens,28),per:avg(pl,5),n:s.length,regular:lens.length>=2?(Math.max.apply(null,lens)-Math.min.apply(null,lens)<=7):null};
}
function state(){
  if(!C.length)return null;
  var st=stats(),L=C[0],td=T().today(),day=dn(L.start_day,td)+1;
  if(day<1)return null;
  var inPeriod=L.end_day?td<=L.end_day:day<=Math.max(st.per,7)&&day<=12;
  var ov=st.len-14,ph;
  if(inPeriod)ph='mens';else if(day>st.len+7)ph='late';else if(day>=ov-1&&day<=ov+1)ph='ovu';else if(day<ov-1)ph='fol';else ph='lut';
  var next=addD(L.start_day,st.len),endEst=L.end_day||addD(L.start_day,st.per-1);
  return {st:st,L:L,day:day,ph:ph,inPeriod:inPeriod&&!L.end_day,next:next,toNext:dn(td,next),endEst:endEst,open:!L.end_day&&day<=12};
}
function dlong(d){return T().dlabel(d,true)}
function card(){
  var s=state();
  if(!loaded)return '<div class="card"><p class="muted" style="margin:0">…</p></div>';
  if(!s)return '<div class="card"><p class="muted" style="margin:0 0 10px">'+esc(t('cy_none'))+'</p></div>';
  var col={mens:'#ff5a66',fol:'#35ff84',ovu:'#ffd84a',lut:'#c98aff',late:'#8d9a96'}[s.ph];
  var left=s.toNext>=0?t('cy_in').replace('{n}',s.toNext):t('cy_late').replace('{n}',-s.toNext);
  return '<div class="card"><div class="cockpit"><div class="rwrap">'+U.ring(Math.min(1,s.day/s.st.len),118,col,11)+'<div class="mid"><b>'+s.day+'</b><span>/ '+s.st.len+'</span></div></div><div style="min-width:0"><div class="lbl">'+esc(t('cy_day'))+'</div><span class="pill" style="border-color:'+col+';color:'+col+'">'+esc(t('cy_ph_'+s.ph))+'</span><p class="small muted" style="margin:10px 0 0">'+esc(t('cy_next'))+' : '+esc(dlong(s.next))+' ('+esc(left)+')</p></div></div>'
   +(s.open?'<p class="small muted" style="margin:12px 0 0">'+esc(t('cy_endest'))+' : '+esc(dlong(s.endEst))+'</p>':'')+'</div>';
}
function tips(){
  var s=state();if(!s)return '';
  return '<div class="sechead"><h2>'+esc(t('cy_tips'))+' · '+esc(t('cy_ph_'+s.ph))+'</h2></div><div class="card">'+['train','food','rest'].map(function(k){return '<div class="lbl" style="margin-top:8px">'+esc(t('cy_k_'+k))+'</div><p class="small" style="margin:4px 0 0">'+esc(t('cy_t_'+s.ph+'_'+k))+'</p>'}).join('')+'</div>';
}
function homeBlock(){
  if(!eligible())return '';
  var s=state(),h='<div class="sechead"><h2>'+esc(t('cy_title'))+'</h2></div>';
  if(!loaded)return '';
  if(!s)return h+'<button class="card hcard" type="button" data-cy="open" style="color:inherit"><p class="small muted" style="margin:0">'+esc(t('cy_home_empty'))+'</p></button>';
  var left=s.toNext>=0?t('cy_in').replace('{n}',s.toNext):t('cy_late').replace('{n}',-s.toNext);
  return h+'<button class="card hcard" type="button" data-cy="open" style="color:inherit"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-family:var(--disp);font-size:24px">'+esc(t('cy_ph_'+s.ph))+'</b><span class="pill">'+esc(t('cy_day'))+' '+s.day+'</span></div><p class="small muted" style="margin:8px 0 0">'+esc(t('cy_next'))+' : '+esc(left)+'</p></button>';
}
function closeSheet(){if(sheet){sheet.close();sheet=null}}
function openDate(entry,mode){
  // mode : 'start' (nouveau), 'end' (fin des règles), 'edit'
  var td=T().today(),sh=T().openSheet(false,'cyd'),title=mode==='end'?t('cy_end_q'):mode==='edit'?t('cy_edit'):t('cy_start_q');
  var h='<div class="grab"></div><div class="sh-head"><h2>'+esc(title)+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>';
  if(mode!=='end')h+='<div class="field"><label for="cys">'+esc(t('cy_start_l'))+'</label><input id="cys" type="date" max="'+td+'" value="'+(entry?entry.start_day:td)+'"></div>';
  if(mode!=='start')h+='<div class="field"><label for="cye">'+esc(t('cy_end_l'))+'</label><input id="cye" type="date" max="'+td+'" value="'+((entry&&entry.end_day)||(mode==='end'?td:''))+'"></div>';
  h+='<button class="btn" type="button" id="cysave">'+esc(t('save'))+'</button>'+(mode==='edit'?'<button class="btn alt" type="button" id="cydel" style="margin-top:8px">'+ic('trash',18)+' '+esc(t('pg_del'))+'</button>':'')+'<div class="err" id="cyerr"></div>';
  sh.sh.innerHTML=h;
  function done(){sh.close();return load().then(function(){draw();A.refresh()})}
  sh.bg.onclick=function(){sh.close()};
  sh.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return sh.close();
    if(e.target.closest('#cydel')){A.api('app/cycle-del',{id:entry.id}).then(done).catch(function(){A.toast(t('net_err'))});return}
    if(!e.target.closest('#cysave'))return;
    var st=mode==='end'?entry.start_day:$('cys').value,en=$('cye')?$('cye').value:'';
    if(!st)return $('cyerr').textContent=t('cy_err');
    if(en&&en<st)return $('cyerr').textContent=t('cy_err_end');
    A.api('app/cycle-add',{id:entry&&mode!=='start'?entry.id:0,start:st,end:en||null}).then(done).catch(function(x){$('cyerr').textContent=x.message})
  };
}
function draw(){
  if(!sheet)return;
  var s=state(),h='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('cy_title'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>';
  h+='<p class="small muted" style="margin:0 0 10px;display:flex;gap:6px;align-items:center">'+ic('heart',14)+' '+esc(t('cy_private'))+'</p>'+card();
  h+='<button class="btn" type="button" data-c="start">'+ic('plus',18)+' '+esc(t('cy_start_btn'))+'</button>';
  if(s&&s.open)h+='<button class="btn alt" type="button" data-c="end" style="margin-top:8px">'+esc(t('cy_end_btn'))+'</button>';
  h+=tips();
  if(C.length){
    h+='<div class="sechead"><h2>'+esc(t('cy_hist'))+'</h2></div>'+C.slice(0,8).map(function(c){return '<div class="item" data-ce="'+c.id+'" style="cursor:pointer"><span class="ib" style="background:rgba(255,90,102,.12);color:#ff5a66">'+ic('heart',20)+'</span><span class="tx"><b>'+esc(T().dlabel(c.start_day,false))+'</b><span>'+(c.end_day?esc(T().dlabel(c.end_day,false)):esc(t('cy_ongoing')))+'</span></span><span class="chev">'+ic('right',16)+'</span></div>'}).join('');
    var st=stats();h+='<p class="small muted" style="margin:10px 0 0">'+esc(t('cy_avg').replace('{l}',st.len).replace('{p}',st.per))+(st.regular===false?' '+esc(t('cy_irreg')):'')+'</p>';
  }
  h+='<p class="small muted" style="margin:16px 0 0">'+esc(t('cy_disc'))+'</p>';
  if(C.length)h+='<button class="btn alt" type="button" data-c="wipe" style="margin-top:14px">'+esc(t('cy_wipe'))+'</button>';
  sheet.sh.innerHTML=h;
}
function open(){
  if(sheet)return;sheet=T().openSheet(true,'cyc');sheet.sh.classList.add('pad');
  var u=A.user();if(u&&u.prefs&&u.prefs.cycle!==1&&u.sexe!=='f')A.api('app/prefs',{prefs:{cycle:1}}).then(function(d){u.prefs=d.prefs}).catch(function(){});
  draw();if(!loaded)load().then(draw);
  sheet.bg.onclick=closeSheet;
  sheet.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return closeSheet();
    var b=e.target.closest('[data-c]');
    if(b){var k=b.dataset.c;
      if(k==='start')openDate(null,'start');else if(k==='end')openDate(C[0],'end');
      else if(k==='wipe'){if(!b.dataset.armed){b.dataset.armed='1';b.textContent=t('cy_wipe_c');return}A.api('app/cycle-del',{all:true}).then(load).then(function(){draw();A.refresh()}).catch(function(){A.toast(t('net_err'))})}
      return}
    var c=e.target.closest('[data-ce]');
    if(c){var en=C.filter(function(x){return x.id===+c.dataset.ce})[0];if(en)openDate(en,'edit')}
  };
}
function bind(root){[].forEach.call(root.querySelectorAll('[data-cy]'),function(b){b.onclick=open})}
window.HC_CYCLE={open:open,home:homeBlock,load:load,ready:ready,reset:reset,eligible:eligible,bind:bind};
})();

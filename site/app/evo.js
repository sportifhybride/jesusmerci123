/* Onglet Évolution : poids, performances, sommeil, eau */
(function(){
'use strict';
var A=window.HC_APP,t=A.t,esc=A.esc,U=window.HC_UI;
var seg='weight',range=30;
function T(){return window.HC_TRAIN.u}
function N(){return window.HC_NUTRI}
function ic(n,s){return U.icon(n,s||20)}
function kind(k){return N().data().filter(function(e){return e.kind===k}).sort(function(a,b){return a.day<b.day?-1:a.day>b.day?1:a.id-b.id})}
function lastDays(n){var o=[],d=new Date();for(var i=n-1;i>=0;i--)o.push(T().ymd(T().addDays(d,-i)));return o}
function sp(days){return days.map(function(d,i){return (i%4===1||i===days.length-1)?lab(d):''})}
function lab(d){return T().shortd(T().pd(d))}
function empty(k,m){return '<div class="empty"><div class="ib">'+ic(k,24)+'</div><p class="small muted" style="margin:0">'+esc(t(m))+'</p></div>'}
function addBtn(k,l){return '<button class="btn alt" type="button" data-ev="'+k+'" style="margin-top:12px">'+ic('plus',18)+' '+esc(t(l))+'</button>'}
function recent(k,fmtv){
  var l=kind(k).slice(-6).reverse();if(!l.length)return '';
  return '<div class="sechead"><h2>'+esc(t('ev_hist'))+'</h2></div>'+l.map(function(e){return '<div class="item" style="cursor:default"><span class="ib">'+ic(k==='weight'?'scale':'timer',20)+'</span><span class="tx"><b>'+esc(fmtv(e.value))+'</b><span>'+esc(T().dlabel(e.day,false))+'</span></span><button class="iconbtn" type="button" data-ed="'+e.id+'" aria-label="x">'+ic('trash',18)+'</button></div>'}).join('');
}
function weightBody(){
  var nf=T().nf,all=kind('weight'),lim=T().ymd(T().addDays(new Date(),-range)),ws=all.filter(function(w){return w.day>=lim});
  var h='<div class="chips sm" style="margin-bottom:12px">'+[30,90,365].map(function(r){return '<button type="button" class="chip'+(range===r?' on':'')+'" data-er="'+r+'">'+esc(t('ev_r'+r))+'</button>'}).join('')+'</div>';
  if(!all.length)return h+empty('scale','w_none')+addBtn('weight','w_add');
  var last=all[all.length-1],first=ws.length?ws[0]:last,diff=last.value-first.value;
  h+='<div class="card"><div class="row2"><div><div class="lbl">'+esc(t('w_cur'))+'</div><div class="big" style="font-size:34px">'+nf(last.value,1)+' <small>kg</small></div></div><div><div class="lbl">'+esc(t('ev_change'))+'</div><div class="big" style="font-size:34px">'+(diff>0?'+':'')+nf(diff,1)+' <small>kg</small></div></div></div>';
  if(ws.length>1)h+='<div class="chart">'+U.line(ws.map(function(w){return {x:T().pd(w.day).getTime(),y:w.value,l:lab(w.day)}}),'#c98aff',function(v){return nf(v,1)})+'</div>';
  return h+addBtn('weight','w_add')+'</div>'+recent('weight',function(v){return nf(v,1)+' kg'});
}
function compBody(){
  var nf=T().nf,l=N().bfList();
  if(!l.length)return empty('scale','bf_none')+addBtn('bodyfat','bf_add')+N().bfHelp(false);
  var last=l[l.length-1],first=l[0],diff=last.value-first.value;
  return '<div class="card"><div class="row2"><div><div class="lbl">'+esc(t('bf_title'))+'</div><div class="big" style="font-size:34px;color:#ff9a3c">'+nf(last.value,1)+' <small>%</small></div></div><div style="align-self:center"><span class="pill">'+esc(t(N().bfCat(last.value)))+'</span></div></div>'
   +(l.length>1?'<div class="chart">'+U.line(l.map(function(w){return {x:T().pd(w.day).getTime(),y:w.value,l:lab(w.day)}}),'#ff9a3c',function(v){return nf(v,1)})+'</div><p class="small muted" style="margin:6px 0 0">'+esc(t('ev_change'))+' : '+(diff>0?'+':'')+nf(diff,1)+' %</p>':'')+addBtn('bodyfat','bf_add')+'</div>'+N().bfHelp(false)+recent('bodyfat',function(v){return nf(v,1)+' %'});
}
function sleepBody(){
  var nf=T().nf,days=lastDays(14),m={};kind('sleep').forEach(function(e){m[e.day]=e.value});
  var vals=days.map(function(d){return m[d]||0}),logged=vals.filter(function(v){return v>0});
  if(!kind('sleep').length)return empty('timer','sl_none')+addBtn('sleep','sl_add');
  var w7=vals.slice(-7).filter(function(v){return v>0}),avg=w7.length?w7.reduce(function(a,b){return a+b},0)/w7.length:0;
  var st=avg>=7?['','sl_ok']:avg>=6?['warn','sl_mid']:['bad','sl_low'];
  return '<div class="card"><div class="row2"><div><div class="lbl">'+esc(t('sl_avg'))+'</div><div class="big" style="font-size:34px;color:#42b8ff">'+nf(avg,1)+' <small>h</small></div></div><div style="align-self:center"><span class="pill '+st[0]+'">'+esc(t(st[1]))+'</span></div></div>'
   +'<div class="chart">'+U.bars(vals,sp(days),'#42b8ff',function(v){return nf(v,1)})+'</div><p class="small muted" style="margin:6px 0 0">'+esc(t('sl_note'))+'</p>'+addBtn('sleep','sl_add')+'</div>'+recent('sleep',function(v){return nf(v,1)+' h'});
}
function waterBody(){
  var nf=T().nf,days=lastDays(14),vals=days.map(function(d){return Math.round(N().water(d))/1000}),tg=N().waterTarget()/1000,td=vals[vals.length-1];
  var act=vals.filter(function(v){return v>0}),avg=act.length?act.reduce(function(a,b){return a+b},0)/act.length:0;
  if(!act.length)return empty('food','wa_none')+'<button class="btn alt" type="button" data-ev="goto" style="margin-top:12px">'+esc(t('wa_title'))+'</button>';
  return '<div class="card"><div class="row2"><div><div class="lbl">'+esc(t('nu_today'))+'</div><div class="big" style="font-size:34px;color:#42b8ff">'+nf(td,2)+' <small>L</small></div></div><div><div class="lbl">'+esc(t('ev_avg'))+'</div><div class="big" style="font-size:34px">'+nf(avg,2)+' <small>L</small></div></div></div>'
   +'<div class="chart">'+U.bars(vals,sp(days),'#42b8ff',function(v){return nf(v,1)})+'</div><p class="small muted" style="margin:6px 0 0">'+esc(t('ev_target'))+' : '+nf(tg,2)+' L</p><button class="btn alt" type="button" data-ev="goto" style="margin-top:12px">'+esc(t('wa_title'))+'</button></div>';
}
function sleepView(){
  var h='<div class="top">'+A.brand()+'</div><h1>'+esc(t('t_sleep'))+'</h1><p class="muted" style="margin-bottom:12px">'+esc(t('sl_sub'))+'</p>';
  if(!N().ready())return h+'<div class="card"><p class="muted" style="margin:0">…</p></div>';
  return h+sleepBody()+'<div class="sechead"><h2>'+esc(t('sl_tips_t'))+'</h2></div><div class="card"><p class="small" style="margin:0 0 8px">'+esc(t('sl_tip1'))+'</p><p class="small" style="margin:0 0 8px">'+esc(t('sl_tip2'))+'</p><p class="small" style="margin:0">'+esc(t('sl_tip3'))+'</p></div>'
   +'<button class="btn alt" type="button" data-ev="remind" style="margin-top:12px">'+ic('timer',18)+' '+esc(t('sl_remind'))+'</button>';
}
function view(){
  var tabs=[['weight','w_title'],['comp','bf_title'],['perf','ev_perf']];
  var h='<div class="top">'+A.brand()+'</div><h1>'+esc(t('t_evo'))+'</h1><p class="muted" style="margin-bottom:12px">'+esc(t('ev_sub'))+'</p>'
   +'<div class="seg">'+tabs.map(function(x){return '<button type="button" data-es="'+x[0]+'" class="'+(seg===x[0]?'on':'')+'">'+esc(t(x[1]))+'</button>'}).join('')+'</div>';
  if(!N().ready())return h+'<div class="card"><p class="muted" style="margin:0">…</p></div>';
  return h+(seg==='weight'?weightBody():seg==='comp'?compBody():window.HC_TRAIN.progress());
}
function bind(root){
  [].forEach.call(root.querySelectorAll('[data-es]'),function(b){b.onclick=function(){seg=b.dataset.es;A.refresh()}});
  [].forEach.call(root.querySelectorAll('[data-er]'),function(b){b.onclick=function(){range=+b.dataset.er;A.refresh()}});
  [].forEach.call(root.querySelectorAll('[data-ev]'),function(b){b.onclick=function(){if(b.dataset.ev==='goto')A.go('nutri');else if(b.dataset.ev==='remind')window.HC_REMIND.open();else N().openAdd(b.dataset.ev)}});
  [].forEach.call(root.querySelectorAll('[data-ed]'),function(b){b.onclick=function(){A.api('app/nutri-del',{id:+b.dataset.ed}).then(N().load).then(A.refresh).catch(function(){A.toast(t('net_err'))})}});
  if(seg==='perf')window.HC_TRAIN.bind(root);
}
window.HC_EVO={view:view,sleepView:sleepView,bind:bind};
})();

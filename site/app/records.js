/* Records de course : listes prêtes, distances au choix, import Strava, saisie manuelle */
(function(){
'use strict';
var A=window.HC_APP,t=A.t,esc=A.esc,U=window.HC_UI,M=window.HC_MATH;
var R=[],loaded=false,failed=false,sheet=null,host=null;
var DISTS=[60,100,200,400,800,1500,3000,5000,10000,21097.5,42195];
var GROUPS={sprint:[60,100,200,400],demi:[400,800,1500,3000,5000],fond:[5000,10000,21097.5,42195]};
var AUTO={400:1,5000:1,10000:1,21097.5:1,42195:1};
var NODATE='1970-01-01';
function T(){return window.HC_TRAIN.u}
function ic(n,s){return U.icon(n,s||20)}
function $(id){return document.getElementById(id)}
function prefs(){return (A.user()||{}).prefs||{}}
function group(){return prefs().recGroup||'fond'}
function sel(){var p=prefs();return Array.isArray(p.recDist)&&p.recDist.length?p.recDist:GROUPS[group()]||GROUPS.fond}
function dlabel(d){return t('rd_'+String(d).replace('.','_'))}
function fmtT(sec){
  if(sec<60){var v=Math.round(sec*100)/100;return String(v).replace('.',A.lang()==='en'?'.':',')+' s'}
  return M.fmtTime(Math.round(sec));
}
function load(){failed=false;return A.api('app/records').then(function(d){R=(d.records||[]).filter(function(r){return r.kind==='run'});loaded=true}).catch(function(){failed=true;loaded=true})}
function ready(){return loaded}
function reset(){R=[];loaded=false;failed=false}
function at(d){return R.filter(function(r){return Math.abs(r.v1-d)<1})}
function best(d){var l=at(d);return l.length?l.reduce(function(a,b){return b.v2<a.v2?b:a}):null}
function savePrefs(p){return A.api('app/prefs',{prefs:p}).then(function(d){var u=A.user();if(u)u.prefs=d.prefs})}
function dateTxt(day){return day===NODATE?t('rr_nodate'):T().dlabel(day,false)}
function pace(r){return r.v1>=400?M.fmtPace(r.v2/(r.v1/1000))+' '+t('per_km'):''}
function row(d){
  var b=best(d);
  return '<div class="item" data-rd="'+d+'" style="cursor:pointer"><span class="ib f">'+ic('trophy',20)+'</span><span class="tx"><b>'+esc(dlabel(d))+'</b><span>'+(b?esc(dateTxt(b.day))+(b.label==='strava'?' · Strava':''):esc(t('rr_empty')))+(b&&pace(b)?' · '+esc(pace(b)):'')+'</span></span><span style="font-family:var(--disp);font-size:22px;font-weight:800;color:'+(b?'var(--sig)':'var(--dim)')+'">'+(b?esc(fmtT(b.v2)):'+')+'</span></div>';
}
function body(){
  if(!loaded)return '<div class="card"><p class="muted" style="margin:0">…</p></div>';
  var g=group(),S=A.strava()||{},cur=sel();
  var h='<div class="chips sm" style="margin-bottom:12px">'+['sprint','demi','fond','custom'].map(function(k){return '<button type="button" class="chip'+(g===k?' on':'')+'" data-rg="'+k+'">'+esc(t('rg_'+k))+'</button>'}).join('')+'</div>';
  if(failed)h+='<p class="muted">'+esc(t('net_err'))+'</p>';
  h+=cur.slice().sort(function(a,b){return a-b}).map(row).join('');
  h+='<details class="card" style="padding:12px 16px;margin-top:12px"><summary style="cursor:pointer;font-weight:700">'+esc(t('rr_choose'))+'</summary><div class="chips" style="margin-top:10px">'+DISTS.map(function(d){return '<button type="button" class="chip'+(cur.indexOf(d)>=0?' on':'')+'" data-rc="'+d+'">'+esc(dlabel(d))+'</button>'}).join('')+'</div></details>';
  h+='<button class="btn" type="button" id="rradd" style="margin-top:12px">'+ic('plus',18)+' '+esc(t('rr_add'))+'</button>';
  var TR=window.HC_TRAIN,F=TR&&TR.ready&&TR.ready()?TR.strengthRecords():[];
  if(F.length)h+='<div class="sechead"><h2>'+esc(t('rr_force'))+'</h2></div><p class="small muted" style="margin:0 0 8px">'+esc(t('rr_force_d'))+'</p>'+F.slice(0,12).map(function(f){return '<div class="item" style="cursor:default"><span class="ib f">'+ic('trophy',20)+'</span><span class="tx"><b>'+esc(f.name)+'</b><span>'+(f.day?esc(dateTxt(f.day))+' · ':'')+esc(String(f.n))+' '+esc(t('rr_force_n'))+'</span></span><b style="font-family:var(--disp);font-size:22px;color:var(--sig)">'+esc(TR.u.nf(f.best,1))+' kg</b></div>'}).join('');
  h+='<div class="card" style="margin-top:12px"><div class="lbl">Strava</div><p class="small muted" style="margin:6px 0 10px">'+esc(t(S.connected?'rr_auto_on':'rr_auto_off'))+'</p><button class="btn alt sm" type="button" id="rrstrava">'+esc(t(S.connected?'im_sync':'im_connect'))+'</button></div>';
  return h;
}
function tool(){
  var H=window.HC_TOOLS;
  return {html:H.back()+H.head('tl_rrun')+'<div id="rrbody">'+body()+'</div>',bind:function(){host=$('rrbody');wire();if(!loaded)load().then(redraw);else redraw();var TR=window.HC_TRAIN;if(TR&&TR.load&&!TR.ready()){var p=TR.load();if(p&&p.then)p.then(redraw)}}};
}
function redraw(){if(host&&document.body.contains(host)){host.innerHTML=body();wire()}}
function wire(){
  if(!host)return;
  [].forEach.call(host.querySelectorAll('[data-rg]'),function(b){b.onclick=function(){var k=b.dataset.rg;if(k==='custom')savePrefs({recGroup:'custom',recDist:sel()}).then(redraw);else savePrefs({recGroup:k,recDist:GROUPS[k]}).then(redraw)}});
  [].forEach.call(host.querySelectorAll('[data-rc]'),function(b){b.onclick=function(){var d=+b.dataset.rc,c=sel().slice(),i=c.indexOf(d);if(i>=0)c.splice(i,1);else c.push(d);savePrefs({recGroup:'custom',recDist:c}).then(redraw)}});
  [].forEach.call(host.querySelectorAll('[data-rd]'),function(b){b.onclick=function(){openHist(+b.dataset.rd)}});
  var a=$('rradd');if(a)a.onclick=function(){openAdd(0)};
  var s=$('rrstrava');if(s)s.onclick=function(){var S=A.strava()||{};if(S.connected||!S.ready)window.HC_TRAIN.openImport();else window.location.href='/api/app/strava/connect'};
}
function closeSheet(){if(sheet){sheet.close();sheet=null}}
function openHist(d){
  if(sheet)return;sheet=T().openSheet(false,'rrh');
  var l=at(d).sort(function(a,b){return a.v2-b.v2});
  sheet.sh.innerHTML='<div class="grab"></div><div class="sh-head"><h2>'+esc(dlabel(d))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>'
   +(l.length?l.map(function(r,i){return '<div class="item" style="cursor:default"><span class="ib'+(i?'':' f')+'">'+ic(i?'timer':'trophy',20)+'</span><span class="tx"><b>'+esc(fmtT(r.v2))+'</b><span>'+esc(dateTxt(r.day))+(r.label==='strava'?' · Strava':'')+'</span></span><button class="iconbtn" type="button" data-del="'+r.id+'" aria-label="x">'+ic('trash',18)+'</button></div>'}).join(''):'<p class="muted">'+esc(t('rr_empty'))+'</p>')
   +'<button class="btn" type="button" data-add="1" style="margin-top:12px">'+ic('plus',18)+' '+esc(t('rr_add'))+'</button>';
  sheet.bg.onclick=closeSheet;
  sheet.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return closeSheet();
    if(e.target.closest('[data-add]')){closeSheet();return openAdd(d)}
    var x=e.target.closest('[data-del]');if(x)A.api('app/record-del',{id:+x.dataset.del}).then(load).then(function(){closeSheet();redraw();A.refresh()}).catch(function(){A.toast(t('net_err'))});
  };
}
function openAdd(d){
  if(sheet)return;sheet=T().openSheet(false,'rra');
  var o=DISTS.map(function(x){return '<option value="'+x+'"'+(x===d?' selected':'')+'>'+esc(dlabel(x))+'</option>'}).join('')+'<option value="0">'+esc(t('rr_other'))+'</option>';
  sheet.sh.innerHTML='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('rr_add'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>'
   +'<div class="field"><label for="rd">'+esc(t('dist'))+'</label><select id="rd">'+o+'</select></div><div class="field" id="rkbox" hidden><label for="rk">km</label><input id="rk" type="number" inputmode="decimal" step="0.01" min="0.05"></div>'
   +'<div class="field"><label>'+esc(t('time'))+'</label><div class="row3"><input id="rh" type="number" inputmode="numeric" min="0" placeholder="'+esc(t('h'))+'"><input id="rm" type="number" inputmode="numeric" min="0" max="59" placeholder="min"><input id="rs" type="number" inputmode="decimal" step="0.01" min="0" max="59.99" placeholder="s"></div></div>'
   +'<div class="field"><label for="rdt">'+esc(t('rr_date'))+'</label><input id="rdt" type="date" max="'+T().today()+'"><p class="small muted" style="margin:6px 0 0">'+esc(t('rr_date_d'))+'</p></div>'
   +'<button class="btn" type="button" id="rsave">'+esc(t('save'))+'</button><div class="err" id="rerr"></div>';
  sheet.bg.onclick=closeSheet;
  $('rd').onchange=function(){$('rkbox').hidden=$('rd').value!=='0'};
  sheet.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return closeSheet();
    if(!e.target.closest('#rsave'))return;
    var er=$('rerr'),n=function(i){return parseFloat(String($(i).value).replace(',','.'))||0};
    var dist=$('rd').value==='0'?Math.round(n('rk')*1000):+$('rd').value,sec=n('rh')*3600+n('rm')*60+n('rs');
    if(!(dist>=50&&dist<=250000))return er.textContent=t('rr_err_d');
    if(!(sec>=3&&sec<=864000))return er.textContent=t('rr_err_t');
    var b=$('rsave');b.disabled=true;
    A.api('app/record',{kind:'run',label:'run',v1:dist,v2:Math.round(sec*100)/100,day:$('rdt').value||NODATE}).then(function(){closeSheet();A.toast(t('saved'));return load()}).then(function(){redraw();A.refresh()}).catch(function(x){b.disabled=false;er.textContent=(x instanceof TypeError)?t('net_err'):x.message});
  };
}
function homeBlock(){
  if(!loaded)return '';
  var c=sel().slice().sort(function(a,b){return a-b}).filter(function(d){return best(d)}).slice(0,3);
  var h='<div class="sechead"><h2>'+esc(t('tl_rrun'))+'</h2></div>';
  var TR=window.HC_TRAIN,F=TR&&TR.ready&&TR.ready()?TR.strengthRecords().slice(0,3):[];
  var fh=F.length?'<div class="sechead"><h2>'+esc(t('rr_force'))+'</h2></div>'+F.map(function(f){return '<div class="item" data-go="tools" data-tool-go="rrun" style="cursor:pointer"><span class="ib f">'+ic('trophy',20)+'</span><span class="tx"><b>'+esc(f.name)+'</b><span>'+(f.day?esc(dateTxt(f.day)):'')+'</span></span><b style="font-family:var(--disp);font-size:22px;color:var(--sig)">'+esc(TR.u.nf(f.best,1))+' kg</b></div>'}).join(''):'';
  if(!c.length)return h+'<button class="card hcard" type="button" data-go="tools" data-tool-go="rrun" style="color:inherit"><p class="small muted" style="margin:0">'+esc(t('rr_home_empty'))+'</p></button>'+fh;
  return h+c.map(function(d){var b=best(d);return '<div class="item" data-go="tools" data-tool-go="rrun" style="cursor:pointer"><span class="ib f">'+ic('trophy',20)+'</span><span class="tx"><b>'+esc(dlabel(d))+'</b><span>'+esc(dateTxt(b.day))+'</span></span><b style="font-family:var(--disp);font-size:22px;color:var(--sig)">'+esc(fmtT(b.v2))+'</b></div>'}).join('')+fh;
}
window.HC_RECORDS={tool:tool,load:load,ready:ready,reset:reset,home:homeBlock};
})();

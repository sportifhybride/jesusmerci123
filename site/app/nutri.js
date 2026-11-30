/* Onglet Nutrition : repas du jour, objectif, poids */
(function(){
'use strict';
var A=window.HC_APP,t=A.t,esc=A.esc,U=window.HC_UI,T=function(){return window.HC_TRAIN.u};
var E=[],loaded=false,failed=false,day='',sheet=null;
function $(id){return document.getElementById(id)}
function ic(n,s){return U.icon(n,s||20)}
function today(){return T().today()}
function load(){failed=false;return A.api('app/nutrition').then(function(d){E=d.entries||[];loaded=true}).catch(function(){failed=true;loaded=true})}
function ready(){return loaded}
function reset(){E=[];loaded=false;failed=false;day=''}
function target(){
  var u=A.user()||{},w=+u.poids||70,h=+u.taille||175,a=+u.age||30,minor=a<18;
  var bmr=10*w+6.25*h-5*a+(u.sexe==='h'?5:u.sexe==='f'?-161:-78),k=bmr*1.55;
  var g=minor?'keep':(u.objectif==='perte'?'cut':u.objectif==='muscle'?'gain':'keep');
  k=g==='cut'?k*0.85:g==='gain'?k*1.1:k;
  var p=w*(g==='cut'?2:1.8),f=w*0.9,c=Math.max(0,(k-p*4-f*9)/4);
  return {kcal:Math.round(k/10)*10,p:Math.round(p),c:Math.round(c),f:Math.round(f)};
}
function meals(d){return E.filter(function(e){return e.kind==='meal'&&e.day===d})}
function tot(d){var o={kcal:0,p:0,c:0,f:0};meals(d).forEach(function(m){o.kcal+=m.kcal||0;o.p+=m.p||0;o.c+=m.c||0;o.f+=m.f||0});return o}
function weights(){return E.filter(function(e){return e.kind==='weight'}).sort(function(a,b){return a.day<b.day?-1:a.day>b.day?1:a.id-b.id})}
function bar(label,v,max,color,unit){
  var p=max>0?Math.min(1,v/max):0;
  return '<div class="mbar" style="--c:'+color+';--w:'+(p*100).toFixed(0)+'%"><div class="mh"><span>'+esc(label)+'</span><b>'+Math.round(v)+'<small class="muted"> / '+Math.round(max)+' '+unit+'</small></b></div><div class="tr"><i></i></div></div>';
}
function mealLabel(m){return m.label}
function view(){
  if(!day)day=today();
  var tg=target(),s=tot(day),left=tg.kcal-s.kcal,td=today(),nf=T().nf;
  var ms=meals(day),h='<div class="top">'+A.brand()+'</div><h1>'+esc(t('t_nutri'))+'</h1>';
  h+='<div class="daynav"><button type="button" data-nd="-1" aria-label="-">'+ic('left',18)+'</button><b>'+esc(day===td?t('nu_today'):T().dlabel(day,false))+'</b><button type="button" data-nd="1" aria-label="+"'+(day>=td?' disabled':'')+'>'+ic('right',18)+'</button></div>';
  h+='<div class="card"><div class="cockpit"><div class="rwrap">'+U.ring(Math.min(1,s.kcal/tg.kcal),118,left<0?'#ff5a66':'#ffb43a',11)+'<div class="mid"><b>'+Math.round(s.kcal)+'</b></div></div><div style="min-width:0"><div class="lbl">'+esc(t('nu_target'))+'</div><div style="font-family:var(--disp);font-size:28px;font-weight:800">'+tg.kcal+' <small class="muted">kcal</small></div><span class="pill'+(left<0?' bad':'')+'">'+(left>=0?Math.round(left)+' '+esc(t('nu_left')):Math.round(-left)+' '+esc(t('nu_over')))+'</span></div></div>'
   +bar(t('nu_p'),s.p,tg.p,'#ff5a66','g')+bar(t('nu_c'),s.c,tg.c,'#42b8ff','g')+bar(t('nu_f'),s.f,tg.f,'#ffb43a','g')
   +'<p class="small muted" style="margin:14px 0 0">'+esc(t('nu_target_d'))+'</p></div>';
  h+='<button class="btn" type="button" data-nu="add">'+ic('plus',18)+' '+esc(t('nu_add'))+'</button>';
  h+='<div class="sechead"><h2>'+esc(t('nu_meal'))+'</h2></div>';
  if(failed)h+='<p class="muted">'+esc(t('net_err'))+'</p>';
  else if(!ms.length)h+='<p class="muted">'+esc(t('nu_none'))+'</p>';
  else h+=ms.map(function(m){return '<div class="item meal"><span class="ib">'+ic('food',20)+'</span><span class="tx"><b>'+esc(mealLabel(m))+'</b><span>'+Math.round(m.kcal)+' kcal'+((m.p||m.c||m.f)?' · P '+Math.round(m.p)+' · G '+Math.round(m.c)+' · L '+Math.round(m.f):'')+'</span></span><button class="iconbtn" type="button" data-nd-del="'+m.id+'" aria-label="x">'+ic('trash',18)+'</button></div>'}).join('');
  if(ms.length){var wa='https://wa.me/33767927163?text='+encodeURIComponent(t('nu_wa_msg')+'\n'+ms.map(function(m){return '- '+m.label+' : '+Math.round(m.kcal)+' kcal'}).join('\n')+'\nTotal : '+Math.round(s.kcal)+' kcal');
    h+='<a class="chip" style="margin-top:12px" href="'+wa+'" target="_blank" rel="noopener">'+esc(t('nu_wa'))+'</a>'}
  var ws=weights();
  h+='<div class="sechead"><h2>'+esc(t('w_title'))+'</h2></div><div class="card">';
  if(!ws.length)h+='<p class="muted" style="margin:0 0 12px">'+esc(t('w_none'))+'</p>';
  else{
    var last=ws[ws.length-1],ref=null,lim=T().ymd(T().addDays(new Date(),-28));
    ws.forEach(function(w){if(w.day>=lim&&!ref)ref=w});
    var diff=ref&&ref!==last?last.value-ref.value:null;
    h+='<div class="row2"><div><div class="lbl">'+esc(t('w_cur'))+'</div><div class="big" style="font-size:34px">'+nf(last.value,1)+' <small>kg</small></div></div>'+(diff!=null?'<div><div class="lbl">'+esc(t('w_diff'))+'</div><div class="big" style="font-size:34px">'+(diff>0?'+':'')+nf(diff,1)+' <small>kg</small></div></div>':'')+'</div>';
    if(ws.length>1)h+='<div class="chart">'+U.line(ws.slice(-30).map(function(w){return {x:T().pd(w.day).getTime(),y:w.value,l:T().shortd(T().pd(w.day))}}),'#c98aff',function(v){return nf(v,1)})+'</div>';
  }
  h+='<button class="btn alt" type="button" data-nu="weight" style="margin-top:12px">'+ic('scale',18)+' '+esc(t('w_add'))+'</button></div>';
  h+='<div class="sec" data-go="tools" data-tool-go="nu" style="--c:#ffb43a"><div class="ic-b">'+ic('food',22)+'</div><div><h3>'+esc(t('nu_calc'))+'</h3><p>'+esc(t('tl_nu_d'))+'</p></div><span class="chev">'+ic('right',18)+'</span></div>';
  return h;
}
function homeCard(){
  var tg=target(),s=tot(today()),p=Math.min(1,s.kcal/tg.kcal);
  return '<div class="sechead"><h2>'+esc(t('hn_nutri'))+'</h2></div><button class="card hcard" type="button" data-go="nutri" style="color:inherit"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-family:var(--disp);font-size:26px">'+Math.round(s.kcal)+' <small class="muted">/ '+tg.kcal+' kcal</small></b><span class="pill">'+esc(t('hn_add'))+'</span></div><div class="pb" style="--w:'+(p*100).toFixed(0)+'%"><i></i></div></button>';
}
function closeSheet(){if(sheet){sheet.close();sheet=null}}
function openAdd(kind){
  if(sheet)return;sheet=T().openSheet(false,'nus');
  var isW=kind==='weight',d=day||today(),h='<div class="grab"></div><div class="sh-head"><h2>'+esc(isW?t('w_add'):t('nu_add'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>';
  if(isW)h+='<div class="field"><label for="nv">'+esc(t('poids'))+'</label><input id="nv" type="number" inputmode="decimal" step="0.1" value="'+esc((A.user()||{}).poids||'')+'"></div><div class="field"><label for="nd">'+esc(t('w_date'))+'</label><input id="nd" type="date" max="'+today()+'" value="'+d+'"></div>';
  else h+='<div class="chips sm" id="nq">'+['bf','lu','di','sn'].map(function(k){return '<button type="button" class="chip" data-q="'+k+'">'+esc(t('q_'+k))+'</button>'}).join('')+'</div><div class="field"><label for="nl">'+esc(t('nu_name'))+'</label><input id="nl" type="text" maxlength="40"></div><div class="field"><label for="nk">'+esc(t('nu_cal'))+'</label><input id="nk" type="number" inputmode="numeric" min="0"></div><label class="lbl" style="display:block;margin:6px 0">'+esc(t('nu_macros'))+'</label><div class="row3"><input id="np" type="number" inputmode="decimal" placeholder="'+esc(t('nu_p'))+'"><input id="nc" type="number" inputmode="decimal" placeholder="'+esc(t('nu_c'))+'"><input id="nf" type="number" inputmode="decimal" placeholder="'+esc(t('nu_f'))+'"></div>';
  h+='<button class="btn" type="button" id="nsave" style="margin-top:14px">'+esc(isW?t('save'):t('nu_save'))+'</button><div class="err" id="nerr"></div>';
  sheet.sh.innerHTML=h;sheet.bg.onclick=closeSheet;
  sheet.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return closeSheet();
    var q=e.target.closest('[data-q]');if(q){$('nl').value=q.textContent;[].forEach.call(q.parentNode.children,function(c){c.classList.toggle('on',c===q)});return}
    if(!e.target.closest('#nsave'))return;
    var er=$('nerr'),b=$('nsave'),body;er.textContent='';
    if(isW){var v=parseFloat(String($('nv').value).replace(',','.'));if(!(v>=25&&v<=300))return er.textContent=t('w_err');body={kind:'weight',value:v,day:$('nd').value||d}}
    else{var g=function(i){return parseFloat(String($(i).value).replace(',','.'))||0},k=g('nk'),p=g('np'),c=g('nc'),f=g('nf');if(!(k>0||p>0||c>0||f>0))return er.textContent=t('nu_err');body={kind:'meal',label:$('nl').value,kcal:k,p:p,c:c,f:f,day:d}}
    b.disabled=true;
    A.api('app/nutri-add',body).then(function(r){closeSheet();if(isW&&r.poids){var u=A.user();if(u)u.poids=r.poids}A.toast(t(isW?'w_saved':'saved'));return load()}).then(A.refresh).catch(function(x){b.disabled=false;er.textContent=(x instanceof TypeError)?t('net_err'):x.message});
  };
}
function bind(root){
  [].forEach.call(root.querySelectorAll('[data-nd]'),function(b){b.onclick=function(){var n=T().addDays(T().pd(day||today()),+b.dataset.nd),y=T().ymd(n);if(y<=today()){day=y;A.refresh()}}});
  [].forEach.call(root.querySelectorAll('[data-nu]'),function(b){b.onclick=function(){openAdd(b.dataset.nu)}});
  [].forEach.call(root.querySelectorAll('[data-nd-del]'),function(b){b.onclick=function(){A.api('app/nutri-del',{id:+b.dataset.ndDel}).then(load).then(A.refresh).catch(function(){A.toast(t('net_err'))})}});
}
window.HC_NUTRI={view:view,home:homeCard,bind:bind,load:load,ready:ready,reset:reset};
})();

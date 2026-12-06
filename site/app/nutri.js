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
function prefs(){return (A.user()||{}).prefs||{}}
function lastBF(){var l=E.filter(function(e){return e.kind==='bodyfat'});return l.length?l[0].value:null}
function bfList(){return E.filter(function(e){return e.kind==='bodyfat'}).sort(function(a,b){return a.day<b.day?-1:a.day>b.day?1:a.id-b.id})}
function bfCat(v){var s=(A.user()||{}).sexe,cut=s==='f'?[14,21,25,32]:s==='h'?[6,14,18,25]:[10,17,21,28];return v<cut[0]?'bf_c1':v<cut[1]?'bf_c2':v<cut[2]?'bf_c3':v<cut[3]?'bf_c4':'bf_c5'}
function minWeight(){var u=A.user()||{},h=(+u.taille||175)/100;return Math.ceil(18.5*h*h)}
/* Formules : Mifflin-St Jeor (propre à chaque sexe) ou Katch-McArdle si la masse grasse est connue */
function target(){
  var u=A.user()||{},w=+u.poids||70,h=+u.taille||175,a=+u.age||30,minor=a<18,sx=u.sexe,pf=prefs(),bf=lastBF(),bmr,method;
  if(bf>0){bmr=370+21.6*w*(1-bf/100);method='katch'}else{bmr=10*w+6.25*h-5*a+(sx==='h'?5:sx==='f'?-161:-78);method='mifflin'}
  var tdee=bmr*1.55,tw=+pf.tw||0,goal;
  if(minor)goal='keep';else if(tw&&tw<w-0.4)goal='cut';else if(tw&&tw>w+0.4)goal='gain';else if(tw)goal='keep';else{var ob0=String(u.objectif||'').split(',')[0];goal=ob0==='perte'?'cut':ob0==='muscle'?'gain':'keep'}
  var delta=0,rate=0;
  if(goal==='cut'){rate=w*0.005;delta=-Math.min(tdee*0.25,rate*7700/7)}
  else if(goal==='gain'){rate=w*0.0025;delta=Math.max(150,rate*7700/7)}
  var floor=sx==='f'?1200:sx==='h'?1500:1350,k=Math.max(floor,tdee+delta);
  var p=w*(goal==='cut'?2:1.8),f=sx==='f'?Math.max(w*1.0,k*0.25/9):Math.max(w*0.8,k*0.2/9),c=Math.max(0,(k-p*4-f*9)/4);
  var weeks=tw&&goal!=='keep'&&rate?Math.ceil(Math.abs(tw-w)/rate):0;
  return {kcal:Math.round(k/10)*10,p:Math.round(p),c:Math.round(c),f:Math.round(f),bmr:Math.round(bmr),tdee:Math.round(tdee),method:method,goal:goal,delta:Math.round(delta),rate:rate,weeks:weeks,tw:tw,floored:k>tdee+delta+1};
}
function how(tg){
  var u=A.user()||{},nfn=T().nf,sx=u.sexe==='f'?t('sx_f'):u.sexe==='h'?t('sx_h'):t('sx_x');
  var l=[t(tg.method==='katch'?'nu_how_k':'nu_how_m').replace('{bmr}',tg.bmr).replace('{sx}',sx.toLowerCase()),t('nu_how_t').replace('{tdee}',tg.tdee)];
  if(tg.goal==='cut')l.push(t('nu_how_cut').replace('{d}',Math.abs(tg.delta)).replace('{r}',nfn(tg.rate,2)));
  else if(tg.goal==='gain')l.push(t('nu_how_gain').replace('{d}',tg.delta).replace('{r}',nfn(tg.rate,2)));
  else l.push(t('nu_how_keep'));
  if(tg.weeks)l.push(t('nu_how_eta').replace('{w}',tg.weeks).replace('{kg}',nfn(tg.tw,1)));
  if(tg.floored)l.push(t('nu_how_floor'));
  l.push(t('nu_how_macros'));
  return l.map(function(x){return '<p class="small" style="margin:0 0 8px">'+esc(x)+'</p>'}).join('');
}
function goalCard(tg){
  var u=A.user()||{},w=+u.poids||70;
  if((+u.age||30)<18)return '<div class="card"><div class="lbl">'+esc(t('tw_title'))+'</div><p class="small muted" style="margin:8px 0 0">'+esc(t('nu_minor'))+'</p></div>';
  var lo=Math.max(minWeight(),Math.round(w-30)),hi=Math.round(w+20),cur=+prefs().tw||w;
  cur=Math.min(hi,Math.max(lo,cur));
  var pct=function(v){return (v-lo)/(hi-lo)*100};
  return '<div class="card"><div class="lbl">'+esc(t('tw_title'))+'</div><p class="small muted" style="margin:6px 0 0">'+esc(t('tw_hint'))+'</p>'
   +'<div class="twval"><b id="twv">'+T().nf(cur,1)+'</b><small> kg</small></div>'
   +'<input id="twr" class="twr" type="range" min="'+lo+'" max="'+hi+'" step="0.5" value="'+cur+'" style="--p:'+pct(cur).toFixed(1)+'%" aria-label="'+esc(t('tw_title'))+'">'
   +'<div class="twlab"><span>'+lo+' kg</span><span>'+esc(t('tw_now'))+' '+T().nf(w,1)+' kg</span><span>'+hi+' kg</span></div>'
   +(+prefs().tw?'<button class="btn alt sm" type="button" id="twclr" style="margin-top:10px">'+esc(t('tw_clear'))+'</button>':'')
   +(tg.tw&&tg.goal!=='keep'?'<p class="small" style="margin:10px 0 0;color:var(--sig)">'+esc(t(tg.goal==='cut'?'tw_cut':'tw_gain').replace('{kg}',T().nf(Math.abs(tg.tw-w),1)).replace('{w}',tg.weeks))+'</p>':'')+'</div>';
}
function meals(d){return E.filter(function(e){return e.kind==='meal'&&e.day===d})}
function tot(d){var o={kcal:0,p:0,c:0,f:0};meals(d).forEach(function(m){o.kcal+=m.kcal||0;o.p+=m.p||0;o.c+=m.c||0;o.f+=m.f||0});return o}
function weights(){return E.filter(function(e){return e.kind==='weight'}).sort(function(a,b){return a.day<b.day?-1:a.day>b.day?1:a.id-b.id})}
function bar(label,v,max,color,unit){
  var p=max>0?Math.min(1,v/max):0;
  return '<div class="mbar" style="--c:'+color+';--w:'+(p*100).toFixed(0)+'%"><div class="mh"><span>'+esc(label)+'</span><b>'+Math.round(v)+'<small class="muted"> / '+Math.round(max)+' '+unit+'</small></b></div><div class="tr"><i></i></div></div>';
}
function mealLabel(m){return m.label}
var MIC=[['fiber','mi_fiber','g',30],['sugar','mi_sugar','g',50],['sodium','mi_sodium','mg',2300],['potassium','mi_potassium','mg',3500],['calcium','mi_calcium','mg',1000],['iron','mi_iron','mg',14],['vitc','mi_vitc','mg',90]];
function exOf(m){try{return m.extra?JSON.parse(m.extra):{}}catch(e){return {}}}
function microsLine(ex){return MIC.filter(function(x){return ex[x[0]]>0}).map(function(x){return t(x[1])+' '+T().nf(ex[x[0]],ex[x[0]]%1?1:0)+' '+x[2]}).join(' · ')}
function water(d){return E.filter(function(e){return e.kind==='water'&&e.day===d})}
function waterTotal(d){return water(d).reduce(function(a,w){return a+(w.value||0)},0)}
function waterTarget(){var u=A.user()||{};return Math.max(1500,Math.round((+u.poids||70)*35/50)*50)}
function microCard(d){
  var sum={},any=false;meals(d).forEach(function(m){var ex=exOf(m);Object.keys(ex).forEach(function(k){sum[k]=(sum[k]||0)+ex[k];any=true})});
  if(!any)return '';
  return '<div class="sechead"><h2>'+esc(t('mi_title'))+'</h2></div><div class="card">'+MIC.filter(function(x){return sum[x[0]]>0}).map(function(x){return bar(t(x[1]),sum[x[0]],x[3],'#9a8cff',x[2])}).join('')+'<p class="small muted" style="margin:14px 0 0">'+esc(t('mi_note'))+'</p></div>';
}
function waterWeek(){
  var U=window.HC_UI,days=[],vals=[],i,dd=new Date(),tz=T();
  for(i=6;i>=0;i--){var y=tz.ymd(tz.addDays(dd,-i));days.push(tz.shortd(tz.pd(y)));vals.push(Math.round(waterTotal(y))/1000)}
  if(!vals.some(function(v){return v>0}))return '';
  return '<div class="chart" style="margin-top:14px">'+U.bars(vals,days,'#42b8ff',function(v){return tz.nf(v,1)})+'</div><p class="small muted" style="margin:6px 0 0">'+esc(t('wa_week'))+'</p>';
}
function waterCard(d){
  var tot=waterTotal(d),tg=waterTarget(),nfn=T().nf;
  return '<div class="sechead"><h2>'+esc(t('wa_title'))+'</h2></div><div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-family:var(--disp);font-size:30px;color:#42b8ff">'+nfn(tot/1000,2)+' <small class="muted">/ '+nfn(tg/1000,2)+' L</small></b></div>'
   +'<div class="mbar" style="--c:#42b8ff;--w:'+(Math.min(1,tot/tg)*100).toFixed(0)+'%;margin:10px 0 14px"><div class="tr"><i></i></div></div>'
   +'<div class="chips"><button type="button" class="chip" data-wa="250">+250 ml</button><button type="button" class="chip" data-wa="500">+500 ml</button><button type="button" class="chip" data-wa="other">'+esc(t('wa_other'))+'</button>'+(water(d).length?'<button type="button" class="chip" data-wa="undo" aria-label="undo">'+ic('left',14)+' '+esc(t('wa_undo'))+'</button>':'')+'</div>'+waterWeek()+'</div>';
}
function view(){
  if(!day)day=today();
  var tg=target(),s=tot(day),left=tg.kcal-s.kcal,td=today(),nf=T().nf;
  var ms=meals(day),h='<div class="top">'+A.brand()+'</div><h1>'+esc(t('t_nutri'))+'</h1>';
  h+='<div class="daynav"><button type="button" data-nd="-1" aria-label="-">'+ic('left',18)+'</button><b>'+esc(day===td?t('nu_today'):T().dlabel(day,false))+'</b><button type="button" data-nd="1" aria-label="+"'+(day>=td?' disabled':'')+'>'+ic('right',18)+'</button></div>';
  h+='<div class="card"><div class="cockpit"><div class="rwrap">'+U.ring(Math.min(1,s.kcal/tg.kcal),118,left<0?'#ff5a66':'#ffb43a',11)+'<div class="mid"><b>'+Math.round(s.kcal)+'</b></div></div><div style="min-width:0"><div class="lbl">'+esc(t('nu_target'))+'</div><div style="font-family:var(--disp);font-size:28px;font-weight:800">'+tg.kcal+' <small class="muted">kcal</small></div><span class="pill'+(left<0?' bad':'')+'">'+(left>=0?Math.round(left)+' '+esc(t('nu_left')):Math.round(-left)+' '+esc(t('nu_over')))+'</span></div></div>'
   +bar(t('nu_p'),s.p,tg.p,'#ff5a66','g')+bar(t('nu_c'),s.c,tg.c,'#42b8ff','g')+bar(t('nu_f'),s.f,tg.f,'#ffb43a','g')
   +'</div>';
  h+='<details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:700">'+esc(t('nu_how_t0'))+'</summary><div style="margin-top:10px">'+how(tg)+'</div></details>'+goalCard(tg);
  h+='<button class="btn" type="button" data-nu="photo" style="margin-top:6px">'+ic('search',18)+' '+esc(t('nu_photo_cta'))+'</button><p class="small muted" style="margin:6px 2px 10px">'+esc(t('nu_photo_d'))+'</p><button class="btn alt" type="button" data-nu="add">'+ic('plus',18)+' '+esc(t('nu_add'))+'</button>';
  h+='<div class="sechead"><h2>'+esc(t('nu_meal'))+'</h2></div>';
  if(failed)h+='<p class="muted">'+esc(t('net_err'))+'</p>';
  else if(!ms.length)h+='<p class="muted">'+esc(t('nu_none'))+'</p>';
  else h+=ms.map(function(m){return '<div class="item meal"><span class="ib">'+ic('food',20)+'</span><span class="tx"><b>'+esc(mealLabel(m))+'</b><span>'+Math.round(m.kcal)+' kcal'+((m.p||m.c||m.f)?' · P '+Math.round(m.p)+' · G '+Math.round(m.c)+' · L '+Math.round(m.f):'')+'</span>'+(m.extra?'<span class="small muted" style="white-space:normal;margin-top:2px">'+esc(microsLine(exOf(m)))+'</span>':'')+'</span><button class="iconbtn" type="button" data-nd-del="'+m.id+'" aria-label="x">'+ic('trash',18)+'</button></div>'}).join('');
  if(ms.length){var wa='https://wa.me/33767927163?text='+encodeURIComponent(t('nu_wa_msg')+'\n'+ms.map(function(m){return '- '+m.label+' : '+Math.round(m.kcal)+' kcal'}).join('\n')+'\nTotal : '+Math.round(s.kcal)+' kcal');
    h+='<a class="chip" style="margin-top:12px" href="'+wa+'" target="_blank" rel="noopener">'+esc(t('nu_wa'))+'</a>'}
  h+=microCard(day)+waterCard(day);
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
  h+='<button class="btn alt" type="button" data-nu="weight" style="margin-top:12px">'+ic('scale',18)+' '+esc(t('w_add'))+'</button>'
   +'<div class="gdiv"></div><div class="lbl">'+esc(t('bf_title'))+'</div>'+(lastBF()!=null?'<div class="big" style="font-size:30px">'+nf(lastBF(),1)+' <small>%</small> <span class="pill" style="vertical-align:middle">'+esc(t(bfCat(lastBF())))+'</span></div>':'<p class="small muted" style="margin:6px 0 0">'+esc(t('bf_none'))+'</p>')+'<button class="btn alt" type="button" data-nu="bodyfat" style="margin-top:10px">'+ic('plus',18)+' '+esc(t('bf_add'))+'</button>'+bfHelp(false)+'</div>';
  h+='<div class="sec" data-go="tools" data-tool-go="nu" style="--c:#ffb43a"><div class="ic-b">'+ic('food',22)+'</div><div><h3>'+esc(t('nu_calc'))+'</h3><p>'+esc(t('tl_nu_d'))+'</p></div><span class="chev">'+ic('right',18)+'</span></div>';
  return h;
}
function homeCard(){
  var tg=target(),s=tot(today()),p=Math.min(1,s.kcal/tg.kcal);
  return '<div class="sechead"><h2>'+esc(t('hn_nutri'))+'</h2></div><button class="card hcard" type="button" data-go="nutri" style="color:inherit"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-family:var(--disp);font-size:26px">'+Math.round(s.kcal)+' <small class="muted">/ '+tg.kcal+' kcal</small></b><span class="pill">'+esc(t('hn_add'))+'</span></div><div class="pb" style="--w:'+(p*100).toFixed(0)+'%"><i></i></div><div class="small muted" style="margin-top:10px">'+ic('food',14)+' '+t('wa_title')+' : '+T().nf(waterTotal(today())/1000,2)+' / '+T().nf(waterTarget()/1000,2)+' L</div></button>';
}
function closeSheet(){if(sheet){sheet.close();sheet=null}}
function scanFetch(init,hint){
  return fetch('/api/app/meal-scan'+(hint?'?hint='+encodeURIComponent(String(hint).slice(0,300)):''),Object.assign({method:'POST',credentials:'same-origin'},init)).then(function(r){return r.json().catch(function(){return{error:'?'}}).then(function(d){if(!r.ok)throw new Error(d.error||'?');return d})});
}
function readBarcode(file){
  if(!('BarcodeDetector' in window)||!window.createImageBitmap)return Promise.resolve(null);
  return createImageBitmap(file).then(function(bm){return new window.BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e']}).detect(bm)}).then(function(r){var v=r&&r[0]&&String(r[0].rawValue||'').replace(/\D/g,'');return v&&v.length>=8?v:null}).catch(function(){return null});
}
function shrink(file){
  return new Promise(function(ok,ko){
    var img=new Image(),url=URL.createObjectURL(file);
    img.onload=function(){var m=1280,k=Math.min(1,m/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);c.toBlob(function(b){b?ok({blob:b,url:c.toDataURL('image/jpeg',0.5)}):ko(new Error('img'))},'image/jpeg',0.85)};
    img.onerror=function(){URL.revokeObjectURL(url);ko(new Error('img'))};img.src=url;
  });
}
function openAdd(kind){
  var auto=kind==='photo';if(kind==='add'||auto)kind='meal';
  if(sheet)return;sheet=T().openSheet(false,'nus');
  var d=day||today(),h='<div class="grab"></div><div class="sh-head"><h2>'+esc(t({weight:'w_add',sleep:'sl_add',water:'wa_other',bodyfat:'bf_add'}[kind]||'nu_add'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>',extra={};
  if(kind==='weight')h+='<div class="field"><label for="nv">'+esc(t('poids'))+'</label><input id="nv" type="number" inputmode="decimal" step="0.1" value="'+esc((A.user()||{}).poids||'')+'"></div>';
  else if(kind==='sleep')h+='<div class="field"><label for="nv">'+esc(t('sl_hours'))+'</label><input id="nv" type="number" inputmode="decimal" step="0.25" min="0" max="16" placeholder="7,5"></div>';
  else if(kind==='bodyfat')h+='<div class="field"><label for="nv">'+esc(t('bf_pct'))+'</label><input id="nv" type="number" inputmode="decimal" step="0.1" min="3" max="60" placeholder="18"></div>'+bfHelp(true);
  else if(kind==='water')h+='<div class="field"><label for="nv">'+esc(t('wa_ml'))+'</label><input id="nv" type="number" inputmode="numeric" step="50" min="50" max="5000" placeholder="330"></div>';
  if(kind!=='meal')h+='<div class="field"><label for="nd">'+esc(t('w_date'))+'</label><input id="nd" type="date" max="'+today()+'" value="'+d+'"></div>';
  else h+='<div class="row2" style="margin-bottom:10px"><label class="btn alt sm" style="cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;width:100%">'+ic('plus',16)+' '+esc(t('sc_photo'))+'<input id="nph" type="file" accept="image/*" hidden></label><button type="button" class="btn alt sm" id="ndbtn" style="width:100%">'+esc(t('sc_describe'))+'</button></div><button type="button" class="btn alt sm" id="ndmic" style="width:100%;margin-bottom:10px;display:flex;align-items:center;justify-content:center;gap:8px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg><span id="ndmict">'+esc(t('vo_btn'))+'</span></button>'
   +'<div id="ndesc" hidden><div class="field"><label for="ndt">'+esc(t('sc_desc_l'))+'</label><textarea id="ndt" rows="3" maxlength="600" placeholder="'+esc(t('sc_desc_ph'))+'"></textarea></div><button type="button" class="btn sm" id="ndgo" style="margin-bottom:10px">'+esc(t('sc_analyse'))+'</button></div>'
   +'<div id="nsc" class="small" style="margin:0 0 10px"></div><div class="field" id="ngw" hidden><label for="ngr">'+esc(t('sc_qty'))+'</label><input id="ngr" type="number" inputmode="decimal" min="1" max="3000"></div><div id="nit" class="small muted" style="margin:0 0 10px"></div>'
   +'<div class="chips sm" id="nq">'+['bf','lu','di','sn'].map(function(k){return '<button type="button" class="chip" data-q="'+k+'">'+esc(t('q_'+k))+'</button>'}).join('')+'</div><div class="field"><label for="nl">'+esc(t('nu_name'))+'</label><input id="nl" type="text" maxlength="40"></div><div class="field"><label for="nk">'+esc(t('nu_cal'))+'</label><input id="nk" type="number" inputmode="numeric" min="0"></div><label class="lbl" style="display:block;margin:6px 0">'+esc(t('nu_macros'))+'</label><div class="row3"><input id="np" type="number" inputmode="decimal" placeholder="'+esc(t('nu_p'))+'"><input id="nc" type="number" inputmode="decimal" placeholder="'+esc(t('nu_c'))+'"><input id="nf" type="number" inputmode="decimal" placeholder="'+esc(t('nu_f'))+'"></div><div id="nmi" class="small muted" style="margin-top:10px"></div>';
  h+='<button class="btn" type="button" id="nsave" style="margin-top:14px">'+esc(kind==='meal'?t('nu_save'):t('save'))+'</button><div class="err" id="nerr"></div>';
  sheet.sh.innerHTML=h;sheet.bg.onclick=closeSheet;
  function status(m,err){var e=$('nsc');if(e){e.textContent=m;e.style.color=err?'#ff7b85':'var(--mut)'}}
  function apply(r){
    $('nl').value=r.name||'';$('nk').value=Math.round(r.kcal)||'';$('np').value=r.p||'';$('nc').value=r.c||'';$('nf').value=r.f||'';extra=r.extra||{};
    var its=(r.items&&r.items.length&&r.items[0].k!==undefined)?r.items:null;
    if(its){
      var MK=['fiber','sugar','sodium','potassium','calcium','iron','vitc'];
      $('nit').innerHTML='<div class="lbl" style="margin-bottom:6px">'+esc(t('sc_items'))+'</div>'+its.map(function(i,ix){return '<div class="kv" style="align-items:center"><span>'+esc(i.n)+'</span><b><input type="number" inputmode="numeric" min="0" max="1500" data-ig="'+ix+'" value="'+Math.round(i.g)+'" style="width:76px;text-align:right"> g</b></div>'}).join('');
      var recompute=function(){var T={k:0,p:0,c:0,f:0},X={};its.forEach(function(i){var m=(parseFloat(i.g)||0)/100;T.k+=i.k*m;T.p+=i.p*m;T.c+=i.c*m;T.f+=i.f*m;MK.forEach(function(k){if(i.x&&i.x[k])X[k]=(X[k]||0)+i.x[k]*m})});
        var r1=function(v){return Math.round(v*10)/10};$('nk').value=Math.round(T.k)||'';$('np').value=r1(T.p)||'';$('nc').value=r1(T.c)||'';$('nf').value=r1(T.f)||'';extra={};MK.forEach(function(k){if(X[k]>0)extra[k]=r1(X[k])});$('nmi').textContent=Object.keys(extra).length?microsLine(extra):''};
      $('nit').oninput=function(e){var el=e.target.closest('[data-ig]');if(!el)return;its[+el.dataset.ig].g=parseFloat(el.value)||0;recompute()};
    }else $('nit').textContent=(r.items&&r.items.length)?r.items.map(function(i){return i.n+(i.g?' '+Math.round(i.g)+' g':'')}).join(' · '):'';
    $('nmi').textContent=Object.keys(extra).length?microsLine(extra):'';status(r.conf!==undefined&&r.conf<0.5?t('sc_unsure'):t('sc_done'));
    var gw=$('ngw');if(gw){gw.hidden=!r.per100;if(r.per100){$('ngr').value=Math.round(r.grams||100);$('ngr').oninput=function(){var g=parseFloat($('ngr').value)||0,k=g/100,P=r.per100,m=function(v){return Math.round(v*k*10)/10};$('nk').value=Math.round(P.kcal*k)||'';$('np').value=m(P.p)||'';$('nc').value=m(P.c)||'';$('nf').value=m(P.f)||'';extra={};Object.keys(P.extra||{}).forEach(function(x){extra[x]=m(P.extra[x])});$('nmi').textContent=Object.keys(extra).length?microsLine(extra):''}}}
  }
  function wrap(p,again){status(t('sc_wait'));var b=$('nsave');b.disabled=true;p.then(apply).catch(function(x){
      if(again&&!(x instanceof TypeError)&&/pas abouti/.test(x.message||'')){return wrap(again(),null)}
      status((x instanceof TypeError)?t('net_err'):x.message+' '+t('sc_alt'),true);var dd=$('ndesc');if(dd)dd.hidden=false}).then(function(){b.disabled=false})}
  var ph=$('nph');if(ph&&auto)ph.click();
  if(ph)ph.onchange=function(){var f=ph.files&&ph.files[0];if(!f)return;status(t('sc_wait'));readBarcode(f).then(function(bc){
    var photo=function(r){var hint=($('ndt')||{}).value||'';var go=function(){return scanFetch({headers:{'content-type':'image/jpeg'},body:r.blob},hint)};wrap(go(),go)};
    var viaPhoto=function(){shrink(f).then(photo).catch(function(){status(t('sc_badimg'),true)})};
    if(!bc)return viaPhoto();
    scanFetch({headers:{'content-type':'application/json'},body:JSON.stringify({barcode:bc})}).then(apply).catch(function(){viaPhoto()})})};
  var mic=$('ndmic'),SR=window.SpeechRecognition||window.webkitSpeechRecognition,rec=null,listening=false;
  if(mic)mic.onclick=function(){
    var dd=$('ndesc');dd.hidden=false;
    if(!SR){status(t('vo_none'),true);$('ndt').focus();return}
    if(listening||rec){
      /* arret demande par la personne : on stoppe, et on force la fin si le navigateur ne repond pas */
      var R0=rec;listening=false;status(t('vo_stopping'));
      try{R0&&R0.stop()}catch(x){}
      setTimeout(function(){if(rec===R0&&R0){try{R0.abort()}catch(x){}if(R0.__fin)R0.__fin()}},600);
      return;
    }
    var R=new SR(),lg=A.lang(),base=$('ndt').value.trim(),done=false;
    R.lang=lg==='en'?'en-US':lg==='es'?'es-ES':'fr-FR';R.interimResults=true;R.continuous=false;R.maxAlternatives=1;rec=R;listening=true;
    var lab=$('ndmict');lab.textContent=t('vo_stop');mic.classList.add('rec');mic.style.borderColor='#ff5a66';mic.style.color='#ff7b85';status(t('vo_listen'));
    function fin(){
      if(done)return;done=true;listening=false;rec=null;mic.classList.remove('rec');mic.style.borderColor='';mic.style.color='';
      var l=$('ndmict');if(l)l.textContent=t('vo_btn');
      var ta=$('ndt');if(ta&&ta.value.trim().length>=3&&!R.__err){var g=$('ndgo');if(g)g.click()}
    }
    R.__fin=fin;
    R.onresult=function(e){var x='';for(var i=0;i<e.results.length;i++)x+=e.results[i][0].transcript;var ta=$('ndt');if(ta){ta.value=(base?base+' ':'')+x;ta.scrollTop=ta.scrollHeight}status(t('vo_listen')+' « '+x+' »')};
    R.onerror=function(e){R.__err=1;status(e.error==='not-allowed'||e.error==='service-not-allowed'?t('vo_deny'):(e.error==='no-speech'?t('vo_nospeech'):(e.error==='aborted'?t('vo_stopped'):t('vo_err'))),e.error!=='aborted')};
    R.onend=fin;
    try{R.start()}catch(x){R.__err=1;fin();status(t('vo_err'),true)}
  };
  var db=$('ndbtn');if(db)db.onclick=function(){$('ndesc').hidden=!$('ndesc').hidden;if(!$('ndesc').hidden)$('ndt').focus()};
  var dg=$('ndgo');if(dg)dg.onclick=function(){var v=$('ndt').value.trim();if(v.length<3)return status(t('sc_desc_l'),true);var go=function(){return scanFetch({headers:{'content-type':'application/json'},body:JSON.stringify({text:v})})};wrap(go(),go)};
  sheet.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return closeSheet();
    var q=e.target.closest('[data-q]');if(q){$('nl').value=q.textContent;[].forEach.call(q.parentNode.children,function(c){c.classList.toggle('on',c===q)});return}
    if(e.target.closest('#bfgo')){var nv=navy();if(nv==null)return $('nerr').textContent=t('bf_calc_err');$('nv').value=nv;$('nerr').textContent='';return}
    if(!e.target.closest('#nsave'))return;
    var er=$('nerr'),b=$('nsave'),body;er.textContent='';
    if(kind==='meal'){var g=function(i){return parseFloat(String($(i).value).replace(',','.'))||0},k=g('nk'),p=g('np'),c=g('nc'),f=g('nf');if(!(k>0||p>0||c>0||f>0))return er.textContent=t('nu_err');body={kind:'meal',label:$('nl').value,kcal:k,p:p,c:c,f:f,extra:extra,day:d}}
    else{var v=parseFloat(String($('nv').value).replace(',','.'));
      if(kind==='weight'){if(!(v>=25&&v<=300))return er.textContent=t('w_err')}
      else if(kind==='sleep'){if(!(v>0&&v<=16))return er.textContent=t('sl_err')}
      else if(kind==='bodyfat'){if(!(v>=3&&v<=60))return er.textContent=t('bf_err')}
      else if(!(v>=50&&v<=5000))return er.textContent=t('wa_err');
      body={kind:kind,value:v,day:$('nd').value||d}}
    b.disabled=true;
    A.api('app/nutri-add',body).then(function(r){closeSheet();if(kind==='weight'&&r.poids){var u=A.user();if(u)u.poids=r.poids}A.toast(t(kind==='weight'?'w_saved':'saved'));return load()}).then(A.refresh).catch(function(x){b.disabled=false;er.textContent=(x instanceof TypeError)?t('net_err'):x.message});
  };
}
function bfHelp(calc){
  var u=A.user()||{},f=u.sexe==='f',h='<details class="card" style="padding:12px 16px;margin-top:10px"'+(calc?'':'')+'><summary style="cursor:pointer;font-weight:700">'+esc(t('bf_where'))+'</summary><div style="margin-top:10px"><p class="small" style="margin:0 0 8px">'+esc(t('bf_where1'))+'</p><p class="small" style="margin:0 0 8px">'+esc(t('bf_where2'))+'</p><p class="small muted" style="margin:0 0 8px">'+esc(t('bf_where3'))+'</p>';
  if(calc)h+='<div class="lbl" style="margin:12px 0 6px">'+esc(t('bf_navy'))+'</div><div class="row3"><input id="bfw" type="number" inputmode="decimal" placeholder="'+esc(t('bf_waist'))+'"><input id="bfn" type="number" inputmode="decimal" placeholder="'+esc(t('bf_neck'))+'">'+(f?'<input id="bfh" type="number" inputmode="decimal" placeholder="'+esc(t('bf_hip'))+'">':'<span></span>')+'</div><button type="button" class="btn alt sm" id="bfgo" style="margin-top:8px">'+esc(t('bf_calc'))+'</button>';
  return h+'</div></details>';
}
function navy(){
  var u=A.user()||{},h=+u.taille||175,w=parseFloat($('bfw').value),n=parseFloat($('bfn').value),hp=$('bfh')?parseFloat($('bfh').value):0,f=u.sexe==='f';
  if(!(w>0&&n>0&&(!f||hp>0))||(f?w+hp-n:w-n)<=0)return null;
  var v=f?495/(1.29579-0.35004*Math.log10(w+hp-n)+0.22100*Math.log10(h))-450:495/(1.0324-0.19077*Math.log10(w-n)+0.15456*Math.log10(h))-450;
  return v>=3&&v<=60?Math.round(v*10)/10:null;
}
function bind(root){
  var twr=root.querySelector('#twr');
  function twSave(v){A.api('app/prefs',{prefs:{tw:v}}).then(function(d){var u=A.user();if(u)u.prefs=d.prefs;A.refresh()}).catch(function(){A.toast(t('net_err'))})}
  if(twr){var w0=+(A.user()||{}).poids||70;twr.oninput=function(){var v=+twr.value,mn=+twr.min,mx=+twr.max;twr.style.setProperty('--p',((v-mn)/(mx-mn)*100).toFixed(1)+'%');root.querySelector('#twv').textContent=T().nf(v,1)};twr.onchange=function(){var v=+twr.value;twSave(Math.abs(v-w0)<0.25?null:v)}}
  var twc=root.querySelector('#twclr');if(twc)twc.onclick=function(){twSave(null)};
  [].forEach.call(root.querySelectorAll('[data-nd]'),function(b){b.onclick=function(){var n=T().addDays(T().pd(day||today()),+b.dataset.nd),y=T().ymd(n);if(y<=today()){day=y;A.refresh()}}});
  [].forEach.call(root.querySelectorAll('[data-nu]'),function(b){b.onclick=function(){openAdd(b.dataset.nu)}});
  [].forEach.call(root.querySelectorAll('[data-wa]'),function(b){b.onclick=function(){
    var v=b.dataset.wa;
    if(v==='other')return openAdd('water');
    if(v==='undo'){var l=water(day||today())[0];if(l)A.api('app/nutri-del',{id:l.id}).then(load).then(A.refresh);return}
    A.api('app/nutri-add',{kind:'water',value:+v,day:day||today()}).then(load).then(A.refresh).catch(function(){A.toast(t('net_err'))});
  }});
  [].forEach.call(root.querySelectorAll('[data-nd-del]'),function(b){b.onclick=function(){A.api('app/nutri-del',{id:+b.dataset.ndDel}).then(load).then(A.refresh).catch(function(){A.toast(t('net_err'))})}});
}
window.HC_NUTRI={view:view,home:homeCard,bind:bind,load:load,ready:ready,reset:reset,data:function(){return E},openAdd:openAdd,target:target,bfList:bfList,lastBF:lastBF,bfCat:bfCat,bfHelp:bfHelp,weights:weights,water:waterTotal,waterTarget:waterTarget};
})();

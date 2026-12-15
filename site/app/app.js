(function(){
'use strict';
var root=document.getElementById('root');
var LANGS=['fr','en','es'];
var lang=(function(){try{var l=localStorage.getItem('hc_app_lang');if(LANGS.indexOf(l)>=0)return l}catch(e){}var n=(navigator.language||'fr').slice(0,2);return LANGS.indexOf(n)>=0?n:'fr'})();
var strava={ready:false,connected:false},streakD=0,bestD=0,user=null,tab=(/^#(rm|vbt|run|hr|saut|outils|tools)/.test(location.hash)?'tools':'home'),draft={},deferred=null,tool=(/^#(rm|vbt|run|hr)\b/.test(location.hash)?location.hash.slice(1):/^#saut\b/.test(location.hash)?'jump':null);
var WA='https://wa.me/33767927163',IG='https://www.instagram.com/sportifhybride';
function t(k){var d=window.HC_T[lang]||window.HC_T.fr;return d[k]!==undefined?d[k]:(window.HC_T.fr[k]||k)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function setLang(l){lang=l;try{localStorage.setItem('hc_app_lang',l)}catch(e){}document.documentElement.lang=l}
/* file d'attente hors connexion : les saisies de charges et les séances sont gardées sur le téléphone puis envoyées au retour du réseau */
var QP={'app/plan-log':1,'app/workout':1},flushing=false;
function qload(){try{return JSON.parse(localStorage.getItem('hc_q')||'[]')}catch(e){return[]}}
function qsave(a){try{localStorage.setItem('hc_q',JSON.stringify(a))}catch(e){}}
function qBanner(){
  var n=qload().length,off=typeof navigator.onLine==='boolean'&&!navigator.onLine,b=document.getElementById('offb');
  if(!off&&!n){if(b)b.remove();return}
  if(!b){b=document.createElement('div');b.id='offb';b.className='offb';b.setAttribute('role','status');document.body.appendChild(b)}
  b.textContent=off?(n?t('q_off_n').replace('{n}',String(n)):t('q_off')):t('q_pend').replace('{n}',String(n));
}
function qflush(){
  if(flushing||(typeof navigator.onLine==='boolean'&&!navigator.onLine))return;
  var q=qload();if(!q.length){qBanner();return}
  flushing=true;
  (function next(){
    var it=q[0];
    if(!it){flushing=false;qsave([]);qBanner();toast(t('q_sync'));return}
    fetch('/api/'+it.p,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(it.b)}).then(function(r){
      if(r.status===401){flushing=false;return}
      q.shift();qsave(q);qBanner();next();
    }).catch(function(){flushing=false});
  })();
}
window.addEventListener('online',function(){qBanner();setTimeout(qflush,600)});window.addEventListener('offline',qBanner);
function api(path,body){
  var o=body===undefined?{credentials:'same-origin'}:{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(body)};
  return fetch('/api/'+path,o).then(function(r){return r.json().catch(function(){return{error:'?'}}).then(function(d){if(!r.ok)throw new Error(d.error||'?');return d})}).catch(function(e){
    if(body!==undefined&&QP[path]&&e instanceof TypeError){var q=qload();q.push({p:path,b:body});qsave(q);qBanner();return {ok:true,queued:true}}
    throw e});
}
function toast(m){var d=document.createElement('div');d.className='toast';d.textContent=m;document.body.appendChild(d);setTimeout(function(){d.remove()},2200)}
function langBar(){return '<div class="langs">'+LANGS.map(function(l){return '<button type="button" class="chip'+(l===lang?' on':'')+'" data-lang="'+l+'">'+l.toUpperCase()+'</button>'}).join('')+'</div>'}
function brand(){return '<div class="brand"><img src="../assets/logo.webp" alt="" style="filter:invert(1)"><div>SPORTIF HYBRIDE<small>COACHING</small></div></div>'+(user&&user.prenom?'<div class="topr"><button type="button" class="toolbtn" data-go="tools" aria-label="'+esc(t('t_tools'))+'">'+window.HC_UI.icon('tools',20)+'</button><div class="avatar" data-go="prof" style="cursor:pointer" role="button" aria-label="'+esc(t('t_me'))+'">'+esc(user.prenom.trim().charAt(0).toUpperCase())+'</div></div>':'')}

/* ---------- écran code ---------- */
function gatePlans(){
  var P=[[1,'4,99 €','pl_1'],[6,'24,99 €','pl_6'],[12,'39,99 €','pl_12']];
  return '<div class="sechead"><h2>'+esc(t('pl_title'))+'</h2></div><p class="muted small" style="margin:0 0 10px">'+esc(t('pl_sub'))+'</p><div style="display:grid;gap:8px">'+P.map(function(p){
    return '<a class="btn alt" style="justify-content:space-between;text-decoration:none" target="_blank" rel="noopener" href="'+WA+'?text='+encodeURIComponent(t('pl_msg').replace('{n}',String(p[0])))+'"><span>'+esc(t(p[2]))+'</span><b>'+p[1]+'</b></a>'}).join('')+'</div>';
}
function gate(){
  var mc=/[?&](?:code|c)=(APP-[A-Z0-9]{4}-?[A-Z0-9]{4})/i.exec(location.search);
  if(mc&&!gate.tried){gate.tried=1;var cd=mc[1].toUpperCase();if(cd.length===12)cd=cd.slice(0,8)+'-'+cd.slice(8);
    try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}
    root.innerHTML='<main class="screen gate">'+brand()+'<p class="muted" style="margin-top:40px">…</p></main>';
    return api('app/login',{code:cd,lang:lang}).then(function(d){user=d.user;if(user.lang&&LANGS.indexOf(user.lang)>=0&&!localStorage.getItem('hc_app_lang'))setLang(user.lang);return api('app/me').then(function(m){strava=m.strava||strava;access=m.access||null;streakD=m.streak_days||0;bestD=m.best_streak||0}).catch(function(){})}).then(function(){start()}).catch(function(){gate()});
  }
  root.innerHTML='<main class="screen gate">'+brand()+'<div class="eyebrow" style="margin-top:34px">'+esc(t('gate_eyebrow'))+'</div><h1>'+esc(t('gate_title'))+'</h1><p>'+esc(t('gate_text'))+'</p>'
  +'<div class="field"><label for="code">'+esc(t('code_label'))+'</label><div class="codebox"><span>APP-</span><input id="code" class="code-in" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" placeholder="'+esc(t('code_ph'))+'"></div></div>'
  +'<button class="btn" id="go" type="button">'+esc(t('enter'))+'</button><div class="err" id="err"></div>'
  +gatePlans()+'<p class="muted small" style="margin-top:18px">'+esc(t('no_code'))+' <a href="'+WA+'" style="color:var(--green)" target="_blank" rel="noopener">WhatsApp</a></p>'+langBar()+'</main>';
  var inp=document.getElementById('code');
  inp.oninput=function(){var r=inp.value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(r.length>8&&r.indexOf('APP')===0)r=r.slice(3);r=r.slice(0,8);inp.value=r.slice(0,4)+(r.length>4?'-'+r.slice(4):'')};
  inp.onkeydown=function(e){if(e.key==='Enter')go()};
  document.getElementById('go').onclick=go;
  function go(){
    var b=document.getElementById('go'),er=document.getElementById('err');er.textContent='';b.disabled=true;
    api('app/login',{code:'APP-'+inp.value,lang:lang}).then(function(d){user=d.user;if(user.lang&&LANGS.indexOf(user.lang)>=0&&!localStorage.getItem('hc_app_lang'))setLang(user.lang);return api('app/me').then(function(m){strava=m.strava||strava;access=m.access||null;streakD=m.streak_days||0;bestD=m.best_streak||0}).catch(function(){})}).then(function(){start()})
      .catch(function(e){b.disabled=false;er.textContent=(e instanceof TypeError)?t('net_err'):(/invalide|desactiv/i.test(e.message)?t('code_bad'):e.message)});
  }
}

/* ---------- profil (création + édition) ---------- */
function chips(name,opts,cur,labelPrefix){var multi=name==='objectif',list=multi?String(cur||'').split(',').filter(Boolean):[];return '<div class="chips" data-ch="'+name+'"'+(multi?' data-order="'+esc(list.join(','))+'"':'')+'>'+opts.map(function(o){return '<button type="button" class="chip'+((multi?list.indexOf(o)>-1:cur===o)?' on':'')+'" data-v="'+o+'">'+esc(t(labelPrefix+o))+'</button>'}).join('')+'</div>'}
function profileForm(u,first){
  var d=Object.assign({sexe:'',objectif:'',niveau:''},u||{},draft);
  return '<div class="field"><label for="f_prenom">'+esc(t('prenom'))+'</label><input id="f_prenom" type="text" maxlength="40" autocomplete="given-name" value="'+esc(d.prenom)+'"></div>'
  +'<div class="row2"><div class="field"><label for="f_age">'+esc(t('age'))+'</label><input id="f_age" type="number" inputmode="numeric" min="14" max="100" value="'+esc(d.age)+'"></div>'
  +'<div class="field"><label>'+esc(t('sexe'))+'</label>'+chips('sexe',['h','f','x'],d.sexe,'sx_')+'</div></div>'
  +'<div class="row3 lab3"><div class="field"><label for="f_poids">'+esc(t('poids'))+'</label><input id="f_poids" type="number" inputmode="decimal" step="0.1" value="'+esc(d.poids)+'"></div>'
  +'<div class="field"><label for="f_taille">'+esc(t('taille'))+'</label><input id="f_taille" type="number" inputmode="decimal" step="1" value="'+esc(d.taille)+'"></div>'
  +'<div class="field"><label for="f_bf">'+esc(t('pf_bf'))+'</label><input id="f_bf" type="number" inputmode="decimal" step="0.1" min="3" max="60" value="'+esc(d.bf!==undefined?d.bf:(window.HC_NUTRI&&window.HC_NUTRI.lastBF&&window.HC_NUTRI.lastBF()!=null?window.HC_NUTRI.lastBF():''))+'"></div></div><p class="muted small" style="margin:-6px 0 14px">'+esc(t('pf_bf_d'))+'</p>'
  +'<div class="field"><label>'+esc(t('objectif'))+' <span class="muted small">'+esc(t('ob_hint'))+'</span></label>'+chips('objectif',['force','muscle','perte','course','forme'],d.objectif,'o_')+'</div>'
  +'<div class="field"><label>'+esc(t('niveau'))+'</label>'+chips('niveau',['debutant','intermediaire','avance'],d.niveau,'n_')+'</div>'
  +'<label class="consent" id="parentBox" hidden><input type="checkbox" id="f_parent"'+(d.parent_ok?' checked':'')+'><span>'+esc(t('parent'))+'</span></label>'
  +'<button class="btn" id="save" type="button">'+esc(t('save'))+'</button><div class="err" id="err"></div>';
}
function bindProfile(){
  var sel={};
  var inputs=['f_prenom','f_age','f_poids','f_taille','f_bf'].map(function(id){return document.getElementById(id)});
  ['sexe','objectif','niveau'].forEach(function(n){var el=document.querySelector('[data-ch="'+n+'"]');var on=el.querySelector('.on');sel[n]=n==='objectif'?(el.dataset.order||''):(on?on.dataset.v:'');el.onclick=function(e){var b=e.target.closest('.chip');if(!b)return;
    if(n==='objectif'){var l=(el.dataset.order||'').split(',').filter(Boolean),i=l.indexOf(b.dataset.v);if(i>-1){l.splice(i,1);b.classList.remove('on')}else if(l.length>=3){toast(t('ob_max'));return}else{l.push(b.dataset.v);b.classList.add('on')}el.dataset.order=l.join(',');sel[n]=l.join(',');return}
    [].forEach.call(el.children,function(c){c.classList.remove('on')});if(sel[n]===b.dataset.v){sel[n]=''}else{b.classList.add('on');sel[n]=b.dataset.v}}});
  function ageCheck(){var a=parseInt(document.getElementById('f_age').value,10);document.getElementById('parentBox').hidden=!(a>=14&&a<18)}
  document.getElementById('f_age').oninput=ageCheck;ageCheck();
  document.getElementById('save').onclick=function(){
    var er=document.getElementById('err');er.className='err';er.textContent='';
    var prenom=inputs[0].value.trim(),age=parseInt(inputs[1].value,10),poids=parseFloat(String(inputs[2].value).replace(',','.')),taille=parseFloat(String(inputs[3].value).replace(',','.'));
    var parent=document.getElementById('f_parent').checked,bf=parseFloat(String(inputs[4].value).replace(',','.'));
    if(!prenom)return er.textContent=t('err_prenom');
    if(!(age>=14&&age<=100))return er.textContent=t('err_age');
    if(age<18&&!parent)return er.textContent=t('err_parent');
    if(!(poids>=30&&poids<=300))return er.textContent=t('err_poids');
    if(!(taille>=120&&taille<=230))return er.textContent=t('err_taille');
    if(inputs[4].value!==''&&!(bf>=3&&bf<=60))return er.textContent=t('bf_err');
    var b=document.getElementById('save');b.disabled=true;
    api('app/profile',{prenom:prenom,age:age,sexe:sel.sexe,poids:poids,taille:taille,objectif:sel.objectif,niveau:sel.niveau,lang:lang,parent_ok:parent}).then(function(d){user=d.user;draft={};var N=window.HC_NUTRI,prev=N&&N.lastBF?N.lastBF():null;return (bf>=3&&bf<=60&&bf!==prev?api('app/nutri-add',{kind:'bodyfat',value:bf,day:window.HC_TRAIN.u.today()}).then(function(){if(N)N.reset()}):Promise.resolve())}).then(function(){closeEdit();toast(t('saved'));start()})
      .catch(function(e){b.disabled=false;er.textContent=(e instanceof TypeError)?t('net_err'):e.message});
  };
}
function onboarding(){
  root.innerHTML='<main class="screen">'+brand()+'<div class="eyebrow" style="margin-top:26px">1 / 1</div><h1>'+esc(t('on_title'))+'</h1><p>'+esc(t('on_text'))+'</p>'+profileForm(user,true)+'<p class="muted small" style="margin-top:14px">'+esc(t('legal'))+'</p>'+langBar()+'</main>';
  bindProfile();bindLang(onboarding);
}
function bindLang(redraw){[].forEach.call(root.querySelectorAll('[data-lang]'),function(b){b.onclick=function(){
  var keep=readDraft();setLang(b.dataset.lang);draft=keep;redraw()}})}
function readDraft(){var g=function(id){var e=document.getElementById(id);return e?e.value:undefined};var o={};var p=g('f_prenom');if(p!==undefined){o.prenom=p;o.age=g('f_age');o.poids=g('f_poids');o.taille=g('f_taille');o.bf=g('f_bf');['sexe','objectif','niveau'].forEach(function(n){var el=root.querySelector('[data-ch="'+n+'"] .on');o[n]=n==='objectif'?(root.querySelector('[data-ch="objectif"]').dataset.order||''):(el?el.dataset.v:'')});var pc=document.getElementById('f_parent');o.parent_ok=pc?pc.checked:false}return o}

window.HC_APP={t:t,esc:esc,api:api,toast:toast,brand:brand,lang:function(){return lang},user:function(){return user},strava:function(){return strava},setStrava:function(o){Object.assign(strava,o)},reloadUser:function(){return api('app/me').then(function(d){if(d&&d.user)user=d.user}).catch(function(){})},refresh:function(){if(user&&user.complete)app()},go:function(tb){tab=tb;tool=null;window.scrollTo(0,0);app()}};
/* ---------- application ---------- */
var TABS=[['home','home','t_home'],['train','train','t_train'],['track','prog','t_track'],['comm','users','t_comm'],['prof','user','t_prof']];
var TRK=['evo','nutri','sleep'],lastTrk='evo';try{var _lt=localStorage.getItem('hc_trk');if(TRK.indexOf(_lt)>=0)lastTrk=_lt}catch(e){}
function onTab(x){return x==='track'?TRK.indexOf(tab)>=0:x==='prof'?(tab==='prof'||tab==='me'):tab===x}
function shell(inner){
  var sub=TRK.indexOf(tab)>=0?'<div class="subnav">'+[['evo','t_evo'],['nutri','t_nutri'],['sleep','t_sleep']].map(function(x){return '<button type="button" data-tab="'+x[0]+'" class="'+(tab===x[0]?'on':'')+'">'+esc(t(x[1]))+'</button>'}).join('')+'</div>':'';
  if(sub){var k=inner.indexOf('<div class="top">');if(k>=0){var dp=0,re=/<div\b|<\/div>/g,mm;re.lastIndex=k;while((mm=re.exec(inner))){dp+=mm[0]==='</div>'?-1:1;if(dp===0){var e=mm.index+6;inner=inner.slice(0,e)+sub+inner.slice(e);sub='';break}}}}
  return '<main class="screen">'+sub+inner+'</main><nav class="nav"><div class="nav-in">'+TABS.map(function(x){return '<button type="button" data-tab="'+x[0]+'" class="'+(onTab(x[0])?'on':'')+'"'+(onTab(x[0])?' aria-current="page"':'')+'>'+window.HC_UI.icon(x[1],22)+esc(t(x[2]))+'</button>'}).join('')+'</div></nav>';
}
function viewHome(){
  var ini=(user.prenom||'?').trim().charAt(0).toUpperCase(),H=window.HC_TRAIN,tb=H.homeBlocks(),G=window.HC_GUIDE;
  var order=G?G.order():['today','stats','recent','nutrition','tools','records'];
  var toolsB='<div class="sechead"><h2>'+esc(t('t_tools'))+'</h2></div><div class="sec" data-go="tools" style="--c:#ffb43a"><div class="ic-b">'+window.HC_UI.icon('tools',22)+'</div><div><h3>'+esc(t('s_tools'))+'</h3><p>'+esc(t('s_tools_d'))+'</p></div><span class="chev">'+window.HC_UI.icon('right',18)+'</span></div>';
  var progB='<div class="sechead"><h2>'+esc(t('pg_title'))+'</h2></div><div class="sec" data-go="train" data-plan="1" style="--c:#42b8ff"><div class="ic-b">'+window.HC_UI.icon('prog',22)+'</div><div><h3>'+esc(t('pg_title'))+'</h3><p>'+esc(t('pg_intro'))+'</p></div><span class="chev">'+window.HC_UI.icon('right',18)+'</span></div>';
  var B={today:tb.today||'',stats:tb.stats||'',recent:tb.recent||'',nutrition:window.HC_NUTRI?window.HC_NUTRI.home():'',tools:toolsB,records:window.HC_RECORDS?window.HC_RECORDS.home():'',cycle:window.HC_CYCLE?window.HC_CYCLE.home():'',program:progB};
  return '<div class="top">'+brand()+'</div>'
   +'<h1 style="margin-bottom:6px">'+esc(t('hello'))+' '+esc(user.prenom)+'</h1><p class="muted" style="margin-bottom:14px">'+esc(t('home_text'))+'</p>'
   +order.map(function(k){return B[k]||''}).join('')
   +'<button class="btn alt sm" type="button" data-m="home" style="margin:18px 0 0">'+esc(t('hm_btn'))+'</button>';
}
var BADGES=[['b_first',function(x){return x.sessions>=1}],['b_10',function(x){return x.sessions>=10}],['b_25',function(x){return x.sessions>=25}],['b_50',function(x){return x.sessions>=50}],['b_km50',function(x){return x.km>=50}],['b_km100',function(x){return x.km>=100}],['b_streak4',function(x){return x.streak>=4}],['b_pr',function(x){return x.prs>=1}],['b_vol10',function(x){return x.vol>=10000}],['b_long10',function(x){return x.longest>=10}],['b_d3',function(x){return x.sd>=3}],['b_d7',function(x){return x.sd>=7}],['b_d14',function(x){return x.sd>=14}],['b_d30',function(x){return x.sd>=30}],['b_d60',function(x){return x.sd>=60}],['b_d100',function(x){return x.sd>=100}]];
function mrow(act,icon,c,title,sub,right){return '<div class="sec" data-m="'+act+'" style="--c:'+c+'"><div class="ic-b">'+window.HC_UI.icon(icon,22)+'</div><div><h3>'+esc(title)+'</h3><p>'+esc(sub)+'</p></div>'+(right||'<span class="chev">'+window.HC_UI.icon('right',18)+'</span>')+'</div>'}
function viewMe(){
  var isIos=/iphone|ipad|ipod/i.test(navigator.userAgent),standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  var st=window.HC_TRAIN.statsFor();st.sd=Math.max(bestD,streakD);var ini=(user.prenom||'?').trim().charAt(0).toUpperCase(),nf=window.HC_TRAIN.u.nf;
  var pills=String(user.objectif||'').split(',').filter(Boolean).map(function(o){return t('o_'+o)}).concat([user.niveau?t('n_'+user.niveau):'']).filter(Boolean).map(function(x){return '<span class="pill">'+esc(x)+'</span>'}).join('');
  var inst=standalone?'':'<div class="help" style="margin-top:12px"><p style="margin:0">'+esc(isIos?t('p_ios'):t('p_android'))+'</p>'+(deferred?'<button class="btn sm" id="inst" type="button" style="margin-top:10px">'+esc(t('p_install_btn'))+'</button>':'')+'</div>';
  function stat(v,l){return '<div class="card" style="margin:0;text-align:center;padding:14px 8px"><div class="big" style="font-size:30px">'+v+'</div><div class="muted small">'+esc(l)+'</div></div>'}
  return '<div class="top">'+brand()+'</div>'
   +'<div class="pfhero"><div class="av">'+esc(ini)+'</div><div style="min-width:0"><h1>'+esc(user.prenom)+'</h1><div class="chips">'+pills+'</div></div></div>'
   +'<div class="sechead"><h2>'+esc(t('pf_stats'))+'</h2></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:6px">'+stat(st.sessions,t('pf_sessions'))+stat(nf(st.km,0),t('pf_km'))+stat(nf(st.vol/1000,1),t('pf_vol'))+stat(st.streak,t('pf_streak'))+stat(streakD,t('pf_streakd'))+stat(Math.max(bestD,streakD),t('pf_bestd'))+'</div>'
   +(window.HC_SPORT?window.HC_SPORT.played():'')+'<div class="sechead"><h2>'+esc(t('pf_badges'))+'</h2></div><div class="card"><div class="badges">'+BADGES.map(function(b){var on=b[1](st);return '<div class="badge'+(on?' on':'')+'"><span class="bi">'+window.HC_UI.icon(on?'trophy':'flame',24)+'</span>'+esc(t(b[0]))+'</div>'}).join('')+'</div></div>'
   +'<div class="menu"><div class="sechead"><h2>'+esc(t('pf_app'))+'</h2></div>'
   +mrow('edit','user','#35ff84',t('pf_edit'),t('pf_edit_d'))
   +mrow('conn','run','#fc4c02',t('pf_conn'),strava.connected?t('im_connected'):t('pf_conn_d'))
   +mrow('share','heart','#ff5a66',t('pf_share'),user.share===false?t('pf_share_off'):t('pf_share_on'),'<span class="sw'+(user.share===false?'':' on')+'" role="switch" aria-checked="'+(user.share===false?'false':'true')+'"><i></i>'+esc(t(user.share===false?'sh_off':'sh_on'))+'</span>')+mrow('remind','timer','#ffb43a',t('pf_remind'),t('pf_remind_d'))+mrow('remind','flame','#ff7a3a',t('mv_row'),t('mv_row_d'))+mrow('home','home','#35ff84',t('hm_title'),t('hm_row_d'))+(user.sexe==='f'?mrow('cycle','heart','#ff5a66',t('cy_title'),t('cy_row_d')):'')+mrow('install','plus','#42b8ff',t('ins_row'),t('ins_row_d'))+mrow('guide','tools','#ffb43a',t('gd_title'),t('gd_row_d'))+'</div>'
   +'<div class="sechead"><h2>'+esc(t('lang'))+'</h2></div>'+langBar().replace('class="langs"','class="langs" style="justify-content:flex-start;margin-top:0"')+inst
   +'<div class="sechead"><h2>'+esc(t('pf_help'))+'</h2></div><div class="chips"><a class="chip" href="'+WA+'" target="_blank" rel="noopener">'+esc(t('wa'))+'</a><a class="chip" href="'+IG+'" target="_blank" rel="noopener">'+esc(t('insta'))+'</a></div>'
   +'<button class="btn alt" id="out" type="button" style="margin-top:26px">'+esc(t('logout'))+'</button><p class="muted small" style="margin-top:16px">'+esc(t('legal'))+'</p>';
}
var edit=null;
function closeEdit(){if(edit){edit.close();edit=null}}
function openEdit(){
  if(edit)return;edit=window.HC_TRAIN.u.openSheet(true,'pe');edit.sh.classList.add('pad');
  edit.sh.innerHTML='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('pf_edit'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+window.HC_UI.icon('x')+'</button></div>'+profileForm(user,false);
  edit.sh.querySelector('[data-x]').onclick=closeEdit;edit.bg.onclick=closeEdit;bindProfile();
}
function app(){
  var X=(tab==='tools'&&tool&&window.HC_TOOLS)?window.HC_TOOLS.open(tool):null;
  var inner=tab==='home'?viewHome():tab==='train'?window.HC_TRAIN.list():tab==='nutri'?window.HC_NUTRI.view():tab==='evo'?window.HC_EVO.view():tab==='sleep'?window.HC_EVO.sleepView():tab==='comm'?window.HC_COMM.view():tab==='prof'?window.HC_COMM.viewProf():tab==='tools'?(X?X.html:window.HC_TOOLS.menu()):viewMe();
  var y=window.scrollY;
  root.innerHTML=shell(inner);
  [].forEach.call(root.querySelectorAll('[data-tab]'),function(b){b.onclick=function(){var nt=b.dataset.tab;if(nt==='track')nt=TRK.indexOf(tab)>=0?tab:lastTrk;if(TRK.indexOf(nt)>=0){lastTrk=nt;try{localStorage.setItem('hc_trk',nt)}catch(e){}}if(tab!==nt){tab=nt;tool=null;window.scrollTo(0,0);if(nt==='comm'&&window.HC_COMM)window.HC_COMM.open();if(nt==='prof'&&window.HC_COMM)window.HC_COMM.openProf()}else if(tab==='tools'&&tool){tool=null}app()}});
  if(tab==='tools'){
    if(X){X.bind();var bk=document.getElementById('toolback');if(bk)bk.onclick=function(){tool=null;window.scrollTo(0,0);app()}}
    else [].forEach.call(root.querySelectorAll('[data-tool]'),function(b){b.onclick=function(){tool=b.dataset.tool;window.scrollTo(0,0);app()}});
  }
  [].forEach.call(root.querySelectorAll('[data-go]'),function(b){b.onclick=function(){tab=b.dataset.go;if(tab==='prof'&&window.HC_COMM)window.HC_COMM.openProf();tool=b.dataset.toolGo||null;window.scrollTo(0,0);app()}});
  if(tab==='home'||tab==='train')window.HC_TRAIN.bind(root);
  if(tab==='home'){
    var hm=root.querySelector('[data-m="home"]');if(hm)hm.onclick=function(){window.HC_GUIDE.openHome()};
    if(window.HC_CYCLE)window.HC_CYCLE.bind(root);if(window.HC_RECORDS&&window.HC_RECORDS.bindHome)window.HC_RECORDS.bindHome(root);
    var pl=root.querySelector('[data-plan]');if(pl)pl.onclick=function(){tab='train';tool=null;window.HC_TRAIN.showPlan&&window.HC_TRAIN.showPlan();window.scrollTo(0,0);app()};
  }
  if(tab==='train'&&window.HC_PROG)window.HC_PROG.bind(root);
  if(tab==='comm'||tab==='prof')window.HC_COMM.bind(root);
  if(tab==='nutri')window.HC_NUTRI.bind(root);
  if(tab==='evo'||tab==='sleep')window.HC_EVO.bind(root);
  if(tab==='me'){
    [].forEach.call(root.querySelectorAll('[data-m]'),function(b){b.onclick=function(){var m=b.dataset.m;if(m==='edit')openEdit();else if(m==='conn')window.HC_TRAIN.openImport();else if(m==='remind')window.HC_REMIND.open();else if(m==='share'){var nv=user.share===false;api('app/share',{share:nv}).then(function(){user.share=nv;toast(t(nv?'pf_share_on':'pf_share_off'));app()}).catch(function(){toast(t('net_err'))})}else if(m==='plan'){tab='tools';tool='plan';window.scrollTo(0,0);app()}else if(m==='home')window.HC_GUIDE.openHome();else if(m==='cycle')window.HC_CYCLE.open();else if(m==='guide')window.HC_GUIDE.openGuide();else if(m==='install')window.HC_INSTALL.open()}});
    [].forEach.call(root.querySelectorAll('[data-lang]'),function(b){b.onclick=function(){setLang(b.dataset.lang);api('app/profile',Object.assign({},user,{lang:b.dataset.lang,parent_ok:user.parent_ok})).catch(function(){});app()}});
    var o=document.getElementById('out');if(o)o.onclick=function(){api('app/logout',{}).catch(function(){}).then(function(){try{localStorage.removeItem('hc_q');if(window.caches)caches.delete('hybride-api-v1')}catch(e){}qBanner();user=null;draft={};tab='home';window.HC_TRAIN.reset();window.HC_NUTRI.reset();if(window.HC_COMM)window.HC_COMM.reset();['HC_RECORDS','HC_PROG','HC_CYCLE'].forEach(function(k){if(window[k]&&window[k].reset)window[k].reset()});start()})};
    var i=document.getElementById('inst');if(i)i.onclick=function(){deferred.prompt();deferred=null;i.hidden=true};
  }
  if(y&&tab!=='tools')window.scrollTo(0,y);
}
function stravaBack(){
  var m=/[?&]strava=([a-z]+)/.exec(location.search);if(!m)return;
  var k={ok:'st_ok2',denied:'st_denied',scope:'st_scope',err:'st_err',off:'st_off'}[m[1]];
  try{history.replaceState(null,'','/app/')}catch(e){}
  if(k)setTimeout(function(){toast(t(k))},400);
}
var access=null;
function expBanner(){var o=document.getElementById('axb');if(o)o.remove();if(!access||access.days_left>7||access.days_left<0)return;var b=document.createElement('div');b.id='axb';b.style.cssText='position:fixed;left:8px;right:8px;top:8px;z-index:60;background:#f5c542;color:#1a1a1a;padding:10px 14px;border-radius:10px;font-size:14px;display:flex;gap:10px;align-items:center;justify-content:space-between';b.innerHTML='<span></span><button type="button" style="background:none;border:0;font-size:18px;cursor:pointer">×</button>';b.firstChild.textContent=t('ax_warn').replace('{n}',access.days_left);b.lastChild.onclick=function(){b.remove()};document.body.appendChild(b)}
function start(){
  expBanner();
  document.documentElement.lang=lang;
  if(!user)return gate();
  if(!user.complete)return onboarding();
  app();stravaBack();
  if(!window.HC_TRAIN.ready())window.HC_TRAIN.load().then(function(){if(user&&user.complete){app();autoStrava()}});
  if(!window.HC_NUTRI.ready())window.HC_NUTRI.load().then(function(){if(user&&user.complete)app()});
  [window.HC_RECORDS,window.HC_CYCLE].forEach(function(M){if(M&&M.ready&&!M.ready()&&M.load)M.load().then(function(){if(user&&user.complete&&tab==='home')app()})});
  if(window.HC_PROG&&window.HC_PROG.load&&!window.HC_PROG.ready())window.HC_PROG.load();
  if(window.HC_GUIDE)setTimeout(window.HC_GUIDE.maybeTour,700);
  autoStrava();
}
var autoT=null;
function autoStrava(){
  if(!autoT){autoT=setInterval(function(){if(!document.hidden)autoStrava()},600000);document.addEventListener('visibilitychange',function(){if(!document.hidden)autoStrava()})}
  if(user&&user.complete&&window.HC_TRAIN&&window.HC_TRAIN.autoSync)window.HC_TRAIN.autoSync();
}
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferred=e});
if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js',{scope:'/app/'}).catch(function(){})})}
setTimeout(qflush,1500);qBanner();
api('app/me').then(function(d){user=d.user;strava=d.strava||strava;access=d.access||null;streakD=d.streak_days||0;bestD=d.best_streak||0;if(user&&user.lang&&!localStorage.getItem('hc_app_lang')&&LANGS.indexOf(user.lang)>=0)setLang(user.lang);start()}).catch(function(){user=null;gate()});
})();

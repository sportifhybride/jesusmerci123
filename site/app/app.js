(function(){
'use strict';
var root=document.getElementById('root');
var LANGS=['fr','en','es'];
var lang=(function(){try{var l=localStorage.getItem('hc_app_lang');if(LANGS.indexOf(l)>=0)return l}catch(e){}var n=(navigator.language||'fr').slice(0,2);return LANGS.indexOf(n)>=0?n:'fr'})();
var strava={ready:false,connected:false},user=null,tab='home',draft={},deferred=null,tool=null;
var WA='https://wa.me/33767927163',IG='https://www.instagram.com/sportifhybride';
function t(k){var d=window.HC_T[lang]||window.HC_T.fr;return d[k]!==undefined?d[k]:(window.HC_T.fr[k]||k)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function setLang(l){lang=l;try{localStorage.setItem('hc_app_lang',l)}catch(e){}document.documentElement.lang=l}
function api(path,body){
  var o=body===undefined?{credentials:'same-origin'}:{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(body)};
  return fetch('/api/'+path,o).then(function(r){return r.json().catch(function(){return{error:'?'}}).then(function(d){if(!r.ok)throw new Error(d.error||'?');return d})});
}
function toast(m){var d=document.createElement('div');d.className='toast';d.textContent=m;document.body.appendChild(d);setTimeout(function(){d.remove()},2200)}
function langBar(){return '<div class="langs">'+LANGS.map(function(l){return '<button type="button" class="chip'+(l===lang?' on':'')+'" data-lang="'+l+'">'+l.toUpperCase()+'</button>'}).join('')+'</div>'}
function brand(){return '<div class="brand"><img src="../assets/logo.webp" alt="" style="filter:invert(1)"><div>SPORTIF HYBRIDE<small>COACHING</small></div></div>'}

/* ---------- écran code ---------- */
function gate(){
  root.innerHTML='<main class="screen gate">'+brand()+'<div class="eyebrow" style="margin-top:34px">'+esc(t('gate_eyebrow'))+'</div><h1>'+esc(t('gate_title'))+'</h1><p>'+esc(t('gate_text'))+'</p>'
  +'<div class="field"><label for="code">'+esc(t('code_label'))+'</label><div class="codebox"><span>APP-</span><input id="code" class="code-in" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" placeholder="'+esc(t('code_ph'))+'"></div></div>'
  +'<button class="btn" id="go" type="button">'+esc(t('enter'))+'</button><div class="err" id="err"></div>'
  +'<p class="muted small" style="margin-top:18px">'+esc(t('no_code'))+' <a href="'+WA+'" style="color:var(--green)" target="_blank" rel="noopener">WhatsApp</a></p>'+langBar()+'</main>';
  var inp=document.getElementById('code');
  inp.oninput=function(){var r=inp.value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(r.length>8&&r.indexOf('APP')===0)r=r.slice(3);r=r.slice(0,8);inp.value=r.slice(0,4)+(r.length>4?'-'+r.slice(4):'')};
  inp.onkeydown=function(e){if(e.key==='Enter')go()};
  document.getElementById('go').onclick=go;
  function go(){
    var b=document.getElementById('go'),er=document.getElementById('err');er.textContent='';b.disabled=true;
    api('app/login',{code:'APP-'+inp.value,lang:lang}).then(function(d){user=d.user;if(user.lang&&LANGS.indexOf(user.lang)>=0&&!localStorage.getItem('hc_app_lang'))setLang(user.lang);return api('app/me').then(function(m){strava=m.strava||strava}).catch(function(){})}).then(function(){start()})
      .catch(function(e){b.disabled=false;er.textContent=(e instanceof TypeError)?t('net_err'):(/invalide|desactiv/i.test(e.message)?t('code_bad'):e.message)});
  }
}

/* ---------- profil (création + édition) ---------- */
function chips(name,opts,cur,labelPrefix){return '<div class="chips" data-ch="'+name+'">'+opts.map(function(o){return '<button type="button" class="chip'+(cur===o?' on':'')+'" data-v="'+o+'">'+esc(t(labelPrefix+o))+'</button>'}).join('')+'</div>'}
function profileForm(u,first){
  var d=Object.assign({sexe:'',objectif:'',niveau:''},u||{},draft);
  return '<div class="field"><label for="f_prenom">'+esc(t('prenom'))+'</label><input id="f_prenom" type="text" maxlength="40" autocomplete="given-name" value="'+esc(d.prenom)+'"></div>'
  +'<div class="row2"><div class="field"><label for="f_age">'+esc(t('age'))+'</label><input id="f_age" type="number" inputmode="numeric" min="14" max="100" value="'+esc(d.age)+'"></div>'
  +'<div class="field"><label>'+esc(t('sexe'))+'</label>'+chips('sexe',['h','f','x'],d.sexe,'')+'</div></div>'
  +'<div class="row2"><div class="field"><label for="f_poids">'+esc(t('poids'))+'</label><input id="f_poids" type="number" inputmode="decimal" step="0.1" value="'+esc(d.poids)+'"></div>'
  +'<div class="field"><label for="f_taille">'+esc(t('taille'))+'</label><input id="f_taille" type="number" inputmode="decimal" step="1" value="'+esc(d.taille)+'"></div></div>'
  +'<div class="field"><label>'+esc(t('objectif'))+'</label>'+chips('objectif',['force','muscle','perte','course','forme'],d.objectif,'o_')+'</div>'
  +'<div class="field"><label>'+esc(t('niveau'))+'</label>'+chips('niveau',['debutant','intermediaire','avance'],d.niveau,'n_')+'</div>'
  +'<label class="consent" id="parentBox" hidden><input type="checkbox" id="f_parent"'+(d.parent_ok?' checked':'')+'><span>'+esc(t('parent'))+'</span></label>'
  +'<button class="btn" id="save" type="button">'+esc(t('save'))+'</button><div class="err" id="err"></div>';
}
function bindProfile(){
  var sel={};
  var inputs=['f_prenom','f_age','f_poids','f_taille'].map(function(id){return document.getElementById(id)});
  ['sexe','objectif','niveau'].forEach(function(n){var el=root.querySelector('[data-ch="'+n+'"]');var on=el.querySelector('.on');sel[n]=on?on.dataset.v:'';el.onclick=function(e){var b=e.target.closest('.chip');if(!b)return;[].forEach.call(el.children,function(c){c.classList.remove('on')});if(sel[n]===b.dataset.v){sel[n]=''}else{b.classList.add('on');sel[n]=b.dataset.v}}});
  function ageCheck(){var a=parseInt(document.getElementById('f_age').value,10);document.getElementById('parentBox').hidden=!(a>=14&&a<18)}
  document.getElementById('f_age').oninput=ageCheck;ageCheck();
  document.getElementById('save').onclick=function(){
    var er=document.getElementById('err');er.className='err';er.textContent='';
    var prenom=inputs[0].value.trim(),age=parseInt(inputs[1].value,10),poids=parseFloat(String(inputs[2].value).replace(',','.')),taille=parseFloat(String(inputs[3].value).replace(',','.'));
    var parent=document.getElementById('f_parent').checked;
    if(!prenom)return er.textContent=t('err_prenom');
    if(!(age>=14&&age<=100))return er.textContent=t('err_age');
    if(age<18&&!parent)return er.textContent=t('err_parent');
    if(!(poids>=30&&poids<=300))return er.textContent=t('err_poids');
    if(!(taille>=120&&taille<=230))return er.textContent=t('err_taille');
    var b=document.getElementById('save');b.disabled=true;
    api('app/profile',{prenom:prenom,age:age,sexe:sel.sexe,poids:poids,taille:taille,objectif:sel.objectif,niveau:sel.niveau,lang:lang,parent_ok:parent}).then(function(d){user=d.user;draft={};toast(t('saved'));start()})
      .catch(function(e){b.disabled=false;er.textContent=(e instanceof TypeError)?t('net_err'):e.message});
  };
}
function onboarding(){
  root.innerHTML='<main class="screen">'+brand()+'<div class="eyebrow" style="margin-top:26px">1 / 1</div><h1>'+esc(t('on_title'))+'</h1><p>'+esc(t('on_text'))+'</p>'+profileForm(user,true)+'<p class="muted small" style="margin-top:14px">'+esc(t('legal'))+'</p>'+langBar()+'</main>';
  bindProfile();bindLang(onboarding);
}
function bindLang(redraw){[].forEach.call(root.querySelectorAll('[data-lang]'),function(b){b.onclick=function(){
  var keep=readDraft();setLang(b.dataset.lang);draft=keep;redraw()}})}
function readDraft(){var g=function(id){var e=document.getElementById(id);return e?e.value:undefined};var o={};var p=g('f_prenom');if(p!==undefined){o.prenom=p;o.age=g('f_age');o.poids=g('f_poids');o.taille=g('f_taille');['sexe','objectif','niveau'].forEach(function(n){var el=root.querySelector('[data-ch="'+n+'"] .on');o[n]=el?el.dataset.v:''});var pc=document.getElementById('f_parent');o.parent_ok=pc?pc.checked:false}return o}

window.HC_APP={t:t,esc:esc,api:api,toast:toast,brand:brand,lang:function(){return lang},user:function(){return user},strava:function(){return strava},setStrava:function(o){Object.assign(strava,o)},refresh:function(){if(user&&user.complete)app()}};
/* ---------- application ---------- */
var TABS=[['home','home','t_home'],['train','train','t_train'],['prog','prog','t_prog'],['tools','tools','t_tools'],['me','user','t_me']];
function shell(inner){
  return '<main class="screen">'+inner+'</main><nav class="nav"><div class="nav-in">'+TABS.map(function(x){return '<button type="button" data-tab="'+x[0]+'" class="'+(tab===x[0]?'on':'')+'"'+(tab===x[0]?' aria-current="page"':'')+'>'+window.HC_UI.icon(x[1],22)+esc(t(x[2]))+'</button>'}).join('')+'</div></nav>';
}
function viewHome(){
  var ini=(user.prenom||'?').trim().charAt(0).toUpperCase();
  return '<div class="top">'+brand()+'<div class="avatar" data-go="me" style="cursor:pointer">'+esc(ini)+'</div></div>'
   +'<h1 style="margin-bottom:6px">'+esc(t('hello'))+' '+esc(user.prenom)+'</h1><p class="muted" style="margin-bottom:14px">'+esc(t('home_text'))+'</p>'
   +window.HC_TRAIN.home()
   +'<div class="sechead"><h2>'+esc(t('t_tools'))+'</h2></div><div class="sec" data-go="tools" style="--c:#ffb43a"><div class="ic-b">'+window.HC_UI.icon('tools',22)+'</div><div><h3>'+esc(t('s_tools'))+'</h3><p>'+esc(t('s_tools_d'))+'</p></div><span class="chev">'+window.HC_UI.icon('right',18)+'</span></div>';
}
function viewMe(){
  var isIos=/iphone|ipad|ipod/i.test(navigator.userAgent),standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  var inst=standalone?'':'<h2>'+esc(t('p_install'))+'</h2><div class="help"><p style="margin:0">'+esc(isIos?t('p_ios'):t('p_android'))+'</p>'+(deferred?'<button class="btn sm" id="inst" type="button" style="margin-top:10px">'+esc(t('p_install_btn'))+'</button>':'')+'</div>';
  return '<div class="top">'+brand()+'</div><h1>'+esc(t('p_title'))+'</h1>'+profileForm(user,false)
   +'<h2>'+esc(t('im_title'))+'</h2><div class="sec" data-imp="1" style="--c:#35ff84"><div class="ic-b">'+window.HC_UI.icon('run',22)+'</div><div><h3>'+esc(t('im_strava'))+' · GPX · TCX</h3><p>'+esc(strava.connected?t('im_connected'):t('im_strava_d'))+'</p></div><span class="chev">'+window.HC_UI.icon('right',18)+'</span></div>'
   +'<h2>'+esc(t('lang'))+'</h2>'+langBar().replace('class="langs"','class="langs" style="justify-content:flex-start;margin-top:0"')+inst
   +'<h2>'+esc(t('contact'))+'</h2><div class="chips"><a class="chip" href="'+WA+'" target="_blank" rel="noopener">'+esc(t('wa'))+'</a><a class="chip" href="'+IG+'" target="_blank" rel="noopener">'+esc(t('insta'))+'</a></div>'
   +'<button class="btn alt" id="out" type="button" style="margin-top:26px">'+esc(t('logout'))+'</button><p class="muted small" style="margin-top:16px">'+esc(t('legal'))+'</p>';
}
function app(){
  var X=(tab==='tools'&&tool&&window.HC_TOOLS)?window.HC_TOOLS.open(tool):null;
  var inner=tab==='home'?viewHome():tab==='train'?window.HC_TRAIN.list():tab==='prog'?window.HC_TRAIN.progress():tab==='tools'?(X?X.html:window.HC_TOOLS.menu()):viewMe();
  var y=window.scrollY;
  root.innerHTML=shell(inner);
  [].forEach.call(root.querySelectorAll('[data-tab]'),function(b){b.onclick=function(){if(tab!==b.dataset.tab){tab=b.dataset.tab;tool=null;window.scrollTo(0,0)}else if(tab==='tools'&&tool){tool=null}app()}});
  if(tab==='tools'){
    if(X){X.bind();var bk=document.getElementById('toolback');if(bk)bk.onclick=function(){tool=null;window.scrollTo(0,0);app()}}
    else [].forEach.call(root.querySelectorAll('[data-tool]'),function(b){b.onclick=function(){tool=b.dataset.tool;window.scrollTo(0,0);app()}});
  }
  [].forEach.call(root.querySelectorAll('[data-go]'),function(b){b.onclick=function(){tab=b.dataset.go;tool=null;window.scrollTo(0,0);app()}});
  if(tab==='home'||tab==='train'||tab==='prog')window.HC_TRAIN.bind(root);
  if(tab==='me'){
    bindProfile();
    var im=root.querySelector('[data-imp]');if(im)im.onclick=function(){window.HC_TRAIN.openImport()};
    var keep=function(){var k=readDraft();return k};
    [].forEach.call(root.querySelectorAll('[data-lang]'),function(b){b.onclick=function(){draft=keep();setLang(b.dataset.lang);api('app/profile',Object.assign({},user,{lang:b.dataset.lang,parent_ok:user.parent_ok})).catch(function(){});app()}});
    var o=document.getElementById('out');if(o)o.onclick=function(){api('app/logout',{}).catch(function(){}).then(function(){user=null;draft={};tab='home';window.HC_TRAIN.reset();start()})};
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
function start(){
  document.documentElement.lang=lang;
  if(!user)return gate();
  if(!user.complete)return onboarding();
  app();stravaBack();
  if(!window.HC_TRAIN.ready())window.HC_TRAIN.load().then(function(){if(user&&user.complete)app()});
}
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferred=e});
if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js',{scope:'/app/'}).catch(function(){})})}
api('app/me').then(function(d){user=d.user;strava=d.strava||strava;if(user&&user.lang&&!localStorage.getItem('hc_app_lang')&&LANGS.indexOf(user.lang)>=0)setLang(user.lang);start()}).catch(function(){user=null;gate()});
})();

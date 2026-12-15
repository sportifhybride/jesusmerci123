/* Séances, statistiques et progression */
(function(){
'use strict';
var A=window.HC_APP,U=window.HC_UI,M=window.HC_MATH,t=A.t,esc=A.esc;
var W=[],loaded=false,failed=false,pgTab='force',pgEx='';
var GREEN='#35ff84',RED='#ff5a66',AMB='#ffb43a',SKY='#42b8ff';

/* ---------- utilitaires ---------- */
function pad(n){return n<10?'0'+n:''+n}
function ymd(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function pd(s){var p=s.split('-');return new Date(+p[0],+p[1]-1,+p[2])}
function midnight(d){return new Date(d.getFullYear(),d.getMonth(),d.getDate())}
function addDays(d,n){var x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()+n);return x}
function monday(d){var x=midnight(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return x}
function today(){return ymd(new Date())}
function nf(n,d){d=d||0;var s=(Math.round(n*Math.pow(10,d))/Math.pow(10,d)).toFixed(d);return A.lang()==='en'?s:s.replace('.',',')}
function pace(sec){if(!isFinite(sec)||sec<=0)return '–';var m=Math.floor(sec/60),s=Math.round(sec%60);if(s===60){m++;s=0}return m+':'+pad(s)}
function dlabel(day,long){try{return new Intl.DateTimeFormat(A.lang(),long?{weekday:'long',day:'numeric',month:'long'}:{weekday:'short',day:'numeric',month:'short'}).format(pd(day))}catch(e){return day}}
function shortd(d){return A.lang()==='en'?(d.getMonth()+1)+'/'+d.getDate():d.getDate()+'/'+(d.getMonth()+1)}
function key(n){return String(n).trim().toLowerCase()}
function $(id){return document.getElementById(id)}
function num(v){var n=parseFloat(String(v==null?'':v).replace(',','.'));return isFinite(n)?n:NaN}
var locks=0;function lock(n){locks=Math.max(0,locks+n);document.body.style.overflow=locks>0?'hidden':''}
function ic(n,s){return U.icon(n,s||20)}

/* ---------- données ---------- */
function load(){
  return A.api('app/workouts').then(function(d){W=d.workouts||[];loaded=true;failed=false}).catch(function(){loaded=true;failed=true});
}
function wLoad(w){return (w.duration_min||0)*(w.srpe||0)}
function setVol(s){return (s.kg||0)*(s.reps||0)}
function wVol(w){var v=0;if(w.kind==='strength'&&w.data&&w.data.exercises)w.data.exercises.forEach(function(e){e.sets.forEach(function(s){v+=setVol(s)})});return v}
function wSets(w){var n=0;if(w.kind==='strength'&&w.data&&w.data.exercises)w.data.exercises.forEach(function(e){n+=e.sets.length});return n}
function e1(kg,reps,rpe){if(!(kg>0)||!(reps>0)||reps>12)return 0;return M.oneRM(kg,reps,rpe).est}
function weekStarts(n){var m=monday(new Date()),a=[];for(var i=n-1;i>=0;i--)a.push(addDays(m,-7*i));return a}
function weekly(n,fn){
  var st=weekStarts(n);
  return st.map(function(s){var a=ymd(s),b=ymd(addDays(s,6)),v=0;W.forEach(function(w){if(w.day>=a&&w.day<=b)v+=fn(w)});return v});
}
function exStats(){
  /* par exercice : meilleur 1RM estimé, historique par jour, dernière performance */
  var map={};
  W.slice().sort(function(a,b){return a.day<b.day?-1:a.day>b.day?1:a.id-b.id}).forEach(function(w){
    if(w.kind!=='strength'||!w.data||!w.data.exercises)return;
    w.data.exercises.forEach(function(e){
      var k=key(e.name),o=map[k]||(map[k]={name:e.name,best:0,hist:[],last:null,n:0});
      var best=0;e.sets.forEach(function(s){var v=e1(s.kg,s.reps,s.rpe);if(v>best)best=v});
      o.name=e.name;o.n++;o.last={day:w.day,sets:e.sets};
      if(best>0){if(best>o.best)o.best=best;var h=o.hist[o.hist.length-1];if(h&&h.day===w.day){if(best>h.y)h.y=best}else o.hist.push({day:w.day,y:best})}
    });
  });
  return map;
}
function loadStatus(){
  var td=midnight(new Date()),m={};
  W.forEach(function(w){m[w.day]=(m[w.day]||0)+wLoad(w)});
  function sum(a,b){var s=0;for(var d=a;d<=b;d=addDays(d,1))s+=m[ymd(d)]||0;return s}
  var acute=sum(addDays(td,-6),td),chronic=sum(addDays(td,-27),td)/4;
  var recent=W.filter(function(w){return w.day>=ymd(addDays(td,-27))});
  var oldest=W.reduce(function(a,w){return !a||w.day<a?w.day:a},null);
  var enough=recent.length>=3&&oldest&&oldest<=ymd(addDays(td,-13))&&chronic>0;
  var ratio=enough?acute/chronic:null,st='none';
  if(enough)st=ratio<0.8?'low':ratio<=1.3?'ok':ratio<=1.5?'high':'risk';
  return {st:st,ratio:ratio,acute:acute,chronic:chronic,color:{none:GREEN,low:SKY,ok:GREEN,high:AMB,risk:RED}[st],pill:{none:'none',low:'low',ok:'',high:'warn',risk:'bad'}[st]};
}

/* ---------- feuilles ---------- */
function openSheet(full,id,z){
  var bg=document.createElement('div');bg.className='sheet-bg';var sh=document.createElement('div');sh.className='sheet'+(full?' full':'');sh.id=id;
  sh.setAttribute('role','dialog');sh.setAttribute('aria-modal','true');
  if(z){bg.style.zIndex=z;sh.style.zIndex=z+1}
  document.body.appendChild(bg);document.body.appendChild(sh);lock(1);
  return {bg:bg,sh:sh,close:function(){bg.remove();sh.remove();lock(-1)}};
}

/* ---------- minuteur de repos ---------- */
var rest={end:0,el:null,tm:null};
function stopRest(){clearInterval(rest.tm);rest.tm=null;if(rest.el){rest.el.remove();rest.el=null}}
function beep(){
  try{var C=window.AudioContext||window.webkitAudioContext,c=new C(),o=c.createOscillator(),g=c.createGain();o.frequency.value=880;g.gain.value=0.08;o.connect(g);g.connect(c.destination);o.start();setTimeout(function(){o.stop();c.close()},320)}catch(e){}
  try{if(navigator.vibrate)navigator.vibrate([220,110,220])}catch(e){}
}
function startRest(sec){
  stopRest();rest.end=Date.now()+sec*1000;
  var el=document.createElement('div');el.className='rest';
  el.innerHTML='<span class="small muted">'+esc(t('rest'))+'</span><b>0:00</b><button type="button" data-r="plus">'+esc(t('rest_plus'))+'</button><button type="button" data-r="skip">'+esc(t('rest_skip'))+'</button>';
  document.body.appendChild(el);rest.el=el;
  el.onclick=function(e){var b=e.target.closest('button');if(!b)return;if(b.dataset.r==='plus')rest.end+=30000;else stopRest()};
  function tick(){var left=Math.ceil((rest.end-Date.now())/1000);if(left<=0){beep();try{if(navigator.vibrate)navigator.vibrate([200,100,200])}catch(e){}stopRest();A.toast(t('rest_done'));return}if(rest.el)rest.el.querySelector('b').textContent=Math.floor(left/60)+':'+pad(left%60)}
  tick();if(rest.el)rest.tm=setInterval(tick,250);
}

/* ---------- journal de séance de musculation ---------- */
var S=null,sh=null;
function lastSets(name){var o=exStats()[key(name)];return o&&o.last?o.last.sets:null}
function newEx(name){
  var l=lastSets(name),sets=[];
  if(l&&l.length){l.slice(0,8).forEach(function(s){sets.push({kg:s.kg?String(s.kg):'',reps:s.reps?String(s.reps):'',done:false})})}
  else for(var i=0;i<3;i++)sets.push({kg:'',reps:'',done:false});
  return {name:name,sets:sets};
}
function fmtSets(sets){return sets.map(function(s){return (s.kg?nf(s.kg,s.kg%1?1:0):'0')+'×'+s.reps}).join(' · ')}
function estText(s){var v=e1(num(s.kg),num(s.reps),null);return v?'≈'+nf(v,0):''}
function lgHtml(){
  var h='<div class="grab"></div><div class="sh-head"><button class="iconbtn" type="button" data-a="close" aria-label="close">'+ic('x')+'</button><h2 style="flex:1;text-align:center">'+esc(t('lg_strength'))+'</h2><button class="btn sm" type="button" data-a="finish">'+esc(t('finish'))+'</button></div>';
  h+='<div class="lbl">'+esc(t('rest_auto'))+'</div><div class="chips" style="margin-bottom:16px">'+[60,90,120,180].map(function(s){return '<button type="button" class="chip'+(S.rest===s?' on':'')+'" data-a="rest" data-s="'+s+'" style="height:36px">'+s+' s</button>'}).join('')+'</div>';
  S.exs.forEach(function(e,i){
    var l=lastSets(e.name);
    h+='<div class="ex"><div class="ex-h"><div><b>'+esc(e.name)+'</b><div class="prev">'+esc(l&&l.length?t('last')+' : '+fmtSets(l):t('last_none'))+'</div></div><button class="iconbtn" type="button" data-a="rmex" data-e="'+i+'" style="width:36px;height:36px" aria-label="'+esc(t('rm_ex'))+'">'+ic('trash',16)+'</button></div>';
    h+='<div class="sets"><span class="h">#</span><span class="h">'+esc(t('kg'))+'</span><span class="h">'+esc(t('reps'))+'</span><span class="h">'+esc(t('est'))+'</span><span class="h"></span>';
    e.sets.forEach(function(s,j){
      h+='<span class="n">'+(j+1)+'</span><input type="number" inputmode="decimal" step="any" min="0" data-f="kg" data-e="'+i+'" data-s="'+j+'" value="'+esc(s.kg)+'" aria-label="'+esc(t('kg'))+'"><input type="number" inputmode="numeric" min="0" data-f="reps" data-e="'+i+'" data-s="'+j+'" value="'+esc(s.reps)+'" aria-label="'+esc(t('reps'))+'"><span class="est" id="est_'+i+'_'+j+'">'+esc(estText(s))+'</span><button type="button" class="ok'+(s.done?' on':'')+'" data-a="tick" data-e="'+i+'" data-s="'+j+'" aria-label="'+esc(t('done'))+'">'+ic('check',18)+'</button>';
    });
    h+='</div><div class="row2"><button class="btn alt sm" type="button" data-a="addset" data-e="'+i+'">+ '+esc(t('set'))+'</button>'+(e.sets.length>1?'<button class="btn alt sm" type="button" data-a="rmset" data-e="'+i+'" aria-label="'+esc(t('minus'))+'">−</button>':'')+'</div></div>';
  });
  h+='<button class="btn alt" type="button" data-a="addex">'+ic('plus',18)+esc(t('add_ex'))+'</button><div class="err" id="lgerr"></div>';
  return h;
}
function lgRender(){var st=sh.sh.scrollTop;sh.sh.innerHTML=lgHtml();sh.sh.scrollTop=st}
function openStrength(){
  if(sh)return;
  S={exs:[],rest:90,start:Date.now(),step:'log'};
  sh=openSheet(true,'lg');sh.sh.classList.add('pad');lgRender();
  sh.sh.onclick=lgClick;sh.sh.oninput=lgInput;
  sh.bg.onclick=function(){};
}
function openStrengthWith(list,opts){
  if(sh)return;opts=opts||{};
  S={exs:list.map(function(x){var e=newEx(x.name);while(e.sets.length<x.sets)e.sets.push({kg:'',reps:'',done:false});e.sets=e.sets.slice(0,Math.max(1,x.sets));if(x.reps)e.sets.forEach(function(st){if(!st.reps)st.reps=String(x.reps)});if(x.rest)e.rest=x.rest;return e}),rest:opts.rest||90,start:Date.now(),step:'log',title:opts.title||'',planHook:opts.onSaved||null};
  sh=openSheet(true,'lg');sh.sh.classList.add('pad');lgRender();
  sh.sh.onclick=lgClick;sh.sh.oninput=lgInput;
  sh.bg.onclick=function(){};
}
function closeLg(force){
  var any=S&&S.exs.some(function(e){return e.sets.some(function(s){return s.done||s.reps})});
  if(!force&&any&&S.step==='log'){var b=sh.sh.querySelector('[data-a="close"]');if(b&&!b.dataset.armed){b.dataset.armed='1';b.style.borderColor=RED;b.style.color=RED;A.toast(t('discard_q'));return}}
  stopRest();sh.close();sh=null;S=null;
}
function lgInput(e){
  var f=e.target.dataset.f;if(!f)return;
  var i=+e.target.dataset.e,j=+e.target.dataset.s,s=S.exs[i].sets[j];s[f]=e.target.value;
  var el=$('est_'+i+'_'+j);if(el)el.textContent=estText(s);
}
function lgClick(e){
  var b=e.target.closest('[data-a]');if(!b)return;var a=b.dataset.a,i=+b.dataset.e,j=+b.dataset.s;
  if(a==='close')return closeLg();
  if(a==='rest'){S.rest=+b.dataset.s;return lgRender()}
  if(a==='tick'){var s=S.exs[i].sets[j];if(!s.done&&!(num(s.reps)>0)){var r=sh.sh.querySelector('[data-f="reps"][data-e="'+i+'"][data-s="'+j+'"]');if(r)r.focus();return}s.done=!s.done;lgRender();if(s.done)startRest(S.exs[i].rest||S.rest);else stopRest();return}
  if(a==='addset'){var ss=S.exs[i].sets,l=ss[ss.length-1];ss.push({kg:l?l.kg:'',reps:l?l.reps:'',done:false});return lgRender()}
  if(a==='rmset'){S.exs[i].sets.pop();return lgRender()}
  if(a==='rmex'){S.exs.splice(i,1);return lgRender()}
  if(a==='addex')return pickEx();
  if(a==='finish')return lgFinish();
  if(a==='back'){S.step='log';return lgRender()}
  if(a==='eff'){S.effort=+b.dataset.v;return lgFinishRender()}
  if(a==='save')return lgSave();
}
function pickEx(){
  var p=openSheet(false,'px',70),names={},list=[];
  Object.keys(exStats()).forEach(function(k){var o=exStats()[k];names[k]=1;list.push({n:o.name,mine:1})});
  (window.HC_EXS[A.lang()]||window.HC_EXS.fr).forEach(function(n){if(!names[key(n)]){names[key(n)]=1;list.push({n:n})}});
  function draw(q){
    q=q||'';var ql=key(q),res=list.filter(function(x){return !ql||key(x.n).indexOf(ql)>=0}).slice(0,40),exact=list.some(function(x){return key(x.n)===ql});
    p.sh.querySelector('.pick').innerHTML=(ql&&!exact?'<button type="button" data-n="'+esc(q.trim())+'" style="border-color:var(--sig);color:var(--sig)"><span>'+esc(t('ex_new'))+' « '+esc(q.trim())+' »</span>'+ic('plus',18)+'</button>':'')+res.map(function(x){return '<button type="button" data-n="'+esc(x.n)+'"><span>'+esc(x.n)+'</span>'+(x.mine?'<span class="muted small">'+ic('check',16)+'</span>':'')+'</button>'}).join('');
  }
  p.sh.innerHTML='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('ex_pick'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div><input type="text" id="pxq" maxlength="40" placeholder="'+esc(t('ex_ph'))+'" autocomplete="off"><div class="pick"></div>';
  draw('');
  p.bg.onclick=p.close;
  p.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return p.close();
    var b=e.target.closest('[data-n]');if(!b)return;
    S.exs.push(newEx(b.dataset.n));p.close();lgRender();
    setTimeout(function(){var f=sh&&sh.sh.querySelector('[data-f="kg"][data-e="'+(S.exs.length-1)+'"]');if(f&&!f.value)f.focus()},60);
  };
  $('pxq').oninput=function(e){draw(e.target.value)};
  setTimeout(function(){var q=$('pxq');if(q)q.focus()},120);
}
function lgCollect(){
  var exs=[],anyDone=S.exs.some(function(e){return e.sets.some(function(s){return s.done})});
  S.exs.forEach(function(e){
    var sets=[];e.sets.forEach(function(s){var r=parseInt(s.reps,10),k=num(s.kg);if(r>0&&(!anyDone||s.done))sets.push({kg:isFinite(k)&&k>0?k:0,reps:r})});
    if(sets.length)exs.push({name:e.name,sets:sets});
  });
  return exs;
}
function lgFinish(){
  var exs=lgCollect();var er=$('lgerr');
  if(!exs.length){if(er)er.textContent=t('e_noex');return}
  S.step='fin';S.dur=S.dur||Math.max(1,Math.round((Date.now()-S.start)/60000));S.effort=S.effort||0;lgFinishRender();
}
function lgFinishRender(){
  var h='<div class="grab"></div><div class="sh-head"><button class="iconbtn" type="button" data-a="back" aria-label="back">'+ic('left')+'</button><h2 style="flex:1;text-align:center">'+esc(t('finish_t'))+'</h2><span style="width:42px"></span></div>';
  h+='<div class="field"><label for="fdur">'+esc(t('duration'))+'</label><input id="fdur" type="number" inputmode="numeric" min="1" max="600" value="'+(S.dur||'')+'"></div>';
  h+='<div class="lbl">'+esc(t('effort'))+'</div><div class="effort">'+[1,2,3,4,5,6,7,8,9,10].map(function(v){return '<button type="button" data-a="eff" data-v="'+v+'" class="'+(S.effort===v?'on':'')+'">'+v+'</button>'}).join('')+'</div>';
  h+='<div class="field"><label for="ftit">'+esc(t('title_ph'))+'</label><input id="ftit" type="text" maxlength="60" value="'+esc(S.title||'')+'"></div><div class="err" id="lgerr"></div><button class="btn" type="button" data-a="save">'+esc(t('save_w'))+'</button>';
  sh.sh.innerHTML=h;
  $('fdur').oninput=function(e){S.dur=e.target.value};$('ftit').oninput=function(e){S.title=e.target.value};
}
function prsFor(exs,excludeNothing){
  var prev=exStats(),out=[];
  exs.forEach(function(e){
    var best=0;e.sets.forEach(function(s){var v=e1(s.kg,s.reps,null);if(v>best)best=v});
    var o=prev[key(e.name)];
    if(o&&o.best>0&&best>o.best+0.05)out.push({name:e.name,v:best,was:o.best});
  });
  return out;
}
function lgSave(){
  var er=$('lgerr'),dur=Math.round(num($('fdur').value));er.textContent='';
  if(!(dur>=1&&dur<=600))return er.textContent=t('e_dur');
  if(!S.effort)return er.textContent=t('effort');
  var exs=lgCollect(),prs=prsFor(exs),btn=sh.sh.querySelector('[data-a="save"]');btn.disabled=true;
  var vol=0,sets=0;exs.forEach(function(e){e.sets.forEach(function(s){vol+=setVol(s);sets++})});
  A.api('app/workout',{kind:'strength',day:today(),title:(S.title||'').trim(),duration_min:dur,srpe:S.effort,data:{exercises:exs}}).then(function(){
    if(S.planHook){try{S.planHook(exs)}catch(e){}}
    stopRest();S.step='done';
    return load().then(function(){
      var h='<div class="grab"></div><div style="text-align:center;padding:14px 0 6px"><div class="empty" style="border:0;padding:0;margin:0"><div class="ib" style="background:rgba(53,255,132,.14)">'+ic('check',26)+'</div></div><h2 style="margin:6px 0 0">'+esc(t('sm_t'))+'</h2></div>';
      h+='<div class="sum"><div><b>'+sets+'</b><span>'+esc(t('sm_sets'))+'</span></div><div><b>'+nf(vol,0)+'</b><span>'+esc(t('sm_vol'))+'</span></div><div><b>'+(dur*S.effort)+'</b><span>'+esc(t('sm_load'))+'</span></div></div>';
      prs.forEach(function(p){h+='<div class="pr">'+ic('trophy',22)+'<div>'+esc(t('pr_new'))+' · '+esc(p.name)+'<br><span class="small">'+esc(t('pr_e1'))+' '+nf(p.v,1)+' '+esc(t('kg'))+' <span style="opacity:.7">(+'+nf(p.v-p.was,1)+')</span></span></div></div>'});
      h+='<button class="btn" type="button" data-a="end">'+esc(t('done'))+'</button>';
      sh.sh.innerHTML=h;sh.sh.onclick=function(e){if(e.target.closest('[data-a="end"]')){closeLg(true);A.refresh()}};
    });
  }).catch(function(e){btn.disabled=false;er.textContent=(e instanceof TypeError)?t('e_net'):(e.message||t('e_net'))});
}

/* ---------- sortie de course ---------- */
var R=null,rs=null;
var RT=['easy','long','tempo','interval','race'];
function openRun(pre){
  if(rs)return;
  pre=pre||{};
  R={type:'easy',effort:0,src:pre.src||''};
  rs=openSheet(true,'rn');rs.sh.classList.add('pad');
  var h='<div class="grab"></div><div class="sh-head"><button class="iconbtn" type="button" data-a="close" aria-label="close">'+ic('x')+'</button><h2 style="flex:1;text-align:center">'+esc(t('lg_run'))+'</h2><span style="width:42px"></span></div>';
  h+='<div class="field"><label for="rday">'+esc(t('r_date'))+'</label><input id="rday" type="date" max="'+today()+'" value="'+esc(pre.day||today())+'"></div>';
  h+='<div class="field"><label for="rdist">'+esc(t('r_dist'))+'</label><input id="rdist" type="number" inputmode="decimal" step="any" min="0" value="'+(pre.km?esc(String(pre.km)):'')+'"></div>';
  h+='<div class="field"><label>'+esc(t('r_time'))+'</label><div class="row3"><input id="rh" type="number" inputmode="numeric" min="0" placeholder="'+esc(t('r_h'))+'" value="'+(pre.h||'')+'"><input id="rm" type="number" inputmode="numeric" min="0" max="59" placeholder="'+esc(t('r_m'))+'" value="'+(pre.m||'')+'"><input id="rsec" type="number" inputmode="numeric" min="0" max="59" placeholder="'+esc(t('r_s'))+'" value="'+(pre.s||'')+'"></div></div>';
  h+='<div class="card flat" style="text-align:center;padding:12px"><span class="muted small">'+esc(t('r_pace'))+'</span><div class="big2" id="rpace">–<small> '+esc(t('r_min_km'))+'</small></div></div>';
  h+='<div class="lbl">'+esc(t('r_type'))+'</div><div class="chips" style="margin-bottom:14px">'+RT.map(function(k){return '<button type="button" class="chip'+(R.type===k?' on':'')+'" data-a="type" data-v="'+k+'">'+esc(t('ty_'+k))+'</button>'}).join('')+'</div>';
  h+='<div class="field"><label for="rel">'+esc(t('r_elev'))+'</label><input id="rel" type="number" inputmode="numeric" min="0" max="10000" step="1" placeholder="0" value="'+(pre.elev!=null&&pre.elev!==''?esc(String(pre.elev)):'')+'"></div>';
  h+='<div class="field"><label for="rhr">'+esc(t('r_hr'))+'</label><input id="rhr" type="number" inputmode="numeric" min="40" max="230" value="'+(pre.hr||'')+'"></div>';
  h+='<div class="lbl">'+esc(t('effort'))+'</div><div class="effort">'+[1,2,3,4,5,6,7,8,9,10].map(function(v){return '<button type="button" data-a="eff" data-v="'+v+'">'+v+'</button>'}).join('')+'</div>';
  h+='<div class="field"><label for="rtit">'+esc(t('title_ph'))+'</label><input id="rtit" type="text" maxlength="60" value="'+esc(pre.title||'')+'"></div><div class="err" id="rerr"></div><button class="btn" type="button" data-a="save">'+esc(t('save_w'))+'</button>';
  rs.sh.innerHTML=h;
  function secs(){return (num($('rh').value)||0)*3600+(num($('rm').value)||0)*60+(num($('rsec').value)||0)}
  function upd(){var d=num($('rdist').value),s=secs();$('rpace').innerHTML=(d>0&&s>0?pace(s/d):'–')+'<small> '+esc(t('r_min_km'))+'</small>'}
  rs.sh.oninput=upd;upd();
  rs.sh.onclick=function(e){
    var b=e.target.closest('[data-a]');if(!b)return;var a=b.dataset.a;
    if(a==='close'){rs.close();rs=null;R=null;return}
    if(a==='type'){R.type=b.dataset.v;[].forEach.call(rs.sh.querySelectorAll('[data-a="type"]'),function(c){c.classList.toggle('on',c===b)});return}
    if(a==='eff'){R.effort=+b.dataset.v;[].forEach.call(rs.sh.querySelectorAll('[data-a="eff"]'),function(c){c.classList.toggle('on',c===b)});return}
    if(a==='save'){
      var er=$('rerr');er.textContent='';var d=num($('rdist').value),s=secs();
      if(!(d>=0.1&&s>=30))return er.textContent=t('e_run');
      if(!R.effort)return er.textContent=t('effort');
      b.disabled=true;
      var hr=num($('rhr').value);
      A.api('app/workout',{kind:'run',day:($('rday').value&&$('rday').value<=today()?$('rday').value:today()),title:($('rtit').value||'').trim(),duration_min:Math.max(1,Math.round(s/60)),srpe:R.effort,data:{dist_m:Math.round(d*1000),time_s:Math.round(s),type:R.type,hr:isFinite(hr)?hr:null,elev:isFinite(num($('rel').value))?Math.max(0,Math.round(num($('rel').value))):null,src:R.src||'manual'}})
        .then(function(){return load()}).then(function(){rs.close();rs=null;R=null;A.toast(t('sm_t'));A.refresh()})
        .catch(function(err){b.disabled=false;er.textContent=(err instanceof TypeError)?t('e_net'):(err.message||t('e_net'))});
    }
  };
  if(!pre.km)setTimeout(function(){var f=$('rdist');if(f)f.focus()},150);
}


/* ---------- import de sorties ---------- */
var ims=null;
function openImport(){
  if(ims)return;
  ims=openSheet(false,'im');
  function draw(){
    var S=A.strava()||{},h='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('im_title'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>';
    h+='<div class="card"><div class="item" style="border:0;padding:0;background:none;cursor:default"><span class="ib r">'+ic('run',22)+'</span><span class="tx"><b>'+esc(t('im_strava'))+'</b><span style="white-space:normal">'+esc(t('im_strava_d'))+'</span></span></div>';
    if(!S.ready)h+='<span class="pill none" style="margin-top:12px">'+esc(t('im_soon'))+'</span>';
    else if(!S.connected)h+='<button class="btn" type="button" data-a="connect">'+esc(t('im_connect'))+'</button>';
    else h+='<span class="pill" style="margin-top:12px">'+esc(t('im_connected'))+'</span><div class="row2" style="margin-top:12px"><button class="btn sm" type="button" data-a="sync" style="width:100%">'+esc(t('im_sync'))+'</button><button class="btn alt sm" type="button" data-a="disc" style="width:100%">'+esc(t('im_disc'))+'</button></div><p class="small muted" style="margin:10px 0 0">'+esc(t('im_est'))+'</p>';
    h+='</div><div class="card"><div class="item" style="border:0;padding:0;background:none;cursor:default"><span class="ib o">'+ic('prog',22)+'</span><span class="tx"><b>'+esc(t('im_file'))+'</b><span style="white-space:normal">'+esc(t('im_file_d'))+'</span></span></div><label class="btn alt" style="cursor:pointer">'+esc(t('im_pick'))+'<input id="imf" type="file" accept=".gpx,.tcx,application/gpx+xml,application/xml,text/xml" hidden></label><div class="err" id="imerr"></div></div>';
    ims.sh.innerHTML=h;
  }
  draw();ims.bg.onclick=closeIm;
  function closeIm(){ims.close();ims=null}
  ims.sh.onchange=function(e){
    var f=e.target.files&&e.target.files[0];if(!f)return;var er=$('imerr');
    if(f.size>15*1024*1024){er.textContent=t('im_big');return}
    var rd=new FileReader();
    rd.onload=function(){
      var r;try{r=window.HC_IMPORT.parse(String(rd.result))}catch(x){er.textContent=t('im_bad');return}
      var s=Math.round(r.time_s);closeIm();
      openRun({day:r.day<=today()?r.day:today(),km:Math.round(r.dist_m/10)/100,h:Math.floor(s/3600)||'',m:Math.floor(s%3600/60),s:s%60,hr:r.hr||'',elev:r.elev,title:r.title,src:'file'});
      A.toast(t('im_loaded'));
    };
    rd.onerror=function(){er.textContent=t('im_bad')};
    rd.readAsText(f);
  };
  ims.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return closeIm();
    var b=e.target.closest('[data-a]');if(!b)return;var a=b.dataset.a;
    if(a==='connect'){window.location.href='/api/app/strava/connect';return}
    if(a==='sync'){doSync(b).then(function(){closeIm()});return}
    if(a==='disc'){b.disabled=true;A.api('app/strava/disconnect',{}).then(function(){A.setStrava({connected:false});draw()}).catch(function(){b.disabled=false;A.toast(t('e_net'))})}
  };
}

/* ---------- détail d'une séance ---------- */
function openDetail(id){
  var w=W.filter(function(x){return x.id===id})[0];if(!w)return;
  var d=openSheet(false,'dt');
  var h='<div class="grab"></div><div class="sh-head"><div><h2 style="margin:0">'+esc(wTitle(w))+'</h2><div class="muted small">'+esc(dlabel(w.day,true))+'</div></div><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>';
  h+='<div class="sum"><div><b>'+w.duration_min+'</b><span>min</span></div><div><b>'+w.srpe+'</b><span>/10</span></div><div><b>'+wLoad(w)+'</b><span>'+esc(t('sm_load'))+'</span></div></div>';
  if(w.kind==='strength'&&w.data&&w.data.exercises){
    w.data.exercises.forEach(function(e){h+='<div class="card flat" style="padding:12px 14px"><b>'+esc(e.name)+'</b><div class="muted small" style="margin-top:4px">'+esc(fmtSets(e.sets))+'</div></div>'});
  }else if(w.kind==='run'&&w.data){
    var km=w.data.dist_m/1000;
    h+='<div class="card" style="padding:6px 14px"><div class="kv"><span>'+esc(t('r_dist'))+'</span><b>'+nf(km,2)+'</b></div><div class="kv"><span>'+esc(t('r_time'))+'</span><b>'+durTxt(w.data.time_s)+'</b></div><div class="kv"><span>'+esc(t('r_pace'))+'</span><b>'+pace(w.data.time_s/km)+' '+esc(t('r_min_km'))+'</b></div>'+(w.data.elev!=null?'<div class="kv"><span>'+esc(t('r_elev'))+'</span><b>'+w.data.elev+' m</b></div>':'')+(w.data.hr?'<div class="kv"><span>'+esc(t('r_hr'))+'</span><b>'+w.data.hr+'</b></div>':'')+'</div>';
  }
  if(w.kind==='other'&&w.data)h+='<div class="card" style="padding:6px 14px"><div class="kv"><span>'+esc(t('sp_kcal'))+'</span><b>'+(w.data.kcal||0)+' kcal</b></div>'+(w.data.km?'<div class="kv"><span>'+esc(t('r_dist'))+'</span><b>'+nf(w.data.km,2)+' km</b></div>':'')+(w.data.elev?'<div class="kv"><span>'+esc(t('r_elev'))+'</span><b>'+nf(w.data.elev,0)+' m</b></div>':'')+'</div>';
  if(window.HC_COMM&&window.HC_COMM.photoStrip)h+=window.HC_COMM.photoStrip(w.id,w.photos||[]);
  h+='<button class="btn danger" type="button" data-a="del">'+ic('trash',18)+esc(t('h_del'))+'</button>';
  d.sh.innerHTML=h;d.bg.onclick=d.close;
  if(window.HC_COMM&&window.HC_COMM.bindStrip)window.HC_COMM.bindStrip(d.sh,function(){load().then(function(){d.close();openDetail(id)})});
  var armed=false;
  d.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return d.close();
    var b=e.target.closest('[data-a="del"]');if(!b)return;
    if(!armed){armed=true;b.lastChild.textContent=t('h_del_q');b.style.background='#3a1a1e';return}
    b.disabled=true;
    A.api('app/workout-del',{id:w.id}).then(function(){return load()}).then(function(){d.close();A.refresh()}).catch(function(){b.disabled=false;A.toast(t('e_net'))});
  };
}
function durTxt(s){var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=Math.round(s%60);return (h?h+':'+pad(m):m)+':'+pad(x)}
function wTitle(w){if(w.kind==='other'&&w.data&&w.data.sport&&window.HC_SPORT)return window.HC_SPORT.name(w.data.sport);return w.title||(w.kind==='run'?t('ty_'+((w.data&&w.data.type)||'easy'))+' · '+t('g_run').toLowerCase():t('lg_strength'))}
function itemHtml(w){
  if(w.kind==='other'){var k=(w.data&&w.data.kcal)||0;return '<button class="item" type="button" data-w="'+w.id+'"><span class="ib s">'+ic('flame',22)+'</span><span class="tx"><b>'+esc(wTitle(w))+'</b><span>'+esc(dlabel(w.day)+' · '+w.duration_min+' min')+'</span></span><span class="rt">'+k+'<span class="muted small" style="font-family:var(--sans);font-weight:500"> kcal</span></span></button>'}
  var strength=w.kind==='strength',sub=dlabel(w.day)+' · '+w.duration_min+' min',rt='';
  if(strength){rt=wSets(w)+'<span class="muted small" style="font-family:var(--sans);font-weight:500"> '+esc(wSets(w)===1?t('set').toLowerCase():t('sm_sets'))+'</span>'}
  else if(w.data){var km=w.data.dist_m/1000;rt=nf(km,1)+'<span class="muted small" style="font-family:var(--sans);font-weight:500"> km</span>';sub+=' · '+pace(w.data.time_s/km)+t('r_min_km')+(w.data.elev?' · D+ '+w.data.elev+' m':'')}
  return '<button class="item" type="button" data-w="'+w.id+'"><span class="ib '+(strength?'f':'r')+'">'+ic(strength?'train':'run',22)+'</span><span class="tx"><b>'+esc(wTitle(w))+'</b><span>'+esc(sub)+'</span></span><span class="rt">'+rt+'</span></button>';
}
function errCard(){return '<div class="empty"><p>'+esc(t('load_err'))+'</p><button class="btn sm" type="button" data-act="retry" style="margin:0 auto">'+esc(t('retry'))+'</button></div>'}
function loadingCard(){return '<div class="empty"><div class="ib">'+ic('bolt',24)+'</div></div>'}

/* ---------- accueil ---------- */
function homeBlocks(){
  if(!loaded)return {today:loadingCard()};
  if(failed)return {today:errCard()};
  var st=loadStatus(),td=midnight(new Date()),mon=monday(new Date()),ms=ymd(mon);
  var weekW=W.filter(function(w){return w.day>=ms}),sess=weekW.length;
  var wk=weekly(4,function(){return 1}),avg=Math.round(wk.reduce(function(a,b){return a+b},0)/4),goal=Math.min(7,Math.max(3,avg));
  var days=['mo','tu','we','th','fr','sa','su'],set={};weekW.forEach(function(w){set[w.day]=1});
  var week='<div class="week">'+days.map(function(k,i){var d=addDays(mon,i),ds=ymd(d);return '<div class="wd'+(set[ds]?' done':'')+(ds===ymd(td)?' today':'')+'"><i>'+(set[ds]?ic('check',16):d.getDate())+'</i>'+esc(t(k))+'</div>'}).join('')+'</div>';
  var h='<div class="hero"><div class="cockpit"><div class="rwrap">'+U.ring(Math.min(1,sess/goal),118,st.color,11)+'<div class="mid"><b>'+sess+'</b><span>/ '+goal+'</span></div></div>'
   +'<div style="min-width:0"><div class="lbl" style="margin-bottom:8px">'+esc(t('wk_title'))+'</div><span class="pill '+st.pill+'">'+esc(t('st_'+st.st))+'</span><p class="small muted" style="margin:10px 0 0;line-height:1.4">'+esc(t('st_'+st.st+'_d'))+'</p></div></div>'+week+'</div>';
  h+='<div class="qa"><button type="button" data-act="strength"><span class="ib">'+ic('train',20)+'</span>'+esc(t('qa_strength'))+'</button><button type="button" class="run" data-act="run"><span class="ib">'+ic('run',20)+'</span>'+esc(t('qa_run'))+'</button><button type="button" class="sp" data-act="sport"><span class="ib">'+ic('flame',20)+'</span>'+esc(t('qa_sport'))+'</button></div>'+importRow();
  var todayH=h;
  if(!W.length){return {today:h+'<div class="empty" style="margin-top:14px"><div class="ib">'+ic('flame',24)+'</div><h3>'+esc(t('empty_t'))+'</h3><p class="small muted" style="margin:6px 0 0">'+esc(t('empty_d'))+'</p></div>'}}
  var n4=weekly(8,function(){return 1}),v8=weekly(8,wVol),k8=weekly(8,function(w){return w.kind==='run'&&w.data?w.data.dist_m/1000:(w.kind==='other'&&w.data&&w.data.km?w.data.km:0)}),e8=weekly(8,function(w){return w.data&&w.data.elev&&(w.kind==='run'||w.kind==='other')?w.data.elev:0});
  function sum4(a){return a.slice(4).reduce(function(x,y){return x+y},0)}
  h='';
  h+='<div class="sechead"><h2>'+esc(t('last4'))+'</h2></div><div class="stats">'
   +'<div class="stat"><div class="k">'+esc(t('k_sessions'))+'</div><div class="v"><b>'+sum4(n4)+'</b></div>'+U.spark(n4,GREEN,90,30)+'</div>'
   +'<div class="stat"><div class="k">'+esc(t('k_volume'))+'</div><div class="v"><b>'+nf(sum4(v8)/1000,1)+'</b><small>t</small></div>'+U.spark(v8,RED,90,30)+'</div>'
   +'<div class="stat"><div class="k">'+esc(t('k_dist'))+'</div><div class="v"><b>'+nf(sum4(k8),0)+'</b><small>km</small></div>'+U.spark(k8,SKY,90,30)+'</div>'
   +'<div class="stat"><div class="k">'+esc(t('k_elev'))+'</div><div class="v"><b>'+nf(sum4(e8),0)+'</b><small>m</small></div>'+U.spark(e8,'#c98aff',90,30)+'</div></div>';
  var statsH=weekBilan()+h;h='';
  h+='<div class="sechead"><h2>'+esc(t('recent'))+'</h2><span data-go="train" style="cursor:pointer;color:var(--sig)">'+esc(t('all'))+'</span></div>'+W.slice(0,3).map(itemHtml).join('');
  return {today:todayH,stats:statsH,recent:h};
}
function strengthRecords(){var m=exStats();return Object.keys(m).filter(function(k){return m[k].best>0}).map(function(k){var o=m[k],bd=null;o.hist.forEach(function(h){if(Math.abs(h.y-o.best)<0.01)bd=h});return {name:o.name,best:o.best,day:bd?bd.day:null,n:o.n}}).sort(function(a,b){return b.best-a.best})}
function weekBilan(){
  var td=midnight(new Date()),dw=td.getDay();if(dw!==0&&dw!==1)return '';
  var mon=monday(td);if(dw===1)mon=addDays(mon,-7);
  var a=ymd(mon),b=ymd(addDays(mon,6)),n=0,v=0,k=0,e=0,m=0;
  W.forEach(function(w){if(w.day>=a&&w.day<=b){n++;v+=wVol(w);m+=w.duration_min||0;if(w.kind==='run'&&w.data)k+=w.data.dist_m/1000;else if(w.kind==='other'&&w.data&&w.data.km)k+=w.data.km;if(w.data&&w.data.elev&&(w.kind==='run'||w.kind==='other'))e+=w.data.elev}});
  var c=function(val,l){return '<div class="stat"><div class="k">'+esc(l)+'</div><div class="v"><b>'+val+'</b></div></div>'};
  return '<div class="sechead"><h2>'+esc(t(dw===0?'bw_title':'bw_last'))+'</h2></div><div class="stats">'+c(n,t('k_sessions'))+c(nf(m/60,1)+' h',t('bw_time'))+c(nf(k,0)+' km',t('k_dist'))+c(nf(e,0)+' m',t('k_elev'))+(v>0?c(nf(v/1000,1)+' t',t('k_volume')):'')+'</div>';
}
function home(){var b=homeBlocks();return (b.today||'')+(b.stats||'')+(b.recent||'')}

/* ---------- liste des séances ---------- */
function stravaState(){return A.strava()||{}}
function importRow(){
  var S=stravaState(),lab=S.ready?(S.connected?t('im_connected'):t('im_connect')):t('im_strava');
  return '<div class="row2" style="margin:0 0 6px"><button class="btn alt" type="button" data-act="import" style="margin:0;height:48px;font-size:14px">'+ic('plus',18)+esc(t('im_btn'))+'</button>'
   +'<button class="btn alt" type="button" data-act="strava" style="margin:0;height:48px;font-size:14px;'+(S.connected?'border-color:rgba(53,255,132,.5);color:var(--sig)':'')+'">'+(S.connected?ic('check',18):ic('run',18))+esc(lab)+'</button></div>';
}
function doSync(btn){
  if(btn)btn.disabled=true;
  return A.api('app/strava/sync',{}).then(function(d){return load().then(function(){A.toast(d.added?d.added+' '+t('im_ok'):t('im_none'));A.setStrava({last_sync:Math.floor(Date.now()/1000)});A.refresh()})})
    .catch(function(x){if(btn)btn.disabled=false;A.toast((x instanceof TypeError)?t('e_net'):x.message)});
}
var lastAuto=0;
function autoSync(){
  var S=stravaState();if(!(S.ready&&S.connected)||!loaded)return;
  var n=Date.now();if(n-lastAuto<300000)return;lastAuto=n;
  A.api('app/strava/sync',{auto:true}).then(function(d){
    A.setStrava({last_sync:Math.floor(Date.now()/1000)});
    if(d&&d.added)return load().then(function(){A.toast(d.added+' '+t('im_ok'));A.refresh()});
  }).catch(function(){});
}
function stravaAct(btn){
  var S=stravaState();
  if(!S.ready)return openImport();
  if(!S.connected){window.location.href='/api/app/strava/connect';return}
  doSync(btn);
}
var trTab='hist';
function listBody(){
  if(!W.length)return '<div class="empty" style="margin-top:14px"><div class="ib">'+ic('flame',24)+'</div><p class="small muted" style="margin:0">'+esc(t('h_empty'))+'</p></div>';
  return '<div style="margin-top:6px">'+W.map(itemHtml).join('')+'</div>';
}
function list(){
  var h='<div class="top">'+A.brand()+'</div><h1>'+esc(t('t_train'))+'</h1><div class="qa"><button type="button" data-act="strength"><span class="ib">'+ic('train',20)+'</span>'+esc(t('qa_strength'))+'</button><button type="button" class="run" data-act="run"><span class="ib">'+ic('run',20)+'</span>'+esc(t('qa_run'))+'</button><button type="button" class="sp" data-act="sport"><span class="ib">'+ic('flame',20)+'</span>'+esc(t('qa_sport'))+'</button></div>'+importRow()+'<div class="sec" data-go="tools" data-tool-go="plan" style="--c:#42b8ff;margin-top:10px"><div class="ic-b">'+ic('prog',22)+'</div><div><h3>'+esc(t('pf_plan'))+'</h3><p>'+esc(t('pf_plan_d'))+'</p></div><span class="chev">'+ic('right',18)+'</span></div>';
  h+='<div class="seg" style="margin-top:14px">'+[['hist','h_title'],['plan','pg_title']].map(function(x){return '<button type="button" data-tr="'+x[0]+'" class="'+(trTab===x[0]?'on':'')+'">'+esc(t(x[1]))+'</button>'}).join('')+'</div>';
  if(trTab==='plan'&&window.HC_PROG)return h+window.HC_PROG.body();
  if(!loaded)return h+loadingCard();
  if(failed)return h+errCard();
  return h+listBody();
}

/* ---------- progression ---------- */
function progressBody(){
  var h='';
  if(!loaded)return h+loadingCard();
  if(failed)return h+errCard();
  h+='<div class="seg">'+[['force','g_force'],['run','g_run'],['load','g_load']].map(function(x){return '<button type="button" data-pg="'+x[0]+'" class="'+(pgTab===x[0]?'on':'')+'">'+esc(t(x[1]))+'</button>'}).join('')+'</div>';
  var labels=weekStarts(8).map(shortd);
  if(pgTab==='force'){
    var map=exStats(),keys=Object.keys(map).filter(function(k){return map[k].best>0}).sort(function(a,b){return map[b].n-map[a].n});
    if(!keys.length)return h+'<div class="empty"><div class="ib">'+ic('prog',24)+'</div><p class="small muted" style="margin:0">'+esc(t('g_nodata'))+'</p></div>';
    if(!pgEx||!map[pgEx]||map[pgEx].best<=0)pgEx=keys[0];
    var o=map[pgEx];
    h+='<div class="field"><label for="pgex">'+esc(t('g_ex'))+'</label><select id="pgex">'+keys.map(function(k){return '<option value="'+esc(k)+'"'+(k===pgEx?' selected':'')+'>'+esc(map[k].name)+'</option>'}).join('')+'</select></div>';
    var cur=o.hist.length?o.hist[o.hist.length-1].y:0;
    h+='<div class="card"><div class="row2"><div><div class="lbl">'+esc(t('g_best'))+'</div><div class="big2" style="color:var(--sig)">'+nf(o.best,1)+'<small> '+esc(t('kg'))+'</small></div></div><div><div class="lbl">'+esc(t('g_cur'))+'</div><div class="big2">'+nf(cur,1)+'<small> '+esc(t('kg'))+'</small></div></div></div>';
    if(o.hist.length>1){h+='<div class="gdiv"></div><div class="lbl">'+esc(t('g_hist'))+'</div><div class="chart">'+U.line(o.hist.map(function(p){return {x:pd(p.day).getTime(),y:p.y,l:dlabel(p.day).replace(/^[^ ]+ /,'')}}),GREEN,function(v){return nf(v,0)})+'</div>'}
    h+='</div>';
    h+='<div class="card"><div class="lbl">'+esc(t('g_wk_vol'))+'</div><div class="chart">'+U.bars(weekly(8,wVol).map(function(v){return v/1000}),labels,RED,function(v){return nf(v,1)})+'</div></div>';
    h+='<div class="sechead"><h2>'+esc(t('g_prs'))+'</h2></div>'+keys.slice(0,8).map(function(k){return '<div class="item" style="cursor:default"><span class="ib f">'+ic('trophy',20)+'</span><span class="tx"><b>'+esc(map[k].name)+'</b><span>'+map[k].n+' '+esc(t('nwks'))+'</span></span><span class="rt">'+nf(map[k].best,1)+'<span class="muted small" style="font-family:var(--sans);font-weight:500"> '+esc(t('kg'))+'</span></span></div>'}).join('');
    return h;
  }
  if(pgTab==='run'){
    var runs=W.filter(function(w){return w.kind==='run'&&w.data&&w.data.dist_m>0});
    if(!runs.length)return h+'<div class="empty"><div class="ib">'+ic('run',24)+'</div><p class="small muted" style="margin:0">'+esc(t('g_nodata'))+'</p></div>';
    var tot=0,longest=0,bp=Infinity;runs.forEach(function(w){var km=w.data.dist_m/1000;tot+=km;if(km>longest)longest=km;if(km>=1){var p=w.data.time_s/km;if(p<bp)bp=p}});
    h+='<div class="card"><div class="row2"><div><div class="lbl">'+esc(t('g_total'))+'</div><div class="big2" style="color:var(--sig)">'+nf(tot,0)+'<small> km</small></div></div><div><div class="lbl">'+esc(t('g_longest'))+'</div><div class="big2">'+nf(longest,1)+'<small> km</small></div></div></div><div class="gdiv"></div><div class="lbl">'+esc(t('g_best_pace'))+'</div><div class="big2">'+pace(bp)+'<small> '+esc(t('r_min_km'))+'</small></div></div>';
    var elevT=0;runs.forEach(function(w){elevT+=w.data.elev||0});
    if(elevT>0)h+='<div class="card"><div class="row2"><div><div class="lbl">'+esc(t('g_elev_tot'))+'</div><div class="big2" style="color:var(--sig)">'+nf(elevT,0)+'<small> m</small></div></div><div><div class="lbl">'+esc(t('g_wk_elev'))+'</div><div class="big2">'+nf(elevT/Math.max(1,runs.length),0)+'<small> m</small></div></div></div></div>';
    h+='<div class="card"><div class="lbl">'+esc(t('g_wk_km'))+'</div><div class="chart">'+U.bars(weekly(8,function(w){return w.kind==='run'&&w.data?w.data.dist_m/1000:0}),labels,GREEN,function(v){return nf(v,0)})+'</div></div>';
    return h+'<div class="sechead"><h2>'+esc(t('recent'))+'</h2></div>'+runs.slice(0,5).map(itemHtml).join('');
  }
  var st=loadStatus();
  h+='<div class="card"><div class="cockpit"><div class="rwrap">'+U.ring(st.ratio==null?0:Math.min(1,st.ratio/2),118,st.color,11)+'<div class="mid"><b>'+(st.ratio==null?'–':nf(st.ratio,2))+'</b></div></div><div style="min-width:0"><div class="lbl">'+esc(t('g_acwr'))+'</div><span class="pill '+st.pill+'">'+esc(t('st_'+st.st))+'</span></div></div><p class="small muted" style="margin:14px 0 0">'+esc(t('g_acwr_d'))+'</p></div>';
  h+='<div class="card"><div class="lbl">'+esc(t('g_wk_load'))+' ('+esc(t('unit_load'))+')</div><div class="chart">'+U.bars(weekly(8,wLoad),labels,AMB,function(v){return nf(v,0)})+'</div></div>';
  return h;
}


/* ---------- statistiques pour le profil ---------- */
function profileStats(){
  var sess=W.length,km=0,vol=0,runs=0,mons={};
  W.forEach(function(w){
    if(w.kind==='run'&&w.data&&w.data.dist_m){km+=w.data.dist_m/1000;runs++}
    vol+=wVol(w);mons[ymd(monday(pd(w.day)))]=1;
  });
  var streak=0,m=monday(new Date());
  if(!mons[ymd(m)])m=addDays(m,-7);
  while(mons[ymd(m)]){streak++;m=addDays(m,-7)}
  var ex=exStats(),prs=0;Object.keys(ex).forEach(function(k){var o=ex[k];if(o.hist.length>1&&o.best>o.hist[0].y+0.05)prs++});
  var longest=0;W.forEach(function(w){if(w.kind==='run'&&w.data&&w.data.dist_m/1000>longest)longest=w.data.dist_m/1000});
  return {sessions:sess,km:km,vol:vol,runs:runs,streak:streak,prs:prs,longest:longest};
}

/* ---------- liaison des événements (après chaque rendu) ---------- */
function bind(root){
  [].forEach.call(root.querySelectorAll('[data-act]'),function(b){b.onclick=function(){
    var a=b.dataset.act;if(a==='strength')openStrength();else if(a==='run')openRun();else if(a==='sport'&&window.HC_SPORT)window.HC_SPORT.open();else if(a==='import')openImport();else if(a==='strava')stravaAct(b);else if(a==='retry'){loaded=false;A.refresh();load().then(A.refresh)}
  }});
  [].forEach.call(root.querySelectorAll('[data-w]'),function(b){b.onclick=function(){openDetail(+b.dataset.w)}});
  [].forEach.call(root.querySelectorAll('[data-tr]'),function(b){b.onclick=function(){trTab=b.dataset.tr;A.refresh()}});
  [].forEach.call(root.querySelectorAll('[data-pg]'),function(b){b.onclick=function(){pgTab=b.dataset.pg;A.refresh()}});
  var s=$('pgex');if(s)s.onchange=function(){pgEx=s.value;A.refresh()};
}
function ready(){return loaded}
window.HC_TRAIN={autoSync:autoSync,startRest:startRest,strengthRecords:strengthRecords,showPlan:function(){trTab='plan'},progress:progressBody,homeBlocks:homeBlocks,openStrengthWith:openStrengthWith,u:{openSheet:openSheet,today:today,nf:nf,pd:pd,ymd:ymd,addDays:addDays,dlabel:dlabel,ic:ic,shortd:shortd},stats:function(){return {W:W,loaded:loaded}},statsFor:function(){return profileStats()},openImport:openImport,load:load,ready:ready,home:home,list:list,bind:bind,reset:function(){W=[];loaded=false;failed=false;pgEx=''}};
})();

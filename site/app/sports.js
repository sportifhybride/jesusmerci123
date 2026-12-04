/* Séance de sport / activité : liste de sports, durée, calories estimées (MET x poids x durée) */
(function(){
'use strict';
var A=window.HC_APP,t=A.t,esc=A.esc,U=window.HC_UI,sheet=null;
var LIST=[["football", 7], ["basketball", 6.5], ["tennis", 7.3], ["natation", 7], ["cyclisme", 7.5], ["rugby", 8.3], ["handball", 8], ["volley", 4], ["beachvolley", 8], ["badminton", 5.5], ["padel", 6], ["squash", 7.3], ["pingpong", 4], ["golf", 4.8], ["baseball", 5], ["footus", 8], ["futsal", 7.5], ["hockeyglace", 8], ["hockeygazon", 7.8], ["waterpolo", 10], ["aviron", 7], ["canoe", 5], ["surf", 3], ["kitesurf", 6], ["voile", 3], ["aquagym", 5.5], ["plongee", 7], ["triathlon", 9], ["athletisme", 6.5], ["marche", 3.5], ["marchenordique", 5], ["randonnee", 6], ["escalade", 8], ["skialpin", 6], ["skifond", 8], ["snowboard", 5.3], ["patinage", 7], ["skate", 5], ["equitation", 5.5], ["judo", 10], ["karate", 10], ["taekwondo", 10], ["boxe", 9], ["mma", 10], ["lutte", 9], ["bjj", 8], ["muaythai", 10], ["escrime", 6], ["tiralarc", 4.3], ["petanque", 3], ["crossfit", 8], ["hiit", 8], ["cardio", 5], ["step", 8], ["zumba", 6.5], ["danse", 5], ["gymnastique", 3.8], ["calisthenics", 6], ["yoga", 2.5], ["pilates", 3], ["stretching", 2.3], ["autre", 5]],TOP=["football", "basketball", "tennis", "natation", "cyclisme"],MET={};LIST.forEach(function(x){MET[x[0]]=x[1]});
function T(){return window.HC_TRAIN.u}
function ic(n,s){return U.icon(n,s||20)}
function $(id){return document.getElementById(id)}
function weight(){var N=window.HC_NUTRI,w=N&&N.weights?N.weights():[];if(w.length&&w[w.length-1].value>20)return w[w.length-1].value;var u=A.user()||{};return +u.poids>20?+u.poids:70}
function kcal(id,min,eff){var f=eff<=3?0.8:eff>=8?1.2:1;return Math.round((MET[id]||5)*weight()*(min/60)*f)}
function name(id){return t('sp_'+id)}
function sorted(){var l=LIST.map(function(x){return x[0]});try{var c=new Intl.Collator(A.lang(),{sensitivity:'base'});l.sort(function(a,b){if(a==='autre')return 1;if(b==='autre')return -1;return c.compare(name(a),name(b))})}catch(e){}return l}
function row(id){return '<button type="button" class="item" data-sp="'+id+'"><span class="ib s">'+ic('flame',20)+'</span><span class="tx"><b>'+esc(name(id))+'</b></span><span class="chev">'+ic('right',16)+'</span></button>'}
function close(){if(sheet){sheet.close();sheet=null}}
function pick(){
  var h='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('sp_title'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>'
   +'<div class="field"><input id="spq" type="search" placeholder="'+esc(t('sp_search'))+'" autocomplete="off"></div><div id="splist"></div>';
  sheet.sh.innerHTML=h;
  var all=sorted();
  function draw(){
    var q=($('spq').value||'').trim().toLowerCase(),l=q?all.filter(function(id){return name(id).toLowerCase().indexOf(q)>=0}):all;
    $('splist').innerHTML=(q?'':'<div class="sechead"><h2>'+esc(t('sp_top'))+'</h2></div>'+TOP.map(row).join('')+'<div class="sechead"><h2>'+esc(t('sp_all'))+'</h2></div>')+(l.length?l.map(row).join(''):'<p class="muted">'+esc(t('sp_none'))+'</p>');
  }
  $('spq').oninput=draw;draw();
  sheet.sh.onclick=function(e){if(e.target.closest('[data-x]'))return close();var b=e.target.closest('[data-sp]');if(b)detail(b.dataset.sp)};
}
function detail(id){
  var S={eff:5,min:60};
  sheet.sh.innerHTML='<div class="grab"></div><div class="sh-head"><h2>'+esc(name(id))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>'
   +'<div class="field"><label for="spd">'+esc(t('r_date'))+'</label><input id="spd" type="date" max="'+T().today()+'" value="'+T().today()+'"></div>'
   +'<div class="field"><label for="spm">'+esc(t('sp_dur'))+'</label><input id="spm" type="number" inputmode="numeric" min="1" max="600" value="60"></div>'
   +'<div class="chips" style="margin-bottom:14px">'+[20,30,45,60,90,120].map(function(m){return '<button type="button" class="chip" data-m="'+m+'">'+m+' min</button>'}).join('')+'</div>'
   +'<div class="row2"><div class="field"><label for="spkm">'+esc(t('sp_km'))+'</label><input id="spkm" type="number" inputmode="decimal" min="0" max="1000" step="0.1" placeholder="0"></div><div class="field"><label for="spel">'+esc(t('r_elev'))+'</label><input id="spel" type="number" inputmode="numeric" min="0" max="10000" step="1" placeholder="0"></div></div>'
   +'<div class="lbl">'+esc(t('effort'))+'</div><div class="effort">'+[1,2,3,4,5,6,7,8,9,10].map(function(v){return '<button type="button" data-e="'+v+'"'+(v===5?' class="on"':'')+'>'+v+'</button>'}).join('')+'</div>'
   +'<div class="card flat" style="text-align:center;padding:12px;margin-top:14px"><span class="muted small">'+esc(t('sp_kcal'))+'</span><div class="big2" id="spk">0<small> kcal</small></div><p class="small muted" style="margin:6px 0 0">'+esc(t('sp_kcal_d'))+' ('+esc(t('sp_w'))+' : '+Math.round(weight())+' kg)</p></div>'
   +'<div class="err" id="sperr"></div><button class="btn" type="button" id="spsave" style="margin-top:12px">'+esc(t('save_w'))+'</button><button class="btn alt" type="button" id="spback" style="margin-top:8px">'+esc(t('sp_change'))+'</button>';
  function upd(){S.min=Math.round(parseFloat($('spm').value)||0);$('spk').innerHTML=(S.min>0?kcal(id,S.min,S.eff):0)+'<small> kcal</small>'}
  sheet.sh.oninput=upd;upd();
  sheet.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return close();
    if(e.target.closest('#spback'))return pick();
    var m=e.target.closest('[data-m]');if(m){$('spm').value=m.dataset.m;return upd()}
    var f=e.target.closest('[data-e]');if(f){S.eff=+f.dataset.e;[].forEach.call(sheet.sh.querySelectorAll('[data-e]'),function(c){c.classList.toggle('on',c===f)});return upd()}
    var b=e.target.closest('#spsave');if(!b)return;
    upd();if(!(S.min>=1&&S.min<=600))return $('sperr').textContent=t('sp_err');
    b.disabled=true;var d=$('spd').value;
    A.api('app/workout',{kind:'other',day:d&&d<=T().today()?d:T().today(),title:name(id),duration_min:S.min,srpe:S.eff,data:(function(){var o={sport:id,kcal:kcal(id,S.min,S.eff),met:MET[id]||5},km=parseFloat(String($('spkm').value).replace(',','.')),el=parseFloat($('spel').value);if(km>0)o.km=km;if(el>0)o.elev=el;return o})()})
     .then(function(){return window.HC_TRAIN.load()}).then(function(){close();A.toast(t('sm_t'));A.refresh()})
     .catch(function(x){b.disabled=false;$('sperr').textContent=(x instanceof TypeError)?t('e_net'):(x.message||t('e_net'))});
  };
}
function open(){if(sheet)return;sheet=T().openSheet(true,'sp');sheet.sh.classList.add('pad');sheet.bg.onclick=close;pick()}
function played(){
  var W=window.HC_TRAIN.stats().W||[],c={};
  W.forEach(function(w){if(w.kind==='other'&&w.data&&w.data.sport){var o=c[w.data.sport]||(c[w.data.sport]={n:0,k:0});o.n++;o.k+=w.data.kcal||0}});
  var ids=Object.keys(c).sort(function(a,b){return c[b].n-c[a].n});
  if(!ids.length)return '';
  return '<div class="sechead"><h2>'+esc(t('sp_played'))+'</h2></div><div class="card">'+ids.map(function(id){return '<div class="kv"><span>'+esc(name(id))+'</span><b>'+c[id].n+'× · '+c[id].k+' kcal</b></div>'}).join('')+'</div>';
}
window.HC_SPORT={open:open,played:played,name:name};
})();

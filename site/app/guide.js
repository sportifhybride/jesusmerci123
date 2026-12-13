/* Mini-visite au premier lancement + guide complet + accueil personnalisable */
(function(){
'use strict';
var A=window.HC_APP,t=A.t,esc=A.esc,U=window.HC_UI;
function T(){return window.HC_TRAIN.u}
function ic(n,s){return U.icon(n,s||22)}
var SLIDES=[['home','gd_s1'],['train','gd_s2'],['food','gd_s3'],['tools','gd_s4'],['users','gd_s5']];
var SECS=[['home','gd_a'],['train','gd_b'],['food','gd_c'],['prog','gd_d'],['tools','gd_e'],['run','gd_f'],['timer','gd_g'],['heart','gd_h']];
var tour=null;
function markDone(){var u=A.user();if(u&&u.prefs)u.prefs.guide=1;A.api('app/prefs',{prefs:{guide:1}}).then(function(d){var u2=A.user();if(u2)u2.prefs=d.prefs}).catch(function(){})}
function maybeTour(){
  var u=A.user();if(!u||!u.complete||tour)return;
  if(window.HC_INSTALL&&window.HC_INSTALL.needed()&&!document.querySelector('.inst')){window.HC_INSTALL.show(maybeTour);return}
  if(u.prefs&&u.prefs.guide)return;
  var i=0,o=document.createElement('div');o.className='tour';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');
  document.body.appendChild(o);tour=o;
  function end(){markDone();o.remove();tour=null}
  function draw(){
    var s=SLIDES[i],last=i===SLIDES.length-1;
    o.innerHTML='<div class="tour-in"><button class="tour-skip" type="button" data-k="skip">'+esc(t('gd_skip'))+'</button><div class="tour-ic">'+ic(s[0],44)+'</div><h2>'+esc(t(s[1]+'_t'))+'</h2><p>'+esc(t(s[1]+'_d'))+'</p><div class="tour-dots">'+SLIDES.map(function(x,k){return '<i'+(k===i?' class="on"':'')+'></i>'}).join('')+'</div><button class="btn" type="button" data-k="next">'+esc(t(last?'gd_go':'gd_next'))+'</button></div>';
  }
  o.onclick=function(e){var b=e.target.closest('[data-k]');if(!b)return;if(b.dataset.k==='skip')return end();if(i>=SLIDES.length-1)return end();i++;draw()};
  draw();
}
var gs=null;
function openGuide(){
  if(gs)return;gs=T().openSheet(true,'gd');gs.sh.classList.add('pad');
  function close(){gs.close();gs=null}
  gs.sh.innerHTML='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('gd_title'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x',20)+'</button></div><p class="muted small" style="margin:0 0 12px">'+esc(t('gd_intro'))+'</p>'
   +SECS.map(function(s){return '<details class="gd"><summary><span class="ib">'+ic(s[0],20)+'</span>'+esc(t(s[1]+'_t'))+'</summary><p>'+esc(t(s[1]+'_d')).replace(/\n/g,'<br>')+'</p></details>'}).join('')
   +'<button class="btn alt" type="button" data-r="1" style="margin-top:14px">'+esc(t('gd_replay'))+'</button>';
  gs.sh.onclick=function(e){if(e.target.closest('[data-x]'))return close();if(e.target.closest('[data-r]')){close();var u=A.user();if(u&&u.prefs)u.prefs.guide=0;maybeTour()}};
  gs.bg.onclick=close;
}
/* ---- accueil personnalisable ---- */
var ALL=['today','stats','recent','nutrition','tools','records','cycle','program'];
var DEF=['today','stats','recent','nutrition','tools','records'];
function order(){
  var u=A.user(),h=u&&u.prefs&&Array.isArray(u.prefs.home)?u.prefs.home.filter(function(x){return ALL.indexOf(x)>=0}):null;
  h=h||DEF.slice();
  return u&&u.sexe==='f'?h:h.filter(function(x){return x!=='cycle'});
}
var hs=null;
function openHome(){
  if(hs)return;hs=T().openSheet(true,'hm');hs.sh.classList.add('pad');
  var list=order();
  function close(){hs.close();hs=null}
  function draw(){
    var off=ALL.filter(function(x){return list.indexOf(x)<0&&(x!=='cycle'||(A.user()||{}).sexe==='f')});
    hs.sh.innerHTML='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('hm_title'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x',20)+'</button></div><p class="muted small" style="margin:0 0 12px">'+esc(t('hm_intro'))+'</p>'
     +list.map(function(k,i){return '<div class="item"><span class="tx"><b>'+esc(t('hm_'+k))+'</b></span><button class="iconbtn" type="button" data-up="'+i+'" aria-label="up"'+(i===0?' disabled':'')+'>'+ic('up',18)+'</button><button class="iconbtn" type="button" data-dn="'+i+'" aria-label="down"'+(i===list.length-1?' disabled':'')+'>'+ic('down',18)+'</button><button class="iconbtn" type="button" data-rm="'+i+'" aria-label="remove">'+ic('x',18)+'</button></div>'}).join('')
     +(off.length?'<div class="sechead"><h2>'+esc(t('hm_off'))+'</h2></div>'+off.map(function(k){return '<div class="item"><span class="tx"><b>'+esc(t('hm_'+k))+'</b></span><button class="iconbtn" type="button" data-add="'+k+'" aria-label="add">'+ic('plus',18)+'</button></div>'}).join(''):'')
     +'<button class="btn" type="button" data-s="1" style="margin-top:14px">'+esc(t('save'))+'</button><button class="btn alt" type="button" data-d="1" style="margin-top:8px">'+esc(t('hm_reset'))+'</button>';
  }
  hs.sh.onclick=function(e){
    var b=e.target.closest('button');if(!b)return;var d=b.dataset;
    if(d.x)return close();
    if(d.up!==undefined){var i=+d.up;if(i>0){var x=list[i];list[i]=list[i-1];list[i-1]=x}}
    else if(d.dn!==undefined){var j=+d.dn;if(j<list.length-1){var y=list[j];list[j]=list[j+1];list[j+1]=y}}
    else if(d.rm!==undefined)list.splice(+d.rm,1);
    else if(d.add)list.push(d.add);
    else if(d.d)list=DEF.slice();
    else if(d.s){A.api('app/prefs',{prefs:{home:list}}).then(function(r){var u=A.user();if(u)u.prefs=r.prefs;close();A.refresh()}).catch(function(){A.toast(t('net_err'))});return}
    draw();
  };
  hs.bg.onclick=close;draw();
}
window.HC_GUIDE={maybeTour:maybeTour,openGuide:openGuide,openHome:openHome,order:order};
})();

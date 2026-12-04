/* Guide d'installation de l'appli sur l'écran d'accueil (Android / iPhone) */
(function(){
'use strict';
var A=window.HC_APP,t=A.t,esc=A.esc,U=window.HC_UI,KEY='hc_inst',ev=null,ov=null;
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();ev=e});
window.addEventListener('appinstalled',function(){setFlag();if(ov)close()});
function ic(n,s){return U.icon(n,s||20)}
function standalone(){try{return window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true}catch(e){return false}}
function os(){var u=navigator.userAgent||'';if(/iPhone|iPad|iPod/i.test(u)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))return 'i';if(/Android/i.test(u))return 'a';return ''}
function flag(){try{return localStorage.getItem(KEY)==='1'}catch(e){return false}}
function setFlag(){try{localStorage.setItem(KEY,'1')}catch(e){}}
function needed(){return !standalone()&&!flag()&&os()!==''}
function steps(p){var n=p==='a'?6:6,h='';for(var i=1;i<=n;i++)h+='<li>'+esc(t('ins_'+p+i))+'</li>';return '<ol class="insl">'+h+'</ol>'}
function more(p){
  var ks=p==='a'?['sam','xia']:['notif'];
  return ks.map(function(k){return '<details class="gd"><summary><span class="ib">'+ic('tools',20)+'</span>'+esc(t('ins_'+k))+'</summary><p>'+esc(t('ins_'+k+'p'))+'</p></details>'}).join('');
}
function body(p){
  return (p==='i'?'<p class="small" style="margin:0 0 10px;color:var(--amb)">'+esc(t('ins_safari'))+'</p>':(ev?'<button class="btn" type="button" data-k="now" style="margin-bottom:12px">'+ic('plus',18)+' '+esc(t('ins_now'))+'</button>':''))
   +'<h3 style="margin:8px 0">'+esc(t(p==='a'?'ins_ah':'ins_ih'))+'</h3>'+steps(p)+more(p);
}
function close(){if(ov){ov.remove();ov=null}}
function show(cb,force){
  if(ov)return;var p=os()||'a';
  ov=document.createElement('div');ov.className='tour inst';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');document.body.appendChild(ov);
  function draw(){
    ov.innerHTML='<div class="tour-in inst-in"><h2>'+esc(t('ins_title'))+'</h2><p class="small">'+esc(t('ins_intro'))+'</p><div class="chips" data-ch="x" style="justify-content:center;margin:0 0 14px"><button type="button" class="chip'+(p==='a'?' on':'')+'" data-p="a">'+esc(t('ins_tab_a'))+'</button><button type="button" class="chip'+(p==='i'?' on':'')+'" data-p="i">'+esc(t('ins_tab_i'))+'</button></div><div class="inst-b">'+body(p)+'</div><div class="inst-f"><button class="btn" type="button" data-k="done">'+esc(t('ins_done'))+'</button><button class="btn alt" type="button" data-k="later" style="margin-top:8px">'+esc(t('ins_later'))+'</button></div></div>';
  }
  ov.onclick=function(e){
    var c=e.target.closest('[data-p]');if(c){p=c.dataset.p;return draw()}
    var b=e.target.closest('[data-k]');if(!b)return;var k=b.dataset.k;
    if(k==='now'&&ev){ev.prompt();ev.userChoice&&ev.userChoice.then(function(){ev=null;draw()});return}
    setFlag();close();if(cb)cb();
  };
  draw();
}
window.HC_INSTALL={needed:needed,show:show,open:function(){show(null,true)}};
})();

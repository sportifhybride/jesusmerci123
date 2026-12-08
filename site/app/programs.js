/* Programmes : catalogue Victor (contenu à venir) + programmes importés par photo */
(function(){
'use strict';
var A=window.HC_APP,t=A.t,esc=A.esc,U=window.HC_UI,sheet=null,mine=[],loaded=false,failed=false,loading=false,ref=null,refLoading=false,refFailed=false,buyInfo=null;
var CAT=[['force',['sbd','squat','bench','deadlift']],['detente',['detente_salle','detente_ext']],['perf',['perf_salle','perf_ext']],['muscu',['full','double','gymbro','jambe','popeye','homebody']]];
var FORCE=['sbd','squat','bench','deadlift','detente_salle','detente_ext','perf_salle','perf_ext','full','double','gymbro','jambe','popeye','homebody'];
var PAGE={sbd:'force.html',squat:'force.html',bench:'force.html',deadlift:'force.html',detente_salle:'detente.html',detente_ext:'detente.html',perf_salle:'performance-athletique.html',perf_ext:'performance-athletique.html',full:'musculation.html',double:'musculation.html',gymbro:'musculation.html',jambe:'musculation.html',popeye:'musculation.html',homebody:'musculation.html'};
var PAGE_ONLY={};
function ic(n,s){return U.icon(n,s||20)}
function $(id){return document.getElementById(id)}
function T(){return window.HC_TRAIN.u}
function load(){if(loading)return;loading=true;failed=false;A.api('app/programs').then(function(d){mine=d.programs||[];loaded=true}).catch(function(){failed=true;loaded=true}).then(function(){loading=false;A.refresh()})}
function reset(){ref=null;refFailed=false;buyInfo=null;mine=[];loaded=false;failed=false;if(window.HC_PLAN)window.HC_PLAN.reset()}
var OWN={'detente-salle':'detente_salle','detente-maison':'detente_ext','performance-salle':'perf_salle','performance-maison':'perf_ext'};
function ownId(){var sl=window.HC_PLAN&&window.HC_PLAN.slug&&window.HC_PLAN.slug();return sl?(OWN[sl]||String(sl).replace(/-/g,'_')):null}
function body(){
  if(!loaded&&!loading)load();
  var h=(window.HC_PLAN?window.HC_PLAN.card():'')+'<p class="small muted" style="margin:0 0 12px">'+esc(t('pg_intro'))+'</p>';
  if(mine.length){
    h+='<div class="sechead"><h2>'+esc(t('pg_mine'))+'</h2></div>'+mine.map(function(p){return '<div class="item" data-pm="'+p.id+'" style="cursor:pointer"><span class="ib">'+ic('train',20)+'</span><span class="tx"><b>'+esc(p.name)+'</b><span>'+p.days.length+' '+esc(t('pg_days'))+'</span></span><span class="chev">'+ic('right',16)+'</span></div>'}).join('');
  }
  var own=ownId();
  var groups=CAT.map(function(g){return [g[0],own&&g[1].indexOf(own)>=0?[own].concat(g[1].filter(function(x){return x!==own})):g[1]]});
  if(own)groups.sort(function(a,b){return (a[1][0]===own?0:1)-(b[1][0]===own?0:1)});
  h+=groups.map(function(g){return '<div class="sechead"><h2>'+esc(t('pgg_'+g[0]))+'</h2></div>'+g[1].map(function(id){var mineP=id===own;return '<div class="item'+(mineP?' own':'')+'" data-pc="'+id+'"'+(mineP?' data-own="1"':'')+' style="cursor:pointer"><span class="ib f">'+ic('train',20)+'</span><span class="tx"><b>'+esc(t('pg_'+id))+'</b><span>'+esc(t('pg_'+id+'_d'))+'</span></span><span class="pill'+(mineP||FORCE.indexOf(id)>=0?'':' none')+'">'+esc(mineP?({en:'Your program',es:'Tu programa'}[document.documentElement.lang]||'Ton programme'):t(FORCE.indexOf(id)>=0?'pg_avail':'pg_soon'))+'</span></div>'}).join('')}).join('');
  h+=refCard();
  h+='<p class="small muted" style="margin:22px 2px 0;text-align:center">'+esc(t('pg_scan_q'))+' <a href="#" data-pscan="1" style="color:var(--mut);text-decoration:underline">'+esc(t('pg_scan_a'))+'</a></p>';
  return h;
}

function loadRef(){if(ref||refLoading||refFailed)return;refLoading=true;A.api('app/referral',{}).then(function(d){ref=d}).catch(function(){refFailed=true}).then(function(){refLoading=false;A.refresh()})}
function refCard(){
  loadRef();if(!ref)return '';
  return '<div class="card" style="margin-top:18px"><div class="lbl">'+esc(t('rf_t'))+'</div><p class="small" style="margin:6px 0 10px">'+esc(t('rf_d').replace('{p}',String(ref.percent)))+'</p><div class="refcode" id="refcode">'+esc(ref.code)+'</div><div style="display:flex;gap:8px;margin-top:10px"><button class="btn sm" type="button" data-refshare="1">'+esc(t('rf_share'))+'</button><button class="btn sm alt" type="button" data-refcopy="1">'+esc(t('rf_copy'))+'</button></div>'+(ref.uses?'<p class="small muted" style="margin:10px 0 0">'+esc(t('rf_uses').replace('{n}',String(ref.uses)))+'</p>':'')+'</div>';
}
function refText(){return t('rf_msg').replace('{p}',String(ref.percent)).replace('{c}',ref.code)}
function copyTxt(x){try{return navigator.clipboard.writeText(x).then(function(){A.toast(t('rf_copied'))})}catch(e){A.toast(x)}}
function money(n){return String(Math.round(n*100)/100).replace('.',',')+' €'}
function openBuy(id){
  if(sheet)return;sheet=T().openSheet(true,'pgb');sheet.sh.classList.add('pad');sheet.bg.onclick=closeSheet;
  var st={lvl:'',suivi:false,promo:null,busy:false,msg:'',err:false,done:null},LV=['debutant','intermediaire','avance'];
  function draw(){
    if(!buyInfo){sheet.sh.innerHTML='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('pg_'+id))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div><p class="muted">…</p>';return}
    var c=buyInfo.catalog[id],base=st.suivi?c.suivi:c.base,red=st.promo?st.promo.discount:0,tot=st.promo?st.promo.final:base;
    var h='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('pg_'+id))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>';
    if(st.done){
      var d=st.done;
      h+='<div class="card"><div class="lbl">'+esc(t('by_done'))+'</div><p style="margin:6px 0"><b>'+esc(d.ref)+'</b> · '+esc(d.produit)+'</p><p class="small muted" style="margin:0">'+esc(d.free?t('by_free_d'):t('by_pay_d'))+'</p></div>';
      if(!d.free&&d.url)h+='<a class="btn" href="'+esc(d.url)+'" target="_blank" rel="noopener" style="margin-top:12px;display:block;text-align:center">'+esc(t(d.m==='paypal'?'by_go_pp':d.m==='revolut'?'by_go_rv':'by_go_wa'))+'</a>';
      h+='<button class="btn alt" type="button" data-x="1" style="margin-top:10px">'+esc(t('by_close'))+'</button>';
      sheet.sh.innerHTML=h;return;
    }
    h+='<div class="lbl">'+esc(t('by_lvl'))+'</div><div class="opts">'+LV.filter(function(l){return !(id==='gymbro'&&l==='debutant')}).map(function(l){return '<button class="opt" type="button" data-lvl="'+l+'" aria-pressed="'+(st.lvl===l)+'">'+esc(t('lv_'+l))+'</button>'}).join('')+'</div>'
     +'<p class="small muted" style="margin:6px 0 0"><a href="/niveau.html" target="_blank" rel="noopener" style="color:var(--mut);text-decoration:underline">'+esc(t('pg_lvl'))+'</a></p>'
     +'<div class="lbl" style="margin-top:14px">'+esc(t('by_fmt'))+'</div><div class="opts col"><button class="opt" type="button" data-suivi="0" aria-pressed="'+(!st.suivi)+'"><b>'+esc(t('by_pdf'))+'</b><span>'+money(c.base)+'</span></button><button class="opt" type="button" data-suivi="1" aria-pressed="'+st.suivi+'"><b>'+esc(t('by_suivi'))+'</b><span>'+money(c.suivi)+'</span><small>'+esc(t('by_suivi_d'))+'</small></button></div>';
    if(/^detente/.test(id))h+='<div class="field" style="margin-top:12px"><label for="byn">'+esc(t('by_notes'))+'</label><textarea id="byn" rows="2" maxlength="300"></textarea></div>';
    if(!buyInfo.known)h+='<div class="lbl" style="margin-top:14px">'+esc(t('by_contact'))+'</div><div class="field"><input id="byp" type="text" placeholder="'+esc(t('by_c_prenom'))+'" value="'+esc(buyInfo.prenom||'')+'" autocomplete="given-name"></div><div class="field"><input id="byq" type="text" placeholder="'+esc(t('by_c_nom'))+'" autocomplete="family-name"></div><div class="field"><input id="bym" type="email" placeholder="'+esc(t('by_c_mail'))+'" autocomplete="email"></div>';
    h+='<div class="lbl" style="margin-top:14px">'+esc(t('by_promo'))+'</div><div style="display:flex;gap:8px"><input id="byc" type="text" maxlength="30" autocapitalize="characters" autocomplete="off" placeholder="'+esc(t('by_promo_ph'))+'" value="'+esc(st.promo?st.promo.code:(st.code||''))+'" style="flex:1"><button class="btn sm alt" type="button" data-pr="1">'+esc(st.promo?t('by_promo_x'):t('by_promo_ok'))+'</button></div>'
     +'<div class="cart"><div><span>'+esc(t('by_c_init'))+'</span><b>'+money(base)+'</b></div>'+(st.promo?'<div class="red"><span>'+esc(t('by_c_red'))+' ('+st.promo.percent+' %)</span><b>−'+money(red)+'</b></div>':'')+'<div class="tot"><span>'+esc(t('by_c_tot'))+'</span><b>'+money(tot)+'</b></div></div>';
    h+='<div class="small" id="bymsg" style="margin:8px 0;min-height:18px;color:'+(st.err?'#ff7b85':'var(--mut)')+'">'+esc(st.msg)+'</div>';
    if(tot===0&&st.promo)h+='<button class="btn" type="button" data-pay="code"'+(st.busy?' disabled':'')+'>'+esc(t('by_get'))+'</button>';
    else h+='<button class="btn" type="button" data-pay="paypal"'+(st.busy?' disabled':'')+'>'+esc(t('by_pp'))+'</button><button class="btn alt" type="button" data-pay="revolut" style="margin-top:8px"'+(st.busy?' disabled':'')+'>'+esc(t('by_rv'))+'</button><button class="btn alt" type="button" data-pay="virement" style="margin-top:8px"'+(st.busy?' disabled':'')+'>'+esc(t('by_vi'))+'</button>';
    sheet.sh.innerHTML=h;
  }
  function val(i){var e=$(i);return e?e.value.trim():''}
  function say(m,e){st.msg=m;st.err=!!e;var x=$('bymsg');if(x){x.textContent=m;x.style.color=e?'#ff7b85':'var(--mut)'}}
  draw();
  if(!buyInfo)A.api('app/buy-info').then(function(d){buyInfo=d;draw()}).catch(function(e){closeSheet();A.toast((e instanceof TypeError)?t('net_err'):e.message)});
  sheet.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return closeSheet();
    var l=e.target.closest('[data-lvl]');if(l){st.lvl=l.dataset.lvl;st.code=val('byc');draw();return}
    var f=e.target.closest('[data-suivi]');if(f){st.suivi=f.dataset.suivi==='1';st.code=val('byc');st.promo=null;draw();return}
    var pr=e.target.closest('[data-pr]');
    if(pr){
      if(st.promo){st.promo=null;st.code='';draw();return}
      var code=val('byc');if(!code)return say(t('by_promo_e'),true);
      var c=buyInfo.catalog[id];
      fetch('/api/promo/check',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({produit:st.suivi?c.name+' + suivi':c.name,code:code})}).then(function(r){return r.json().catch(function(){return{}}).then(function(d){if(!r.ok)throw new Error(d.error||'?');return d})}).then(function(d){st.promo=d;st.msg='';draw()}).catch(function(x){say((x instanceof TypeError)?t('net_err'):x.message,true)});
      return;
    }
    var pay=e.target.closest('[data-pay]');
    if(pay){
      if(!st.lvl)return say(t('by_lvl_e'),true);
      var body={lang:A.lang(),prog:id,suivi:st.suivi,niveau:st.lvl,promo:st.promo?st.promo.code:'',methode:pay.dataset.pay==='code'?'':pay.dataset.pay,notes:val('byn')};
      if(!buyInfo.known){body.client={prenom:val('byp'),nom:val('byq'),email:val('bym')};if(!body.client.prenom||!body.client.nom||!/^\S+@\S+\.\S+$/.test(body.client.email))return say(t('by_c_e'),true)}
      st.code=val('byc');st.busy=true;say('…');
      A.api('app/order',body).then(function(d){
        st.busy=false;var m=pay.dataset.pay;
        if(d.queued){say(t('net_err'),true);return}
        st.done={ref:d.ref,produit:d.produit,free:d.free,m:m,url:d.pay&&d.pay[m]};draw();
        if(d.free){loaded=false;if(window.HC_PLAN)window.HC_PLAN.reset();A.refresh()}
      }).catch(function(x){st.busy=false;draw();say((x instanceof TypeError)?t('net_err'):x.message,true)});
    }
  };
}
function closeSheet(){if(sheet){sheet.close();sheet=null}}
function openSoon(id){
  if(FORCE.indexOf(id)>=0&&!PAGE_ONLY[id])return openBuy(id);
  if(sheet)return;sheet=T().openSheet(false,'pgs');
  sheet.sh.innerHTML='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('pg_'+id))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>'+(FORCE.indexOf(id)>=0?'<p class="muted">'+esc(t('pg_avail_d'))+'</p><a class="btn" href="/'+PAGE[id]+'" target="_blank" rel="noopener">'+esc(t('pg_buy'))+'</a><a class="btn alt" href="/espace.html" target="_blank" rel="noopener" style="margin-top:10px">'+esc(t('pg_have'))+'</a><p class="small muted" style="margin-top:12px"><a href="/niveau.html" target="_blank" rel="noopener" style="color:var(--mut);text-decoration:underline">'+esc(t('pg_lvl'))+'</a></p>':'<p class="muted">'+esc(t('pg_soon_d'))+'</p><a class="btn" href="/'+PAGE[id]+'" target="_blank" rel="noopener">'+esc(t('pg_see'))+'</a>');
  sheet.bg.onclick=closeSheet;sheet.sh.onclick=function(e){if(e.target.closest('[data-x]'))closeSheet()};
}
function exLine(e){return esc(e.name)+' · '+e.sets+' × '+esc(e.reps)+(e.rest?' · '+esc(e.rest):'')+(e.note?' — '+esc(e.note):'')}
function openMine(id){
  var p=mine.filter(function(x){return x.id===id})[0];if(!p||sheet)return;
  sheet=T().openSheet(true,'pgm');sheet.sh.classList.add('pad');
  sheet.sh.innerHTML='<div class="grab"></div><div class="sh-head"><h2>'+esc(p.name)+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>'
   +p.days.map(function(d,i){return '<div class="card"><div class="lbl">'+esc(d.name)+'</div>'+d.exercises.map(function(e){return '<p class="small" style="margin:6px 0">'+exLine(e)+'</p>'}).join('')+'<button class="btn sm" type="button" data-start="'+i+'" style="margin-top:8px">'+esc(t('pg_start'))+'</button></div>'}).join('')
   +'<button class="btn alt" type="button" data-del="1" style="margin-top:8px">'+ic('trash',18)+' '+esc(t('pg_del'))+'</button>';
  sheet.bg.onclick=closeSheet;
  sheet.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return closeSheet();
    var s=e.target.closest('[data-start]');
    if(s){var d=p.days[+s.dataset.start];closeSheet();window.HC_TRAIN.openStrengthWith(d.exercises.map(function(x){return {name:x.name,sets:x.sets}}));return}
    if(e.target.closest('[data-del]')){var b=e.target.closest('[data-del]');if(!b.dataset.armed){b.dataset.armed='1';b.textContent=t('pg_del_c');return}A.api('app/program-del',{id:p.id}).then(function(){closeSheet();loaded=false;load()}).catch(function(){A.toast(t('net_err'))})}
  };
}
function shrink(file){
  return new Promise(function(ok,ko){
    var img=new Image(),url=URL.createObjectURL(file);
    img.onload=function(){var m=1600,k=Math.min(1,m/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);c.toBlob(function(b){b?ok(b):ko(new Error('img'))},'image/jpeg',0.85)};
    img.onerror=function(){URL.revokeObjectURL(url);ko(new Error('img'))};img.src=url;
  });
}
function openScan(){
  if(sheet)return;sheet=T().openSheet(true,'pgx');sheet.sh.classList.add('pad');
  var prog=null;
  function draw(msg,err){
    var h='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('pg_scan_t'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+ic('x')+'</button></div>';
    if(!prog){
      h+='<p class="muted small">'+esc(t('pg_scan_d'))+'</p><label class="btn" style="cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px">'+ic('plus',18)+' '+esc(t('pg_scan_pick'))+'<input id="pgf" type="file" accept="image/*" hidden></label><p class="small muted" style="margin-top:10px">'+esc(t('pg_scan_pdf'))+'</p>';
    }else{
      h+='<div class="field"><label for="pgn">'+esc(t('pg_name'))+'</label><input id="pgn" type="text" maxlength="60" value="'+esc(prog.name)+'"></div>'
       +prog.days.map(function(d){return '<div class="card"><div class="lbl">'+esc(d.name)+'</div>'+d.exercises.map(function(e){return '<p class="small" style="margin:6px 0">'+exLine(e)+'</p>'}).join('')+'</div>'}).join('')
       +'<p class="small muted">'+esc(t('pg_scan_check'))+'</p><button class="btn" type="button" id="pgsave">'+esc(t('save'))+'</button>';
    }
    h+='<div class="small" id="pgmsg" style="margin-top:10px;color:'+(err?'#ff7b85':'var(--mut)')+'">'+esc(msg||'')+'</div>';
    sheet.sh.innerHTML=h;
  }
  draw();sheet.bg.onclick=closeSheet;
  sheet.sh.onchange=function(e){
    var f=e.target.files&&e.target.files[0];if(!f)return;
    $('pgmsg').textContent=t('sc_wait');
    shrink(f).then(function(b){return fetch('/api/app/program-scan',{method:'POST',credentials:'same-origin',headers:{'content-type':'image/jpeg'},body:b}).then(function(r){return r.json().catch(function(){return{error:'?'}}).then(function(d){if(!r.ok)throw new Error(d.error||'?');return d})})})
      .then(function(d){prog=d.program;draw()}).catch(function(x){draw((x instanceof TypeError)?t('net_err'):x.message,true)});
  };
  sheet.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return closeSheet();
    if(e.target.closest('#pgsave')){
      var b=$('pgsave');b.disabled=true;prog.name=$('pgn').value||prog.name;
      A.api('app/program-save',prog).then(function(){closeSheet();A.toast(t('saved'));loaded=false;load()}).catch(function(x){b.disabled=false;$('pgmsg').textContent=x.message})
    }
  };
}
function bind(root){
  if(window.HC_PLAN)window.HC_PLAN.bind(root);
  [].forEach.call(root.querySelectorAll('[data-pc]'),function(b){b.onclick=function(){if(b.dataset.own){window.scrollTo({top:0,behavior:'smooth'});return}openSoon(b.dataset.pc)}});
  [].forEach.call(root.querySelectorAll('[data-pm]'),function(b){b.onclick=function(){openMine(+b.dataset.pm)}});
  var rs=root.querySelector('[data-refshare]');if(rs)rs.onclick=function(){var x=refText();if(navigator.share)navigator.share({text:x,url:ref.link}).catch(function(){});else copyTxt(x+' '+ref.link)};
  var rc=root.querySelector('[data-refcopy]');if(rc)rc.onclick=function(){copyTxt(ref.code)};
  var s=root.querySelector('[data-pscan]');if(s)s.onclick=function(e){e.preventDefault();openScan()};
}
window.HC_PROG={body:body,bind:bind,reset:reset};
})();

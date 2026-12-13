/* Communauté : flux d'activités, amis, confidentialité */
(function(){
'use strict';
var A=window.HC_APP,U=window.HC_UI;
function t(k,v){var s=A.t(k);if(v)Object.keys(v).forEach(function(x){s=s.replace('{'+x+'}',v[x])});return s}
var esc=A.esc,ic=function(n,s){return U.icon(n,s||18)};
var S={me:null,items:[],scope:'all',more:false,last:0,need:false,loading:false,view:'feed',draftVis:null,draftPseudo:'',err:'',fresh:false,failed:false};
var VC={private:'#8d9a96',friends:'#42b8ff',public:'#35ff84'};
function loadMe(){return A.api('app/community/me').then(function(d){S.me=d;if(!S.draftPseudo)S.draftPseudo=d.pseudo||d.suggest||'';if(!S.draftVis)S.draftVis=d.vis||'friends';S.failed=false}).catch(function(){S.failed=true;S.me=S.me||{answered:false,friends:[],incoming:[],outgoing:[],maxPublic:true}})}
function loadFeed(more){
  if(S.loading)return Promise.resolve();S.loading=true;
  return A.api('app/community/feed?scope='+S.scope+(more&&S.last?'&before='+S.last:'')).then(function(d){
    S.need=!!d.need_setup;S.items=more?S.items.concat(d.items||[]):(d.items||[]);S.more=!!d.more;S.last=d.last||0;S.loading=false;S.fresh=true;S.failed=false;
  }).catch(function(){S.loading=false;S.fresh=true;S.failed=true});
}
function boot(){if(S.booting)return;S.booting=true;loadMe().then(function(){return loadFeed(false)}).then(function(){S.booting=false;A.refresh()})}
function dl(day){
  var d=new Date(),p=function(n){return n<10?'0'+n:''+n},td=d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
  var y=new Date(Date.now()-864e5),yd=y.getFullYear()+'-'+p(y.getMonth()+1)+'-'+p(y.getDate());
  if(day===td)return t('cm_today');if(day===yd)return t('cm_yday');
  try{return new Date(day+'T12:00:00').toLocaleDateString(A.lang(),{day:'numeric',month:'short'})}catch(e){return day}
}
function pace(d){if(!(d.dist_m>0&&d.time_s>0))return '';var s=d.time_s/(d.dist_m/1000),m=Math.floor(s/60),r=Math.round(s%60);if(r===60){m++;r=0}return t('cm_pace',{p:m+':'+(r<10?'0':'')+r})}
function stats(it){
  var d=it.d||{},o=[];
  if(it.kind==='run'){
    if(d.dist_m)o.push([(d.dist_m/1000).toFixed(d.dist_m>=10000?1:2).replace('.',A.lang()==='en'?'.':','),'km']);
    if(d.time_s){var s=d.time_s,h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=s%60;o.push([(h?h+':'+(m<10?'0':''):'')+m+':'+(r<10?'0':'')+r,'']) }
    var p=pace(d);if(p)o.push([p,'']);
    if(d.elev)o.push(['+'+d.elev,'m']);
  }else if(it.kind==='strength'){
    if(d.exercises)o.push([d.exercises===1?t('cm_ex1'):t('cm_ex',{n:d.exercises}),'']);if(d.sets)o.push([d.sets===1?t('cm_sets1'):t('cm_sets',{n:d.sets}),'']);if(d.vol)o.push([t('cm_vol',{n:d.vol.toLocaleString(A.lang())}),'']);
  }else{if(it.min)o.push([t('cm_min',{n:it.min}),'']);if(d.km)o.push([d.km,'km'])}
  if(it.kind!=='other'&&it.min&&it.kind==='strength')o.unshift([t('cm_min',{n:it.min}),'']);
  return o.map(function(x){return '<span class="cm-st"><b>'+esc(x[0])+'</b>'+(x[1]?' '+esc(x[1]):'')+'</span>'}).join('');
}
function visChip(it){
  var c=VC[it.vis]||VC.private,l=t('cm_v_'+(it.vis||'private'));
  if(it.mine)return '<label class="cm-vis" style="--c:'+c+'">'+esc(l)+'<select data-vis="'+it.id+'" aria-label="'+esc(t('cm_vis_t'))+'"><option value="default">'+esc(t('cm_vis_def'))+'</option><option value="private"'+(it.vis==='private'?' selected':'')+'>'+esc(t('cm_v_private'))+'</option><option value="friends"'+(it.vis==='friends'?' selected':'')+'>'+esc(t('cm_v_friends'))+'</option>'+(S.me&&S.me.maxPublic?'<option value="public"'+(it.vis==='public'?' selected':'')+'>'+esc(t('cm_v_public'))+'</option>':'')+'</select></label>';
  return '<span class="cm-vis" style="--c:'+c+'">'+esc(l)+'</span>';
}
function card(it){
  var kindL=it.kind==='run'?t('cm_run'):it.kind==='strength'?t('cm_str'):t('cm_oth'),icn=it.kind==='run'?'run':it.kind==='strength'?'train':'bolt';
  var ini=esc(String(it.who||'?').charAt(0).toUpperCase());
  return '<article class="card cm-card"><div class="cm-h"><span class="cm-av">'+ini+'</span><div class="cm-who"><b>'+esc(it.mine?t('cm_you'):it.who)+'</b><span>'+esc(dl(it.day))+(it.d&&it.d.src==='strava'?' · '+esc(t('cm_strava')):'')+'</span></div>'+visChip(it)+'</div>'
   +'<div class="cm-t">'+ic(icn,18)+'<span>'+esc(it.title||kindL)+'</span></div>'
   +'<div class="cm-sts">'+stats(it)+'</div>'
   +'<div class="cm-f"><button type="button" class="cm-k'+(it.liked?' on':'')+'" data-k="'+it.id+'"'+(it.mine?' disabled':'')+' aria-label="kudos">'+ic('heart',18)+'<span>'+(it.kudos||0)+'</span></button></div></article>';
}
function setupForm(){
  var m=S.me||{},cur=S.draftVis||'friends';
  var opts=['private','friends','public'].map(function(v){
    var dis=v==='public'&&m.maxPublic===false;
    return '<label class="cm-opt'+(cur===v?' on':'')+(dis?' off':'')+'" style="--c:'+VC[v]+'"><input type="radio" name="cmv" value="'+v+'"'+(cur===v?' checked':'')+(dis?' disabled':'')+'><b>'+esc(t('cm_v_'+v))+'</b><span>'+esc(t('cm_v_'+v+'_d'))+'</span></label>';
  }).join('');
  return '<div class="cm-opts">'+opts+'</div>'+(m.maxPublic===false?'<p class="muted cm-note">'+esc(t('cm_minor'))+'</p>':'')
   +(cur!=='private'?'<label class="cm-lab">'+esc(t('cm_pseudo'))+'<input class="cm-inp" id="cmps" maxlength="20" autocapitalize="off" autocomplete="off" value="'+esc(S.draftPseudo)+'"></label><p class="muted cm-note">'+esc(t('cm_pseudo_h'))+'</p>':'')
   +'<p class="cm-err" id="cmerr">'+esc(S.err)+'</p><button class="btn" type="button" data-cm="save">'+esc(t('cm_ok'))+'</button><p class="muted cm-note">'+esc(t('cm_priv_note'))+'</p>';
}
function friendsBlock(){
  var m=S.me||{},row=function(p,btns){return '<div class="cm-fr"><span class="cm-av s">'+esc(p.charAt(0).toUpperCase())+'</span><b>'+esc(p)+'</b><span class="cm-fb">'+btns+'</span></div>'};
  var h='<div class="sechead"><h2>'+esc(t('cm_friends_t'))+'</h2></div><div class="cm-add"><input class="cm-inp" id="cmadd" maxlength="20" autocapitalize="off" autocomplete="off" placeholder="'+esc(t('cm_add_ph'))+'"><button class="btn sm" type="button" data-cm="add">'+esc(t('cm_add'))+'</button></div>';
  if((m.incoming||[]).length)h+='<h3 class="cm-sub">'+esc(t('cm_in'))+'</h3>'+m.incoming.map(function(p){return row(p,'<button class="btn sm" data-cmf="accept" data-p="'+esc(p)+'" type="button">'+esc(t('cm_accept'))+'</button><button class="btn alt sm" data-cmf="decline" data-p="'+esc(p)+'" type="button">'+esc(t('cm_decline'))+'</button>')}).join('');
  if((m.outgoing||[]).length)h+='<h3 class="cm-sub">'+esc(t('cm_out'))+'</h3>'+m.outgoing.map(function(p){return row(p,'<button class="btn alt sm" data-cmf="cancel" data-p="'+esc(p)+'" type="button">'+esc(t('cm_cancel'))+'</button>')}).join('');
  h+=(m.friends||[]).length?m.friends.map(function(p){return row(p,'<button class="btn alt sm" data-cmf="remove" data-p="'+esc(p)+'" type="button">'+esc(t('cm_remove'))+'</button>')}).join(''):'<p class="muted">'+esc(t('cm_nofr'))+'</p>';
  return h;
}
function view(){
  if(!S.me&&!S.booting)boot();
  var m=S.me,top='<div class="top">'+A.brand()+'</div><div class="cm-head"><h1>'+esc(t('cm_title'))+'</h1>'+(m&&m.answered?'<button class="iconbtn" type="button" data-cm="'+(S.view==='settings'?'feed':'settings')+'" aria-label="'+esc(t('cm_set'))+'">'+ic(S.view==='settings'?'left':'users',20)+'</button>':'')+'</div>';
  if(!m)return top+'<p class="muted">…</p>';
  if(!m.answered)return top+'<div class="card"><h2 style="margin:0 0 6px">'+esc(t('cm_q'))+'</h2><p class="muted" style="margin:0 0 14px">'+esc(t('cm_qd'))+'</p>'+setupForm()+'</div>';
  if(S.view==='settings')return top+'<div class="card"><h2 style="margin:0 0 12px">'+esc(t('cm_vis_t'))+'</h2>'+setupForm()+'</div>'+friendsBlock();
  var seg='<div class="seg"><button type="button" data-cms="all" class="'+(S.scope==='all'?'on':'')+'">'+esc(t('cm_all'))+'</button><button type="button" data-cms="friends" class="'+(S.scope==='friends'?'on':'')+'">'+esc(t('cm_fr'))+'</button></div>';
  var body=S.failed?'<p class="muted">'+esc(t('cm_load_err'))+'</p>':!S.fresh?'<p class="muted">…</p>':S.items.length?S.items.map(card).join('')+(S.more?'<button class="btn alt" type="button" data-cm="more">'+esc(t('cm_more'))+'</button>':''):'<p class="muted">'+esc(S.scope==='friends'?t('cm_empty_f'):t('cm_empty'))+'</p>';
  return top+'<p class="muted" style="margin:0 0 6px">'+esc(t('cm_sub'))+'</p>'+seg+body;
}
function bind(root){
  var q=function(s){return root.querySelector(s)},qa=function(s){return [].slice.call(root.querySelectorAll(s))};
  qa('input[name=cmv]').forEach(function(r){r.onchange=function(){var p=q('#cmps');if(p)S.draftPseudo=p.value;S.draftVis=r.value;S.err='';A.refresh()}});
  var ps=q('#cmps');if(ps)ps.oninput=function(){S.draftPseudo=ps.value};
  qa('[data-cm]').forEach(function(b){b.onclick=function(){
    var a=b.dataset.cm;
    if(a==='settings'||a==='feed'){S.view=a;A.refresh();return}
    if(a==='more'){loadFeed(true).then(A.refresh);return}
    if(a==='save'){
      var body={vis:S.draftVis||'friends'};if(body.vis!=='private')body.pseudo=(q('#cmps')||{}).value||S.draftPseudo;
      b.disabled=true;A.api('app/community/settings',body).then(function(){S.err='';S.view='feed';S.items=[];S.fresh=false;return loadMe().then(function(){return loadFeed(false)})}).then(function(){A.toast(t('cm_saved'));A.refresh()}).catch(function(x){b.disabled=false;S.err=(x&&x.message)||t('cm_load_err');var e=q('#cmerr');if(e)e.textContent=S.err});
    }
    if(a==='add'){
      var v=(q('#cmadd')||{}).value||'';if(!v.trim())return;b.disabled=true;
      A.api('app/community/friend',{action:'add',pseudo:v.trim()}).then(function(){A.toast(t('cm_sent'));return loadMe()}).then(function(){A.refresh()}).catch(function(x){b.disabled=false;A.toast(x.message||t('cm_load_err'))});
    }
  }});
  qa('[data-cmf]').forEach(function(b){b.onclick=function(){b.disabled=true;A.api('app/community/friend',{action:b.dataset.cmf,pseudo:b.dataset.p}).then(function(){return loadMe()}).then(function(){S.items=[];S.fresh=false;return loadFeed(false)}).then(function(){A.refresh()}).catch(function(x){b.disabled=false;A.toast(x.message||t('cm_load_err'))})}});
  qa('[data-cms]').forEach(function(b){b.onclick=function(){if(S.scope===b.dataset.cms)return;S.scope=b.dataset.cms;S.fresh=false;S.items=[];A.refresh();loadFeed(false).then(A.refresh)}});
  qa('[data-k]').forEach(function(b){b.onclick=function(){var id=+b.dataset.k;A.api('app/community/kudos',{id:id}).then(function(d){S.items.forEach(function(i){if(i.id===id){i.liked=d.liked;i.kudos=d.kudos}});A.refresh()}).catch(function(){})}});
  qa('[data-vis]').forEach(function(s){s.onchange=function(){var id=+s.dataset.vis;A.api('app/community/vis',{id:id,vis:s.value}).then(function(){S.fresh=false;return loadFeed(false)}).then(A.refresh).catch(function(x){A.toast(x.message||t('cm_load_err'))})}});
}
window.HC_COMM={view:view,bind:bind,reset:function(){S.me=null;S.fresh=false;S.items=[];S.view='feed'},open:function(){if(S.me&&S.me.answered){S.fresh=false;loadFeed(false).then(A.refresh)}}};
})();

/* Communauté : fil, profils, abonnés / abonnements, photos */
(function(){
'use strict';
var A=window.HC_APP,U=window.HC_UI;
function t(k,v){var s=A.t(k);if(v)Object.keys(v).forEach(function(x){s=s.replace('{'+x+'}',v[x])});return s}
var esc=A.esc,ic=function(n,s){return U.icon(n,s||18)};
var SPORTS=['course','athletisme','musculation','crossfit','trail','football','basketball','rugby','handball','volley','tennis','natation','cyclisme','triathlon','boxe','judo','escalade','gym','danse','yoga','randonnee','ski','autre'];
var SHOW=['prenom','city','sports','sexe','age','poids','taille','bio'];
var S={root:'comm',me:null,items:[],scope:'all',more:false,last:0,need:false,loading:false,view:'feed',stack:[],prof:null,profFor:'',ptab:'act',fl:'followers',flSrc:'me',q:'',res:null,ed:null,draftVis:null,draftAcct:null,draftHidef:false,draftPseudo:'',err:'',fresh:false,failed:false,busy:false};
var VC={private:'#8d9a96',friends:'#42b8ff',public:'#35ff84'};
function loadMe(){return A.api('app/community/me').then(function(d){S.me=d;if(!S.draftPseudo)S.draftPseudo=d.pseudo||d.suggest||'';if(!S.draftVis)S.draftVis=d.vis||'friends';if(!S.draftAcct)S.draftAcct=d.acct;S.draftHidef=!!d.hidef;S.failed=false}).catch(function(){S.failed=true;S.me=S.me||{answered:false,followers:[],following:[],incoming:[],outgoing:[],maxPublic:true,acct:'public'}})}
function loadFeed(more){
  if(S.loading)return Promise.resolve();S.loading=true;
  return A.api('app/community/feed?scope='+S.scope+(more&&S.last?'&before='+S.last:'')).then(function(d){
    S.need=!!d.need_setup;S.items=more?S.items.concat(d.items||[]):(d.items||[]);S.more=!!d.more;S.last=d.last||0;S.loading=false;S.fresh=true;S.failed=false;
  }).catch(function(){S.loading=false;S.fresh=true;S.failed=true});
}
function loadProf(){
  S.prof=null;S.profErr='';
  return A.api('app/community/profile'+(S.profFor?'?pseudo='+encodeURIComponent(S.profFor):'')).then(function(d){S.prof=d;if(d.self&&!S.ed)S.ed=null}).catch(function(e){S.profErr=(e&&e.message)||t('cm_load_err')});
}
function boot(){if(S.booting)return;S.booting=true;loadMe().then(function(){return loadFeed(false)}).then(function(){S.booting=false;A.refresh()})}
function go(v){S.stack.push(S.view);S.view=v;S.err='';A.refresh();try{window.scrollTo(0,0)}catch(e){}}
function back(){S.view=S.stack.pop()||(S.root==='prof'?'profile':'feed');S.err='';if(S.view==='feed'){S.fresh=false;loadFeed(false).then(A.refresh)}else if(S.view==='profile'&&!S.profFor){loadProf().then(A.refresh)}A.refresh()}
function openProf(pseudo){S.profFor=pseudo||'';S.ptab='act';S.prof=null;go('profile');loadProf().then(A.refresh)}
/* ---------- utilitaires ---------- */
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
  if(it.kind==='strength'&&it.min)o.unshift([t('cm_min',{n:it.min}),'']);
  return o.map(function(x){return '<span class="cm-st"><b>'+esc(x[0])+'</b>'+(x[1]?' '+esc(x[1]):'')+'</span>'}).join('');
}
function avatar(pseudo,id,cls){
  var ini=esc(String(pseudo||'?').charAt(0).toUpperCase());
  return id?'<span class="cm-av '+(cls||'')+'"><img class="cm-avimg" decoding="async" loading="lazy" src="/api/app/photo?id='+id+'" alt="" data-ini="'+ini+'"></span>':'<span class="cm-av '+(cls||'')+'">'+ini+'</span>';
}
function thumbs(ids,mine){
  if(!ids||!ids.length)return '';
  return '<div class="cm-ph n'+Math.min(ids.length,4)+'">'+ids.slice(0,4).map(function(id,i){return '<button type="button" class="cm-th" data-lb="'+ids.join(',')+'" data-i="'+i+'" data-mine="'+(mine?1:0)+'"><img loading="lazy" decoding="async" src="/api/app/photo?id='+id+'" alt=""></button>'}).join('')+'</div>';
}
/* ---------- photos ---------- */
function drawOut(src,w,h,max,res,rej){var r=Math.min(1,max/Math.max(w,h)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(w*r));cv.height=Math.max(1,Math.round(h*r));cv.getContext('2d').drawImage(src,0,0,cv.width,cv.height);cv.toBlob(function(b){b?res(b):rej(new Error('x'))},'image/jpeg',.82)}
function resize(file,max){return new Promise(function(res,rej){
  if(window.createImageBitmap){createImageBitmap(file,{imageOrientation:'from-image'}).then(function(bm){drawOut(bm,bm.width,bm.height,max,res,rej)}).catch(function(){viaData()});return}
  viaData();
  function viaData(){var fr=new FileReader();fr.onload=function(){var img=new Image();img.onload=function(){drawOut(img,img.width,img.height,max,res,rej)};img.onerror=function(){rej(new Error('x'))};img.src=fr.result};fr.onerror=function(){rej(new Error('x'))};fr.readAsDataURL(file)}
})}
function upload(file,q){
  return resize(file,1600).then(function(b){return fetch('/api/app/photo-upload?'+q,{method:'POST',credentials:'same-origin',headers:{'content-type':'image/jpeg'},body:b}).then(function(r){return r.json().catch(function(){return{}}).then(function(d){if(!r.ok)throw new Error(d.error||'?');return d})})}).catch(function(e){throw new Error(e&&e.message&&e.message!=='x'?e.message:t('ph_err'))});
}
function openLb(ids,i,mine,after){
  var old=document.querySelector('.cm-lb');if(old)old.remove();
  var d=document.createElement('div');d.className='cm-lb';
  function draw(){
    d.innerHTML='<button type="button" class="cm-lbx" data-x="1" aria-label="close">'+ic('x',22)+'</button><img src="/api/app/photo?id='+ids[i]+'" alt="">'
     +(ids.length>1?'<button type="button" class="cm-lbn l" data-n="-1" aria-label="prev">'+ic('left',22)+'</button><button type="button" class="cm-lbn r" data-n="1" aria-label="next">'+ic('right',22)+'</button>':'')
     +'<div class="cm-lbb">'+(mine?'<button type="button" class="btn alt sm" data-a="del">'+esc(t('ph_del'))+'</button>':'<button type="button" class="btn alt sm" data-a="rep">'+esc(t('ph_report'))+'</button>')+'</div>';
  }
  draw();document.body.appendChild(d);
  d.onclick=function(e){
    var b=e.target.closest('button');
    if(!b){if(e.target===d)d.remove();return}
    if(b.dataset.x)return d.remove();
    if(b.dataset.n){i=(i+ +b.dataset.n+ids.length)%ids.length;return draw()}
    if(b.dataset.a==='del'){b.disabled=true;A.api('app/photo-del',{id:+ids[i]}).then(function(){d.remove();if(after)after()}).catch(function(){b.disabled=false;A.toast(t('e_net'))})}
    if(b.dataset.a==='rep'){b.disabled=true;A.api('app/community/report',{kind:'photo',id:+ids[i]}).then(function(){A.toast(t('ph_reported'));d.remove()}).catch(function(){b.disabled=false})}
  };
}
function afterPhoto(){S.fresh=false;var p=[loadFeed(false)];if(S.view==='profile'&&!S.profFor)p.push(loadProf());Promise.all(p).then(A.refresh)}
function fileBtn(label,attr,cls){return '<label class="btn alt sm cm-file '+(cls||'')+'">'+ic('camera',16)+esc(label)+'<input type="file" accept="image/*" class="cm-fi" '+attr+'></label>'}
/* bloc photos réutilisable (détail d'une séance dans l'onglet Séances) */
function photoStrip(wid,ids){return '<div class="cm-strip">'+thumbs(ids,true)+fileBtn(t('ph_add'),'data-up="'+wid+'"')+'<p class="muted small" style="margin:6px 0 0">'+esc(t('ph_note'))+'</p></div>'}
function bindStrip(root,done){
  [].forEach.call(root.querySelectorAll('[data-lb]'),function(b){b.onclick=function(){openLb(b.dataset.lb.split(',').map(Number),+b.dataset.i,true,done)}});
  [].forEach.call(root.querySelectorAll('input[data-up]'),function(inp){inp.onchange=function(){var f=inp.files&&inp.files[0];if(!f)return;A.toast('…');upload(f,'workout='+inp.dataset.up).then(function(){A.toast(t('ph_added'));if(done)done()}).catch(function(e){A.toast(e.message)});inp.value=''}});
}
/* ---------- fil ---------- */
function visChip(it){
  var c=VC[it.vis]||VC.private,l=t('cm_v_'+(it.vis||'private'));
  if(it.mine)return '<label class="cm-vis" style="--c:'+c+'">'+esc(l)+'<select data-vis="'+it.id+'" aria-label="'+esc(t('cm_vis_t'))+'"><option value="default">'+esc(t('cm_vis_def'))+'</option><option value="private"'+(it.vis==='private'?' selected':'')+'>'+esc(t('cm_v_private'))+'</option><option value="friends"'+(it.vis==='friends'?' selected':'')+'>'+esc(t('cm_v_friends'))+'</option>'+(S.me&&S.me.maxPublic!==false&&S.me.acct!=='private'?'<option value="public"'+(it.vis==='public'?' selected':'')+'>'+esc(t('cm_v_public'))+'</option>':'')+'</select></label>';
  return '<span class="cm-vis" style="--c:'+c+'">'+esc(l)+'</span>';
}
function card(it,inProf){
  var kindL=it.kind==='run'?t('cm_run'):it.kind==='strength'?t('cm_str'):t('cm_oth'),icn=it.kind==='run'?'run':it.kind==='strength'?'train':'bolt';
  var h='<article class="card cm-card"><div class="cm-h">'+(inProf?'':'<button type="button" class="cm-ava" data-prof="'+(it.mine?'':esc(it.who))+'">'+avatar(it.who,it.av)+'</button>')+'<div class="cm-who">'+(inProf?'':'<button type="button" class="cm-name" data-prof="'+(it.mine?'':esc(it.who))+'"><b>'+esc(it.mine?t('cm_you'):it.who)+'</b></button>')+'<span>'+esc(dl(it.day))+(it.d&&it.d.src==='strava'?' · '+esc(t('cm_strava')):'')+'</span></div>'+visChip(it)+'</div>'
   +'<div class="cm-t">'+ic(icn,18)+'<span>'+esc(it.title||kindL)+'</span></div><div class="cm-sts">'+stats(it)+'</div>'+thumbs(it.photos,it.mine);
  h+='<div class="cm-f">'+(it.mine?fileBtn(t('ph_add'),'data-up="'+it.id+'"','sm2'):'')+'<button type="button" class="cm-k'+(it.liked?' on':'')+'" data-k="'+it.id+'"'+(it.mine||inProf?' disabled':'')+' aria-label="kudos">'+ic('heart',18)+'<span>'+(it.kudos||0)+'</span></button></div></article>';
  return h;
}
/* ---------- confidentialité ---------- */
function privForm(first){
  var m=S.me||{},cur=S.draftVis||'friends',acct=m.minor?'private':(S.draftAcct||m.acct||'public');
  var opts=['private','friends','public'].map(function(v){
    var dis=v==='public'&&(m.maxPublic===false||acct==='private');
    return '<label class="cm-opt'+(cur===v?' on':'')+(dis?' off':'')+'" style="--c:'+VC[v]+'"><input type="radio" name="cmv" value="'+v+'"'+(cur===v?' checked':'')+(dis?' disabled':'')+'><b>'+esc(t('cm_v_'+v))+'</b><span>'+esc(t('cm_v_'+v+'_d'))+'</span></label>';
  }).join('');
  var accts=['public','private'].map(function(v){
    var dis=m.minor&&v==='public';
    return '<label class="cm-opt'+(acct===v?' on':'')+(dis?' off':'')+'" style="--c:'+(v==='public'?VC.public:VC.friends)+'"><input type="radio" name="cma" value="'+v+'"'+(acct===v?' checked':'')+(dis?' disabled':'')+'><b>'+esc(t('cm_acct_'+v))+'</b><span>'+esc(t('cm_acct_'+v+'_d'))+'</span></label>';
  }).join('');
  var h='<h3 class="cm-sub" style="margin-top:0">'+esc(t('cm_acct_t'))+'</h3><div class="cm-opts">'+accts+'</div>'+(m.minor?'<p class="muted cm-note">'+esc(t('cm_acct_minor'))+'</p>':'')
   +'<h3 class="cm-sub">'+esc(t('cm_vis_def_t'))+'</h3><div class="cm-opts">'+opts+'</div>'+(m.maxPublic===false?'<p class="muted cm-note">'+esc(t('cm_minor'))+'</p>':'')
   +(cur!=='private'?'<label class="cm-lab">'+esc(t('cm_pseudo'))+'<input class="cm-inp" id="cmps" maxlength="20" autocapitalize="off" autocomplete="off" value="'+esc(S.draftPseudo)+'"></label><p class="muted cm-note">'+esc(t('cm_pseudo_h'))+'</p>':'');
  if(!first)h+='<div class="cm-sw"><div><b>'+esc(t('cm_hidef'))+'</b><span class="muted small">'+esc(t('cm_hidef_d'))+'</span></div><button type="button" class="tg'+(S.draftHidef?' on':'')+'" data-cm="hidef" role="switch" aria-checked="'+(S.draftHidef?'true':'false')+'"><i></i></button></div>';
  return h+'<p class="cm-err" id="cmerr">'+esc(S.err)+'</p><button class="btn" type="button" data-cm="save">'+esc(t('cm_ok'))+'</button><p class="muted cm-note">'+esc(t('cm_priv_note'))+'</p>';
}
/* ---------- profil ---------- */
function sexLabel(x){return t('sx_'+x)}
function chips(f,show){
  var c=[];
  if(f.city&&(!show||show.city))c.push(ic('pin',14)+' '+esc(f.city));
  (f.sports||[]).forEach(function(s){if(!show||show.sports)c.push(esc(t('ps_'+s)))});
  if(f.sexe&&(!show||show.sexe))c.push(esc(sexLabel(f.sexe)));
  if(f.age&&(!show||show.age))c.push(esc(f.age+' '+t('ed_age').toLowerCase()));
  if(f.poids&&(!show||show.poids))c.push(esc(f.poids+' kg'));
  if(f.taille&&(!show||show.taille))c.push(esc(f.taille+' cm'));
  return c.length?'<div class="pr-chips">'+c.map(function(x){return '<span>'+x+'</span>'}).join('')+'</div>':'';
}
function profileView(){
  var p=S.prof;
  if(S.profErr)return '<p class="muted">'+esc(S.profErr)+'</p>';
  if(!p)return '<p class="muted">…</p>';
  var self=p.self,f=self?p.edit:(p.fields||{}),cn=p.counts||{};
  var nm=self?(p.edit.prenom&&p.edit.show.prenom?p.edit.prenom:''):(f.prenom||'');
  var h='<div class="pr-head">'+(self?'<label class="pr-avl">'+avatar(p.pseudo||p.edit.prenom,p.edit.avatar,'xl')+'<span class="pr-cam">'+ic('camera',16)+'</span><input type="file" accept="image/*" class="cm-fi" data-av="1"></label>':avatar(p.pseudo,p.avatar,'xl'))
   +'<div class="pr-id"><h2>'+esc(p.pseudo||p.edit.prenom||'')+'</h2>'+(nm?'<span class="muted">'+esc(nm)+'</span>':'')
   +'<div class="pr-cnt"><button type="button" data-fl="followers"><b>'+(cn.followers||0)+'</b> '+esc(t('pr_followers'))+'</button>'+(cn.following!=null?'<button type="button" data-fl="following"><b>'+cn.following+'</b> '+esc(t('pr_following'))+'</button>':'')+'</div></div></div>';
  var bio=self?(p.edit.bio||''):(f.bio||'');
  h+=bio?'<p class="pr-bio">'+esc(bio)+'</p>':(self?'<p class="muted pr-bio">'+esc(t('pr_nobio'))+'</p>':'');
  h+=chips(f,self?p.edit.show:null);
  if(self)h+='<div class="pr-btns"><button class="btn alt sm" type="button" data-cm="edit">'+esc(t('pr_edit'))+'</button><button class="btn alt sm" type="button" data-cm="priv">'+ic('lock',16)+esc(t('pr_priv'))+'</button></div>';
  else{
    var st=p.state,lab=st==='following'?t('pr_subscribed'):st==='requested'?t('pr_requested'):(p.acct==='private'?t('pr_request'):t('pr_follow'));
    h+='<div class="pr-btns"><button class="btn'+(st==='none'?'':' alt')+' sm" type="button" data-pf="'+(st==='none'?'follow':st==='requested'?'cancel':'unfollow')+'">'+esc(lab)+'</button></div>';
  }
  if(p.locked)return h+'<div class="card cm-lock">'+ic('lock',26)+'<b>'+esc(t('pr_locked'))+'</b><span class="muted">'+esc(t('pr_locked_d'))+'</span></div>';
  if(p.stats)h+='<p class="muted pr-stats">'+esc(t(p.stats.n30===1?'pr_stats1':'pr_stats',{n:p.stats.n30,km:String(p.stats.km30).replace('.',A.lang()==='en'?'.':',')}))+'</p>';
  h+='<div class="seg"><button type="button" data-pt="act" class="'+(S.ptab==='act'?'on':'')+'">'+esc(t('pr_tab_act'))+'</button><button type="button" data-pt="gal" class="'+(S.ptab==='gal'?'on':'')+'">'+esc(t('pr_tab_gal'))+'</button></div>';
  if(S.ptab==='act'){
    h+=(p.acts&&p.acts.length)?p.acts.map(function(a){return card(Object.assign({mine:!!self,who:p.pseudo,kudos:0},a),true)}).join(''):'<p class="muted">'+esc(t('pr_no_act'))+'</p>';
  }else{
    h+=(p.gallery&&p.gallery.length)?'<div class="pr-gal">'+p.gallery.map(function(id,i){return '<button type="button" class="cm-th" data-lb="'+p.gallery.join(',')+'" data-i="'+i+'" data-mine="'+(self?1:0)+'"><img loading="lazy" decoding="async" src="/api/app/photo?id='+id+'" alt=""></button>'}).join('')+'</div>':'<p class="muted">'+esc(t('pr_no_gal'))+'</p>';
  }
  if(!self&&p.uid)h+='<p style="text-align:center;margin:18px 0 0"><button type="button" class="linkbtn" data-rp="'+p.uid+'">'+ic('flag',14)+' '+esc(t('pr_report'))+'</button></p>';
  return h;
}
function editView(){
  var e=S.ed,m=S.me||{},minor=!!(m.minor);
  var sp=SPORTS.map(function(s){var on=e.sports.indexOf(s)>=0;return '<button type="button" class="chip'+(on?' on':'')+'" data-sp="'+s+'">'+esc(t('ps_'+s))+'</button>'}).join('');
  var sx=['h','f','x'].map(function(x){return '<button type="button" class="chip'+(e.sexe===x?' on':'')+'" data-sx="'+x+'">'+esc(sexLabel(x))+'</button>'}).join('');
  var sw=SHOW.map(function(k){if(minor&&k==='city')return '';return '<div class="cm-sw"><div><b>'+esc(t('sw_'+k))+'</b></div><button type="button" class="tg'+(e.show[k]?' on':'')+'" data-sh="'+k+'" role="switch" aria-checked="'+(e.show[k]?'true':'false')+'"><i></i></button></div>'}).join('');
  return '<div class="card"><label class="cm-lab">'+esc(t('ed_first'))+'<input class="cm-inp" id="ed_prenom" maxlength="30" value="'+esc(e.prenom)+'"></label>'
   +'<label class="cm-lab">'+esc(t('ed_bio'))+'<textarea class="cm-inp" id="ed_bio" maxlength="160" rows="3" placeholder="'+esc(t('ed_bio_ph'))+'">'+esc(e.bio)+'</textarea></label><p class="muted cm-note" id="ed_cnt">'+(e.bio||'').length+'/160</p>'
   +'<label class="cm-lab">'+esc(t('ed_city'))+'<input class="cm-inp" id="ed_city" maxlength="40" '+(minor?'disabled placeholder="'+esc(t('ed_city_minor'))+'"':'value="'+esc(e.city)+'"')+'></label>'
   +'<div class="cm-lab">'+esc(t('ed_sports'))+'</div><div class="chips">'+sp+'</div>'
   +'<div class="cm-lab" style="margin-top:12px">'+esc(t('ed_sex'))+'</div><div class="chips">'+sx+'</div>'
   +'<div class="cm-3"><label class="cm-lab">'+esc(t('ed_age'))+'<input class="cm-inp" id="ed_age" type="number" inputmode="numeric" value="'+esc(e.age||'')+'"></label><label class="cm-lab">'+esc(t('ed_w'))+'<input class="cm-inp" id="ed_w" type="number" inputmode="decimal" value="'+esc(e.poids||'')+'"></label><label class="cm-lab">'+esc(t('ed_h'))+'<input class="cm-inp" id="ed_h" type="number" inputmode="numeric" value="'+esc(e.taille||'')+'"></label></div></div>'
   +'<div class="sechead"><h2>'+esc(t('ed_show'))+'</h2></div><p class="muted cm-note" style="margin-top:0">'+esc(t('ed_show_d'))+'</p><div class="card">'+sw+'</div>'
   +(e.avatar?'<p style="margin:14px 0 0"><button type="button" class="linkbtn" data-cm="rmav">'+esc(t('ed_photo_del'))+'</button></p>':'')
   +'<p class="cm-err" id="cmerr">'+esc(S.err)+'</p><button class="btn" type="button" data-cm="saveprof">'+esc(t('ed_save'))+'</button>';
}
function followsView(){
  var src=S.flSrc==='me',m=S.me||{},p=S.prof||{};
  var lists=src?{followers:m.followers||[],following:m.following||[],requests:m.incoming||[]}:{followers:p.followers||[],following:p.following||[],requests:[]};
  var tabs=['followers','following'].concat(src&&(m.incoming||[]).length?['requests']:[]).concat(src&&(m.outgoing||[]).length?['sent']:[]);
  if(src&&S.fl==='sent'&&!(m.outgoing||[]).length)S.fl='followers';
  var cur=S.fl==='sent'?(m.outgoing||[]):lists[S.fl]||[];
  var seg='<div class="seg">'+tabs.map(function(k){var n=k==='sent'?(m.outgoing||[]).length:(lists[k]||[]).length;return '<button type="button" data-ft="'+k+'" class="'+(S.fl===k?'on':'')+'">'+esc(k==='sent'?t('cm_out'):t('fl_'+k))+' <small>'+n+'</small></button>'}).join('')+'</div>';
  var hid=!src&&S.fl==='following'&&p.followingHidden;
  var rows=hid?'<p class="muted">'+esc(t('fl_hidden'))+'</p>':cur.length?cur.map(function(n){
    var btn='';
    if(src){
      if(S.fl==='followers')btn='<button class="btn alt sm" type="button" data-cmf="remove" data-p="'+esc(n)+'">'+esc(t('fl_remove'))+'</button>';
      else if(S.fl==='following')btn='<button class="btn alt sm" type="button" data-cmf="unfollow" data-p="'+esc(n)+'">'+esc(t('fl_unf'))+'</button>';
      else if(S.fl==='requests')btn='<button class="btn sm" type="button" data-cmf="accept" data-p="'+esc(n)+'">'+esc(t('cm_accept'))+'</button><button class="btn alt sm" type="button" data-cmf="decline" data-p="'+esc(n)+'">'+esc(t('cm_decline'))+'</button>';
      else btn='<button class="btn alt sm" type="button" data-cmf="cancel" data-p="'+esc(n)+'">'+esc(t('cm_cancel'))+'</button>';
    }
    return '<div class="cm-fr"><button type="button" class="cm-fl" data-prof="'+esc(n)+'">'+avatar(n,null,'s')+'<b>'+esc(n)+'</b></button><span class="cm-fb">'+btn+'</span></div>';
  }).join(''):'<p class="muted">'+esc(t('fl_none'))+'</p>';
  return seg+rows;
}
function searchView(){
  var body=S.res===null?'<p class="muted">'+esc(t('se_hint'))+'</p>':S.res.length?S.res.map(function(r){return '<div class="cm-fr"><button type="button" class="cm-fl" data-prof="'+esc(r.pseudo)+'">'+avatar(r.pseudo,null,'s')+'<b>'+esc(r.pseudo)+'</b>'+(r.priv?ic('lock',14):'')+'</button></div>'}).join(''):'<p class="muted">'+esc(t('se_none'))+'</p>';
  return '<input class="cm-inp" id="cmq" maxlength="20" autocapitalize="off" autocomplete="off" placeholder="'+esc(t('se_ph'))+'" value="'+esc(S.q)+'"><div id="cmres" style="margin-top:10px">'+body+'</div>';
}
/* ---------- vue principale ---------- */
function titleOf(){return S.view==='profile'?(S.profFor?'':t('pr_you')):S.view==='edit'?t('ed_title'):S.view==='priv'?t('pr_priv'):S.view==='follows'?t('fl_followers')+' · '+t('fl_following'):S.view==='search'?t('cm_search'):t('cm_title')}
function view(){return render('comm')}
function viewProf(){return render('prof')}
function render(rt){
  S.root=rt;
  if(!S.me&&!S.booting)boot();
  var m=S.me,top='<div class="top">'+A.brand()+'</div>';
  if(!m)return top+'<div class="cm-head"><h1>'+esc(t('cm_title'))+'</h1></div><p class="muted">…</p>';
  if(!m.answered)return top+'<div class="cm-head"><h1>'+esc(t('cm_title'))+'</h1></div><div class="card"><h2 style="margin:0 0 6px">'+esc(t('cm_q'))+'</h2><p class="muted" style="margin:0 0 14px">'+esc(t('cm_qd'))+'</p>'+privForm(true)+'</div>';
  if(S.view==='feed'&&rt==='prof'){S.view='profile';S.profFor='';S.stack=[];loadProf().then(A.refresh)}
  var profRoot=S.root==='prof'&&S.view==='profile'&&!S.profFor&&!S.stack.length;
  if(S.view==='feed'){
    var badge=(m.incoming||[]).length;
    var seg='<div class="seg"><button type="button" data-cms="all" class="'+(S.scope==='all'?'on':'')+'">'+esc(t('cm_all'))+'</button><button type="button" data-cms="following" class="'+(S.scope==='following'?'on':'')+'">'+esc(t('cm_fr'))+'</button></div>';
    var body=S.failed?'<p class="muted">'+esc(t('cm_load_err'))+'</p>':!S.fresh?'<p class="muted">…</p>':S.items.length?S.items.map(function(i){return card(i)}).join('')+(S.more?'<button class="btn alt" type="button" data-cm="more">'+esc(t('cm_more'))+'</button>':''):'<p class="muted">'+esc(S.scope==='following'?t('cm_empty_f'):t('cm_empty'))+'</p>';
    return top+'<div class="cm-head"><h1>'+esc(t('cm_title'))+'</h1><span class="cm-hb"><button class="iconbtn" type="button" data-cm="search" aria-label="'+esc(t('cm_search'))+'">'+ic('search',20)+'</button><button class="iconbtn cm-me" type="button" data-cm="me" aria-label="'+esc(t('pr_you'))+'">'+ic('user',20)+(badge?'<i class="cm-dot">'+badge+'</i>':'')+'</button></span></div><p class="muted" style="margin:0 0 6px">'+esc(t('cm_sub'))+'</p>'+seg+body;
  }
  var inner=S.view==='profile'?profileView():S.view==='edit'?(S.ed?editView():''):S.view==='priv'?'<div class="card">'+privForm(false)+'</div>':S.view==='follows'?followsView():searchView();
  if(profRoot)return top+'<div class="cm-head"><h1>'+esc(t('t_prof'))+'</h1><span class="cm-hb"><button class="iconbtn" type="button" data-cm="search" aria-label="'+esc(t('cm_search'))+'">'+ic('search',20)+'</button><button class="iconbtn" type="button" data-cm="settings" aria-label="'+esc(t('pr_settings'))+'">'+ic('gear',20)+'</button></span></div>'+inner;
  return top+'<div class="cm-head"><button class="iconbtn" type="button" data-cm="back" aria-label="back">'+ic('left',20)+'</button><h1 class="cm-h1s">'+esc(titleOf())+'</h1><span></span></div>'+inner;
}
/* ---------- événements ---------- */
function bind(root){
  var q=function(s){return root.querySelector(s)},qa=function(s){return [].slice.call(root.querySelectorAll(s))};
  qa('img.cm-avimg').forEach(function(im){im.addEventListener('error',function(){var s=document.createElement('span');s.textContent=im.dataset.ini||'?';im.replaceWith(s)})});
  qa('input[name=cmv]').forEach(function(r){r.onchange=function(){var p=q('#cmps');if(p)S.draftPseudo=p.value;S.draftVis=r.value;S.err='';A.refresh()}});
  qa('input[name=cma]').forEach(function(r){r.onchange=function(){var p=q('#cmps');if(p)S.draftPseudo=p.value;S.draftAcct=r.value;if(r.value==='private'&&S.draftVis==='public')S.draftVis='friends';S.err='';A.refresh()}});
  var ps=q('#cmps');if(ps)ps.oninput=function(){S.draftPseudo=ps.value};
  /* éditeur */
  if(S.view==='edit'&&S.ed){
    var E=S.ed,bind1=function(id,k){var el=q('#'+id);if(el)el.oninput=function(){E[k]=el.value;if(k==='bio'){var c=q('#ed_cnt');if(c)c.textContent=el.value.length+'/160'}}};
    bind1('ed_prenom','prenom');bind1('ed_bio','bio');bind1('ed_city','city');bind1('ed_age','age');bind1('ed_w','poids');bind1('ed_h','taille');
    qa('[data-sp]').forEach(function(b){b.onclick=function(){var s=b.dataset.sp,i=E.sports.indexOf(s);if(i>=0)E.sports.splice(i,1);else if(E.sports.length<3)E.sports.push(s);else A.toast(t('ed_sports'));A.refresh()}});
    qa('[data-sx]').forEach(function(b){b.onclick=function(){E.sexe=b.dataset.sx;A.refresh()}});
    qa('[data-sh]').forEach(function(b){b.onclick=function(){E.show[b.dataset.sh]=!E.show[b.dataset.sh];A.refresh()}});
  }
  qa('[data-cm]').forEach(function(b){b.onclick=function(){
    var a=b.dataset.cm;
    if(a==='back')return back();
    if(a==='settings'){A.go('me');return}
    if(a==='search'){S.q='';S.res=null;go('search');return}
    if(a==='me'){S.flSrc='me';openProf('');return}
    if(a==='more'){loadFeed(true).then(A.refresh);return}
    if(a==='priv'){S.draftVis=S.me.vis;S.draftAcct=S.me.acct;S.draftHidef=!!S.me.hidef;go('priv');return}
    if(a==='edit'){var e=S.prof.edit;S.ed={prenom:e.prenom||'',bio:e.bio||'',city:e.city||'',sports:(e.sports||[]).slice(),sexe:e.sexe||'',age:e.age||'',poids:e.poids||'',taille:e.taille||'',show:Object.assign({},e.show),avatar:e.avatar};go('edit');return}
    if(a==='hidef'){var p=q('#cmps');if(p)S.draftPseudo=p.value;S.draftHidef=!S.draftHidef;A.refresh();return}
    if(a==='save'){
      var body={vis:S.draftVis||'friends',acct:S.draftAcct||S.me.acct,hidef:!!S.draftHidef};if(body.vis!=='private')body.pseudo=(q('#cmps')||{}).value||S.draftPseudo;
      b.disabled=true;A.api('app/community/settings',body).then(function(){S.err='';S.items=[];S.fresh=false;return loadMe().then(function(){if(S.view==='priv')return;return loadFeed(false)})}).then(function(){A.toast(t('cm_saved'));if(S.view==='priv'){S.stack=[];S.view='feed';S.fresh=false;return loadFeed(false)}}).then(A.refresh).catch(function(x){b.disabled=false;S.err=(x&&x.message)||t('cm_load_err');var e=q('#cmerr');if(e)e.textContent=S.err});
    }
    if(a==='saveprof'){
      var E2=S.ed;b.disabled=true;
      A.api('app/community/profile',{prenom:E2.prenom,bio:E2.bio,city:E2.city,sports:E2.sports,sexe:E2.sexe,age:E2.age,poids:E2.poids,taille:E2.taille,show:E2.show}).then(function(){A.toast(t('ed_saved'));return 0}).then(function(){S.ed=null;S.stack.pop();S.view='profile';return Promise.all([loadProf(),loadMe(),A.reloadUser?A.reloadUser():null])}).then(A.refresh).catch(function(x){b.disabled=false;S.err=(x&&x.message)||t('cm_load_err');var e=q('#cmerr');if(e)e.textContent=S.err});
    }
    if(a==='rmav'){A.api('app/photo-del',{id:S.ed.avatar}).then(function(){S.ed.avatar=null;return loadProf()}).then(A.refresh)}
  }});
  qa('[data-prof]').forEach(function(b){b.onclick=function(){S.flSrc='me';openProf(b.dataset.prof)}});
  qa('[data-fl]').forEach(function(b){b.onclick=function(){S.fl=b.dataset.fl;S.flSrc=S.prof&&S.prof.self?'me':'prof';go('follows')}});
  qa('[data-ft]').forEach(function(b){b.onclick=function(){S.fl=b.dataset.ft;A.refresh()}});
  qa('[data-pt]').forEach(function(b){b.onclick=function(){S.ptab=b.dataset.pt;A.refresh()}});
  qa('[data-pf]').forEach(function(b){b.onclick=function(){b.disabled=true;A.api('app/community/friend',{action:b.dataset.pf,pseudo:S.profFor}).then(function(){return Promise.all([loadProf(),loadMe()])}).then(A.refresh).catch(function(x){b.disabled=false;A.toast(x.message||t('cm_load_err'))})}});
  qa('[data-rp]').forEach(function(b){b.onclick=function(){A.api('app/community/report',{kind:'profile',id:+b.dataset.rp}).then(function(){A.toast(t('ph_reported'))}).catch(function(){})}});
  qa('[data-cmf]').forEach(function(b){b.onclick=function(){b.disabled=true;A.api('app/community/friend',{action:b.dataset.cmf,pseudo:b.dataset.p}).then(function(){S.items=[];S.fresh=false;return loadMe()}).then(function(){S.fresh=false;return loadFeed(false)}).then(A.refresh).catch(function(x){b.disabled=false;A.toast(x.message||t('cm_load_err'))})}});
  qa('[data-cms]').forEach(function(b){b.onclick=function(){if(S.scope===b.dataset.cms)return;S.scope=b.dataset.cms;S.fresh=false;S.items=[];A.refresh();loadFeed(false).then(A.refresh)}});
  qa('[data-k]').forEach(function(b){b.onclick=function(){var id=+b.dataset.k;A.api('app/community/kudos',{id:id}).then(function(d){S.items.forEach(function(i){if(i.id===id){i.liked=d.liked;i.kudos=d.kudos}});A.refresh()}).catch(function(){})}});
  qa('[data-vis]').forEach(function(s){s.onchange=function(){var id=+s.dataset.vis;A.api('app/community/vis',{id:id,vis:s.value}).then(function(){S.fresh=false;return loadFeed(false)}).then(function(){return S.view==='profile'&&!S.profFor?loadProf():0}).then(A.refresh).catch(function(x){A.toast(x.message||t('cm_load_err'))})}});
  qa('[data-lb]').forEach(function(b){b.onclick=function(){openLb(b.dataset.lb.split(',').map(Number),+b.dataset.i,b.dataset.mine==='1',afterPhoto)}});
  qa('input[data-up]').forEach(function(inp){inp.onchange=function(){var f=inp.files&&inp.files[0];if(!f)return;A.toast('…');upload(f,'workout='+inp.dataset.up).then(function(){A.toast(t('ph_added'));afterPhoto()}).catch(function(e){A.toast(e.message)});inp.value=''}});
  qa('input[data-av]').forEach(function(inp){inp.onchange=function(){var f=inp.files&&inp.files[0];if(!f)return;A.toast('…');upload(f,'avatar=1').then(function(){return loadProf()}).then(function(){A.toast(t('ed_saved'));A.refresh()}).catch(function(e){A.toast(e.message)});inp.value=''}});
  var qi=q('#cmq');if(qi){var tm;qi.oninput=function(){S.q=qi.value;clearTimeout(tm);tm=setTimeout(function(){var v=S.q.trim();if(v.length<2){S.res=null;var r=q('#cmres');if(r)r.innerHTML='<p class="muted">'+esc(t('se_hint'))+'</p>';return}
    A.api('app/community/search?q='+encodeURIComponent(v)).then(function(d){S.res=d.users||[];var r=q('#cmres');if(r){r.innerHTML=S.res.length?S.res.map(function(x){return '<div class="cm-fr"><button type="button" class="cm-fl" data-prof="'+esc(x.pseudo)+'">'+avatar(x.pseudo,null,'s')+'<b>'+esc(x.pseudo)+'</b>'+(x.priv?ic('lock',14):'')+'</button></div>'}).join(''):'<p class="muted">'+esc(t('se_none'))+'</p>';bind(r)}}).catch(function(){})},250)}}
}
window.HC_COMM={view:view,viewProf:viewProf,openProf:function(){S.root='prof';S.view='profile';S.profFor='';S.ptab='act';S.stack=[];S.err='';loadProf().then(A.refresh)},bind:bind,photoStrip:photoStrip,bindStrip:bindStrip,reset:function(){S.me=null;S.fresh=false;S.items=[];S.view='feed';S.stack=[];S.prof=null;S.ed=null},open:function(){S.root='comm';S.view='feed';S.stack=[];if(S.me&&S.me.answered){S.fresh=false;loadFeed(false).then(A.refresh)}}};
})();

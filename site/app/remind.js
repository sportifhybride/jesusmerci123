/* Rappels : notifications push à l'heure choisie */
(function(){
'use strict';
var A=window.HC_APP,t=A.t,esc=A.esc,U=window.HC_UI,sheet=null,st=null;
function supported(){return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window}
function tz(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Paris'}catch(e){return 'Europe/Paris'}}
function key2arr(k){var p='='.repeat((4-k.length%4)%4),b=(k+p).replace(/-/g,'+').replace(/_/g,'/'),r=atob(b),o=new Uint8Array(r.length);for(var i=0;i<r.length;i++)o[i]=r.charCodeAt(i);return o}
function save(extra){return A.api('app/reminders',Object.assign({times:st.times,tz:tz(),enabled:true,motiv:st.motiv||'',water:!!st.water,sleep:st.sleep||'',weekly:!!st.weekly},extra||{}))}
function draw(){
  var sh=sheet.sh,perm=supported()?Notification.permission:'unsupported';
  var h='<div class="grab"></div><div class="sh-head"><h2>'+esc(t('rm_title'))+'</h2><button class="iconbtn" type="button" data-x="1" aria-label="close">'+U.icon('x')+'</button></div><p class="muted small" style="margin-top:0">'+esc(t('rm_sub'))+'</p>';
  if(!supported())h+='<div class="help"><p style="margin:0">'+esc(t('rm_unsup'))+'</p></div>';
  else if(perm==='denied')h+='<div class="help"><p style="margin:0">'+esc(t('rm_denied'))+'</p></div>';
  else if(!st.push)h+='<button class="btn" type="button" data-r="on">'+esc(t('rm_on'))+'</button>';
  else h+='<span class="pill">'+esc(t('rm_active'))+'</span>';
  h+='<div class="sechead"><h2>'+esc(t('rm_times'))+'</h2></div>';
  h+=st.times.length?'<div class="chips" style="margin-bottom:10px">'+st.times.map(function(x){return '<button type="button" class="chip on" data-r="del" data-t="'+x+'">'+x+' '+U.icon('x',14)+'</button>'}).join('')+'</div>':'<p class="muted small">'+esc(t('rm_none'))+'</p>';
  h+='<div class="row2"><input id="rmt" type="time" value="20:00" aria-label="'+esc(t('rm_times'))+'"><button class="btn alt sm" type="button" data-r="add" style="width:100%">'+esc(t('rm_add'))+'</button></div>';
  h+='<div class="chips sm" style="margin-top:10px">'+['08:00','12:30','18:00','21:00'].map(function(x){return '<button type="button" class="chip" data-r="quick" data-t="'+x+'">'+x+'</button>'}).join('')+'</div><div class="err" id="rmerr"></div>';
  h+='<div class="sechead"><h2>'+esc(t('mv_title'))+'</h2></div><p class="muted small" style="margin-top:0">'+esc(t('mv_sub'))+'</p><div class="row2"><button class="btn '+(st.motiv?'':'alt ')+'sm" type="button" data-r="mv" style="width:100%">'+esc(t(st.motiv?'mv_on':'mv_off'))+'</button><input id="mvt" type="time" value="'+esc(st.motiv||'08:00')+'" aria-label="'+esc(t('mv_time'))+'"></div>';
  h+='<div class="sechead"><h2>'+esc(t('rm_weekly'))+'</h2></div><p class="muted small" style="margin-top:0">'+esc(t('rm_weekly_d'))+'</p><button class="btn '+(st.weekly?'':'alt ')+'sm" type="button" data-r="wk" style="width:100%">'+esc(t(st.weekly?'rm_tg_on':'rm_tg_off'))+'</button>';
  h+='<div class="sechead"><h2>'+esc(t('rm_water'))+'</h2></div><p class="muted small" style="margin-top:0">'+esc(t('rm_water_d'))+'</p><button class="btn '+(st.water?'':'alt ')+'sm" type="button" data-r="wt" style="width:100%">'+esc(t(st.water?'rm_tg_on':'rm_tg_off'))+'</button>';
  h+='<div class="sechead"><h2>'+esc(t('rm_sleep'))+'</h2></div><p class="muted small" style="margin-top:0">'+esc(t('rm_sleep_d'))+'</p><div class="row2"><button class="btn '+(st.sleep?'':'alt ')+'sm" type="button" data-r="sl" style="width:100%">'+esc(t(st.sleep?'rm_tg_on':'rm_tg_off'))+'</button><input id="slt" type="time" value="'+esc(st.sleep||'22:00')+'" aria-label="'+esc(t('rm_sleep'))+'"></div>';
  if(st.push)h+='<button class="btn alt" type="button" data-r="off" style="margin-top:16px">'+esc(t('rm_off'))+'</button>';
  sh.innerHTML=h;
}
function err(m){var e=document.getElementById('rmerr');if(e)e.textContent=m||''}
function addTime(v){
  if(!/^\d{2}:\d{2}$/.test(v))return;if(st.times.indexOf(v)<0){if(st.times.length>=5)return err(t('rm_max'));st.times.push(v);st.times.sort()}
  err('');draw();save().catch(function(){err(t('net_err'))});
}
function open(){
  if(sheet)return;sheet=window.HC_TRAIN.u.openSheet(true,'rmd');sheet.sh.classList.add('pad');
  function close(){sheet.close();sheet=null}
  sheet.bg.onclick=close;st={times:[],push:false,key:''};sheet.sh.innerHTML='<div class="grab"></div><p class="muted">…</p>';
  A.api('app/reminders').then(function(d){st=d;draw()}).catch(function(){draw()});
  sheet.sh.onchange=function(e){if(e.target.id==='slt'&&st.sleep&&/^\d{2}:\d{2}$/.test(e.target.value)){st.sleep=e.target.value;save().catch(function(){err(t('net_err'))})}if(e.target.id==='mvt'&&st.motiv&&/^\d{2}:\d{2}$/.test(e.target.value)){st.motiv=e.target.value;save({motiv:st.motiv}).catch(function(){err(t('net_err'))})}};
  sheet.sh.onclick=function(e){
    if(e.target.closest('[data-x]'))return close();
    var b=e.target.closest('[data-r]');if(!b)return;var a=b.dataset.r;
    if(a==='add')addTime(document.getElementById('rmt').value);
    else if(a==='quick')addTime(b.dataset.t);
    else if(a==='mv'){
      if(!st.push&&!st.motiv)return err(t('mv_need'));
      var nv=st.motiv?'':(document.getElementById('mvt').value||'08:00');st.motiv=nv;draw();save({motiv:nv}).catch(function(){err(t('net_err'))});
    }
    else if(a==='wk'||a==='wt'||a==='sl'){
      if(!st.push)return err(t('mv_need'));
      if(a==='wk')st.weekly=!st.weekly;else if(a==='wt')st.water=!st.water;else st.sleep=st.sleep?'':(document.getElementById('slt').value||'22:00');
      draw();save().catch(function(){err(t('net_err'))});
    }
    else if(a==='del'){st.times=st.times.filter(function(x){return x!==b.dataset.t});draw();save().catch(function(){err(t('net_err'))})}
    else if(a==='on'){
      Notification.requestPermission().then(function(p){
        if(p!=='granted'){draw();return}
        return navigator.serviceWorker.ready.then(function(reg){return reg.pushManager.getSubscription().then(function(s){return s||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key2arr(st.key)})})}).then(function(sub){
          if(!st.times.length)st.times=['20:00'];if(st.weekly===undefined||st.weekly===false)st.weekly=true;
          return save({sub:sub.toJSON()}).then(function(){st.push=true;draw();A.toast(t('rm_saved'))})});
      }).catch(function(){err(t('rm_fail'))});
    }
    else if(a==='off'){
      navigator.serviceWorker.ready.then(function(reg){return reg.pushManager.getSubscription()}).then(function(s){return s?s.unsubscribe():0}).catch(function(){}).then(function(){return save({sub:null})}).then(function(){st.push=false;draw()}).catch(function(){err(t('net_err'))});
    }
  };
}
window.HC_REMIND={open:open};
})();

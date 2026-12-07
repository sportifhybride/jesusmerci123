/* Calculateur de saut : mesure la hauteur à partir du temps de vol (vidéo au ralenti), gratuit, sans envoi de la vidéo */
(function(){
'use strict';
var A=window.HC_APP,t=A.t,esc=A.esc,G=9.81;
var JUMPS=[['cmj_s','Saut vertical sans élan, 2 pieds, sans les bras (CMJ)'],['cmj_a','Saut vertical sans élan, 2 pieds, avec les bras (CMJ)'],['run1','Saut avec élan, 1 pied'],['run2','Saut avec élan, 2 pieds']];
var S=null;
function $(id){return document.getElementById(id)}
function reset(){S={url:null,fd:1/30,cap:240,takeoff:null,land:null,jump:'cmj_s',trials:{},step:'guide',plan:null,msg:''}}
reset();
function frameOf(v){return Math.round(v.currentTime/S.fd)}
function cm(tf){return G*tf*tf/8*100}
function flight(){if(S.takeoff==null||S.land==null||S.land<=S.takeoff)return null;return (S.land-S.takeoff)/S.cap}
function guide(){
  return '<div class="card"><div class="lbl">'+esc(t('sj_g_t'))+'</div>'
   +['sj_g1','sj_g2','sj_g3','sj_g4','sj_g5','sj_g6'].map(function(k){return '<p class="small" style="margin:7px 0">• '+esc(t(k))+'</p>'}).join('')+'</div>'
   +'<label class="btn" style="cursor:pointer">'+esc(t('sj_pick'))+'<input id="sjf" type="file" accept="video/*" hidden></label><p class="small muted" style="margin-top:10px">'+esc(t('sj_priv'))+'</p>';
}
function measure(){
  var fl=flight(),h=fl?cm(fl):null,prec=fl?(G*fl/4*(1/S.cap)*2*100):null;
  var jo=JUMPS.map(function(j){return '<option value="'+j[0]+'"'+(j[0]===S.jump?' selected':'')+'>'+esc(j[1])+'</option>'}).join('');
  var fo=[30,60,120,240,480].map(function(f){return '<option value="'+f+'"'+(f===S.cap?' selected':'')+'>'+f+' '+esc(t('sj_fps'))+'</option>'}).join('');
  var tr=S.trials[S.jump]||[];
  var tl=JUMPS.map(function(j){var a=S.trials[j[0]]||[];return a.length?'<div class="kv"><span>'+esc(j[1])+'</span><b>'+a.map(function(x){return x.toFixed(1)}).join(' · ')+' cm</b></div>':''}).join('');
  return '<div class="card" style="padding:10px"><video id="sjv" src="'+S.url+'" muted playsinline preload="auto" style="width:100%;border-radius:14px;background:#000;max-height:46vh"></video>'
   +'<input id="sjs" type="range" min="0" max="1000" value="0" style="width:100%;margin:10px 0 4px"><div class="small muted" style="display:flex;justify-content:space-between"><span id="sjt">'+esc(t('sj_frame'))+' 0</span><span id="sjw"></span></div>'
   +'<div class="row3" style="margin:8px 0"><button class="btn alt sm" data-st="-10" type="button">−10</button><button class="btn alt sm" data-st="-1" type="button">−1</button><button class="btn alt sm" data-st="1" type="button">+1</button></div>'
   +'<div class="row2"><button class="btn alt sm" data-st="10" type="button">+10</button><button class="btn alt sm" data-st="play" type="button">'+esc(t('sj_play'))+'</button></div></div>'
   +'<div class="row2"><button class="btn" id="sjto" type="button">'+esc(t('sj_to'))+(S.takeoff!=null?' ✓':'')+'</button><button class="btn" id="sjla" type="button">'+esc(t('sj_la'))+(S.land!=null?' ✓':'')+'</button></div>'
   +'<p class="small muted" style="margin:10px 0">'+esc(t('sj_how'))+'</p>'
   +'<div class="field"><label for="sjj">'+esc(t('sj_jump'))+'</label><select id="sjj">'+jo+'</select></div>'
   +'<div class="field"><label for="sjc">'+esc(t('sj_cap'))+'</label><select id="sjc">'+fo+'</select></div>'
   +(S.cap<120?'<p class="small" style="color:#ffb43a">'+esc(t('sj_lowfps'))+'</p>':'')
   +(h!=null?'<div class="card" style="text-align:center"><div class="muted small">'+esc(t('sj_res'))+'</div><div class="big">'+h.toFixed(1)+' <small>cm</small></div><div class="muted small">'+esc(t('sj_time'))+' '+(fl*1000).toFixed(0)+' ms · '+esc(t('sj_prec'))+' ± '+prec.toFixed(1)+' cm</div></div><button class="btn" id="sjsave" type="button">'+esc(t('sj_keep').replace('{n}',String(tr.length+1)))+'</button>':'')
   +(tl?'<div class="card" style="margin-top:12px"><div class="lbl">'+esc(t('sj_trials'))+'</div>'+tl+'</div>':'')
   +(S.plan?'<button class="btn alt" id="sjplan" type="button" style="margin-top:6px">'+esc(t('sj_send'))+'</button>':'')
   +'<button class="btn alt" id="sjnew" type="button" style="margin-top:10px">'+esc(t('sj_new'))+'</button>'
   +'<div class="small" id="sjm" style="margin-top:10px;color:var(--mut)">'+esc(S.msg||'')+'</div>';
}
function bestOf(a){return a&&a.length?Math.max.apply(null,a):null}
function bindMeasure(){
  var v=$('sjv'),sl=$('sjs');
  function upd(){$('sjt').textContent=t('sj_frame')+' '+frameOf(v);var w=[];if(S.takeoff!=null)w.push('↑ '+S.takeoff);if(S.land!=null)w.push('↓ '+S.land);$('sjw').textContent=w.join('   ')}
  v.onloadedmetadata=function(){sl.max=Math.max(1,Math.round(v.duration/S.fd));upd();detect(v)};
  v.onseeked=upd;
  sl.oninput=function(){v.pause();v.currentTime=(+sl.value)*S.fd+S.fd/2};
  document.querySelector('[data-st="play"]').onclick=function(){v.playbackRate=.25;v.paused?v.play():v.pause()};
  v.ontimeupdate=function(){sl.value=frameOf(v);upd()};
  [].forEach.call(document.querySelectorAll('[data-st]'),function(b){var k=b.dataset.st;if(k==='play')return;b.onclick=function(){v.pause();v.currentTime=Math.max(0,Math.min(v.duration,(frameOf(v)+(+k))*S.fd+S.fd/2))}});
  $('sjto').onclick=function(){S.takeoff=frameOf(v);redraw()};
  $('sjla').onclick=function(){S.land=frameOf(v);redraw()};
  $('sjj').onchange=function(e){S.jump=e.target.value;S.takeoff=null;S.land=null;redraw()};
  $('sjc').onchange=function(e){S.cap=+e.target.value;redraw()};
  $('sjnew').onclick=function(){if(S.url)URL.revokeObjectURL(S.url);var p=S.plan,tr=S.trials,j=S.jump;reset();S.plan=p;S.trials=tr;S.jump=j;redraw()};
  var sv=$('sjsave');if(sv)sv.onclick=function(){var fl=flight(),a=S.trials[S.jump]=S.trials[S.jump]||[];if(a.length>=2){S.msg=t('sj_max2');redraw();return}a.push(Math.round(cm(fl)*10)/10);S.takeoff=null;S.land=null;S.msg=t('sj_saved');redraw()};
  var sp=$('sjplan');if(sp)sp.onclick=function(){
    var jobs=[];JUMPS.forEach(function(j){var a=S.trials[j[0]];if(a&&a.length)jobs.push(A.api('app/plan-tests',{week:S.plan.week,jump:j[1],cm:bestOf(a),trials:a}))});
    if(!jobs.length){S.msg=t('sj_none');return redraw()}
    Promise.all(jobs).then(function(){S.msg=t('sj_sent');if(window.HC_PLAN)window.HC_PLAN.reload();redraw()}).catch(function(e){S.msg=e.message;redraw()});
  };
}
/* durée d'une image de la vidéo, mesurée sur les premières images lues */
function detect(v){
  if(!v.requestVideoFrameCallback)return;
  var last=null,min=1,n=0;
  function cb(now,m){if(last!=null){var d=m.mediaTime-last;if(d>0.0005&&d<min)min=d}last=m.mediaTime;n++;if(n<14)v.requestVideoFrameCallback(cb);else{v.pause();if(min<1){S.fd=min;var f=1/min;if(f>=100)S.cap=Math.round(f/30)*30===f?f:Math.round(f);v.currentTime=0;redraw()}}}
  v.muted=true;v.playbackRate=.5;v.requestVideoFrameCallback(cb);v.play().catch(function(){});
}
function view(){return S.step==='guide'?guide():measure()}
var redrawCb=null;
function redraw(){if(redrawCb)redrawCb()}
function tool(){
  var w=window.HC_TOOLS;
  return {html:w.back()+w.head('tl_jump')+'<div id="sjbox">'+view()+'</div>',bind:function(){
    redrawCb=function(){var box=$('sjbox');if(!box)return;var y=window.scrollY;box.innerHTML=view();bindAll();window.scrollTo(0,y)};
    function bindAll(){
      var f=$('sjf');if(f)f.onchange=function(){var file=f.files&&f.files[0];if(!file)return;if(S.url)URL.revokeObjectURL(S.url);S.url=URL.createObjectURL(file);S.step='measure';S.takeoff=null;S.land=null;redraw()};
      if(S.step==='measure')bindMeasure();
    }
    var go=function(p){S.plan=p;redraw()};
    A.api('app/plan').then(function(d){var p=d.plan;if(p&&p.jumps&&p.started&&!p.ended&&(p.unlocked>=9||p.unlocked>=1)){var wk=p.unlocked>=9?9:1;go({week:wk})}}).catch(function(){});
    bindAll();
  }};
}
window.HC_JUMP={tool:tool};
})();

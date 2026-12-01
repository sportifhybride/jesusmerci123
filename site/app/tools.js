(function(){
'use strict';
var A=window.HC_APP,M=window.HC_MATH,t=A.t,esc=A.esc;
function $(id){return document.getElementById(id)}
function num(id){var e=$(id);if(!e)return NaN;var v=String(e.value).replace(',','.').trim();return v===''?NaN:parseFloat(v)}
function fmt(n,d){var s=(Math.round(n*Math.pow(10,d))/Math.pow(10,d)).toFixed(d);if(A.lang()!=='en')s=s.replace('.',',');return s}
function field(id,label,type,val,extra){return '<div class="field"><label for="'+id+'">'+esc(label)+'</label><input id="'+id+'" type="'+type+'" '+(type==='number'?'inputmode="decimal" step="any" ':'')+'value="'+esc(val==null?'':val)+'" '+(extra||'')+'></div>'}
function sel(id,label,opts,cur){return '<div class="field"><label for="'+id+'">'+esc(label)+'</label><select id="'+id+'">'+opts.map(function(o){return '<option value="'+esc(o[0])+'"'+(String(o[0])===String(cur)?' selected':'')+'>'+esc(o[1])+'</option>'}).join('')+'</select></div>'}
function back(){return '<button type="button" class="chip backb" id="toolback">'+window.HC_UI.icon('left',16)+esc(t('back').replace('← ',''))+'</button>'}
function head(k){
  var id=k.slice(3),w='tx_'+id+'_w',hh='tx_'+id+'_h',info='';
  if(t(w)!==w)info='<div class="card toolinfo"><div class="lbl">'+esc(t('tx_for'))+'</div><p class="small" style="margin:4px 0 10px">'+esc(t(w))+'</p><div class="lbl">'+esc(t('tx_how'))+'</div><p class="small" style="margin:4px 0 0">'+esc(t(hh))+'</p></div>';
  return '<h1 style="font-size:32px">'+esc(t(k))+'</h1>'+info;
}
function out(html){var o=$('out');o.innerHTML=html}
function rows(list){return '<div class="card" style="padding:6px 14px">'+list.map(function(r){return '<div class="kv"><span>'+r[0]+'</span><b>'+r[1]+'</b></div>'}).join('')+'</div>'}
var RPES=[['','rpe_none'],['6',''],['6.5',''],['7',''],['7.5',''],['8',''],['8.5',''],['9',''],['9.5',''],['10','']];
function rpeOpts(opt){return RPES.filter(function(r){return opt||r[0]!==''}).map(function(r){return [r[0],r[1]?t(r[1]):r[0].replace('.',A.lang()==='en'?'.':',')]})}
var DIST=[[1500,'d_1500'],[3000,'d_3000'],[5000,'d_5000'],[10000,'d_10000'],[21097.5,'d_21097'],[42195,'d_42195']];
function distOpts(){return DIST.map(function(d){return [d[0],t(d[1])]})}
function timeFields(p,h,m,s){return '<div class="field"><label>'+esc(t('time'))+'</label><div class="row3"><input id="'+p+'h" type="number" inputmode="numeric" min="0" placeholder="'+esc(t('h'))+'" value="'+(h||'')+'"><input id="'+p+'m" type="number" inputmode="numeric" min="0" max="59" placeholder="'+esc(t('m'))+'" value="'+(m||'')+'"><input id="'+p+'s" type="number" inputmode="numeric" min="0" max="59" placeholder="'+esc(t('s'))+'" value="'+(s||'')+'"></div></div>'}
function timeS(p){var h=num(p+'h')||0,m=num(p+'m')||0,s=num(p+'s')||0;return h*3600+m*60+s}
function liftName(k){return {bench:t('l_bench'),squat:t('l_squat'),deadlift:t('l_deadlift'),other:t('l_other')}[k]||k}
var LIFTS=function(){return ['bench','squat','deadlift','other'].map(function(k){return [k,liftName(k)]})};
function today(){return new Date().toISOString().slice(0,10)}

var TOOLS=[
 {id:'rm',ic:'train',c:'#ff5a66',t:'tl_rm',d:'tl_rm_d'},
 {id:'ld',ic:'scale',c:'#c98aff',t:'tl_ld',d:'tl_ld_d'},
 {id:'run',ic:'run',c:'#35ff84',t:'tl_run',d:'tl_run_d'},
 {id:'hr',ic:'heart',c:'#42b8ff',t:'tl_hr',d:'tl_hr_d'},
 {id:'nu',ic:'food',c:'#ffb43a',t:'tl_nu',d:'tl_nu_d'},
 {id:'rec',ic:'trophy',c:'#35ff84',t:'tl_rec',d:'tl_rec_d'},
 {id:'rrun',ic:'trophy',c:'#ffd84a',t:'tl_rrun',d:'tl_rrun_d'},
 {id:'imp',ic:'run',c:'#fc4c02',t:'tl_imp',d:'tl_imp_d'},
 {id:'plan',ic:'prog',c:'#42b8ff',t:'tl_plan',d:'tl_plan_d'}
];
function menu(){
  return '<div class="top">'+A.brand()+'</div><h1>'+esc(t('tl_title'))+'</h1><p>'+esc(t('tl_sub'))+'</p>'
   +TOOLS.map(function(x){return '<div class="sec" data-tool="'+x.id+'" style="--c:'+x.c+'"><div class="ic-b">'+window.HC_UI.icon(x.ic,22)+'</div><div><h3>'+esc(t(x.t))+'</h3><p>'+esc(t('tx_'+x.id+'_w')!=='tx_'+x.id+'_w'?t('tx_'+x.id+'_w'):t(x.d))+'</p></div><span class="chev">'+window.HC_UI.icon('right',18)+'</span></div>'}).join('');
}

/* ---------- 1RM ---------- */
function rmTool(){
  return {html:back()+head('tl_rm')+sel('lift',t('lift'),LIFTS(),'bench')+'<div class="row2">'+field('w',t('weight'),'number','')+field('r',t('reps'),'number','','min="1" max="30"')+'</div>'+sel('rpe',t('rpe'),rpeOpts(true),'')
   +'<button class="btn" id="calc" type="button">'+esc(t('calc'))+'</button><div class="err" id="err"></div><div id="out"></div>',
  bind:function(){
    var last=null;
    $('calc').onclick=function(){
      $('err').textContent='';var w=num('w'),r=num('r'),rpe=$('rpe').value===''?null:parseFloat($('rpe').value);
      if(!(w>0&&w<=1000)||!(r>=1&&r<=30)||Math.floor(r)!==r){$('err').textContent=t('err_num');out('');return}
      var x=M.oneRM(w,r,rpe);last={w:w,r:r,lift:$('lift').value};
      var msg=x.conf==='high'?t('rm_hi'):x.conf==='mid'?t('rm_mid'):t('rm_lo');
      var tab='<div class="card" style="padding:6px 14px">'+'<div class="kv head"><span>'+esc(t('reps'))+'</span><span>'+esc(t('pct'))+'</span><b>kg</b></div>'+[1,2,3,4,5,6,7,8,9,10,12].map(function(n){var p=M.pctForReps(n);return '<div class="kv"><span>'+n+'</span><span>'+fmt(p*100,0)+' %</span><b>'+fmt(M.round(x.est*p,0.5),1)+'</b></div>'}).join('')+'</div>';
      out('<div class="card" style="text-align:center"><div class="muted small">'+esc(t('rm_est'))+'</div><div class="big">'+fmt(x.est,1)+' <small>kg</small></div><div class="muted small">'+esc(t('rm_range'))+' : '+fmt(x.min,1)+' – '+fmt(x.max,1)+' kg</div></div>'
       +'<p class="small '+(x.conf==='low'?'':'muted')+'" style="'+(x.conf==='low'?'color:#ffb43a':'')+'">'+esc(msg)+(rpe!=null?' '+esc(t('rm_rpe')):'')+'</p>'
       +'<button class="btn alt" id="saverec" type="button">'+esc(t('save_rec'))+'</button><h2>'+esc(t('rm_table'))+'</h2>'+tab);
      $('saverec').onclick=function(){A.api('app/record',{kind:'lift',label:last.lift==='other'?t('l_other'):last.lift,v1:last.w,v2:last.r,day:today()}).then(function(){A.toast(t('rec_saved'))}).catch(function(e){$('err').textContent=e.message})};
    };
  }};
}
/* ---------- Charges et disques ---------- */
function ldTool(){
  return {html:back()+head('tl_ld')+field('rm',t('ld_rm'),'number','')+'<div class="row2">'+field('r',t('reps'),'number','5','min="1" max="30"')+sel('rpe',t('rpe'),rpeOpts(false),'8')+'</div>'+sel('bar',t('ld_bar'),[[20,t('ld_bar20')],[15,t('ld_bar15')],[10,t('ld_bar10')]],20)
   +'<button class="btn" id="calc" type="button">'+esc(t('calc'))+'</button><div class="err" id="err"></div><div id="out"></div>',
  bind:function(){
    $('calc').onclick=function(){
      $('err').textContent='';var rm=num('rm'),r=num('r'),rpe=parseFloat($('rpe').value),bar=parseFloat($('bar').value);
      if(!(rm>0&&rm<=1000)||!(r>=1&&r<=30)||Math.floor(r)!==r){$('err').textContent=t('err_num');out('');return}
      var raw=M.loadFor(rm,r,rpe),w=Math.max(bar,M.round(raw,2.5)),p=M.plates(w,bar),pc=p.total/rm*100;
      var plates=p.plates.length?p.plates.map(function(x){return '<span class="plate">'+fmt(x,x%1?2:0)+'</span>'}).join(''):'<span class="muted">'+esc(w<=bar?t('ld_empty'):t('ld_none'))+'</span>';
      out('<div class="card" style="text-align:center"><div class="muted small">'+esc(t('ld_res'))+' · '+r+' × RPE '+fmt(rpe,1)+'</div><div class="big">'+fmt(p.total,2).replace(/,00$|\.00$/,'')+' <small>kg</small></div><div class="muted small">≈ '+fmt(pc,0)+' % · '+esc(p.exact?t('ld_exact'):t('ld_near'))+' ('+esc(t('ld_round'))+')</div></div>'
       +'<h2>'+esc(t('ld_plates'))+'</h2><div class="plates">'+plates+'</div>');
    };
  }};
}
/* ---------- Course ---------- */
function paceRows(vd){
  var p=M.paces(vd),pk=' '+t('per_km');
  var r400=function(sp){return M.fmtTime(sp*0.4)},r1k=function(sp){return M.fmtTime(sp)};
  return [
   [esc(t('p_easy')),M.fmtPace(p.easyMax)+' – '+M.fmtPace(p.easyMin)+pk],
   [esc(t('p_mar')),M.fmtPace(p.marathon)+pk],
   [esc(t('p_thr')),M.fmtPace(p.threshold)+pk],
   [esc(t('p_int')),M.fmtPace(p.interval)+pk+' · '+esc(t('run_3'))+' '+r1k(p.interval)],
   [esc(t('p_rep')),M.fmtPace(p.repetition)+pk+' · '+esc(t('run_4'))+' '+r400(p.repetition)]];
}
function runTool(){
  return {html:back()+head('tl_run')+sel('dist',t('dist'),distOpts(),5000)+timeFields('t')+'<button class="btn" id="calc" type="button">'+esc(t('calc'))+'</button><div class="err" id="err"></div><div id="out"></div><button class="sec" type="button" id="runimp" style="--c:#fc4c02;width:100%;text-align:left;margin-top:14px"><div class="ic-b">'+window.HC_UI.icon('run',22)+'</div><div><h3>'+esc(t('tl_imp'))+'</h3><p>'+esc(t('run_strava'))+'</p></div></button>',
  bind:function(){
    $('runimp').onclick=function(){window.HC_TRAIN.openImport()};
    $('calc').onclick=function(){
      $('err').textContent='';var d=parseFloat($('dist').value),s=timeS('t');
      if(!(s>=240&&s<=86400)){$('err').textContent=t('err_num');out('');return}
      var vd=M.vdot(d,s);
      if(!(vd>=20&&vd<=90)){$('err').textContent=t('err_num');out('');return}
      var pr=[[5000,'d_5000'],[10000,'d_10000'],[21097.5,'d_21097'],[42195,'d_42195']].map(function(x){return [esc(t(x[1])),M.fmtTime(M.raceTime(vd,x[0]))]});
      out('<div class="card" style="text-align:center"><div class="muted small">'+esc(t('run_vdot'))+'</div><div class="big">'+fmt(vd,1)+'</div><div class="muted small">'+esc(t('run_vdot_d'))+'</div></div>'
       +'<h2>'+esc(t('run_paces'))+'</h2>'+rows(paceRows(vd))+'<h2>'+esc(t('run_pred'))+'</h2>'+rows(pr)+'<p class="muted small">'+esc(t('run_note'))+'</p>');
    };
  }};
}
/* ---------- Zones cardiaques ---------- */
function hrTool(){
  var u=A.user();
  return {html:back()+head('tl_hr')+field('age',t('hr_age'),'number',u.age||'')+'<div class="row2">'+field('fmax',t('hr_max'),'number','')+field('frest',t('hr_rest'),'number','')+'</div>'
   +'<button class="btn" id="calc" type="button">'+esc(t('calc'))+'</button><div class="err" id="err"></div><div id="out"></div>',
  bind:function(){
    $('calc').onclick=function(){
      $('err').textContent='';var age=num('age'),fm=num('fmax'),fr=num('frest');
      var est=!isNaN(age)&&age>=10&&age<=100?(A.user().sexe==='f'?206-0.88*age:M.fcMax(age)):NaN,max=!isNaN(fm)?fm:est;
      if(!(max>=120&&max<=230)||(!isNaN(fr)&&!(fr>=30&&fr<max-20))){$('err').textContent=t('err_num');out('');return}
      var z=M.hrZones(max,isNaN(fr)?0:fr),cols=['#6fa8ff','#35ff84','#ffd84a','#ff9a3c','#ff5a66'];
      out('<div class="card" style="text-align:center"><div class="muted small">'+esc(isNaN(fm)?t('hr_estmax'):'FC max')+'</div><div class="big">'+Math.round(max)+' <small>'+esc(t('hr_bpm'))+'</small></div></div>'
       +'<div class="card" style="padding:6px 14px">'+z.map(function(x,i){return '<div class="kv"><span style="color:'+cols[i]+'">Z'+(i+1)+' · '+esc(t('hr_z'+(i+1)))+'</span><b>'+x[0]+' – '+x[1]+'</b></div>'}).join('')+'</div><p class="muted small">'+esc(t('hr_note'))+'</p>');
    };
  }};
}
/* ---------- Nutrition ---------- */
function nuTool(){
  var u=A.user(),minor=u.age<18;
  var goals=[['keep',t('g_keep')]].concat(minor?[]:[['cut',t('g_cut')],['gain',t('g_gain')]]);
  return {html:back()+head('tl_nu')+sel('act',t('nu_act'),[0,1,2,3,4].map(function(i){return [i,t('a'+(i+1))]}),2)+sel('goal',t('nu_goal'),goals,'keep')
   +(minor?'<p class="small" style="color:#ffb43a">'+esc(t('nu_minor'))+'</p>':'')+'<button class="btn" id="calc" type="button">'+esc(t('calc'))+'</button><div id="out"></div>',
  bind:function(){
    $('calc').onclick=function(){
      var bmr=M.bmr(u.poids,u.taille,u.age,u.sexe),tdee=bmr*M.ACT[parseInt($('act').value,10)],g=minor?'keep':$('goal').value;
      var kcal=g==='cut'?tdee*0.85:g==='gain'?tdee*1.10:tdee;
      var prot=u.poids*(g==='cut'?2.0:1.8),fat=u.poids*0.9,carb=Math.max(0,(kcal-prot*4-fat*9)/4);
      kcal=Math.round(kcal/10)*10;
      out('<div class="card" style="text-align:center"><div class="muted small">'+esc(t('nu_kcal'))+'</div><div class="big">'+kcal+' <small>kcal</small></div><div class="muted small">'+esc(t('nu_bmr'))+' : '+Math.round(bmr/10)*10+' kcal</div></div>'
       +rows([[esc(t('nu_prot')),Math.round(prot)+' g'],[esc(t('nu_fat')),Math.round(fat)+' g'],[esc(t('nu_carb')),Math.round(carb)+' g']])+'<p class="muted small">'+esc(t('nu_note'))+'</p><p class="muted small">'+esc(t('legal'))+'</p>');
    };
  }};
}
/* ---------- Records ---------- */
function recLine(r){
  if(r.kind==='lift'){var e=M.oneRM(r.v1,r.v2);return {main:esc(liftName(r.label))+' · '+fmt(r.v1,1).replace(/,0$|\.0$/,'')+' kg × '+r.v2,sub:'1RM ≈ '+fmt(e.est,1)+' kg'}}
  var vd=M.vdot(r.v1,r.v2);return {main:esc(distLabel(r.v1))+' · '+M.fmtTime(r.v2),sub:M.fmtPace(r.v2/(r.v1/1000))+' '+t('per_km')+' · VDOT '+fmt(vd,1)};
}
function distLabel(d){for(var i=0;i<DIST.length;i++)if(Math.abs(DIST[i][0]-d)<1)return t(DIST[i][1]);return fmt(d/1000,2).replace(/,00$|\.00$/,'')+' km'}
function recTool(){
  return {html:back()+head('tl_rec')+'<div id="best"></div><div id="list"></div><h2>'+esc(t('rec_add'))+'</h2><div class="chips" id="kind"><button type="button" class="chip on" data-k="lift">'+esc(t('rec_lift'))+'</button><button type="button" class="chip" data-k="run">'+esc(t('rec_run'))+'</button></div>'
   +'<div id="form"></div><div class="err" id="err"></div>',
  bind:function(){
    var kind='lift',data=[];
    function draw(){
      if(!data.length){$('best').innerHTML='';$('list').innerHTML='<p class="muted">'+esc(t('rec_none'))+'</p>';return}
      var b={},bv=0;data.forEach(function(r){if(r.kind==='lift'){var e=M.oneRM(r.v1,r.v2).est;if(!b[r.label]||e>b[r.label])b[r.label]=e}else{var v=M.vdot(r.v1,r.v2);if(v>bv)bv=v}});
      var br=Object.keys(b).map(function(k){return [esc(liftName(k)),'1RM '+fmt(b[k],1)+' kg']});if(bv)br.push(['VDOT',fmt(bv,1)]);
      $('best').innerHTML=br.length?'<h2 style="margin-top:6px">'+esc(t('rec_best'))+'</h2>'+rows(br):'';
      $('list').innerHTML='<div class="card" style="padding:6px 14px">'+data.map(function(r){var l=recLine(r);return '<div class="kv rec"><span><b style="display:block">'+l.main+'</b><small class="muted">'+esc(r.day)+' · '+esc(l.sub)+'</small></span><button type="button" class="chip" data-del="'+r.id+'">'+esc(t('rec_del'))+'</button></div>'}).join('')+'</div>';
    }
    function load(){A.api('app/records').then(function(d){data=d.records;draw()}).catch(function(e){$('err').textContent=e.message})}
    function form(){
      $('form').innerHTML=(kind==='lift'?sel('lbl',t('lift'),LIFTS(),'bench')+'<div class="row2">'+field('w',t('weight'),'number','')+field('r',t('reps'),'number','','min="1" max="30"')+'</div>':sel('dist',t('dist'),distOpts(),5000)+timeFields('t'))
       +field('day',t('rec_date'),'date',today())+'<button class="btn" id="add" type="button">'+esc(t('save_rec'))+'</button>';
      $('add').onclick=function(){
        $('err').textContent='';var body;
        if(kind==='lift'){var w=num('w'),r=num('r');if(!(w>0&&w<=1000)||!(r>=1&&r<=30)||Math.floor(r)!==r){$('err').textContent=t('rec_err');return}body={kind:'lift',label:$('lbl').value,v1:w,v2:r,day:$('day').value}}
        else{var s=timeS('t');if(!(s>=10)){$('err').textContent=t('rec_err');return}body={kind:'run',label:'run',v1:parseFloat($('dist').value),v2:s,day:$('day').value}}
        A.api('app/record',body).then(function(){A.toast(t('rec_saved'));load();form()}).catch(function(e){$('err').textContent=e.message});
      };
    }
    $('kind').onclick=function(e){var b=e.target.closest('[data-k]');if(!b)return;kind=b.dataset.k;[].forEach.call($('kind').children,function(c){c.classList.toggle('on',c===b)});form()};
    $('list').onclick=function(e){var b=e.target.closest('[data-del]');if(!b)return;A.api('app/record-del',{id:b.dataset.del}).then(load).catch(function(x){$('err').textContent=x.message})};
    form();load();
  }};
}
/* ---------- Strava / import et Google Sheets ---------- */
function impTool(){
  return {html:back()+head('tl_imp')+'<p>'+esc(t('tl_imp_d'))+'</p><button class="btn" id="impgo" type="button" style="background:#fc4c02;color:#fff">'+esc(t('im_title'))+'</button>',
  bind:function(){$('impgo').onclick=function(){window.HC_TRAIN.openImport()}}};
}
var PLAN_KEY='hc_plan_url';
function planGet(){try{return localStorage.getItem(PLAN_KEY)||''}catch(e){return ''}}
function planTool(){
  var cur=planGet();
  return {html:back()+head('tl_plan')+'<p>'+esc(t('plan_hint'))+'</p><a class="btn" id="planopen" target="_blank" rel="noopener" href="'+esc(cur||'https://docs.google.com/spreadsheets/')+'">'+esc(cur?t('plan_open'):t('plan_new'))+'</a>'
   +field('planurl',t('plan_url'),'url',cur,'placeholder="https://docs.google.com/spreadsheets/d/..."')+'<button class="btn alt" id="plansave" type="button">'+esc(t('save'))+'</button><div class="err" id="err"></div>',
  bind:function(){
    $('plansave').onclick=function(){
      var v=$('planurl').value.trim(),er=$('err');er.textContent='';
      if(v&&!/^https:\/\/(docs|drive)\.google\.com\//i.test(v)){er.textContent=t('plan_bad');return}
      try{if(v)localStorage.setItem(PLAN_KEY,v);else localStorage.removeItem(PLAN_KEY)}catch(e){}
      var a=$('planopen');a.href=v||'https://docs.google.com/spreadsheets/';a.textContent=v?t('plan_open'):t('plan_new');A.toast(t('saved'));
    };
  }};
}
var MAP={rm:rmTool,ld:ldTool,run:runTool,hr:hrTool,nu:nuTool,rec:recTool,imp:impTool,plan:planTool,rrun:function(){return window.HC_RECORDS.tool()}};
window.HC_TOOLS={menu:menu,open:function(id){return MAP[id]()},head:head,back:back};
})();

/* Admin : onglet Analytique (graphiques SVG sans dépendance) */
(function(){
  'use strict';
  var H=window.HCA=window.HCA||{};
  var G='#35ff84',G2='#2f8f5b',B='#42b8ff',P='#c98aff',O='#ffb43a',R='#ff5a66',GR='#8d9895',GRID='#1f2a27';
  var PAL=[G,B,P,O,R,'#7dffb4','#9aa7a3'];
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function iso(d){return d.toISOString().slice(0,10)}
  function addDays(d,n){var x=new Date(d.getTime());x.setUTCDate(x.getUTCDate()+n);return x}
  function today(){return new Date(iso(new Date())+'T00:00:00Z')}
  function mondayOf(d){var x=new Date(d.getTime()),w=(x.getUTCDay()+6)%7;x.setUTCDate(x.getUTCDate()-w);return x}
  function day(s){return String(s||'').slice(0,10)}
  function nice(mx){if(mx<=4)return 4;var st=Math.pow(10,Math.floor(Math.log(mx)/Math.LN10)),m=Math.ceil(mx/st)*st;return m}
  function card(t,body,sub){return '<div class="card"><h3>'+esc(t)+'</h3>'+(sub?'<p class="muted" style="margin:-4px 0 8px;font-size:12px">'+esc(sub)+'</p>':'')+body+'</div>'}
  function kpi(b,s,extra){return '<div class="kpi"><b>'+b+'</b><span>'+esc(s)+'</span>'+(extra||'')+'</div>'}
  function empty(m){return '<p class="muted" style="margin:6px 0">'+esc(m||'Pas encore de données.')+'</p>'}

  /* ---- ligne / aire ---- */
  function line(series,labels,opt){
    opt=opt||{};var W=720,Hh=opt.h||200,pl=36,pb=24,pt=10,n=labels.length;
    var mx=nice(Math.max.apply(null,[1].concat.apply([],series.map(function(s){return s.v}))));
    var X=function(i){return pl+(W-pl-6)*(n<2?0.5:i/(n-1))},Y=function(v){return pt+(Hh-pt-pb)*(1-v/mx)};
    var s='<svg viewBox="0 0 '+W+' '+Hh+'" width="100%" role="img" aria-label="'+esc(opt.label||'graphique')+'" style="display:block">';
    for(var g=0;g<=4;g++){var y=pt+(Hh-pt-pb)*(1-g/4);s+='<line x1="'+pl+'" x2="'+W+'" y1="'+y+'" y2="'+y+'" stroke="'+GRID+'"/><text x="'+(pl-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="11" fill="'+GR+'">'+Math.round(mx*g/4*10)/10+'</text>'}
    var every=Math.ceil(n/8);
    labels.forEach(function(l,i){if(i%every===0||i===n-1)s+='<text x="'+X(i)+'" y="'+(Hh-6)+'" text-anchor="middle" font-size="11" fill="'+GR+'">'+esc(l)+'</text>'});
    series.forEach(function(se){
      var pts=se.v.map(function(v,i){return X(i).toFixed(1)+','+Y(v).toFixed(1)}).join(' ');
      if(se.area)s+='<polygon points="'+X(0)+','+Y(0)+' '+pts+' '+X(n-1)+','+Y(0)+'" fill="'+se.c+'" opacity=".14"/>';
      s+='<polyline points="'+pts+'" fill="none" stroke="'+se.c+'" stroke-width="'+(se.w||2)+'"'+(se.dash?' stroke-dasharray="5 4"':'')+' stroke-linejoin="round" stroke-linecap="round"/>';
    });
    /* zones de survol */
    var bw=(W-pl-6)/Math.max(n-1,1);
    labels.forEach(function(l,i){
      var tip=l+' — '+series.map(function(se){return (se.n?se.n+' : ':'')+se.v[i]+(opt.unit||'')}).join(' · ');
      s+='<rect x="'+(X(i)-bw/2)+'" y="'+pt+'" width="'+bw+'" height="'+(Hh-pt-pb)+'" fill="transparent"><title>'+esc(tip)+'</title></rect>';
    });
    return s+'</svg>'+legend(series)
  }
  function legend(series){var l=series.filter(function(s){return s.n});if(l.length<2&&!(l[0]&&l[0].n))return '';return '<p class="muted" style="margin:6px 0 0;font-size:12px">'+l.map(function(s){return '<span style="color:'+s.c+'">■</span> '+esc(s.n)}).join(' &nbsp; ')+'</p>'}

  /* ---- barres empilées ---- */
  function bars(cols,labels,keys,names,colors,opt){
    opt=opt||{};var W=720,Hh=opt.h||200,pl=36,pb=24,pt=10,n=labels.length,bw=(W-pl-6)/n;
    var tot=cols.map(function(c){return keys.reduce(function(a,k){return a+(c[k]||0)},0)});
    var mx=nice(Math.max.apply(null,[1].concat(tot)));
    var s='<svg viewBox="0 0 '+W+' '+Hh+'" width="100%" role="img" aria-label="'+esc(opt.label||'barres')+'" style="display:block">';
    for(var g=0;g<=4;g++){var y=pt+(Hh-pt-pb)*(1-g/4);s+='<line x1="'+pl+'" x2="'+W+'" y1="'+y+'" y2="'+y+'" stroke="'+GRID+'"/><text x="'+(pl-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="11" fill="'+GR+'">'+Math.round(mx*g/4)+'</text>'}
    var every=Math.ceil(n/8);
    cols.forEach(function(c,i){
      var x=pl+i*bw+bw*0.16,w=bw*0.68,yb=Hh-pb;
      keys.forEach(function(k,j){var v=c[k]||0;if(!v)return;var h=(Hh-pt-pb)*v/mx;yb-=h;s+='<rect x="'+x+'" y="'+yb+'" width="'+w+'" height="'+h+'" rx="2" fill="'+colors[j]+'"><title>'+esc(labels[i]+' : '+v+' '+names[j])+'</title></rect>'});
      if(i%every===0||i===n-1)s+='<text x="'+(x+w/2)+'" y="'+(Hh-6)+'" text-anchor="middle" font-size="11" fill="'+GR+'">'+esc(labels[i])+'</text>';
    });
    s+='</svg>';
    if(keys.length>1)s+='<p class="muted" style="margin:6px 0 0;font-size:12px">'+keys.map(function(k,j){return '<span style="color:'+colors[j]+'">■</span> '+esc(names[j])}).join(' &nbsp; ')+'</p>';
    return s
  }

  /* ---- anneau ---- */
  function donut(map,order){
    var ks=Object.keys(map).filter(function(k){return map[k]>0});if(order)ks.sort(function(a,b){return order.indexOf(a)-order.indexOf(b)});else ks.sort(function(a,b){return map[b]-map[a]});
    var tot=ks.reduce(function(a,k){return a+map[k]},0);if(!tot)return empty();
    var r=46,c=2*Math.PI*r,off=0,s='<svg viewBox="0 0 120 120" width="120" height="120" role="img" aria-label="répartition" style="flex:none"><g transform="rotate(-90 60 60)">';
    ks.forEach(function(k,i){var l=map[k]/tot*c;s+='<circle cx="60" cy="60" r="'+r+'" fill="none" stroke="'+PAL[i%PAL.length]+'" stroke-width="16" stroke-dasharray="'+l+' '+(c-l)+'" stroke-dashoffset="'+(-off)+'"><title>'+esc(k+' : '+map[k])+'</title></circle>';off+=l});
    s+='</g><text x="60" y="65" text-anchor="middle" font-size="18" font-weight="800" fill="#eef3f0">'+tot+'</text></svg>';
    var li='<div style="font-size:13px;line-height:1.7">'+ks.map(function(k,i){return '<div><span style="color:'+PAL[i%PAL.length]+'">■</span> '+esc(k)+' <b>'+Math.round(map[k]/tot*100)+' %</b> <span class="muted">('+map[k]+')</span></div>'}).join('')+'</div>';
    return '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">'+s+li+'</div>'
  }

  /* ---- carte de chaleur jour × heure ---- */
  function heat(times){
    var m=[],mx=0,i,j;for(i=0;i<7;i++){m.push(new Array(24).fill(0))}
    times.forEach(function(t){var d=new Date(String(t).replace(' ','T')+'Z');if(isNaN(d))return;
      var p=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',weekday:'short',hour:'2-digit',hour12:false}).formatToParts(d),wd=0,hr=0;
      p.forEach(function(x){if(x.type==='weekday')wd=['lun.','mar.','mer.','jeu.','ven.','sam.','dim.'].indexOf(x.value);if(x.type==='hour')hr=(+x.value)%24});
      if(wd<0)wd=0;m[wd][hr]++;if(m[wd][hr]>mx)mx=m[wd][hr]});
    if(!mx)return empty('Aucune séance enregistrée sur 90 jours.');
    var D=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'],W=720,cw=(W-40)/24,s='<svg viewBox="0 0 '+W+' 170" width="100%" role="img" aria-label="séances par jour et heure" style="display:block">';
    for(i=0;i<7;i++){s+='<text x="30" y="'+(22+i*20)+'" text-anchor="end" font-size="11" fill="'+GR+'">'+D[i]+'</text>';
      for(j=0;j<24;j++){var v=m[i][j],a=v?(0.18+0.82*v/mx):0.05;s+='<rect x="'+(36+j*cw)+'" y="'+(10+i*20)+'" width="'+(cw-2)+'" height="16" rx="3" fill="'+G+'" opacity="'+a.toFixed(2)+'"><title>'+D[i]+' '+j+' h : '+v+' séance(s)</title></rect>'}}
    for(j=0;j<24;j+=3)s+='<text x="'+(36+j*cw+cw/2)+'" y="162" text-anchor="middle" font-size="11" fill="'+GR+'">'+j+' h</text>';
    return s+'</svg>'
  }

  /* ---- rétention par cohorte hebdo ---- */
  function cohorts(users,opens){
    var t0=mondayOf(today()),NW=8,rows=[],byU={};
    opens.forEach(function(o){(byU[o.user_id]=byU[o.user_id]||[]).push(o.day)});
    for(var c=NW-1;c>=0;c--){
      var ws=addDays(t0,-7*c),we=addDays(ws,7),mem=users.filter(function(u){var d=new Date(String(u.c).replace(' ','T')+'Z');return d>=ws&&d<we});
      var cells=[];
      for(var k=0;k<=c;k++){
        var a=addDays(ws,7*k),b=addDays(a,7),act=0;
        mem.forEach(function(u){if((byU[u.id]||[]).some(function(d){return d>=iso(a)&&d<iso(b)}))act++});
        cells.push(mem.length?Math.round(act/mem.length*100):null);
      }
      rows.push({l:ws.toISOString().slice(5,10).split('-').reverse().join('/'),n:mem.length,c:cells});
    }
    if(!rows.some(function(r){return r.n}))return empty('Pas encore assez d’inscrits pour une cohorte.');
    var s='<div class="adm"><table class="orders-table" style="width:100%"><thead><tr><th>Semaine d’inscription</th><th>Inscrits</th>';
    for(var k=0;k<NW;k++)s+='<th>S+'+k+'</th>';
    s+='</tr></thead><tbody>';
    rows.forEach(function(r){s+='<tr><td>'+esc(r.l)+'</td><td>'+r.n+'</td>';
      for(var k=0;k<NW;k++){var v=r.c[k];s+=v==null?'<td></td>':'<td style="background:rgba(53,255,132,'+(0.08+0.6*v/100).toFixed(2)+');font-weight:700">'+v+' %</td>'}s+='</tr>'});
    return s+'</tbody></table></div><p class="muted" style="font-size:12px;margin:6px 0 0">Part des inscrits d’une semaine qui ont ouvert l’appli chaque semaine suivante.</p>'
  }

  /* ---- entonnoir ---- */
  function funnel(steps){
    var mx=Math.max.apply(null,steps.map(function(s){return s.v}).concat([1])),s='';
    steps.forEach(function(st,i){var p=i?(steps[i-1].v?Math.round(st.v/steps[i-1].v*100):0):100;
      s+='<div class="hbar"><span>'+esc(st.k)+'</span><i style="width:'+Math.max(2,Math.round(st.v/mx*100))+'%"></i><em>'+st.v+(i?' <small class="muted">('+p+' %)</small>':'')+'</em></div>'});
    return s
  }

  /* ---- revenus : cumul du mois vs mois dernier + projection ---- */
  function revenue(ord){
    var paid=ord.filter(function(o){return o.status==='payee'&&o.paid_at});
    var now=new Date(),y=now.getUTCFullYear(),mo=now.getUTCMonth(),dim=new Date(Date.UTC(y,mo+1,0)).getUTCDate(),dd=now.getUTCDate();
    var pm=new Date(Date.UTC(y,mo-1,1)),pdim=new Date(Date.UTC(y,mo,0)).getUTCDate();
    function cum(yy,mm,len,upto){var a=new Array(len).fill(0);paid.forEach(function(o){var d=new Date(String(o.paid_at).replace(' ','T')+'Z');if(d.getUTCFullYear()===yy&&d.getUTCMonth()===mm)a[d.getUTCDate()-1]+=o.prix_eur});
      var c=0;return a.map(function(v,i){c+=v;return i<upto?c:null})}
    var cur=cum(y,mo,dim,dd),prv=cum(pm.getUTCFullYear(),pm.getUTCMonth(),pdim,pdim);
    var sofar=cur[dd-1]||0,proj=dd?Math.round(sofar/dd*dim):0,len=Math.max(dim,pdim);
    var labels=[];for(var i=1;i<=len;i++)labels.push(String(i));
    var cv=labels.map(function(_,i){return cur[i]==null?(i<dd?0:null):cur[i]});
    var curS=[],prvS=[],proS=[];
    labels.forEach(function(_,i){curS.push(i<dd?(cur[i]||0):null);prvS.push(i<pdim?prv[i]:null);proS.push(i>=dd-1&&i<dim?Math.round(sofar+(proj-sofar)*((i-(dd-1))/Math.max(dim-dd,1))):null)});
    var mx=nice(Math.max.apply(null,[10,proj].concat(prv.filter(function(v){return v!=null}),cur.filter(function(v){return v!=null})))),W=720,Hh=210,pl=44,pb=24,pt=10;
    var X=function(i){return pl+(W-pl-6)*(i/(len-1))},Y=function(v){return pt+(Hh-pt-pb)*(1-v/mx)};
    var s='<svg viewBox="0 0 '+W+' '+Hh+'" width="100%" role="img" aria-label="revenus cumulés du mois" style="display:block">';
    for(var g=0;g<=4;g++){var yy=pt+(Hh-pt-pb)*(1-g/4);s+='<line x1="'+pl+'" x2="'+W+'" y1="'+yy+'" y2="'+yy+'" stroke="'+GRID+'"/><text x="'+(pl-6)+'" y="'+(yy+4)+'" text-anchor="end" font-size="11" fill="'+GR+'">'+Math.round(mx*g/4)+' €</text>'}
    function path(a,c,dash){var p=[];a.forEach(function(v,i){if(v!=null)p.push(X(i).toFixed(1)+','+Y(v).toFixed(1))});return p.length?'<polyline points="'+p.join(' ')+'" fill="none" stroke="'+c+'" stroke-width="2.2" stroke-linejoin="round"'+(dash?' stroke-dasharray="5 4"':'')+'/>':''}
    s+=path(prvS,GR)+path(proS,O,1)+path(curS,G);
    for(var j=0;j<len;j+=5)s+='<text x="'+X(j)+'" y="'+(Hh-6)+'" text-anchor="middle" font-size="11" fill="'+GR+'">'+(j+1)+'</text>';
    s+='</svg><p class="muted" style="margin:6px 0 0;font-size:12px"><span style="color:'+G+'">■</span> ce mois-ci &nbsp; <span style="color:'+GR+'">■</span> mois dernier &nbsp; <span style="color:'+O+'">■</span> projection</p>';
    return {svg:s,proj:proj,sofar:sofar}
  }
  function weekdayRev(ord){
    var a=[0,0,0,0,0,0,0],n=[0,0,0,0,0,0,0];
    ord.forEach(function(o){if(o.status!=='payee'||!o.paid_at)return;var d=new Date(String(o.paid_at).replace(' ','T')+'Z'),w=(d.getUTCDay()+6)%7;a[w]+=o.prix_eur;n[w]++});
    var D=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
    return bars(a.map(function(v){return {v:v}}),D,['v'],['€'],[G],{h:160,label:'revenus par jour de la semaine'})
  }

  function build(d){
    var T=today(),ts=iso(T),opensBy={};
    d.opens.forEach(function(o){(opensBy[o.day]=opensBy[o.day]||{})[o.user_id]=1});
    function act(from,to){var u={};for(var x=from;x<=to;x=addDays(x,1)){var o=opensBy[iso(x)];if(o)Object.keys(o).forEach(function(k){u[k]=1})}return Object.keys(u).length}
    var dau=act(T,T),wau=act(addDays(T,-6),T),mau=act(addDays(T,-29),T),nUsers=d.users.length;
    var new7=d.users.filter(function(u){return day(u.c)>=iso(addDays(T,-6))}).length,new30=d.users.filter(function(u){return day(u.c)>=iso(addDays(T,-29))}).length;
    var w7=0;d.wk.forEach(function(r){if(r.day>=iso(addDays(T,-6)))w7+=r.n});
    var stick=mau?Math.round(dau/mau*100):0;
    var ord=H.ord(),rev=revenue(ord);
    var kp='<div class="kpis">'
      +kpi(nUsers,'comptes dans l’appli','<span class="dl up">+'+new30+' en 30 j</span>')
      +kpi(dau,'actifs aujourd’hui')+kpi(wau,'actifs sur 7 jours')+kpi(mau,'actifs sur 30 jours','<span class="dl flat">'+stick+' % d’engagement (jour/mois)</span>')
      +kpi(new7,'nouveaux inscrits (7 j)')+kpi(w7,'séances enregistrées (7 j)')
      +kpi(nUsers?Math.round(d.strava/nUsers*100)+' %':'–','ont connecté Strava ('+d.strava+')')
      +kpi(d.shared30,'séances partagées dans la communauté (30 j)')+'</div>';
    /* DAU 60 j */
    var labels=[],dv=[],ma=[];for(var i=59;i>=0;i--){var x=addDays(T,-i);labels.push(iso(x).slice(8)+'/'+iso(x).slice(5,7));dv.push(opensBy[iso(x)]?Object.keys(opensBy[iso(x)]).length:0)}
    dv.forEach(function(_,i){var a=dv.slice(Math.max(0,i-6),i+1);ma.push(Math.round(a.reduce(function(p,c){return p+c},0)/a.length*10)/10)});
    var cDau=line([{v:dv,c:G2,n:'actifs par jour',area:1},{v:ma,c:G,n:'moyenne 7 jours',w:2.4}],labels,{label:'utilisateurs actifs par jour'});
    /* inscrits / semaine + contacts */
    var wl=[],wu=[],wlead=[],t0=mondayOf(T);
    for(i=11;i>=0;i--){var a=addDays(t0,-7*i),b=addDays(a,7);wl.push(iso(a).slice(8)+'/'+iso(a).slice(5,7));
      wu.push({u:d.users.filter(function(u){var c=day(u.c);return c>=iso(a)&&c<iso(b)}).length,l:d.leads.filter(function(u){var c=day(u.c);return c>=iso(a)&&c<iso(b)}).length})}
    var cReg=bars(wu,wl,['u','l'],['inscrits appli','contacts (essai 3 jours)'],[G,B],{label:'inscriptions par semaine'});
    /* séances / jour 30 j */
    var dl=[],dk=[],map={};d.wk.forEach(function(r){(map[r.day]=map[r.day]||{})[r.kind]=r.n});
    for(i=29;i>=0;i--){var z=iso(addDays(T,-i));dl.push(z.slice(8)+'/'+z.slice(5,7));dk.push(map[z]||{})}
    var cW=bars(dk,dl,['run','strength','other'],['course','muscu','autre'],[G,P,O],{label:'séances par jour'});
    /* funnel */
    var paid=ord.filter(function(o){return o.status==='payee'}),mails={},cnt={};
    paid.forEach(function(o){var e=(o.client_email||'').toLowerCase();mails[e]=1;cnt[e]=(cnt[e]||0)+1});
    var buyers=Object.keys(mails).length,rep=Object.keys(cnt).filter(function(k){return cnt[k]>1}).length;
    var fn=funnel([{k:'Contacts (essai 3 jours)',v:d.leads.length},{k:'Comptes appli',v:nUsers},{k:'Clients payants',v:buyers},{k:'Clients récurrents',v:rep}]);
    /* communauté */
    var sc={};d.social.forEach(function(r){sc[{private:'Privé',friends:'Amis',public:'Tout le monde'}[r.vis]||r.vis||'?']=r.n});
    var comm='<div class="kpis" style="margin-bottom:12px">'+kpi(d.friends,'amitiés acceptées')+kpi(d.kudos,'cœurs donnés')+kpi(d.nutri30,'utilisateurs de la nutrition (30 j)')+'</div>'+donut(sc);
    var rv='<div class="kpis" style="margin-bottom:12px">'+kpi(Math.round(rev.sofar)+' €','encaissé ce mois-ci')+kpi(rev.proj+' €','projection fin de mois (rythme actuel)')+'</div>'+rev.svg;
    var ageOrder=['<16','16-17','18-24','25-34','35+','?'];
    return kp
      +'<div class="dgrid">'+card('Utilisateurs actifs par jour',cDau,'60 derniers jours')+card('Communauté',comm)+'</div>'
      +'<div class="dgrid">'+card('Revenus du mois',rv)+card('Revenus par jour de la semaine',weekdayRev(ord),'toutes ventes payées')+'</div>'
      +'<div class="dgrid">'+card('Inscriptions par semaine',cReg,'12 dernières semaines')+card('Entonnoir clients',fn)+'</div>'
      +'<div class="dgrid">'+card('Séances par jour',cW,'30 derniers jours')+card('Quand ils s’entraînent',heat(d.wtimes),'heure de Paris, 90 jours')+'</div>'
      +card('Rétention par semaine d’inscription',cohorts(d.users,d.opens))
      +'<div class="dgrid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">'+card('Objectifs',donut(d.obj))+card('Niveaux',donut(d.niv))+card('Âges',donut(d.age,ageOrder))+card('Langues',donut(d.lang))+'</div>'
  }
  function reports(){
    var box=document.getElementById('anRep');if(!box)return;
    H.call('/api/admin/reports',{}).then(function(d){
      var r=d.reports||[];
      box.innerHTML='<div class="card"><h3>Signalements communauté ('+r.length+')</h3>'+(r.length?'<div class="adm"><table class="orders-table" style="width:100%"><thead><tr><th>Date</th><th>Type</th><th>Cible</th><th>Signalé par</th><th></th></tr></thead><tbody>'+r.map(function(x){
        return '<tr><td>'+esc(String(x.created_at).slice(0,16))+'</td><td>'+esc(x.kind)+'</td><td>'+esc(x.target||'?')+' #'+x.target_id+'</td><td>'+esc(x.reporter||'?')+'</td><td>'+(x.kind==='photo'?'<button class="btn alt sm" data-rv="'+x.target_id+'" type="button">Voir</button> <button class="btn sm" data-rd="'+x.id+'" data-ph="'+x.target_id+'" type="button">Supprimer la photo</button> ':'')+'<button class="btn alt sm" data-ri="'+x.id+'" type="button">Ignorer</button></td></tr>'}).join('')+'</tbody></table></div><div id="anPhoto"></div>':'<p class="muted">Aucun signalement en attente.</p>')+'</div>';
      box.onclick=function(e){var b=e.target.closest('button');if(!b)return;
        if(b.dataset.ri)H.call('/api/admin/reports',{action:'done',id:b.dataset.ri}).then(reports);
        if(b.dataset.rd)H.call('/api/admin/reports',{action:'del-photo',id:b.dataset.rd,photo:b.dataset.ph}).then(reports);
        if(b.dataset.rv)H.blob('/api/admin/reports',{action:'photo',photo:b.dataset.rv}).then(function(u){var p=document.getElementById('anPhoto');p.innerHTML='<img alt="" style="max-width:320px;border-radius:12px;margin-top:10px" src="'+u+'">'})};
    }).catch(function(){})
  }
  H.draw=function(){
    var box=document.getElementById('anBox');if(!box)return;
    reports();H.call('/api/admin/analytics').then(function(d){box.innerHTML='<div id="anRep"></div>'+build(d);reports()}).catch(function(e){box.innerHTML='<p class="muted">Erreur : '+esc(e.message)+'</p>'})
  };
  var bt=document.getElementById('anRefresh');if(bt)bt.onclick=function(){H.draw()}
})();

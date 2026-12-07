(function(){
  var KEY='', ORD=[];
  var SITE='https://sportifhybride.com';
  var $=function(i){return document.getElementById(i)};
  function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function call(p,b){b=b||{};b.key=KEY;return fetch(p,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||'Erreur');return d},function(){throw new Error('Réponse illisible')})})}
  function toast(t){var d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(function(){d.remove()},2200)}
  function dt(s){if(!s)return '';var d=new Date(String(s).replace(' ','T')+'Z');if(isNaN(d))return s;return d.toLocaleString('fr-FR',{timeZone:'Europe/Paris',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).replace(',',' à')}
  function num(t){var d=String(t||'').replace(/[^\d+]/g,'');if(!d)return '';if(d.charAt(0)==='+')return d.slice(1).replace(/\D/g,'');if(d.indexOf('00')===0)return d.slice(2);if(d.length===10&&d.charAt(0)==='0')return '33'+d.slice(1);if(d.length===9)return '33'+d;return d.replace(/\D/g,'')}
  var PAY={paypal:'PayPal',revolut:'Revolut',virement:'Virement bancaire'};
  function recap(o){
    return ['Bonjour '+(o.client_prenom||'')+',','','Merci pour ta commande chez Hybride Coaching !','',
      'RÉCAPITULATIF DE COMMANDE',
      'Référence : '+o.ref,
      'Produit : '+o.produit,
      'Prix : '+o.prix_eur+' €',
      'Mode de paiement : '+(PAY[o.methode]||o.methode||'-'),
      'Commande passée le : '+dt(o.created_at),
      'Paiement confirmé le : '+dt(o.paid_at),'',
      'Ton code pour laisser un avis (usage unique) : '+o.code,
      'Tu peux le saisir ici : '+SITE+'/avis.html','',
      'Victor Castillo · Hybride Coaching'].join('\n')
  }
  function msgButtons(o){
    if(o.status!=='payee'||!o.code)return '';
    var m=recap(o);
    return (o.client_email?'<a class="abtn" href="mailto:'+encodeURIComponent(o.client_email).replace('%40','@')+'?subject='+encodeURIComponent('Ta commande '+o.ref+' · Hybride Coaching')+'&body='+encodeURIComponent(m)+'">E-mail</a>':'')+'<button data-copy="'+o.id+'">Copier</button>';
  }
  var LED=[];
  function ym(s){return String(s||'').slice(0,7)}
  function eur(n){return n.toLocaleString('fr-FR')+' €'}
  function totals(){
    var m={};
    ORD.forEach(function(o){if(o.status==='payee'&&o.paid_at){var k=ym(o.paid_at);m[k]=m[k]||{o:0,l:0};m[k].o+=o.prix_eur}});
    LED.forEach(function(l){var k=ym(l.day);m[k]=m[k]||{o:0,l:0};m[k].l+=l.amount_eur});
    return m;
  }
  function stats(){
    var m=totals(),keys=Object.keys(m).sort().reverse(),tot=0;
    keys.forEach(function(k){tot+=m[k].o+m[k].l});
    var now=new Date().toISOString().slice(0,7),cur=m[now]?m[now].o+m[now].l:0;
    var w=ORD.filter(function(o){return o.status==='en_attente'}).length;
    $('top').innerHTML='<div class="stat"><b>'+eur(tot)+'</b><span>gagné depuis le début</span></div><div class="stat"><b>'+eur(cur)+'</b><span>gagné ce mois-ci</span></div><div class="stat"><b>'+ORD.filter(function(o){return o.status==='payee'}).length+'</b><span>commandes payées</span></div><div class="stat"><b>'+w+'</b><span>en attente de paiement</span></div>';
    $('months').innerHTML=keys.map(function(k){return '<tr><td>'+esc(k)+'</td><td>'+eur(m[k].o)+'</td><td>'+eur(m[k].l)+'</td><td><b>'+eur(m[k].o+m[k].l)+'</b></td></tr>'}).join('')||'<tr><td colspan="4">Aucun revenu.</td></tr>';
    $('ledger').innerHTML=LED.map(function(l){return '<tr><td>'+esc(l.day)+'</td><td>'+esc(l.label)+'</td><td>'+eur(l.amount_eur)+'</td><td><button data-ldel="'+l.id+'">Supprimer</button></td></tr>'}).join('')||'<tr><td colspan="4">Aucune ligne.</td></tr>';
    var P={};
    ORD.filter(function(o){return o.status==='payee'}).forEach(function(o){var n=o.produit.replace(/ \+ suivi$/,''),g=P[n]=P[n]||{n:0,s:0,e:0};g.n++;g.e+=o.prix_eur;if(/ \+ suivi$/.test(o.produit))g.s++});
    $('progs').innerHTML=Object.keys(P).sort(function(a,b){return P[b].e-P[a].e}).map(function(k){return '<tr><td>'+esc(k)+'</td><td>'+P[k].n+'</td><td>'+P[k].s+'</td><td>'+eur(P[k].e)+'</td></tr>'}).join('')||'<tr><td colspan="4">Aucune vente.</td></tr>';
    var today=new Date().toISOString().slice(0,10),due=ORD.filter(function(o){return o.status==='payee'&&o.code&&!o.code_used&&!o.reminded_at&&o.end_date&&o.end_date<=today});
    $('relN').textContent=due.length?'('+due.length+')':'';
    $('rem').innerHTML=due.map(function(o){return '<tr><td>'+esc(o.ref)+'</td><td>'+esc(o.client_prenom+' '+o.client_nom)+'<br>'+esc(o.client_email||'')+'</td><td>'+esc(o.produit)+'</td><td>'+esc(o.end_date)+'</td><td>'
      +(o.client_email?'<a class="abtn" href="mailto:'+encodeURIComponent(o.client_email).replace('%40','@')+'?subject='+encodeURIComponent('Ton avis sur ton programme · Hybride Coaching')+'&body='+encodeURIComponent('Bonjour '+o.client_prenom+',\n\nTon programme ('+o.produit+') est terminé. J\u2019espère qu\u2019il t\u2019a plu !\nSi tu as 2 minutes, ton avis m\u2019aide beaucoup.\n\nTon code (usage unique) : '+o.code+'\nTu peux le saisir ici : '+SITE+'/avis.html\n\nMerci, et à bientôt.\nVictor Castillo · Hybride Coaching')+'">E-mail</a>':'')
      +'<button data-rem="'+o.id+'">Marquer comme relancé</button></td></tr>'}).join('')||'<tr><td colspan="5">Aucune relance à faire.</td></tr>';
    DUE=due.map(function(o){return o.id});
  }
  var DUE=[];
  function pdfCell(o){
    var l=(o.files||[]).map(function(f){return '<div><small>📄 '+esc(f.name)+' ('+Math.round(f.size/1024)+' Ko)</small> <button data-fdel="'+f.id+'">×</button></div>'}).join('');
    return l+'<label class="abtn" style="cursor:pointer;display:inline-block;margin-top:4px">+ PDF<input type="file" accept="application/pdf,.pdf" data-up="'+o.id+'" hidden></label>';
  }
  function drawOrders(){
    stats();
    $('rows').innerHTML=ORD.map(function(o){
      var cl=esc((o.client_prenom||'')+' '+(o.client_nom||''))+'<br>'+esc(o.client_email||'')+'<br>'+esc(o.client_tel||'');
      var code=o.code?'<span class="code">'+esc(o.code)+'</span><br><small>'+(o.code_used?'utilisé':'non utilisé')+'</small>':'-';
      return '<tr><td>'+esc(o.ref)+'</td><td>'+esc(dt(o.created_at))+'</td><td>'+esc(o.produit)+(o.niveau?'<br><small>Niveau : '+esc(o.niveau)+'</small>':'')+(o.notes?'<br><small>'+esc(o.notes)+'</small>':'')+'</td><td>'+o.prix_eur+' €</td><td>'+esc(o.methode||'-')+'</td><td>'+cl+'</td><td><b>'+esc(o.status)+'</b>'+(o.paid_at?'<br>'+esc(dt(o.paid_at)):'')+'</td><td>'+(o.status==='payee'?'<input type="date" data-d="s" data-id="'+o.id+'" value="'+esc(o.start_date||'')+'"><br><input type="date" data-d="e" data-id="'+o.id+'" value="'+esc(o.end_date||'')+'">':'-')+'</td><td>'+code+'</td>'
        +'<td><button data-id="'+o.id+'" data-st="payee">Payée ✓</button><button data-id="'+o.id+'" data-st="en_attente">En attente</button><button data-id="'+o.id+'" data-st="annulee">Annuler</button><br>'+msgButtons(o)+'<br>'+pdfCell(o)+'</td></tr>';
    }).join('')||'<tr><td colspan="10">Aucune commande.</td></tr>';
  }
  function loadOrders(){return Promise.all([call('/api/admin/orders'),call('/api/admin/ledger',{action:'list'})]).then(function(x){$('login').hidden=true;$('panel').hidden=false;ORD=x[0].orders;LED=x[1].entries;drawOrders()}).catch(function(e){$('err').textContent=e.message})}
  function stars(n){return '★★★★★☆☆☆☆☆'.slice(5-n,10-n)}
  function loadReviews(){return call('/api/admin/reviews').then(function(d){
    var p=d.reviews.filter(function(r){return r.status==='pending'}).length;$('pendN').textContent=p?'('+p+')':'';
    $('revs').innerHTML=d.reviews.map(function(r){
      return '<div class="rv'+(r.status==='pending'?' pend':'')+'"><b>'+esc(r.prenom)+', '+r.age+' ans</b> · '+esc(r.sport||'')+' · '+esc(r.programme)+' · <span style="color:#ffb400">'+stars(r.rating)+'</span> · <i>'+esc(r.status==='pending'?'à valider':r.status==='published'?'publié':'refusé')+'</i> · '+esc(dt(r.created_at))
        +'<p>'+esc(r.comment)+'</p><button data-rv="'+r.id+'" data-act="publish">Publier</button><button data-rv="'+r.id+'" data-act="reject">Refuser</button><button data-rv="'+r.id+'" data-act="delete">Supprimer</button></div>';
    }).join('')||'<p class="muted">Aucun avis pour le moment.</p>';
  })}

  /* ---- Suivi clients ---- */
  var OBJ={force:'Force',muscle:'Prise de muscle',perte:'Perte de poids',course:'Course à pied',forme:'Forme'},NIV={debutant:'Débutant',intermediaire:'Intermédiaire',avance:'Avancé'};
  function fd(d){return d?d.slice(8,10)+'/'+d.slice(5,7):'-'}
  function r1(v){return Math.round((v||0)*10)/10}
  function loadSuivi(){
    $('suiviDetail').hidden=true;$('suiviList').hidden=false;
    return call('/api/admin/app-users').then(function(d){
      $('suiviList').innerHTML='<table class="orders-table" style="width:100%"><thead><tr><th>Prénom</th><th>Âge</th><th>Objectif</th><th>Dernière activité</th><th>Séances (30 j)</th><th>Repas (7 j)</th><th></th></tr></thead><tbody>'+(d.users.map(function(u){
        if(u.share===false)return '<tr><td>'+esc(u.prenom)+'</td><td colspan="5" class="muted">Privé : la personne ne partage pas son suivi</td><td></td></tr>';
        return '<tr><td><b>'+esc(u.prenom)+'</b></td><td>'+esc(u.age||'-')+'</td><td>'+esc(String(u.objectif||'').split(',').filter(Boolean).map(function(o){return OBJ[o]||o}).join(', ')||'-')+(u.niveau?' · '+esc(NIV[u.niveau]||''):'')+'</td><td>'+esc(fd(u.last_day))+'</td><td>'+u.n_workouts+'</td><td>'+u.n_meals+'</td><td><button data-su="'+u.id+'">Voir</button></td></tr>';
      }).join('')||'<tr><td colspan="7" class="muted">Personne n\'a encore rempli son profil.</td></tr>')+'</tbody></table>';
    });
  }
  function spark(pts){
    if(pts.length<2)return '';var w=320,h=90,mn=Math.min.apply(null,pts),mx=Math.max.apply(null,pts),sp=(mx-mn)||1;
    var d=pts.map(function(v,i){return (i?'L':'M')+(i*(w-8)/(pts.length-1)+4).toFixed(1)+' '+(h-8-(v-mn)/sp*(h-16)).toFixed(1)}).join(' ');
    return '<svg viewBox="0 0 '+w+' '+h+'" width="320" height="90"><path d="'+d+'" fill="none" stroke="#35ff84" stroke-width="2"/></svg>';
  }
  function showSuivi(id){
    call('/api/admin/app-user',{id:id}).then(function(d){
      var el=$('suiviDetail'),u=d.user;$('suiviList').hidden=true;el.hidden=false;
      if(d.private){el.innerHTML='<button id="suBack">← Retour</button><h3>'+esc(u.prenom)+'</h3><p class="muted">Cette personne a choisi de ne pas partager son suivi.</p>';$('suBack').onclick=loadSuivi;return}
      var N=d.nutrition,W=d.workouts,days={};
      N.forEach(function(e){var o=days[e.day]||(days[e.day]={kcal:0,p:0,c:0,f:0,water:0,sleep:null,meals:[]});
        if(e.kind==='meal'){o.kcal+=e.kcal||0;o.p+=e.p||0;o.c+=e.c||0;o.f+=e.f||0;var m=e.label+' ('+Math.round(e.kcal)+' kcal)';if(e.extra){try{var x=JSON.parse(e.extra);m+=' ['+Object.keys(x).map(function(k){return k+' '+x[k]}).join(', ')+']'}catch(z){}}o.meals.push(m)}
        else if(e.kind==='water')o.water+=e.value||0;else if(e.kind==='sleep')o.sleep=e.value});
      var wt=N.filter(function(e){return e.kind==='weight'}).reverse();
      var h='<button id="suBack">← Retour</button><h3 style="margin:14px 0 4px">'+esc(u.prenom)+(u.age?', '+esc(u.age)+' ans':'')+'</h3><p class="muted">'+esc(String(u.objectif||'').split(',').filter(Boolean).map(function(o){return OBJ[o]||o}).join(', ')||'Objectif non précisé')+(u.niveau?' · '+esc(NIV[u.niveau]||''):'')+' · '+esc(u.taille||'-')+' cm · '+esc(u.poids||'-')+' kg</p>';
      h+='<h4>Poids</h4>'+(wt.length?spark(wt.map(function(e){return e.value}))+'<p class="muted">'+wt.slice(-8).map(function(e){return fd(e.day)+' : '+r1(e.value)+' kg'}).join(' · ')+'</p>':'<p class="muted">Aucune pesée.</p>');
      h+='<h4>Séances récentes</h4><table class="orders-table" style="width:100%"><thead><tr><th>Date</th><th>Type</th><th>Titre</th><th>Durée</th><th>Effort</th><th>Détail</th></tr></thead><tbody>'+(W.slice(0,25).map(function(w){
        var det='';if(w.kind==='run'&&w.data&&w.data.dist_m)det=r1(w.data.dist_m/1000)+' km'+(w.data.elev?' · D+ '+w.data.elev+' m':'');else if(w.kind==='other'&&w.data&&w.data.sport)det=String(w.data.sport)+(w.data.kcal?' · '+w.data.kcal+' kcal':'');else if(w.data&&w.data.exercises)det=w.data.exercises.map(function(x){return x.name+' '+(x.sets||[]).filter(function(s){return s.done!==false}).map(function(s){return (s.kg||0)+'×'+(s.reps||0)}).join(' ')}).join(' / ');
        return '<tr><td>'+esc(fd(w.day))+'</td><td>'+esc(w.kind==='run'?'Course':w.kind==='other'?'Sport':'Muscu')+'</td><td>'+esc(w.title||'')+'</td><td>'+esc(w.duration_min||'-')+' min</td><td>'+esc(w.srpe||'-')+'</td><td>'+esc(det)+'</td></tr>'}).join('')||'<tr><td colspan="6" class="muted">Aucune séance.</td></tr>')+'</tbody></table>';
      h+='<h4>Records</h4><p class="muted">'+(d.records.slice(0,12).map(function(r){return esc(r.label)+' : '+(r.kind==='lift'?r1(r.v1)+' kg × '+r.v2:r1(r.v1/1000)+' km en '+Math.round(r.v2/60)+' min')+' ('+esc(fd(r.day))+')'}).join(' · ')||'Aucun record.')+'</p>';
      h+='<h4>Nutrition, eau et sommeil (60 derniers jours)</h4><table class="orders-table" style="width:100%"><thead><tr><th>Jour</th><th>Calories</th><th>P / G / L</th><th>Eau</th><th>Sommeil</th><th>Repas</th></tr></thead><tbody>'+(Object.keys(days).sort().reverse().slice(0,30).map(function(k){var o=days[k];
        return '<tr><td>'+esc(fd(k))+'</td><td>'+Math.round(o.kcal)+'</td><td>'+Math.round(o.p)+' / '+Math.round(o.c)+' / '+Math.round(o.f)+'</td><td>'+(o.water?r1(o.water/1000)+' L':'-')+'</td><td>'+(o.sleep?o.sleep+' h':'-')+'</td><td>'+esc(o.meals.join(' · ')||'-')+'</td></tr>'}).join('')||'<tr><td colspan="6" class="muted">Rien de saisi.</td></tr>')+'</tbody></table>';
      el.innerHTML=h;$('suBack').onclick=loadSuivi;
    }).catch(function(e){alert(e.message)});
  }
  function loadAppCodes(){return call('/api/admin/appcodes').then(function(d){
    $('appcodes').innerHTML=d.codes.map(function(c){return '<tr><td><span class="code">'+esc(c.code)+'</span></td><td>'+esc(c.note||'-')+'</td><td>'+(c.prenom?esc(c.prenom)+(c.age?' ('+esc(c.age)+' ans)':''):'-')+'</td><td>'+esc(dt(c.created_at))+'</td><td>'+(c.used_at?esc(dt(c.used_at)):'non')+'</td><td>'+(c.revoked?'<b>désactivé</b>':'actif')+'</td><td>'+(c.expires_at?esc(dt(c.expires_at)):(c.months?c.months+' mois dès connexion':'jamais'))+'</td><td><button data-ac="'+esc(c.code)+'" data-rv="'+(c.revoked?0:1)+'">'+(c.revoked?'Réactiver':'Désactiver')+'</button></td></tr>'}).join('')||'<tr><td colspan="7">Aucun code.</td></tr>';
  })}
  function loadCodes(){return call('/api/admin/codes').then(function(d){
    $('codes').innerHTML=d.codes.map(function(c){return '<tr><td><span class="code">'+esc(c.code)+'</span></td><td>'+esc(c.ref||c.note||'-')+'</td><td>'+esc(dt(c.created_at))+'</td><td>'+(c.used_at?esc(dt(c.used_at)):'non')+'</td></tr>'}).join('')||'<tr><td colspan="4">Aucun code.</td></tr>';
  })}
  var LV={debutant:'Débutant',intermediaire:'Intermédiaire',avance:'Avancé'};
  function loadPlans(){return call('/api/admin/plans').then(function(d){
    var nw=d.events.filter(function(e){return !e.seen}).length;$('planN').textContent=nw?'('+nw+')':'';
    $('planev').innerHTML=d.events.length?'<div class="adm" style="padding:12px"><b>Alertes</b> <button class="btn sm" id="evseen" type="button">Tout marquer comme lu</button>'+d.events.slice(0,12).map(function(e){return '<div style="padding:4px 0;'+(e.seen?'opacity:.55':'')+'">'+esc(dt(e.created_at))+' · '+esc(e.text)+'</div>'}).join('')+'</div>':'';
    $('plans').innerHTML=d.plans.map(function(p){return '<tr><td>'+esc(p.ref)+'</td><td>'+esc(p.client_prenom||'')+'<br><small>'+esc(p.client_email||'')+'</small></td><td>'+esc(p.produit)+'<br><small>'+esc(LV[p.niveau]||'')+(p.notes?'<br><small>'+esc(p.notes)+'</small>':'')+'</small></td><td>'+esc(dt(p.started_at))+'</td><td>'+(p.ended?'Terminé':'S'+p.week+' / 9')+'</td><td>'+p.videos+'</td><td><button class="btn sm" data-pl="'+p.order_id+'" type="button">Ouvrir</button></td></tr>'}).join('')||'<tr><td colspan="7">Aucun programme démarré.</td></tr>';
    $('plwait').innerHTML=d.waiting.map(function(w){return '<tr><td>'+esc(w.ref)+'</td><td>'+esc(w.client_prenom||'')+'</td><td>'+esc(w.produit)+' · '+esc(LV[w.niveau]||'')+'</td><td><span class="code">'+esc(w.code)+'</span>'+(w.used_at?' (connecté)':'')+'</td></tr>'}).join('')||'<tr><td colspan="4">Aucun.</td></tr>';
  })}
  function openPlan(id){return call('/api/admin/plan-detail',{order_id:id}).then(function(d){
    var js={};d.tests.forEach(function(r){(js[r.jump]=js[r.jump]||{})[r.week]=r});
    var tt=Object.keys(js).map(function(k){var a=js[k][1],b=js[k][9];return '<tr><td>'+esc(k)+'</td><td>'+(a?a.cm+' cm':'-')+'</td><td>'+(b?b.cm+' cm':'-')+'</td><td>'+(a&&b?((b.cm-a.cm>=0?'+':'')+(b.cm-a.cm).toFixed(1)+' cm'):'-')+'</td></tr>'}).join('');
    $('pldetail').innerHTML='<div class="adm" style="padding:16px;margin-top:18px"><h3>Commande n°'+id+'</h3>'
     +(tt?'<table class="orders-table" style="width:100%"><thead><tr><th>Saut</th><th>S1</th><th>S9</th><th>Écart</th></tr></thead><tbody>'+tt+'</tbody></table>':'<p class="muted">Aucun résultat de saut.</p>')
     +'<p class="muted">Charges saisies : '+d.logs.length+' ligne(s).</p>'
     +'<h4>Vidéos ('+d.videos.length+'/3)</h4>'+(d.videos.map(function(v){return '<div style="margin:6px 0"><button class="btn sm" data-vid="'+v.id+'" type="button">Voir</button> '+esc(v.name||'vidéo')+' · '+(v.size/1048576).toFixed(1)+' Mo · '+esc(dt(v.created_at))+'</div>'}).join('')||'<p class="muted">Aucune.</p>')+'<div id="plvbox"></div>'
     +'<h4>Laisser des conseils</h4><div style="display:grid;gap:8px;max-width:620px"><textarea id="ad1" rows="2" placeholder="Points forts"></textarea><textarea id="ad2" rows="2" placeholder="Points à améliorer"></textarea><textarea id="ad3" rows="3" placeholder="Conseils"></textarea><textarea id="ad4" rows="2" placeholder="Exercices à insister"></textarea><button class="btn" id="adsend" data-id="'+id+'" type="button">Envoyer au client (notification + e-mail)</button></div>'
     +'<h4>Débloquer une semaine à la main</h4><div class="buttons"><select id="unl">'+[1,2,3,4,5,6,7,8,9].map(function(n){return '<option value="'+n+'">Semaine '+n+'</option>'}).join('')+'</select><button class="btn sm" id="unlgo" data-id="'+id+'" type="button">Débloquer jusqu’à cette semaine</button></div>'
     +(d.advice.length?'<h4>Conseils déjà envoyés</h4>'+d.advice.map(function(a){return '<div style="margin:8px 0;padding:8px;border:1px solid var(--line);border-radius:10px"><small>'+esc(dt(a.created_at))+(a.seen?' · lu':' · pas encore lu')+'</small><br>'+[a.strengths,a.weak,a.advice,a.focus].filter(Boolean).map(esc).join('<br>')+'</div>'}).join(''):'')+'</div>';
    $('pldetail').scrollIntoView({behavior:'smooth'});
  })}
  function tab(n){
    [].forEach.call(document.querySelectorAll('[data-tab]'),function(b){b.classList.toggle('on',b.dataset.tab===n)});
    [].forEach.call(document.querySelectorAll('[data-pane]'),function(s){s.hidden=s.dataset.pane!==n});
    if(n==='reviews')loadReviews().catch(function(e){alert(e.message)});
    if(n==='suivi')loadSuivi().catch(function(e){alert(e.message)});
    if(n==='plans')loadPlans().catch(function(e){alert(e.message)});
    if(n==='appcodes')loadAppCodes().catch(function(e){alert(e.message)});
    if(n==='codes')loadCodes().catch(function(e){alert(e.message)});
  }
  function csv(){
    var L=[['Réf','Créée','Produit','Prix','Moyen','Prénom','Nom','Email','Tel','Statut','Payée le','Début','Fin','Code avis']];
    ORD.forEach(function(o){L.push([o.ref,o.created_at,o.produit,o.prix_eur,o.methode||'',o.client_prenom,o.client_nom,o.client_email,o.client_tel,o.status,o.paid_at||'',o.start_date||'',o.end_date||'',o.code||''])});
    var t=L.map(function(r){return r.map(function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"'}).join(';')}).join('\n');
    var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+t],{type:'text/csv'}));a.download='commandes.csv';document.body.appendChild(a);a.click();a.remove();
  }
  var PW='';
  function post(p,b){return fetch(p,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||'Erreur');return d},function(){throw new Error('Réponse illisible')})})}
  function enter(tok){KEY=tok;PW='';$('key').value='';$('code').value='';$('err').textContent='';loadOrders().then(function(){return loadReviews()}).catch(function(){})}
  $('go').onclick=function(){
    $('err').textContent='';
    if(!$('setupBox').hidden){var a=$('npw').value,c=$('npw2').value;if(a.length<10){$('err').textContent='Choisis un mot de passe d\'au moins 10 caractères.';return}if(a!==c){$('err').textContent='Les deux mots de passe ne sont pas identiques.';return}post('/api/admin/setup',{password:a}).then(function(d){$('npw').value='';$('npw2').value='';enter(d.token)}).catch(function(e){$('err').textContent=e.message});return}
    if(!$('codeBox').hidden){post('/api/admin/verify',{password:PW,code:$('code').value}).then(function(d){enter(d.token)}).catch(function(e){$('err').textContent=e.message});return}
    PW=$('key').value;
    post('/api/admin/login',{password:PW}).then(function(d){if(d.step==='ok')enter(d.token);else if(d.step==='setup'){$('setupBox').hidden=false;$('key').hidden=true;$('npw').focus()}else{$('codeBox').hidden=false;$('key').hidden=true;$('code').focus()}}).catch(function(e){$('err').textContent=e.message});
  };
  $('key').onkeydown=function(e){if(e.key==='Enter')$('go').click()};
  $('code').onkeydown=function(e){if(e.key==='Enter')$('go').click()};
  $('chgpw').onclick=function(){var n=$('newpw').value;if(n!==$('newpw2').value)return alert('Les deux mots de passe ne sont pas identiques.');call('/api/admin/password',{current:$('curpw').value,next:n}).then(function(){$('curpw').value='';$('newpw').value='';$('newpw2').value='';toast('Mot de passe changé')}).catch(function(x){alert(x.message)})};
  $('refresh').onclick=function(){loadOrders()};
  $('csv').onclick=csv;
  document.querySelector('[data-pane="plans"]').onclick=function(e){
    var b=e.target.closest('button');if(!b)return;
    if(b.dataset.pl)return void openPlan(+b.dataset.pl).catch(function(x){alert(x.message)});
    if(b.id==='evseen')return void call('/api/admin/events-seen').then(loadPlans).catch(function(x){alert(x.message)});
    if(b.dataset.vid)return void fetch('/api/admin/plan-video',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({key:KEY,id:+b.dataset.vid})}).then(function(r){if(!r.ok)throw new Error('Vidéo introuvable');return r.blob()}).then(function(bl){$('plvbox').innerHTML='<video controls playsinline style="width:100%;max-width:420px;border-radius:12px;margin-top:8px" src="'+URL.createObjectURL(bl)+'"></video>'}).catch(function(x){alert(x.message)});
    if(b.id==='adsend')return void call('/api/admin/plan-advice',{order_id:+b.dataset.id,strengths:$('ad1').value,weak:$('ad2').value,advice:$('ad3').value,focus:$('ad4').value}).then(function(r){toast(r.mailed?'Conseils envoyés (e-mail envoyé)':'Conseils envoyés');['ad1','ad2','ad3','ad4'].forEach(function(i){$(i).value=''});openPlan(+b.dataset.id)}).catch(function(x){alert(x.message)});
    if(b.id==='unlgo')return void call('/api/admin/plan-unlock',{order_id:+b.dataset.id,to:+$('unl').value}).then(function(){toast('Semaine débloquée');loadPlans()}).catch(function(x){alert(x.message)});
  };
  document.querySelector('.admtabs').onclick=function(e){var b=e.target.closest('button');if(b)tab(b.dataset.tab)};
  $('suiviList').onclick=function(e){var b=e.target.closest('button[data-su]');if(b)showSuivi(+b.dataset.su)};
  $('appdur').onchange=function(){$('appuntil').hidden=this.value!=='until'};$('newappcode').onclick=function(){call('/api/admin/appcode-new',{note:$('appnote').value,email:$('appmail')?$('appmail').value:'',months:$('appdur').value==='until'?'':$('appdur').value,until:$('appdur').value==='until'?$('appuntil').value:''}).then(function(d){$('appnote').value='';if($('appmail'))$('appmail').value='';toast('Code créé : '+d.code);loadAppCodes()}).catch(function(x){alert(x.message)})};
  $('appcodes').onclick=function(e){var b=e.target.closest('button[data-ac]');if(!b)return;call('/api/admin/appcode-revoke',{code:b.dataset.ac,revoked:b.dataset.rv==='1'}).then(loadAppCodes).catch(function(x){alert(x.message)})};
  $('newcode').onclick=function(){call('/api/admin/code',{note:$('note').value}).then(function(d){$('note').value='';toast('Code créé : '+d.code);loadCodes()}).catch(function(x){alert(x.message)})};
  $('rows').onclick=function(e){
    var c=e.target.closest('[data-copy]');
    if(c){var o=ORD.filter(function(x){return String(x.id)===c.dataset.copy})[0];if(o&&navigator.clipboard)navigator.clipboard.writeText(recap(o)).then(function(){toast('Message copié')});return}
    var fd=e.target.closest('button[data-fdel]');
    if(fd){if(!confirm('Supprimer ce PDF ?'))return;call('/api/admin/file-del',{id:fd.dataset.fdel}).then(loadOrders).catch(function(x){alert(x.message)});return}
    var b=e.target.closest('button[data-st]');if(!b)return;
    call('/api/admin/mark',{id:b.dataset.id,status:b.dataset.st}).then(function(d){var ac=d.appCode?' · code appli '+d.appCode:'';if(d.sent)toast('Récapitulatif envoyé par e-mail · code '+d.code+ac);else if(d.code)toast((d.sendError?d.sendError+' · ':'')+'Code d\'avis : '+d.code+ac+' (envoi : bouton E-mail)');return loadOrders()}).catch(function(x){alert(x.message)})
  };
  $('rows').onchange=function(e){
    var up=e.target.closest('input[data-up]');
    if(up){var f=up.files[0];if(!f)return;if(f.size>30*1024*1024){alert('Fichier trop lourd (30 Mo maximum).');up.value='';return}
      toast('Envoi du PDF…');
      fetch('/api/admin/file-upload?order='+encodeURIComponent(up.dataset.up)+'&name='+encodeURIComponent(f.name),{method:'POST',credentials:'same-origin',headers:{'content-type':'application/pdf','x-admin-key':KEY},body:f})
        .then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||'Erreur');return d},function(){throw new Error('Réponse illisible')})})
        .then(function(){toast('PDF ajouté');return loadOrders()}).catch(function(x){alert(x.message);up.value=''});return}
var i=e.target.closest('input[data-d]');if(!i)return;var id=i.dataset.id,o=ORD.filter(function(x){return String(x.id)===id})[0];if(i.dataset.d==='s')o.start_date=i.value;else o.end_date=i.value;
    call('/api/admin/dates',{id:id,start:o.start_date||'',end:o.end_date||''}).then(function(){toast('Dates enregistrées');stats()}).catch(function(x){alert(x.message)})};
  $('addL').onclick=function(){call('/api/admin/ledger',{action:'add',label:$('lbl').value,amount:$('amt').value,day:$('lday').value}).then(function(d){LED=d.entries;$('lbl').value='';$('amt').value='';stats();toast('Ajouté')}).catch(function(x){alert(x.message)})};
  $('ledger').onclick=function(e){var b=e.target.closest('[data-ldel]');if(!b||!confirm('Supprimer cette ligne ?'))return;call('/api/admin/ledger',{action:'delete',id:b.dataset.ldel}).then(function(d){LED=d.entries;stats()}).catch(function(x){alert(x.message)})};
  $('rem').onclick=function(e){var b=e.target.closest('[data-rem]');if(!b)return;call('/api/admin/remind',{ids:[b.dataset.rem]}).then(loadOrders).catch(function(x){alert(x.message)})};
  $('remAll').onclick=function(){if(!DUE.length)return toast('Aucune relance à faire');call('/api/admin/remind',{ids:DUE,send:true}).then(function(d){toast(d.sent+' relance(s) envoyée(s)'+(d.error?' · '+d.error:''));return loadOrders()}).catch(function(x){alert(x.message)})};
  $('lday').value=new Date().toISOString().slice(0,10);
  $('revs').onclick=function(e){var b=e.target.closest('button[data-rv]');if(!b)return;
    if(b.dataset.act==='delete'&&!confirm('Supprimer cet avis définitivement ?'))return;
    call('/api/admin/review-set',{id:b.dataset.rv,action:b.dataset.act}).then(loadReviews).catch(function(x){alert(x.message)})};
})();

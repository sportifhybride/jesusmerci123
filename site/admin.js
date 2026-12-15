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
    drawDash();drawClients();fillProducts();
    $('ocount').textContent=countText();
    $('rows').innerHTML=filtered().map(function(o){
      var cl=esc((o.client_prenom||'')+' '+(o.client_nom||''))+'<br>'+esc(o.client_email||'')+'<br>'+esc(o.client_tel||'');
      var code=o.code?'<span class="code">'+esc(o.code)+'</span><br><small>'+(o.code_used?'utilisé':'non utilisé')+'</small>':'-';
      return '<tr><td>'+esc(o.ref)+'</td><td>'+esc(dt(o.created_at))+'</td><td>'+esc(o.produit)+(o.niveau?'<br><small>Niveau : '+esc(o.niveau)+'</small>':'')+(o.notes?'<br><small>'+esc(o.notes)+'</small>':'')+'</td><td>'+(o.promo_code?'<s class="muted">'+o.prix_base+' €</s> ':'')+'<b>'+o.prix_eur+' €</b>'+(o.promo_code?'<br><span class="ord-promo">Code '+esc(o.promo_code)+' (−'+o.discount_eur+' €)</span>':'')+'</td><td>'+esc(o.methode||'-')+'</td><td>'+cl+'</td><td><b>'+esc(o.status)+'</b>'+(o.paid_at?'<br>'+esc(dt(o.paid_at)):'')+'</td><td>'+(o.status==='payee'?'<input type="date" data-d="s" data-id="'+o.id+'" value="'+esc(o.start_date||'')+'"><br><input type="date" data-d="e" data-id="'+o.id+'" value="'+esc(o.end_date||'')+'">':'-')+'</td><td>'+code+'</td>'
        +'<td><button data-id="'+o.id+'" data-st="payee">Payée ✓</button><button data-id="'+o.id+'" data-st="en_attente">En attente</button><button data-id="'+o.id+'" data-st="annulee">Annuler</button><br>'+msgButtons(o)+'<br>'+pdfCell(o)+'</td></tr>';
    }).join('')||'<tr><td colspan="10">Aucune commande.</td></tr>';
  }
  function loadOrders(){return Promise.all([call('/api/admin/orders'),call('/api/admin/ledger',{action:'list'})]).then(function(x){$('login').hidden=true;$('panel').hidden=false;ORD=x[0].orders;LED=x[1].entries;drawOrders()}).catch(function(e){$('err').textContent=e.message})}
  function stars(n){return '★★★★★☆☆☆☆☆'.slice(5-n,10-n)}
  function loadReviews(){return call('/api/admin/reviews').then(function(d){
    REVS=d.reviews;var p=d.reviews.filter(function(r){return r.status==='pending'}).length;$('pendN').textContent=p?'('+p+')':'';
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
    PLEV=d.events;var nw=d.events.filter(function(e){return !e.seen}).length;$('planN').textContent=nw?'('+nw+')':'';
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
    if(n==='leads')loadLeads().catch(function(e){alert(e.message)});
    if(n==='plans')loadPlans().catch(function(e){alert(e.message)});
    if(n==='appcodes')loadAppCodes().catch(function(e){alert(e.message)});
    if(n==='dash')drawDash();
    if(n==='analytics'&&window.HCA&&window.HCA.draw)window.HCA.draw();
    if(n==='promos')loadPromos().catch(function(e){alert(e.message)});
    if(n==='codes')loadCodes().catch(function(e){alert(e.message)});
  }
  function csv(){
    var L=[['Réf','Créée','Produit','Prix payé','Prix de base','Code promo','Remise','Moyen','Prénom','Nom','Email','Tel','Statut','Payée le','Début','Fin','Code avis']];
    filtered().forEach(function(o){L.push([o.ref,o.created_at,o.produit,o.prix_eur,o.prix_base==null?o.prix_eur:o.prix_base,o.promo_code||'',o.discount_eur||0,o.methode||'',o.client_prenom,o.client_nom,o.client_email,o.client_tel,o.status,o.paid_at||'',o.start_date||'',o.end_date||'',o.code||''])});
    var t=L.map(function(r){return r.map(function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"'}).join(';')}).join('\n');
    var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+t],{type:'text/csv'}));a.download='commandes.csv';document.body.appendChild(a);a.click();a.remove();
  }
  var PW='';
  function post(p,b){return fetch(p,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||'Erreur');return d},function(){throw new Error('Réponse illisible')})})}
  function enter(tok){KEY=tok;PW='';$('key').value='';$('code').value='';$('err').textContent='';loadOrders().then(function(){return loadReviews()}).then(function(){return loadPlans()}).then(function(){return loadPromos()}).then(function(){drawDash()}).catch(function(){})}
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

  /* =====================  v75 : tableau de bord, filtres, clients, codes promo  ===================== */
  var REVS=null,PLEV=null,PROMOS=[];
  var MN=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
  function isPaid(o){return o.status==='payee'}
  function e2(n){return (Math.round((n||0)*100)/100).toLocaleString('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:2})+' €'}
  window.HCA={blob:function(p,b){b=b||{};b.key=KEY;return fetch(p,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(function(r){if(!r.ok)throw new Error('?');return r.blob()}).then(function(x){return new Promise(function(res,rej){var f=new FileReader();f.onload=function(){res(f.result)};f.onerror=rej;f.readAsDataURL(x)})})},call:call,ord:function(){return ORD},led:function(){return LED},totals:totals,e2:e2,esc:esc};
  function lastMonths(n){var a=[],d=new Date();for(var i=n-1;i>=0;i--){a.push(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-i,1)).toISOString().slice(0,7))}return a}
  function pct(a,b){if(!b)return a?null:0;return (a-b)/b*100}
  function delta(a,b,label){var p=pct(a,b);if(p===null)return '<span class="dl up">nouveau</span>';var r=Math.round(p);return '<span class="dl '+(r>0?'up':r<0?'down':'flat')+'">'+(r>0?'+':'')+r+' % '+label+'</span>'}
  function hbars(rows,fmt){var mx=Math.max.apply(null,rows.map(function(r){return r.v}).concat([1]));return rows.map(function(r){return '<div class="hbar"><span>'+esc(r.k)+'</span><i style="width:'+Math.max(2,Math.round(r.v/mx*100))+'%"></i><em>'+(fmt?fmt(r):e2(r.v))+'</em></div>'}).join('')||'<p class="muted">Aucune donnée.</p>'}
  function chart12(){
    var m=totals(),ks=lastMonths(12),W=720,H=220,pl=44,pb=26,pt=12,bw=(W-pl-8)/ks.length;
    var vals=ks.map(function(k){var x=m[k]||{o:0,l:0};return {k:k,o:x.o,l:x.l}});
    var mx=Math.max.apply(null,vals.map(function(v){return v.o+v.l}).concat([10]));
    var step=Math.pow(10,Math.floor(Math.log(mx)/Math.LN10));mx=Math.ceil(mx/step)*step;
    var s='<svg viewBox="0 0 '+W+' '+H+'" width="100%" role="img" aria-label="Revenus des 12 derniers mois" style="display:block">';
    for(var g=0;g<=4;g++){var y=pt+(H-pt-pb)*(1-g/4);s+='<line x1="'+pl+'" x2="'+W+'" y1="'+y+'" y2="'+y+'" stroke="#1f2a27"/><text x="'+(pl-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="11" fill="#8d9895">'+Math.round(mx*g/4)+'</text>'}
    vals.forEach(function(v,i){
      var x=pl+i*bw+bw*0.18,w=bw*0.64,ho=(H-pt-pb)*v.o/mx,hl=(H-pt-pb)*v.l/mx,yo=H-pb-ho;
      s+='<rect x="'+x+'" y="'+yo+'" width="'+w+'" height="'+Math.max(ho,0)+'" rx="3" fill="#35ff84"><title>'+MN[+v.k.slice(5)-1]+' '+v.k.slice(0,4)+' : '+e2(v.o)+' (site)'+(v.l?' + '+e2(v.l)+' (autres)':'')+'</title></rect>';
      if(v.l)s+='<rect x="'+x+'" y="'+(yo-hl)+'" width="'+w+'" height="'+hl+'" rx="3" fill="#2f8f5b"><title>Autres revenus : '+e2(v.l)+'</title></rect>';
      s+='<text x="'+(x+w/2)+'" y="'+(H-8)+'" text-anchor="middle" font-size="11" fill="#8d9895">'+MN[+v.k.slice(5)-1]+'</text>';
    });
    return s+'</svg><p class="muted" style="margin:6px 0 0;font-size:12px"><span style="color:#35ff84">■</span> commandes du site &nbsp; <span style="color:#2f8f5b">■</span> autres revenus</p>';
  }
  function drawDash(){
    var box=$('dashBox');if(!box)return;
    var m=totals(),ks=lastMonths(2),cur=m[ks[1]]||{o:0,l:0},prv=m[ks[0]]||{o:0,l:0},C=cur.o+cur.l,P=prv.o+prv.l,tot=0;
    Object.keys(m).forEach(function(k){tot+=m[k].o+m[k].l});
    var paid=ORD.filter(isPaid),act=ORD.filter(function(o){return o.status!=='annulee'}),wait=ORD.filter(function(o){return o.status==='en_attente'});
    var avg=paid.length?paid.reduce(function(s,o){return s+o.prix_eur},0)/paid.length:0;
    var rate=act.length?Math.round(paid.length/act.length*100):0;
    var disc=act.reduce(function(s,o){return s+(o.discount_eur||0)},0);
    var emails={};paid.forEach(function(o){emails[(o.client_email||'').toLowerCase()]=1});
    var waitAmt=wait.reduce(function(s,o){return s+o.prix_eur},0);
    var nowM=ks[1];var nMonth=paid.filter(function(o){return ym(o.paid_at)===nowM}).length,nPrev=paid.filter(function(o){return ym(o.paid_at)===ks[0]}).length;
    var k='<div class="kpis">'
      +'<div class="kpi"><b>'+e2(C)+'</b><span>gagné ce mois-ci</span>'+delta(C,P,'vs mois dernier')+'</div>'
      +'<div class="kpi"><b>'+e2(tot)+'</b><span>gagné depuis le début</span></div>'
      +'<div class="kpi"><b>'+nMonth+'</b><span>commandes payées ce mois-ci</span>'+delta(nMonth,nPrev,'vs mois dernier')+'</div>'
      +'<div class="kpi"><b>'+e2(avg)+'</b><span>panier moyen</span></div>'
      +'<div class="kpi"><b>'+rate+' %</b><span>commandes payées sur commandes passées</span></div>'
      +'<div class="kpi"><b>'+Object.keys(emails).length+'</b><span>clients ayant payé</span></div>'
      +'<div class="kpi"><b>'+e2(waitAmt)+'</b><span>en attente de paiement ('+wait.length+')</span></div>'
      +'<div class="kpi"><b>'+e2(disc)+'</b><span>remises accordées (codes promo)</span></div></div>';
    var old=wait.filter(function(o){return Date.now()-new Date(String(o.created_at).replace(' ','T')+'Z').getTime()>48*3600*1000});
    var rp=REVS?REVS.filter(function(r){return r.status==='pending'}).length:0,ev=PLEV?PLEV.filter(function(e){return !e.seen}).length:0,due=DUE.length;
    var t=[];
    if(old.length)t.push('<button type="button" data-go="pending">'+old.length+' commande(s) en attente depuis plus de 48 h</button>');
    if(rp)t.push('<button type="button" data-go="reviews">'+rp+' avis à valider</button>');
    if(ev)t.push('<button type="button" data-go="plans">'+ev+' alerte(s) sur les programmes app</button>');
    if(due)t.push('<button type="button" data-go="relances">'+due+' relance(s) d\'avis à envoyer</button>');
    var tn=old.length+rp+ev+due;$('dashN').textContent=tn?'('+tn+')':'';
    var todo='<div class="todo">'+(t.join('')||'<span class="ok">Rien à traiter pour le moment.</span>')+'</div>';
    var P2={},M={};
    paid.forEach(function(o){var n=o.produit.replace(/ \+ suivi$/,'');P2[n]=(P2[n]||0)+o.prix_eur;var mm=o.methode||'autre';M[mm]=(M[mm]||0)+o.prix_eur});
    var pr=Object.keys(P2).map(function(k){return {k:k,v:P2[k]}}).sort(function(a,b){return b.v-a.v}).slice(0,8);
    var mt=Object.keys(M).map(function(k){return {k:PAY[k]||(k==='code'?'Code promo 100 %':k),v:M[k]}}).sort(function(a,b){return b.v-a.v});
    var activeP=PROMOS.filter(function(p){return promoState(p).cls==='on'}).length;
    var last=ORD.slice(0,8).map(function(o){return '<tr><td>'+esc(o.ref)+'</td><td>'+esc((o.client_prenom||'')+' '+(o.client_nom||''))+'</td><td>'+esc(o.produit)+'</td><td>'+e2(o.prix_eur)+(o.promo_code?' <small class="ord-promo">'+esc(o.promo_code)+'</small>':'')+'</td><td>'+(isPaid(o)?'<span class="badge on">payée</span>':o.status==='annulee'?'<span class="badge off">annulée</span>':'<span class="badge warn">en attente</span>')+'</td></tr>'}).join('');
    box.innerHTML=k+todo
      +'<div class="dgrid"><div class="card"><h3>Revenus des 12 derniers mois</h3>'+chart12()+'</div><div class="card"><h3>Par moyen de paiement</h3>'+hbars(mt)+'<h3 style="margin-top:18px">Codes promo</h3><p class="muted" style="margin:0">'+activeP+' code(s) actif(s) · '+PROMOS.reduce(function(s,p){return s+p.uses},0)+' utilisation(s)</p></div></div>'
      +'<div class="dgrid"><div class="card"><h3>Programmes les plus rentables</h3>'+hbars(pr)+'</div><div class="card"><h3>Dernières commandes</h3><div class="adm"><table class="orders-table" style="width:100%"><tbody>'+(last||'<tr><td>Aucune commande.</td></tr>')+'</tbody></table></div></div></div>';
  }
  $('dashBox').onclick=function(e){var b=e.target.closest('button[data-go]');if(!b)return;var g=b.dataset.go;if(g==='pending'){$('ost').value='en_attente';$('oq').value='';drawOrders();tab('orders')}else tab(g)};
  $('dashRefresh').onclick=function(){loadOrders().then(function(){return Promise.all([loadReviews(),loadPlans(),loadPromos()])}).then(drawDash).catch(function(e){alert(e.message)})};

  /* --- filtres commandes --- */
  function norm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')}
  function filtered(){
    var q=norm($('oq').value.trim()),st=$('ost').value,pr=$('opr').value,mt=$('omt').value,per=$('oper').value,so=$('osort').value;
    var now=new Date(),lim=null;
    if(per==='7'||per==='30')lim=now.getTime()-(+per)*86400000;
    var list=ORD.filter(function(o){
      if(st&&o.status!==st)return false;
      if(pr&&o.produit.replace(/ \+ suivi$/,'')!==pr)return false;
      if(mt&&(o.methode||'')!==mt)return false;
      var t=new Date(String(o.created_at).replace(' ','T')+'Z').getTime();
      if(lim&&t<lim)return false;
      if(per==='month'&&ym(o.created_at)!==now.toISOString().slice(0,7))return false;
      if(per==='year'&&String(o.created_at).slice(0,4)!==String(now.getUTCFullYear()))return false;
      if(q){var hay=norm([o.ref,o.produit,o.client_prenom,o.client_nom,o.client_email,o.client_tel,o.promo_code,o.notes,o.niveau].join(' '));if(hay.indexOf(q)<0)return false}
      return true});
    if(so==='old')list=list.slice().reverse();
    if(so==='high')list=list.slice().sort(function(a,b){return b.prix_eur-a.prix_eur});
    return list;
  }
  function countText(){var l=filtered(),p=l.filter(isPaid);return l.length+' commande(s) · '+p.length+' payée(s) · '+e2(p.reduce(function(s,o){return s+o.prix_eur},0))+' encaissés'+(l.length<ORD.length?' (filtre actif sur '+ORD.length+')':'')}
  function fillProducts(){var s=$('opr'),cur=s.value,names={};ORD.forEach(function(o){names[o.produit.replace(/ \+ suivi$/,'')]=1});
    s.innerHTML='<option value="">Tous les programmes</option>'+Object.keys(names).sort().map(function(n){return '<option>'+esc(n)+'</option>'}).join('');s.value=cur}
  ['oq','ost','opr','omt','oper','osort'].forEach(function(id){$(id).addEventListener(id==='oq'?'input':'change',function(){drawOrders()})});
  $('oreset').onclick=function(){['oq','ost','opr','omt','oper'].forEach(function(id){$(id).value=''});$('osort').value='new';drawOrders()};

  /* --- clients --- */
  var CL=[];
  function buildClients(){
    var m={};
    ORD.forEach(function(o){var k=(o.client_email||o.client_tel||o.ref).toLowerCase();var c=m[k]||(m[k]={email:o.client_email||'',tel:o.client_tel||'',nom:'',n:0,np:0,spent:0,last:'',prods:{}});
      c.nom=((o.client_prenom||'')+' '+(o.client_nom||'')).trim()||c.nom;c.tel=c.tel||o.client_tel||'';
      if(o.status!=='annulee'){c.n++;if(String(o.created_at)>c.last)c.last=o.created_at;if(isPaid(o)){c.np++;c.spent+=o.prix_eur;c.prods[o.produit]=1}}});
    CL=Object.keys(m).map(function(k){return m[k]}).filter(function(c){return c.n>0});
  }
  function drawClients(){
    buildClients();
    var q=norm($('cq').value.trim()),so=$('csort').value;
    var l=CL.filter(function(c){return !q||norm(c.nom+' '+c.email+' '+c.tel).indexOf(q)>=0});
    l.sort(function(a,b){return so==='last'?(String(b.last)>String(a.last)?1:-1):so==='n'?b.np-a.np:b.spent-a.spent});
    $('ccount').textContent=l.length+' client(s) · '+CL.filter(function(c){return c.np>1}).length+' client(s) fidèle(s) (2 achats ou plus)';
    $('cRows').innerHTML=l.map(function(c){return '<tr><td><b>'+esc(c.nom||'-')+'</b>'+(c.np>1?' <span class="badge on">fidèle</span>':'')+'</td><td>'+esc(c.email)+'<br><small>'+esc(c.tel)+'</small></td><td>'+c.np+(c.n>c.np?' <small class="muted">(+'+(c.n-c.np)+' en attente)</small>':'')+'</td><td><b>'+e2(c.spent)+'</b></td><td>'+esc(dt(c.last))+'</td><td><small>'+esc(Object.keys(c.prods).join(', ')||'-')+'</small></td></tr>'}).join('')||'<tr><td colspan="6">Aucun client.</td></tr>';
    return l;
  }
  $('cq').addEventListener('input',drawClients);$('csort').addEventListener('change',drawClients);
  $('cmail').onclick=function(){var l=drawClients().map(function(c){return c.email}).filter(Boolean);if(navigator.clipboard)navigator.clipboard.writeText(l.join(', ')).then(function(){toast(l.length+' e-mail(s) copié(s)')})};
  $('ccsv').onclick=function(){var L=[['Nom','E-mail','Téléphone','Commandes payées','Total payé','Dernière commande']];drawClients().forEach(function(c){L.push([c.nom,c.email,c.tel,c.np,c.spent,c.last])});
    var t=L.map(function(r){return r.map(function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"'}).join(';')}).join('\n');
    var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+t],{type:'text/csv'}));a.download='clients.csv';document.body.appendChild(a);a.click();a.remove()};


  /* --- contacts : essais gratuits de l'application --- */
  var LD=[];
  function loadLeads(){return call('/api/admin/leads').then(function(d){LD=d.leads||[];$('leadN').textContent=LD.length?'('+LD.length+')':'';drawLeads()})}
  function drawLeads(){
    var q=norm(($('lq').value||'').trim());
    var l=LD.filter(function(x){return !q||norm((x.prenom||'')+' '+x.email).indexOf(q)>=0});
    var now=new Date().toISOString().replace('T',' ').slice(0,19);
    $('lcount').textContent=l.length+' contact(s) · '+LD.filter(function(x){return x.n_paid>0}).length+' devenu(s) client(s)';
    $('lList').innerHTML='<table class="orders-table" style="width:100%"><thead><tr><th>Prénom</th><th>E-mail</th><th>Demandé le</th><th>Essai</th><th>Achat</th><th></th></tr></thead><tbody>'+(l.map(function(x){
      var st=!x.used_at?'Pas encore ouvert':(x.expires_at&&x.expires_at>now?'En cours, fini le '+String(x.expires_at).slice(0,10):'Terminé');
      return '<tr><td><b>'+esc(x.prenom||'-')+'</b></td><td>'+esc(x.email)+'</td><td>'+esc(String(x.created_at).slice(0,10))+'</td><td>'+esc(st)+'</td><td>'+(x.n_paid>0?'<span class="badge on">client</span>':'<span class="muted">non</span>')+'</td><td><button type="button" class="btn alt" data-ldel="'+x.id+'">Supprimer</button></td></tr>'}).join('')||'<tr><td colspan="6" class="muted">Aucun contact pour le moment.</td></tr>')+'</tbody></table>';
    return l;
  }
  $('lq').addEventListener('input',drawLeads);
  $('lList').addEventListener('click',function(e){var b=e.target.closest('[data-ldel]');if(!b)return;if(!confirm('Supprimer ce contact et son accès d\'essai ? Cette action est définitive.'))return;call('/api/admin/lead-del',{id:b.dataset.ldel}).then(loadLeads).catch(function(er){alert(er.message)})});
  $('lmail').onclick=function(){var l=drawLeads().map(function(x){return x.email});if(navigator.clipboard)navigator.clipboard.writeText(l.join(', ')).then(function(){toast(l.length+' e-mail(s) copié(s)')})};
  $('lcsv').onclick=function(){var L=[['Prénom','E-mail','Demandé le','Langue','Code app','Devenu client']];drawLeads().forEach(function(x){L.push([x.prenom,x.email,x.created_at,x.lang,x.app_code,x.n_paid>0?'oui':'non'])});
    var t=L.map(function(r){return r.map(function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"'}).join(';')}).join('\n');
    var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+t],{type:'text/csv'}));a.download='contacts.csv';document.body.appendChild(a);a.click();a.remove()};

  /* --- codes promo --- */
  function utc(s){return new Date(String(s).replace(' ','T')+'Z')}
  function promoState(p){
    var now=Date.now();
    if(!p.active)return {t:'Désactivé',cls:'off'};
    if(p.expires_at&&utc(p.expires_at).getTime()<now)return {t:'Expiré',cls:'bad'};
    if(p.starts_at&&utc(p.starts_at).getTime()>now)return {t:'Programmé',cls:'warn'};
    if(p.max_uses&&p.uses>=p.max_uses)return {t:'Épuisé',cls:'warn'};
    return {t:'Actif',cls:'on'};
  }
  function validTxt(p){
    if(!p.expires_at&&!p.starts_at)return 'Sans limite';
    var s='';
    if(p.starts_at&&utc(p.starts_at).getTime()>Date.now())s+='à partir du '+p.starts_at.slice(8,10)+'/'+p.starts_at.slice(5,7)+' · ';
    if(p.expires_at){var d=Math.ceil((utc(p.expires_at).getTime()-Date.now())/86400000);s+=(d>0?'jusqu\'au '+p.expires_at.slice(8,10)+'/'+p.expires_at.slice(5,7)+'/'+p.expires_at.slice(0,4)+'<br><small>'+(d===1?'dernier jour':'encore '+d+' jours')+'</small>':'expiré le '+p.expires_at.slice(8,10)+'/'+p.expires_at.slice(5,7)+'/'+p.expires_at.slice(0,4))}else s+='sans date de fin';
    return s;
  }
  function loadPromos(){return call('/api/admin/promos').then(function(d){PROMOS=d.promos;drawPromos()})}
  function drawPromos(){
    $('pmRows').innerHTML=PROMOS.map(function(p){var s=promoState(p);
      return '<tr><td><span class="code">'+esc(p.code)+'</span>'+(p.note?'<br><small class="muted">'+esc(p.note)+'</small>':'')+'</td><td><b>'+String(p.percent).replace('.',',')+' %</b></td><td>'+validTxt(p)+'</td><td>'+p.uses+(p.max_uses?' / '+p.max_uses:'')+'</td><td>'+e2(p.revenue)+'</td><td>'+e2(p.discount_total)+'</td><td><span class="badge '+s.cls+'">'+s.t+'</span></td><td>'
        +'<button data-pc="copy" data-id="'+p.id+'">Copier le code</button><button data-pc="link" data-id="'+p.id+'">Copier le lien</button>'
        +'<button data-pc="toggle" data-id="'+p.id+'">'+(p.active?'Désactiver':'Réactiver')+'</button><button data-pc="ext" data-id="'+p.id+'">+7 jours</button><button data-pc="max" data-id="'+p.id+'">Limite…</button><button data-pc="del" data-id="'+p.id+'">Supprimer</button></td></tr>'}).join('')||'<tr><td colspan="8">Aucun code promo pour le moment. Crée le premier ci-dessus.</td></tr>';
  }
  function syncPct(v){v=Math.max(0,Math.min(100,parseFloat(v)||0));$('pmPct').value=v;$('pmPctR').value=v;$('pmPctV').textContent=String(v).replace('.',',')}
  $('pmPctR').oninput=function(){syncPct(this.value)};$('pmPct').oninput=function(){syncPct(this.value)};
  document.querySelector('.chips').onclick=function(e){var b=e.target.closest('button[data-pp]');if(b)syncPct(b.dataset.pp)};
  $('pmDur').onchange=function(){$('pmDays').hidden=this.value!=='custom';$('pmUntil').hidden=this.value!=='until'};
  $('pmNew').onclick=function(){
    var d=$('pmDur').value,b={code:$('pmCode').value,percent:$('pmPct').value,note:$('pmNote').value,max_uses:$('pmMax').value};
    if(d==='custom')b.days=$('pmDays').value;else if(d==='until')b.expires=$('pmUntil').value;else if(d)b.days=d;
    if(d==='until'&&!b.expires)return alert('Choisis la date de fin.');
    if(d==='custom'&&!(parseInt(b.days,10)>0))return alert('Indique un nombre de jours.');
    call('/api/admin/promo-new',b).then(function(r){$('pmCode').value='';$('pmNote').value='';$('pmMax').value='';toast('Code créé : '+r.code);if(navigator.clipboard)navigator.clipboard.writeText(r.code).catch(function(){});return loadPromos()}).catch(function(x){alert(x.message)});
  };
  $('pmRows').onclick=function(e){
    var b=e.target.closest('button[data-pc]');if(!b)return;var p=PROMOS.filter(function(x){return String(x.id)===b.dataset.id})[0];if(!p)return;var a=b.dataset.pc;
    if(a==='copy'){if(navigator.clipboard)navigator.clipboard.writeText(p.code).then(function(){toast('Code copié')});return}
    if(a==='link'){if(navigator.clipboard)navigator.clipboard.writeText(SITE+'/?promo='+encodeURIComponent(p.code)).then(function(){toast('Lien copié : le code s\'applique tout seul au paiement')});return}
    if(a==='toggle')return void call('/api/admin/promo-set',{id:p.id,active:!p.active}).then(loadPromos).catch(function(x){alert(x.message)});
    if(a==='ext'){var base=p.expires_at&&utc(p.expires_at).getTime()>Date.now()?utc(p.expires_at):new Date();var n=new Date(base.getTime()+7*86400000).toISOString().slice(0,10);return void call('/api/admin/promo-set',{id:p.id,expires:n,active:true}).then(function(){toast('Valable jusqu\'au '+n.split('-').reverse().join('/'));return loadPromos()}).catch(function(x){alert(x.message)})}
    if(a==='max'){var v=prompt('Nombre maximum d\'utilisations (vide = illimité) :',p.max_uses||'');if(v===null)return;return void call('/api/admin/promo-set',{id:p.id,max_uses:v}).then(loadPromos).catch(function(x){alert(x.message)})}
    if(a==='del'){if(!confirm('Supprimer le code '+p.code+' ? Les commandes déjà passées avec ce code sont conservées.'))return;call('/api/admin/promo-set',{id:p.id,delete:true}).then(loadPromos).catch(function(x){alert(x.message)})}
  };

})();

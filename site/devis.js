(function(){
var f=document.getElementById('qf');if(!f)return;
var L=(document.documentElement.lang||'fr').slice(0,2);
var SITE={perso:[50,80,'3 à 7 jours'],persoplus:[80,150,'7 à 10 jours'],pro:[150,200,'2 semaines'],boutique:[150,250,'2 semaines'],orga:[200,null,'à partir de 2 semaines']};
var APP={perso:[80,130,'5 à 10 jours'],persoplus:[130,220,'10 à 14 jours'],pro:[220,300,'3 semaines'],boutique:[250,380,'3 semaines'],orga:[350,null,'à partir de 4 semaines']};
var STORE={web:0,android:23,iphone:99,complet:122};
var W={fr:{to:' à ',from:'dès ',days:{'3 à 7 jours':'3 à 7 jours','5 à 10 jours':'5 à 10 jours','7 à 10 jours':'7 à 10 jours','10 à 14 jours':'10 à 14 jours','2 semaines':'2 semaines','3 semaines':'3 semaines','à partir de 2 semaines':'à partir de 2 semaines','à partir de 4 semaines':'à partir de 4 semaines'},low:'Avec peu d\'options, tu seras plutôt vers le bas de la fourchette.',mid:'Avec ces options, tu seras plutôt au milieu de la fourchette.',high:'Avec beaucoup d\'options, tu seras plutôt vers le haut de la fourchette.',per:'Prix selon ta catégorie.',apple:' (puis 99 € par an)'},
en:{to:' to ',from:'from ',days:{'3 à 7 jours':'3 to 7 days','5 à 10 jours':'5 to 10 days','7 à 10 jours':'7 to 10 days','10 à 14 jours':'10 to 14 days','2 semaines':'2 weeks','3 semaines':'3 weeks','à partir de 2 semaines':'from 2 weeks','à partir de 4 semaines':'from 4 weeks'},low:'With few options, you will be toward the low end of the range.',mid:'With these options, you will be around the middle of the range.',high:'With many options, you will be toward the high end of the range.',per:'Price by category.',apple:' (then €99 a year)'},
es:{to:' a ',from:'desde ',days:{'3 à 7 jours':'3 a 7 días','5 à 10 jours':'5 a 10 días','7 à 10 jours':'7 a 10 días','10 à 14 jours':'10 a 14 días','2 semaines':'2 semanas','3 semaines':'3 semanas','à partir de 2 semaines':'desde 2 semanas','à partir de 4 semaines':'desde 4 semanas'},low:'Con pocas opciones, estarás hacia la parte baja del rango.',mid:'Con estas opciones, estarás hacia la mitad del rango.',high:'Con muchas opciones, estarás hacia la parte alta del rango.',per:'Precio según tu categoría.',apple:' (luego 99 € al año)'}}[L]||{};
function m(n){return L==='en'?'€'+n:n+' €';}
function rg(a,b){return b==null?W.from+m(a):(L==='en'?'€'+a+W.to+'€'+b:L==='es'?a+W.to+b+' €':a+W.to+b+' €');}
function val(n){var e=f.querySelector('input[name='+n+']:checked');return e?e.value:'';}
function lab(n){var e=f.querySelector('input[name='+n+']:checked');return e?e.getAttribute('data-fr'):'';}
function opts(){return [].slice.call(f.querySelectorAll('input[name=opt]:checked'));}
function show(){var t=val('type');[].forEach.call(f.querySelectorAll('[data-for]'),function(e){var ok=!t||e.getAttribute('data-for').split(' ').indexOf(t)>-1;e.hidden=!ok;});}
function price(tab,c,p){var r=tab[c];if(!r)return null;if(r[1]==null)return {lo:r[0],hi:null,est:r[0]};return {lo:r[0],hi:r[1],est:Math.round((r[0]+(r[1]-r[0])*p)/5)*5};}
var state=null;
function calc(){
 show();
 var t=val('type'),c=val('cat'),pub=val('pub')||'web';
 [].forEach.call(f.querySelectorAll('.qp'),function(e){var k=e.getAttribute('data-cat');var a=t==='site'?SITE[k]:t==='app'?APP[k]:t==='duo'?[SITE[k][0]+APP[k][0],SITE[k][1]==null?null:SITE[k][1]+APP[k][1]]:null;if(!a){e.textContent=W.per;return;}if(t==='duo'){a=[Math.round(a[0]*.8),a[1]==null?null:Math.round(a[1]*.8)];}e.textContent=rg(a[0],a[1]);});
 var os=opts(),ns=os.filter(function(o){return o.value.indexOf('site-')==0}).length,na=os.filter(function(o){return o.value.indexOf('app-')==0}).length;
 var q=document.getElementById('qdl'),em=document.getElementById('qempty');
 if(!t||!c){q.hidden=true;em.hidden=false;document.getElementById('qpos').textContent='';state=null;return;}
 q.hidden=false;em.hidden=true;
 var sp=price(SITE,c,Math.min(1,ns/5)),ap=price(APP,c,Math.min(1,na/5)),lo=0,hi=0,est=0,open=false,delay='';
 if(t==='site'||t==='duo'){lo+=sp.lo;if(sp.hi==null)open=true;else hi+=sp.hi;est+=sp.est;delay=SITE[c][2];}
 if(t==='app'||t==='duo'){lo+=ap.lo;if(ap.hi==null)open=true;else hi+=ap.hi;est+=ap.est;delay=APP[c][2];}
 if(t==='duo'){delay=(SITE[c][2]===APP[c][2]?SITE[c][2]:APP[c][2]);}
 var disc=t==='duo'?.8:1,flo=Math.round(lo*disc),fhi=open?null:Math.round(hi*disc),fest=Math.round(est*disc);
 var store=(t==='site')?0:STORE[pub];
 document.getElementById('q-base').textContent=rg(Math.round(lo),open?null:hi);
 document.getElementById('q-disc-row').hidden=t!=='duo';
 document.getElementById('q-disc').textContent=open?'−20 %':'− '+rg(Math.round(lo*.2),Math.round(hi*.2)).replace(/^\s+/,'');
 document.getElementById('q-store-row').hidden=!store;
 document.getElementById('q-store').textContent=store?'+ '+m(store)+(pub==='iphone'||pub==='complet'?W.apple:''):'';
 document.getElementById('q-total').textContent=rg(flo+store,open?null:fhi+store);
 document.getElementById('q-delay').textContent=W.days[delay]||delay;
 var n=ns+na,pos=open?'':(n<=1?W.low:n<=3?W.mid:W.high);document.getElementById('qpos').textContent=pos;
 state={t:t,c:c,pub:pub,flo:flo+store,fhi:open?null:fhi+store,store:store,delay:delay};
}
function msg(){
 if(!state)return '';
 var tn={site:'Un site',app:'Une application',duo:'Site + application (Pack Duo -20 %)'}[state.t];
 var v=function(n){var e=f.elements[n];return e&&e.value?e.value.trim():'';};
 var L2=['Bonjour Victor, je voudrais un devis.','','Projet : '+tn,'Catégorie : '+lab('cat')];
 if(state.t!=='site')L2.push('Publication : '+lab('pub'));
 var o=opts().map(function(x){return x.getAttribute('data-fr');});if(o.length)L2.push('Options : '+o.join(', '));
 if(v('proj'))L2.push('Nom / activité : '+v('proj'));
 if(v('media'))L2.push('Logo et photos : '+v('media'));
 if(v('delai'))L2.push('Délai souhaité : '+v('delai'));
 if(v('note'))L2.push('Commentaire : '+v('note'));
 L2.push('','Estimation affichée : '+(state.fhi==null?'dès '+state.flo+' €':state.flo+' à '+state.fhi+' €')+' (1re année)');
 if(v('prenom'))L2.push('Prénom : '+v('prenom'));
 if(v('contact'))L2.push('Contact : '+v('contact'));
 return L2.join('\n');
}
function go(e){var s=document.getElementById('qsend'),ml=document.getElementById('qmail'),er=document.getElementById('qerr');
 if(!state){if(e)e.preventDefault();er.hidden=false;return false;}er.hidden=true;return true;}
function links(){var t=msg();document.getElementById('qsend').href='https://wa.me/33767927163?text='+encodeURIComponent(t);document.getElementById('qmail').href='mailto:castillovictor77600@gmail.com?subject='+encodeURIComponent('Demande de devis')+'&body='+encodeURIComponent(t);}
function upd(){calc();links();}
f.addEventListener('change',upd);f.addEventListener('input',links);
['qsend','qmail'].forEach(function(id){document.getElementById(id).addEventListener('click',function(e){links();go(e);});});
var P=new URLSearchParams(location.search);
['type','cat','pub'].forEach(function(n){var v=P.get(n);if(!v)return;var e=f.querySelector('input[name='+n+'][value="'+v.replace(/[^a-z]/g,'')+'"]');if(e)e.checked=true;});
upd();
})();

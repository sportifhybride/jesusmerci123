/* Lecture de fichiers GPX et TCX (dans le navigateur, rien n'est envoyé avant l'enregistrement) */
(function(){
'use strict';
function rad(x){return x*Math.PI/180}
function hav(a,b){var R=6371000,dl=rad(b[0]-a[0]),dn=rad(b[1]-a[1]),x=Math.sin(dl/2)*Math.sin(dl/2)+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dn/2)*Math.sin(dn/2);return 2*R*Math.asin(Math.sqrt(x))}
function pad(n){return n<10?'0'+n:''+n}
function localDay(ms){var d=new Date(ms);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function txt(el,tag){var e=el.getElementsByTagName(tag)[0];return e?e.textContent.trim():''}
function gpx(doc){
  var pts=[].slice.call(doc.getElementsByTagName('trkpt'));
  if(pts.length<2)throw new Error('bad');
  var dist=0,prev=null,t0=null,t1=null,hrs=[],elev=0,lastEle=null,hasEle=false;
  pts.forEach(function(p){
    var ee=p.getElementsByTagName('ele')[0],ev=ee?parseFloat(ee.textContent):NaN;
    if(isFinite(ev)){hasEle=true;if(lastEle===null)lastEle=ev;else if(Math.abs(ev-lastEle)>=3){if(ev>lastEle)elev+=ev-lastEle;lastEle=ev}}
    var la=parseFloat(p.getAttribute('lat')),lo=parseFloat(p.getAttribute('lon'));
    if(isFinite(la)&&isFinite(lo)){if(prev){var d=hav(prev,[la,lo]);if(d<2000)dist+=d}prev=[la,lo]}
    var te=p.getElementsByTagName('time')[0],t=te?Date.parse(te.textContent):NaN;
    if(isFinite(t)){if(t0===null)t0=t;t1=t}
    var h=p.getElementsByTagNameNS('*','hr')[0];if(h){var v=parseFloat(h.textContent);if(v>30&&v<250)hrs.push(v)}
  });
  var trk=doc.getElementsByTagName('trk')[0],name=trk?txt(trk,'name'):'';
  if(t0===null||t1===null)throw new Error('bad');
  return {dist_m:dist,time_s:(t1-t0)/1000,hr:hrs.length?hrs.reduce(function(a,b){return a+b},0)/hrs.length:null,day:localDay(t0),title:name,elev:hasEle?Math.round(elev):null};
}
function tcx(doc){
  var laps=[].slice.call(doc.getElementsByTagName('Lap'));
  if(!laps.length)throw new Error('bad');
  var dist=0,time=0,hw=0,hs=0,elev=0,lastAlt=null,hasAlt=false;
  [].slice.call(doc.getElementsByTagName('AltitudeMeters')).forEach(function(n){var v=parseFloat(n.textContent);if(!isFinite(v))return;hasAlt=true;if(lastAlt===null)lastAlt=v;else if(Math.abs(v-lastAlt)>=3){if(v>lastAlt)elev+=v-lastAlt;lastAlt=v}});
  laps.forEach(function(l){
    var d=parseFloat(txt(l,'DistanceMeters')),t=parseFloat(txt(l,'TotalTimeSeconds'));
    if(isFinite(d))dist+=d;if(isFinite(t))time+=t;
    var a=l.getElementsByTagName('AverageHeartRateBpm')[0];
    if(a){var v=parseFloat(txt(a,'Value'));if(v>30&&v<250&&isFinite(t)){hw+=v*t;hs+=t}}
  });
  var id=txt(doc,'Id'),ms=Date.parse(id);
  if(!isFinite(ms)){var st=laps[0].getAttribute('StartTime');ms=Date.parse(st)}
  if(!isFinite(ms))throw new Error('bad');
  return {dist_m:dist,time_s:time,hr:hs?hw/hs:null,day:localDay(ms),title:'',elev:hasAlt?Math.round(elev):null};
}
function parse(text){
  var doc=new DOMParser().parseFromString(text,'application/xml');
  if(doc.getElementsByTagName('parsererror').length)throw new Error('bad');
  var root=doc.documentElement.localName.toLowerCase(),r;
  if(root==='gpx')r=gpx(doc);else if(root==='trainingcenterdatabase')r=tcx(doc);else throw new Error('bad');
  if(!(r.dist_m>=100&&r.time_s>=30))throw new Error('bad');
  r.hr=r.hr?Math.round(r.hr):null;
  return r;
}
window.HC_IMPORT={parse:parse};
})();

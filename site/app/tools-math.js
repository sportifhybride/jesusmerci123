/* Calculs des outils (aucune dépendance, utilisable dans le navigateur et dans Node pour les tests) */
(function(root){
'use strict';
var M={};
/* ---- 1RM : six formules reconnues ---- */
var F={
 epley:function(w,r){return w*(1+r/30)},
 brzycki:function(w,r){return r>=37?NaN:w*36/(37-r)},
 lombardi:function(w,r){return w*Math.pow(r,0.10)},
 mayhew:function(w,r){return 100*w/(52.2+41.9*Math.exp(-0.055*r))},
 oconner:function(w,r){return w*(1+0.025*r)},
 wathan:function(w,r){return 100*w/(48.8+53.8*Math.exp(-0.075*r))}
};
M.formulas=F;
/* facteur moyen : 1RM = charge x facteur(reps). r peut être décimal (reps + reps en réserve). */
M.factor=function(r){
  if(r<=1)return 1;
  var s=0,n=0;Object.keys(F).forEach(function(k){var v=F[k](1,r);if(isFinite(v)){s+=v;n++}});
  return s/n;
};
M.oneRM=function(w,reps,rpe){
  var rir=(rpe!=null&&rpe!==''&&isFinite(rpe))?Math.max(0,Math.min(5,10-rpe)):0;
  var r=reps+rir;
  var vals=Object.keys(F).map(function(k){return F[k](w,r)}).filter(isFinite);
  var mean=M.factor(r)*w;
  var conf=r<=5?'high':(r<=10?'mid':'low');
  return {est:mean,min:Math.min.apply(null,vals),max:Math.max.apply(null,vals),conf:conf,effReps:r};
};
M.pctForReps=function(r){return 1/M.factor(r)};
/* charge pour un nombre de reps à un RPE donné, à partir du 1RM */
M.loadFor=function(oneRM,reps,rpe){var r=reps+Math.max(0,10-(rpe==null?10:rpe));return oneRM/M.factor(r)};
M.round=function(x,step){return Math.round(x/step)*step};
/* disques de chaque côté de la barre */
M.plates=function(target,bar,avail){
  avail=(avail||[25,20,15,10,5,2.5,1.25]).slice().sort(function(a,b){return b-a});
  var side=(target-bar)/2;if(side<0)return {plates:[],total:bar,exact:target===bar};
  var out=[],left=side+1e-9;
  avail.forEach(function(p){while(left>=p-1e-9){out.push(p);left-=p}});
  var total=bar+2*out.reduce(function(a,b){return a+b},0);
  return {plates:out,total:Math.round(total*100)/100,exact:Math.abs(total-target)<1e-6};
};
/* ---- Course : VDOT (Daniels & Gilbert) ---- */
M.vo2=function(v){return -4.60+0.182258*v+0.000104*v*v};
M.pctMax=function(t){return 0.8+0.1894393*Math.exp(-0.012778*t)+0.2989558*Math.exp(-0.1932605*t)};
M.vdot=function(distM,timeS){var t=timeS/60,v=distM/t;return M.vo2(v)/M.pctMax(t)};
M.vFromVo2=function(x){return (-0.182258+Math.sqrt(0.182258*0.182258+4*0.000104*(x+4.60)))/(2*0.000104)};
M.paceAt=function(vd,pct){return 60000/M.vFromVo2(vd*pct)}; /* secondes par km */
M.raceTime=function(vd,distM){
  var l=distM/600*60,h=distM/60*60;
  for(var i=0;i<80;i++){var mid=(l+h)/2;if(M.vdot(distM,mid)>vd)l=mid;else h=mid}
  return (l+h)/2;
};
M.paces=function(vd){
  var mt=M.raceTime(vd,42195)/42.195;
  return {
    easyMin:M.paceAt(vd,0.62),easyMax:M.paceAt(vd,0.74),
    marathon:mt,
    threshold:M.paceAt(vd,0.88),
    interval:M.paceAt(vd,0.975),
    repetition:M.paceAt(vd,1.05)
  };
};
M.riegel=function(t1,d1,d2){return t1*Math.pow(d2/d1,1.06)};
/* ---- Fréquence cardiaque ---- */
M.fcMax=function(age){return Math.round(208-0.7*age)};
M.hrZones=function(fcmax,rest){
  var P=[[0.50,0.60],[0.60,0.70],[0.70,0.80],[0.80,0.90],[0.90,1.00]];
  return P.map(function(p){
    var a=rest?rest+p[0]*(fcmax-rest):p[0]*fcmax,b=rest?rest+p[1]*(fcmax-rest):p[1]*fcmax;
    return [Math.round(a),Math.round(b)];
  });
};
/* ---- Besoins énergétiques (Mifflin-St Jeor) ---- */
M.bmr=function(w,h,age,sexe){var s=sexe==='h'?5:(sexe==='f'?-161:-78);return 10*w+6.25*h-5*age+s};
M.ACT=[1.2,1.375,1.55,1.725,1.9];
/* ---- formats ---- */
M.fmtTime=function(s){s=Math.round(s);var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+(m<10?'0':''):'')+m+':'+(x<10?'0':'')+x};
M.fmtPace=function(s){s=Math.round(s);var m=Math.floor(s/60),x=s%60;return m+':'+(x<10?'0':'')+x};
if(typeof module!=='undefined'&&module.exports)module.exports=M;else root.HC_MATH=M;
})(this);

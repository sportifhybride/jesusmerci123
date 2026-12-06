/* Test de niveau (force) : performance (multiples du poids de corps) + temps de pratique */
(function(){
  var f = document.getElementById('nvForm'); if(!f) return;
  function t(s){ return window.hcT ? window.hcT(s) : s; }
  function $(id){ return document.getElementById(id); }
  var TH = { bench:[0.75,1.25], squat:[1,1.5], deadlift:[1.25,1.75] };
  var NAMES = ['Débutant','Intermédiaire','Avancé'];
  function sync(){
    var l = $('nvLift').value;
    $('nvLBench').style.display = (l==='bench'||l==='sbd') ? '' : 'none';
    $('nvLSquat').style.display = (l==='squat'||l==='sbd') ? '' : 'none';
    $('nvLDead').style.display = (l==='deadlift'||l==='sbd') ? '' : 'none';
  }
  $('nvLift').addEventListener('change', sync); sync();
  function idx(ratio, th){ return ratio < th[0] ? 0 : (ratio < th[1] ? 1 : 2); }
  $('nvGo').addEventListener('click', function(){
    var msg = $('nvMsg'); msg.textContent = '';
    var bw = parseFloat($('nvBw').value), l = $('nvLift').value, k = $('nvSex').value === 'f' ? 0.7 : 1;
    var lifts = l === 'sbd' ? ['bench','squat','deadlift'] : [l];
    var ids = { bench:'nvBench', squat:'nvSquat', deadlift:'nvDead' };
    if(!(bw >= 30 && bw <= 250)){ msg.textContent = t("Indique ton poids de corps (en kg)."); return; }
    var sum = 0;
    for(var i=0;i<lifts.length;i++){
      var v = parseFloat($(ids[lifts[i]]).value);
      if(!(v > 0)){ msg.textContent = t("Indique ton 1RM pour chaque mouvement (en kg). Si tu ne le connais pas, entre ta meilleure estimation."); return; }
      var th = TH[lifts[i]];
      sum += idx(v / bw, [th[0]*k, th[1]*k]);
    }
    var perf = Math.round(sum / lifts.length);
    var time = parseInt($('nvYears').value, 10);
    var lvl = Math.max(perf, time);
    if(Math.abs(perf - time) === 2) lvl = 1;
    $('nvResT').textContent = t("Niveau recommandé :") + ' ' + t(NAMES[lvl]);
    var why = lvl === 0 ? "Choisis le niveau Débutant : il te permet de bâtir ta technique et ta base de force." :
              lvl === 1 ? "Choisis le niveau Intermédiaire : tes performances et ton expérience te permettent un vrai travail en pourcentages." :
                          "Choisis le niveau Avancé : tu travailleras uniquement au RPE, en t'auto-régulant.";
    $('nvResP').textContent = t(why);
    $('nvRes').hidden = false;
    try{ $('nvRes').scrollIntoView({block:'center', behavior:'smooth'}); }catch(e){}
  });
})();

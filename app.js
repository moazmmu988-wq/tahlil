(function(){
'use strict';
var DB = window.DATA, IT = DB.items, N = IT.length;
var $ = function(id){ return document.getElementById(id); };
function norm(s){
  return (s||'').toLowerCase()
    .replace(/[\u064B-\u0652\u0640\u0670]/g,'')
    .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
    .replace(/[^\u0600-\u06FF0-9a-z ]/g,' ')
    .replace(/\s+/g,' ').trim();
}
function key(s){ return norm(s).replace(/[اي]/g,'').replace(/ /g,''); }

/* ---- مسافة تعديل (Damerau) للبحث المتسامح ---- */
function dl(a,b,max){
  var la=a.length, lb=b.length;
  if (Math.abs(la-lb) > max) return max+1;
  var prev2=null, prev=new Array(lb+1), cur=new Array(lb+1), i, j;
  for (j=0;j<=lb;j++) prev[j]=j;
  for (i=1;i<=la;i++){
    cur[0]=i; var best=cur[0];
    for (j=1;j<=lb;j++){
      var cost = a.charAt(i-1)===b.charAt(j-1) ? 0 : 1;
      var v = Math.min(prev[j]+1, cur[j-1]+1, prev[j-1]+cost);
      if (i>1 && j>1 && a.charAt(i-1)===b.charAt(j-2) && a.charAt(i-2)===b.charAt(j-1)){
        var t = prev2[j-2]+1; if (t<v) v=t;
      }
      cur[j]=v; if (v<best) best=v;
    }
    if (best>max) return max+1;
    prev2=prev; prev=cur; cur=new Array(lb+1);
  }
  return prev[lb];
}

var kT = [], kE = [], kG = [];
for (var i=0;i<N;i++){
  var it = IT[i];
  kT[i] = key(it.t);
  kE[i] = norm((it.e||'')+' '+(it.alias||'')).toUpperCase();
  kG[i] = key((it.tags||[]).join(' '));
}

document.title = DB.title;
$('upd').textContent = 'آخر تحديث: ' + DB.upd;
$('srcBody').innerHTML = DB.sources;

var chipsEl = $('chips');
(DB.chips||[]).forEach(function(c){
  var b = document.createElement('button');
  b.className='chip'; b.type='button'; b.textContent=c;
  b.addEventListener('click', function(){ $('q').value=c; search(c); });
  chipsEl.appendChild(b);
});

var qEl=$('q'), resEl=$('results'), moreEl=$('more'), emptyEl=$('empty'), hintEl=$('hint');

function cardHtml(i){
  var it=IT[i];
  return '<li class="card" data-i="'+i+'">'
    + '<div class="nm">'+it.t+'</div>'
    + (it.e ? '<div class="en">'+it.e+'</div>' : '')
    + '<div class="row">' + (it.tags||[]).map(function(t,j){
        return '<span class="tag'+(j===0?' ing':'')+'">'+t+'</span>';
      }).join('') + '</div></li>';
}

function search(raw){
  var q=(raw||'').trim();
  $('clear').hidden=!q;
  if(!q){ resEl.innerHTML=''; moreEl.hidden=true; emptyEl.hidden=true; hintEl.hidden=false; return; }
  hintEl.hidden=true;
  var kq=key(q), eq=norm(q).toUpperCase(), out=[];
  for(var i=0;i<N;i++){
    var s=0;
    if(kT[i]===kq) s=120;
    else if(kT[i].indexOf(kq)===0) s=100;
    else if(kE[i].indexOf(eq)===0) s=96;
    else if(kT[i].indexOf(kq)>-1) s=85;
    else if(kE[i].indexOf(eq)>-1) s=75;
    else if(kG[i].indexOf(kq)>-1) s=60;
    if(s) out.push([s,i]);
  }
  if(out.length < 3 && kq.length >= 3){
    var c0=kq.charAt(0), L0=kq.length;
    for(var z=0;z<N;z++){
      var kz=kT[z]; if(!kz) continue;
      if(Math.abs(kz.length-L0)>2) continue;
      if(kz.charAt(0)!==c0 && kz.charAt(kz.length-1)!==kq.charAt(L0-1)) continue;
      var dz=dl(kq,kz,2);
      if(dz<=2) out.push([62-dz*8,z]);
    }
    out.sort(function(a,b){ return b[0]-a[0] || a[1]-b[1]; });
  }
  if(!out.length && kq.length>=3){
    var sg=[], seen={};
    for(var y=0;y<N;y++){
      var ky=kT[y]; if(!ky||seen[y]) continue;
      if(Math.abs(ky.length-kq.length)>2) continue;
      var dy=dl(kq,ky,2);
      if(dy<=2){ sg.push([dy,y]); seen[y]=1; }
    }
    sg.sort(function(a,b){ return a[0]-b[0]; });
    if(sg.length){
      resEl.innerHTML='<li class="sugg"><div class="stitle">قصدك كذا؟</div><div class="srow">'
        + sg.slice(0,3).map(function(x){ return '<button class="chip" type="button" data-sg="'+x[1]+'">'+IT[x[1]].t+'</button>'; }).join('')
        + '</div></li>';
      emptyEl.hidden=true; moreEl.hidden=true;
      return;
    }
  }
  out.sort(function(a,b){ return b[0]-a[0] || a[1]-b[1]; });
  var LIMIT=40, show=out.slice(0,LIMIT);
  resEl.innerHTML = show.map(function(x){ return cardHtml(x[1]); }).join('');
  emptyEl.hidden = show.length>0;
  moreEl.hidden = out.length<=LIMIT;
  if(out.length>LIMIT) moreEl.textContent='فيه '+out.length+' نتيجة، بنعرض أول '+LIMIT+'.';
  window.scrollTo(0,0);
}

function detail(i){
  var it=IT[i], h='';
  h += '<div class="detail-h"><button class="back" id="backBtn">→ رجوع</button></div>';
  h += '<div class="dcard"><h2>'+it.t+'</h2>'+(it.e?'<div class="en2">'+it.e+'</div>':'');
  h += '<div class="row" style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap">'+(it.tags||[]).map(function(t,j){
        return '<span class="tag'+(j===0?' ing':'')+'">'+t+'</span>'; }).join('')+'</div></div>';
  (it.secs||[]).forEach(function(s){
    h += '<h3 class="sec">'+s[0]+'</h3><div class="secbody">'+s[1]+'</div>';
  });
  h += '<div class="warnbox">'+DB.warn+'</div>';
  $('home').hidden=true; $('detail').hidden=false;
  $('detail').innerHTML=h;
  $('backBtn').addEventListener('click', function(){ location.hash=''; });
  window.scrollTo(0,0);
}
function route(){
  var m=/^#d\/(\d+)$/.exec(location.hash);
  if(m) detail(parseInt(m[1],10));
  else { $('detail').hidden=true; $('home').hidden=false; window.scrollTo(0,0); }
}
window.addEventListener('hashchange', route);
resEl.addEventListener('click', function(e){
  var sg=e.target.closest('[data-sg]');
  if(sg){ var ix=+sg.getAttribute('data-sg'); qEl.value=IT[ix].t; search(qEl.value); return; }
  var li=e.target.closest('.card'); if(!li) return;
  location.hash='d/'+li.getAttribute('data-i');
});
var t=null;
qEl.addEventListener('input', function(){ clearTimeout(t); t=setTimeout(function(){ search(qEl.value); },60); });
$('clear').addEventListener('click', function(){ qEl.value=''; search(''); qEl.focus(); });
$('srcLink').addEventListener('click', function(e){ e.preventDefault(); $('srcModal').hidden=false; });
$('closeModal').addEventListener('click', function(){ $('srcModal').hidden=true; });
$('srcModal').addEventListener('click', function(e){ if(e.target===$('srcModal')) $('srcModal').hidden=true; });
if('serviceWorker' in navigator){ window.addEventListener('load', function(){ navigator.serviceWorker.register('sw.js').catch(function(){}); }); }
route();
})();

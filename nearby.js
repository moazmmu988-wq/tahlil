/* أقرب مكان — بيستخدم موقعك بس لما تدوس الزرار، وبيجيب الأماكن من OpenStreetMap (Overpass).
   مفيش تخزين لأي إحداثيات، ومفيش أي كلام عن توفر دوا في صيدلية معينة — مفيش مصدر بيدي كده. */
(function(){
'use strict';
var CFG = window.NEARBY || {kinds:[], title:'أقرب مكان'};
var $ = function(id){ return document.getElementById(id); };
var state = {open:false, busy:false};

function haversine(a,b,c,d){
  var R=6371000, p=Math.PI/180;
  var dLat=(c-a)*p, dLon=(d-b)*p;
  var x=Math.sin(dLat/2)*Math.sin(dLat/2)+Math.cos(a*p)*Math.cos(c*p)*Math.sin(dLon/2)*Math.sin(dLon/2);
  return Math.round(2*R*Math.asin(Math.sqrt(x)));
}
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function arNum(n){ return String(n).replace(/[0-9]/g,function(d){ return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }

function build(){
  var host=$('nearby');
  if(!host){
    host=document.createElement('section');
    host.id='nearby'; host.className='nearby'; host.hidden=true;
    var main=$('main')||document.body;
    main.appendChild(host);
  }
  var chips = CFG.kinds.map(function(k,i){
    return '<button class="chip" type="button" data-nk="'+i+'">'+esc(k.label)+'</button>';
  }).join('');
  host.innerHTML = '<div class="nb-head"><h2>'+esc(CFG.title)+'</h2>'
    + '<p class="muted">بيستخدم موقعك عشان يجيب الأقرب ليك من خريطة OpenStreetMap. مفيش تخزين لموقعك، والبحث محتاج نت.</p></div>'
    + '<div class="nb-chips">'+chips+'</div>'
    + '<div id="nbOut" class="nb-out"></div>';
  host.querySelectorAll('[data-nk]').forEach(function(b){
    b.onclick=function(){ find(CFG.kinds[+b.getAttribute('data-nk')]); };
  });
}
function open(){
  build(); state.open=true;
  var host=$('nearby'); host.hidden=false;
  var home=$('home'), det=$('detail'), ocr=$('ocrPanel');
  if(home) home.hidden=true; if(det) det.hidden=true; if(ocr) ocr.hidden=true;
  window.scrollTo(0,0);
}
function close(){
  var host=$('nearby'); if(host) host.hidden=true;
  var home=$('home'); if(home) home.hidden=false;
  state.open=false;
}
function msg(html){ var o=$('nbOut'); if(o) o.innerHTML='<div class="nb-msg">'+html+'</div>'; }

function find(kind){
  if(state.busy) return;
  if(!navigator.geolocation){ msg('متصفحك مش بيدعم تحديد الموقع. تقدر تدور على الصيدلية/المطعم على الخريطة العادية.'); return; }
  state.busy=true;
  msg('بنجيب موقعك… لو المتصفح سألك، اختار «اسمح».');
  navigator.geolocation.getCurrentPosition(function(pos){
    var lat=pos.coords.latitude, lon=pos.coords.longitude;
    query(kind, lat, lon);
  }, function(err){
    state.busy=false;
    if(err && err.code===1){
      msg('<b>مش هنعرف نجيب الأقرب من غير موقعك.</b> انت مختار إنك ماتشاركش الموقع، وده حقك. '
        + 'لو غيرت رأيك دوس الزرار تاني واسمح. باقي الموقع شغال عادي.');
    } else {
      msg('<b>معرفناش نجيب موقعك دلوقتي.</b> جرّب تاني، أو لو النت ضعيف استنى شوية.');
    }
  }, {enableHighAccuracy:true, timeout:12000, maximumAge:0});
}

function query(kind, lat, lon){
  var radius = kind.radius || 1500;
  var q = '[out:json][timeout:25];(';
  (kind.osm||[]).forEach(function(f){
    q += 'node'+f+'(around:'+radius+','+lat+','+lon+');';
    q += 'way'+f+'(around:'+radius+','+lat+','+lon+');';
  });
  q += ');out center tags 60;';
  fetch('https://overpass-api.de/api/interpreter', {method:'POST', body:'data='+encodeURIComponent(q),
    headers:{'Content-Type':'application/x-www-form-urlencoded'}})
  .then(function(r){ if(!r.ok) throw new Error('http '+r.status); return r.json(); })
  .then(function(d){
    var els=(d.elements||[]).map(function(e){
      var t=e.tags||{}, c=e.center||{lat:e.lat, lon:e.lon};
      var dist=haversine(lat, lon, c.lat, c.lon);
      return {id:e.type+'/'+e.id, name:t.name||t['name:ar']||t['name:en']||'', dist:dist, tags:t};
    }).filter(function(x){ return x.name; });
    els.sort(function(a,b){ return a.dist-b.dist; });
    render(kind, els.slice(0,25));
    state.busy=false;
  })
  .catch(function(){
    state.busy=false;
    msg('<b>خدمة الخرايط مش ردّت.</b> دي خدمة عامة مجانية وممكن تكون واقعة أو مشغولة. جرّب تاني بعد شوية — باقي الموقع شغال عادي.');
  });
}

function render(kind, list){
  var o=$('nbOut'); if(!o) return;
  if(!list.length){
    o.innerHTML='<div class="nb-msg">مفيش '+esc(kind.label)+' مسجّل على الخريطة في حدود '+arNum(Math.round((kind.radius||1500)/100)/10)+' كم من مكانك. '
      + 'الخريطة العامة مش فيها كل حاجة — لو تعرف واحد قريب، الأرقام الرسمية للطوارئ ١٢٣.</div>';
    return;
  }
  o.innerHTML = '<p class="muted small">النتايج من خريطة OpenStreetMap (بيانات المستخدمين). الترتيب بالأقرب، والمسافة على الهوا مش على الطريق.</p>'
    + '<ul class="nb-list">' + list.map(function(p){
      var t=p.tags;
      var street=[t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
      var near=t['addr:suburb']||t['addr:district']||t['addr:city']||'';
      var phone=t.phone||t['contact:phone']||'';
      var site=t.website||t['contact:website']||'';
      var openTag=t.opening_hours? '<div class="nb-meta">المواعيد: '+esc(t.opening_hours)+'</div>' : '';
      var menu = kind.key==='restaurant'
        ? (site ? '<a class="nb-link" href="'+esc(site)+'" target="_blank" rel="noopener">الموقع الرسمي (شوف المنيو منه)</a>'
                : '<span class="nb-meta">المنيو مش متاح — مفيش موقع رسمي مسجل على الخريطة</span>')
        : '';
      return '<li class="nb-item">'
        + '<div class="nb-name">'+esc(p.name)+'</div>'
        + '<div class="nb-meta">'+esc(street||near||'العنوان مش مسجل على الخريطة')+(near&&street?' · '+esc(near):'')+'</div>'
        + '<div class="nb-row"><span class="nb-dist">'+arNum(p.dist)+' متر</span>'
        + (phone? '<a class="nb-call" href="tel:'+esc(phone.replace(/[^\d+]/g,''))+'">اتصل '+esc(phone)+'</a>' : '<span class="nb-meta">مفيش رقم معلن</span>')
        + '</div>' + openTag + menu
        + (kind.key==='pharmacy' ? '<button class="nb-found" type="button" data-id="'+esc(p.id)+'" data-name="'+esc(p.name)+'">لقيت الدوا هنا؟</button>' : '')
        + '</li>';
    }).join('') + '</ul>'
    + '<div class="nb-warn">⚠️ الخريطة بتقولك المكان فين، مش بتقولك عنده إيه. <b>مفيش أي بيانات عن توفر الأدوية في صيدليات</b> — مفيش مصدر عام بيدي كده. اتصل واسأل قبل ما تروح.</div>';
  o.querySelectorAll('.nb-found').forEach(function(b){
    b.onclick=function(){ found(b); };
  });
}

/* علامة «لقيته هنا» — بتتسجل على الجهاز بس، وبنقول كده صريح */
function found(btn){
  var med = (window.CURRENT_DRUG||'').trim();
  if(!med){ med = (document.getElementById('q')||{}).value || 'دوا مش محدد'; }
  var key='found:'+btn.getAttribute('data-id');
  var rec={med:med, at:new Date().toISOString(), name:btn.getAttribute('data-name')};
  var all={};
  try{ all=JSON.parse(localStorage.getItem('foundMarks')||'{}'); }catch(e){ all={}; }
  all[key]=rec;
  try{ localStorage.setItem('foundMarks', JSON.stringify(all)); }catch(e){}
  btn.parentNode.querySelector('.nb-found-note')?.remove();
  var note=document.createElement('div');
  note.className='nb-found-note';
  note.innerHTML='✅ سجلت على جهازك إنك لقيت <b>'+esc(med)+'</b> هنا يوم '+arNum(new Date().toLocaleDateString('ar-EG'))
    + '. ده تقريرك انت على الجهاز ده بس — الموقع مالوش سيرفر، فمش بيوصل لباقي الناس، ومش حالة مخزون للصيدلية.';
  btn.parentNode.appendChild(note);
}

window.NEARBY_UI={open:open, close:close, find:find};
document.addEventListener('DOMContentLoaded', function(){
  var b=document.getElementById('openNearby');
  if(b) b.addEventListener('click', open);
});
window.addEventListener('hashchange', function(){
  if(location.hash==='#nearby'){ open(); }
  else { var h=document.getElementById('nearby'); if(h) h.hidden=true; }
});
})();

/* قراءة ورقة تحليل من صورة — كل الحساب على الجهاز، مفيش سيرفر ولا رفع.
   المبدأ: القراءة مقترح مش حكم. كل صف بيطلع كحقل يتعدّل، والمستخدم هو اللي يدوس "احسب". */
(function(){
'use strict';
var DB = window.DATA, RG = window.RANGES || {}, IT = DB.items;
var $ = function(id){ return document.getElementById(id); };

/* ---------- أدوات نصية ---------- */
function norm(s){
  return (s||'').toLowerCase()
    .replace(/[\u064B-\u0652\u0640\u0670]/g,'')
    .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
    .replace(/[^\u0600-\u06FF0-9a-z%/ ]/g,' ')
    .replace(/\s+/g,' ').trim();
}
function stripTags(h){ return (h||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim(); }
function sec(item, name){
  var s=(item.secs||[]).filter(function(x){ return x[0].indexOf(name)>-1; })[0];
  return s ? stripTags(s[1]) : '';
}
function arNum(n){
  if(n===null||n===undefined||isNaN(n)) return '';
  var s=String(n).replace(/\.0+$/,'');
  return s.replace(/[0-9]/g, function(d){ return '٠١٢٣٤٥٦٧٨٩'[+d]; });
}
function fmt(n){ var s=String(n); return s.replace(/\.0+$/,''); }

/* ---------- فهرسة التحاليل للمطابقة ---------- */
var IDX = IT.map(function(it){
  var e=(it.e||'');
  var abbr=(/\(([^)]+)\)/.exec(e)||[])[1]||'';
  var latin=e.replace(/\([^)]*\)/g,' ').toLowerCase();
  var extra=(it.alias||'').toLowerCase();
  return {
    t: norm(it.t).replace(/ /g,''),
    lat: (latin+' '+extra).replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim(),
    abbr: abbr.toLowerCase().replace(/[^a-z0-9]/g,'')
  };
});
function matchTest(name){
  var n=norm(name); if(!n) return -1;
  var k=n.replace(/ /g,'');
  var lat=name.toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
  var latK=lat.replace(/ /g,'');
  var best=-1, bestS=0;
  for(var i=0;i<IDX.length;i++){
    var s=0, x=IDX[i];
    if(x.t===k) s=100;
    else if(k.length>2 && (x.t.indexOf(k)===0 || k.indexOf(x.t)===0)) s=80;
    else if(k.length>3 && x.t.indexOf(k)>-1) s=65;
    if(x.abbr && latK && x.abbr===latK) s=Math.max(s,98);
    if(latK && x.lat){
      var words=x.lat.split(' ');
      if(x.lat.replace(/ /g,'')===latK) s=Math.max(s,96);
      else if(words.some(function(w){ return w.length>3 && (latK===w || latK.indexOf(w)===0); })) s=Math.max(s,90);
      else if(latK.length>3 && x.lat.indexOf(latK)>-1) s=Math.max(s,70);
    }
    if(s>bestS){ bestS=s; best=i; }
  }
  return bestS>=65 ? best : -1;
}

/* ---------- قراءة سطور ورقة التحليل ---------- */
var UNITS=/(mg\/dl|g\/dl|gm\/dl|mmol\/l|iu\/l|u\/l|u\/ml|ng\/ml|pg\/ml|pg|ng\/dl|mcg\/dl|ug\/dl|µg\/dl|meq\/l|mmol|fl|pg\/cell|%|sec|s\/?|mm\/hr|mm\/h|10\^?\d*\/?[a-zµ]*\/?l?|x10\^?\d+\/l|\/ul|\/µl|\/l|cells\/ul)/i;

function cleanNum(s){
  return parseFloat(String(s).replace(/,/g,'.').replace(/[^\d.]/g,''));
}
function parseLine(text, conf){
  var raw=text.replace(/[|]/g,' ').trim();
  if(raw.length<3) return null;
  // أرقام مع مواضعها
  var re=/\d+(?:[.,]\d+)?/g, m, nums=[];
  while((m=re.exec(raw))){ nums.push({v:cleanNum(m[0]), s:m[0], i:m.index, e:re.lastIndex}); }
  if(!nums.length) return null;
  // مدى مطبوع: 13.0 - 17.0 أو 13–17
  var range=null;
  var rr=/(\d+(?:[.,]\d+)?)\s*(?:-|–|—|to|\.\.)\s*(\d+(?:[.,]\d+)?)/g, rm;
  while((rm=rr.exec(raw))){
    var a=cleanNum(rm[1]), b=cleanNum(rm[2]);
    if(isFinite(a)&&isFinite(b)&&a<b) range={lo:a, hi:b, i:rm.index, e:rr.lastIndex};
  }
  // اسم التحليل = النص قبل أول رقم (مع تجاهل ترقيم الصف 1. / 2-)
  var first=nums[0];
  var head=raw.slice(0, first.i);
  if(/^\s*\d{1,2}\s*[.)\-:]?\s*$/.test(head) && nums.length>1){ head=raw.slice(nums[1].i); first=nums[1]; }
  var name=head.replace(/^[\s\d.)\-:•*]+/,'').replace(/[^A-Za-z\u0600-\u06FF ()]/g,' ').replace(/\s+/g,' ').trim();
  // القيمة = أول رقم مش جزء من المدى
  var val=null;
  for(var k=0;k<nums.length;k++){
    if(range && nums[k].i>=range.i && nums[k].e<=range.e) continue;
    val=nums[k]; break;
  }
  if(!val) return null;
  // الوحدة
  var unit='';
  var between = range ? raw.slice(val.e, range.i) : raw.slice(val.e);
  var um = UNITS.exec(between) || UNITS.exec(raw);
  if(um) unit=um[1];
  var amb = 0;
  for(var j=0;j<nums.length;j++){
    if(range && nums[j].i>=range.i && nums[j].e<=range.e) continue;
    if(nums[j]!==val) amb++;
  }
  var c = conf;
  if(!name) c-=30;
  if(!unit) c-=8;
  if(amb>0) c-=12;
  return {
    name:name, value:fmt(val.v), unit:unit,
    lo: range?fmt(range.lo):'', hi: range?fmt(range.hi):'',
    conf: Math.max(0, Math.min(100, Math.round(c)))
  };
}

function rowsFromResult(data){
  var lines=[];
  if(data.lines && data.lines.length) lines=data.lines;
  else if(data.blocks){
    data.blocks.forEach(function(b){ (b.paragraphs||[]).forEach(function(p){ (p.lines||[]).forEach(function(l){ lines.push(l); }); }); });
  }
  var out=[], seen=0;
  lines.forEach(function(l){
    var txt=(l.text||'').trim();
    var conf=typeof l.confidence==='number'? l.confidence : 80;
    var r=parseLine(txt, conf);
    if(r && (r.value!=='' )) { out.push(r); seen++; }
  });
  return out;
}

/* ---------- التقييم ---------- */
function rangeFor(i){
  var r=RG[i]; if(!r || r.none) return null;
  var lo=null, hi=null, sexNote=false;
  if(r.f||r.m){ sexNote=true; lo=Math.min(r.f?r.f.lo:Infinity, r.m?r.m.lo:Infinity); hi=Math.max(r.f?(r.f.hi==null?r.f.lo:r.f.hi):-Infinity, r.m?(r.m.hi==null?r.m.lo:r.m.hi):-Infinity); }
  else { lo=r.lo; hi=r.hi; }
  if(lo===Infinity) lo=null; if(hi===-Infinity) hi=null;
  return {lo:lo, hi:hi, u:r.u, sexNote:sexNote, dir:r.dir};
}
function verdict(v, lo, hi, dir){
  if(v==null) return null;
  if(lo!=null && v<lo) return 'low';
  if(hi!=null && v>hi) return 'high';
  return 'normal';
}

/* ---------- الواجهة ---------- */
var ST={ rows:[], busy:false, engine:null, worker:null, lastText:'' };

function el(tag, cls, html){ var e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; }

function panelHtml(){
  return ''
  + '<div class="detail-h"><button class="back" id="ocrBack">→ رجوع</button></div>'
  + '<div class="dcard"><h2>اقرا ورقة تحليل من صورة</h2>'
  + '<p class="muted" style="margin-top:6px">صوّر الورقة المطبوعة، والموقع يقرا الأرقام ويقارنها بالمعدل. القراءة <b>مقترح</b> بتعدّله بإيدك قبل أي حساب — مش حكم على تحليلك.</p></div>'
  + '<div class="ocrpick">'
  +   '<label class="btn file">📷 صوّر الورقة<input id="ocrCam" type="file" accept="image/*" capture="environment" hidden></label>'
  +   '<label class="btn ghost file">🖼️ اختار صورة<input id="ocrFile" type="file" accept="image/*" hidden></label>'
  +   '<button class="btn ghost" id="ocrSample" type="button">جرّب على ورقة مثال</button>'
  + '</div>'
  + '<p class="ocrnote">📝 الخط اليدوي (روشتة دكتور) <b>مش بنقراه</b> ومش بنحاول — الأرقام المكتوبة بإيد مش موثوقة. لو ورقتك بخط اليد، اكتب الأرقام في الجدول تحت بإيدك.</p>'
  + '<div id="ocrProg" class="ocrprog" hidden><div class="bar"><span></span></div><p id="ocrProgTxt">بنجهّز القارئ…</p></div>'
  + '<div id="ocrShot" class="ocrshot" hidden><img id="ocrImg" alt="صورة الورقة"></div>'
  + '<div id="ocrWarn" class="warnbox" hidden></div>'
  + '<div id="ocrTableWrap" hidden>'
  +   '<h3 class="sec">الصفوف اللي اتقرأت — عدّل أي حاجة غلط</h3>'
  +   '<div class="ocrtablewrap"><table class="ocrtable"><thead><tr><th>التحليل</th><th>النتيجة</th><th>الوحدة</th><th>من</th><th>إلى</th><th>الثقة</th><th></th></tr></thead><tbody id="ocrRows"></tbody></table></div>'
  +   '<div class="ocrbtns"><button class="btn" id="ocrAdd" type="button">+ ضيف صف</button>'
  +   '<button class="btn ghost" id="ocrReset" type="button">امسح الكل</button></div>'
  +   '<button class="btn big" id="ocrCalc" type="button">احسب النتيجة على الأرقام دي</button>'
  +   '<p class="muted small">الحساب بيستخدم المعدل المطبوع على الورقة لو موجود، ولو مش موجود بيرجع للمعدل المرجعي في الدليل.</p>'
  + '</div>'
  + '<div id="ocrOut"></div>';
}

function render(){
  var host=$('ocrPanel'); if(!host) return;
  host.innerHTML=panelHtml();
  $('ocrBack').onclick=close;
  $('ocrFile').onchange=function(e){ var f=e.target.files[0]; if(f) runFile(f); };
  $('ocrCam').onchange=function(e){ var f=e.target.files[0]; if(f) runFile(f); };
  $('ocrSample').onclick=function(){ runUrl('sample/report.png'); };
  $('ocrAdd').onclick=function(){ ST.rows.push({name:'',value:'',unit:'',lo:'',hi:'',conf:null}); drawRows(); };
  $('ocrReset').onclick=function(){ ST.rows=[]; drawRows(); $('ocrOut').innerHTML=''; };
  $('ocrCalc').onclick=function(){ evaluate(); };
  if(ST.rows.length) drawRows();
  if(ST.lastText){ $('ocrWarn').hidden=false; $('ocrWarn').innerHTML=ST.lastText; }
}

function drawRows(){
  var tb=$('ocrRows'); if(!tb) return;
  $('ocrTableWrap').hidden = ST.rows.length===0;
  tb.innerHTML=ST.rows.map(function(r,i){
    var badge = r.conf==null ? '<span class="conf none">—</span>'
      : (r.conf>=80 ? '<span class="conf hi">عالي</span>' : r.conf>=60 ? '<span class="conf mid">متوسط</span>' : '<span class="conf low">ضعيف</span>');
    return '<tr data-i="'+i+'">'
    + '<td><input class="ci nm" value="'+esc(r.name)+'" placeholder="اسم التحليل"></td>'
    + '<td><input class="ci v" value="'+esc(r.value)+'" inputmode="decimal" placeholder="—"></td>'
    + '<td><input class="ci u" value="'+esc(r.unit)+'" placeholder=""></td>'
    + '<td><input class="ci lo" value="'+esc(r.lo)+'" inputmode="decimal" placeholder=""></td>'
    + '<td><input class="ci hi" value="'+esc(r.hi)+'" inputmode="decimal" placeholder=""></td>'
    + '<td>'+badge+'</td>'
    + '<td><button class="del" type="button" data-del="'+i+'" aria-label="امسح">×</button></td>'
    + '</tr>';
  }).join('');
  tb.querySelectorAll('input').forEach(function(inp){
    inp.oninput=function(){
      var tr=inp.closest('tr'), i=+tr.getAttribute('data-i'), r=ST.rows[i];
      var cls=inp.className.split(' ')[1];
      var map={nm:'name', v:'value', u:'unit', lo:'lo', hi:'hi'};
      r[map[cls]]=inp.value;
      if(cls==='nm'||cls==='v'||cls==='lo'||cls==='hi'){ /* تعديل يدوي = ثقة المستخدم، مش ثقة القارئ */ }
    };
  });
  tb.querySelectorAll('[data-del]').forEach(function(b){
    b.onclick=function(){ ST.rows.splice(+b.getAttribute('data-del'),1); drawRows(); };
  });
}
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

function prog(p, txt){
  var w=$('ocrProg'); if(!w) return;
  w.hidden=false;
  w.querySelector('.bar span').style.width=Math.round(p*100)+'%';
  $('ocrProgTxt').textContent=txt;
}
function progDone(){ var w=$('ocrProg'); if(w) w.hidden=true; }

/* ---------- تشغيل القراءة ---------- */
function loadScript(src){
  return new Promise(function(res,rej){
    if(window.Tesseract) return res();
    var s=document.createElement('script'); s.src=src; s.onload=res; s.onerror=function(){ rej(new Error('load')); };
    document.head.appendChild(s);
  });
}
function prepImage(src){
  return new Promise(function(res){
    var img=new Image();
    img.onload=function(){
      var max=1600, w=img.naturalWidth, h=img.naturalHeight;
      var sc=Math.min(1, max/Math.max(w,h));
      var cv=document.createElement('canvas');
      cv.width=Math.round(w*sc); cv.height=Math.round(h*sc);
      var cx=cv.getContext('2d');
      cx.filter='grayscale(1) contrast(1.35)';
      cx.drawImage(img,0,0,cv.width,cv.height);
      res(cv.toDataURL('image/png'));
    };
    img.onerror=function(){ res(null); };
    img.src=src;
  });
}
function runFile(file){
  var fr=new FileReader();
  fr.onload=function(){ runUrl(fr.result); };
  fr.readAsDataURL(file);
}
function runUrl(url){
  if(ST.busy) return;
  ST.busy=true; ST.rows=[]; ST.lastText='';
  $('ocrOut').innerHTML=''; $('ocrTableWrap').hidden=true; $('ocrWarn').hidden=true;
  var shot=$('ocrShot'); shot.hidden=false; $('ocrImg').src=url;
  prog(0.02,'بنجهّز الصورة…');
  prepImage(url).then(function(clean){
    prog(0.08,'بنحمّل قارئ الأرقام (أول مرة بس، بعد كده محفوظ على جهازك)…');
    return loadScript('ocr/tesseract.min.js').then(function(){ return clean || url; });
  }).then(function(img){
    if(!window.Tesseract) throw new Error('no-engine');
    var worker=ST.worker;
    if(!worker){
      return Tesseract.createWorker('eng', 1, {
        workerPath: 'ocr/worker.min.js',
        corePath: 'ocr/core',
        langPath: 'ocr/lang',
        workerBlobURL: false,
        gzip: true,
        logger: function(m){
          if(m.status==='recognizing text') prog(0.35+0.6*m.progress,'بنقرا الورقة… '+Math.round(m.progress*100)+'%');
          else if(m.progress!=null) prog(0.1+0.25*m.progress,'بنجهّز القارئ…');
        }
      }).then(function(w){ ST.worker=w; return w; });
    }
    return worker;
  }).then(function(worker){
    return worker.recognize(img);
  }).then(function(res){
    var data=res.data||{};
    var rows=rowsFromResult(data);
    ST.rows=rows;
    prog(1,'خلصنا القراءة');
    setTimeout(progDone,300);
    var confs=rows.map(function(r){ return r.conf; });
    var mean=confs.length? confs.reduce(function(a,b){return a+b;},0)/confs.length : 0;
    var usable=rows.filter(function(r){ return r.value!==''; }).length;
    if(usable<2 || mean<55){
      ST.lastText='<b>القراءة دي مش كفاية.</b> الصورة يا إما مش واضحة يا إما مش ورقة مطبوعة (الخط اليدوي مش بنقراه). '
        + 'صوّر الورقة في نور كويس وهي مفرودة على سطح مستوي، أو اكتب الأرقام بإيدك في الجدول تحت — الحساب شغال زي ما هو.';
      $('ocrWarn').hidden=false; $('ocrWarn').innerHTML=ST.lastText;
    } else {
      ST.lastText='<b>اقرا الأرقام دي كويس قبل ما تحسب.</b> دي قراءة آلية، وممكن تغلط في رقم أو فاصلة. صحّح أي حاجة غلط، وبعدين دوس «احسب النتيجة».';
      $('ocrWarn').hidden=false; $('ocrWarn').innerHTML=ST.lastText;
    }
    drawRows();
    ST.busy=false;
    window.__ocrLast={rows:rows, mean:Math.round(mean), text:(data.text||'').slice(0,3000)};
  }).catch(function(err){
    ST.busy=false; progDone();
    try{ console.warn('ocr-fail', err && (err.message||err)); }catch(e){}
    $('ocrWarn').hidden=false;
    $('ocrWarn').innerHTML='<b>القارئ مشتغلش.</b> لو أول مرة بتفتح الميزة دي محتاجة نت مرة واحدة عشان تحمّل القارئ، بعد كده بتشتغل أوفلاين. '
      + 'في كل الأحوال تقدر تكتب الأرقام بإيدك في الجدول تحت وتحسب عادي.'
      + (err && err.message ? '<br><span class="muted small" style="direction:ltr;display:block;text-align:left">'+String(err.message).slice(0,200)+'</span>' : '');
    ST.rows=[]; drawRows();
  });
}

/* ---------- الحساب ---------- */
function evaluate(){
  var out=$('ocrOut'); out.innerHTML='';
  var any=false;
  ST.rows.forEach(function(r,i){
    var v=parseFloat(String(r.value).replace(/,/g,'.'));
    if(!isFinite(v)) return;
    var idx=matchTest(r.name);
    var h='';
    if(idx<0){
      h='<div class="rcard"><div class="rtop"><b>'+esc(r.name||'صف بدون اسم')+'</b> <span class="tag">مش في الدليل</span></div>'
        +'<p>الرقم <b>'+esc(r.value)+'</b> '+esc(r.unit||'')+' — التحليل ده مش ضمن الـ56 اللي في الدليل، فمش هقدر أقولك لو طبيعي ولا لأ. '
        +'بص على المعدل المطبوع على ورقتك، واسأل الدكتور.</p></div>';
      out.insertAdjacentHTML('beforeend',h); any=true; return;
    }
    var it=IT[idx], tab=rangeFor(idx);
    var lo=parseFloat(r.lo), hi=parseFloat(r.hi);
    var usePaper = isFinite(lo) && isFinite(hi);
    if(!usePaper && tab){ lo=tab.lo; hi=tab.hi; }
    var src = usePaper ? 'المعدل المطبوع على ورقتك' : (tab? 'المعدل المرجعي في الدليل (ABIM)' : 'مفيش معدل رقمي');
    var vd = (isFinite(lo)||isFinite(hi)) ? verdict(v, isFinite(lo)?lo:null, isFinite(hi)?hi:null, tab&&tab.dir) : null;
    var label = vd==='normal'?'طبيعي': vd==='high'?'عالي': vd==='low'?'واطي':'مش متأكد';
    var cls = vd==='normal'?'ok': vd==='high'?'up': vd==='low'?'down':'na';
    var rng = (isFinite(lo)&&isFinite(hi)) ? fmt(lo)+' – '+fmt(hi) : (isFinite(hi)? 'أقل من '+fmt(hi) : (isFinite(lo)? 'أكبر من '+fmt(lo) : '—'));
    var unit = r.unit || (tab&&tab.u) || '';
    h+='<div class="rcard '+cls+'">'
      + '<div class="rtop"><b>'+esc(it.t)+'</b>'+(it.e?' <span class="en2">'+esc(it.e)+'</span>':'')
      + ' <span class="stat '+cls+'">'+label+'</span></div>'
      + '<p class="rval"><b>'+esc(r.value)+'</b> '+esc(unit)+' · المعدل: '+rng+' '+esc(unit)+' <span class="muted">('+src+')</span></p>';
    if(tab && tab.sexNote && !usePaper) h+='<p class="muted small">المعدل ده بيختلف بين الستات والرجال — اللي فوق هو الأوسع. ورقتك هي المرجع.</p>';
    var measures=sec(it,'بيقس');
    if(measures) h+='<p>'+measures+'</p>';
    if(vd==='high' && sec(it,'لو عالي')) h+='<p><b>لو عالي:</b> '+sec(it,'لو عالي')+'</p>';
    if(vd==='low' && sec(it,'لو واطي')) h+='<p><b>لو واطي:</b> '+sec(it,'لو واطي')+'</p>';
    if(vd==='high'||vd==='low') h+='<div class="flagline">⚠️ الرقم ده بره المعدل — راجع دكتور يفسّره مع باقي التحاليل وتاريخك. متغيّرش ولا تبدأ أي دوا على أساس الرقم ده لوحده.</div>';
    h+='<p class="small"><a href="#d/'+idx+'">افتح صفحة '+esc(it.t)+' في الدليل</a></p>';
    h+='</div>';
    any=true;
    out.insertAdjacentHTML('beforeend',h);
  });
  if(!any){ out.innerHTML='<div class="warnbox">مفيش أرقام في الجدول. اكتب النتيجة على الأقل في صف واحد.</div>'; return; }
  out.insertAdjacentHTML('beforeend','<div class="warnbox">'+DB.warn+'</div>');
  out.scrollIntoView({behavior:'smooth',block:'start'});
}

/* ---------- فتح/قفل ---------- */
function open(){
  var p=$('ocrPanel');
  if(!p){
    p=document.createElement('section'); p.id='ocrPanel';
    $('main').appendChild(p);
  }
  $('home').hidden=true; var d=$('detail'); if(d) d.hidden=true;
  render(); p.hidden=false; window.scrollTo(0,0);
  if(location.hash!=='#photo') history.replaceState(null,'','#photo');
}
function close(){
  var p=$('ocrPanel'); if(p) p.hidden=true;
  if(location.hash==='#photo') history.replaceState(null,'',location.pathname+location.search);
  $('home').hidden=false; window.scrollTo(0,0);
}
window.TahlilOCR={ open:open, close:close, runUrl:runUrl, runFile:runFile, parseLine:parseLine, matchTest:matchTest, state:ST };
if(location.hash==='#photo') open();
})();

/* إخفاء لوحة التصوير لما المستخدم يروح لصفحة تحليل */
window.addEventListener('hashchange', function(){
  if(location.hash!=='#photo'){ var p=document.getElementById('ocrPanel'); if(p) p.hidden=true; }
});
document.addEventListener('DOMContentLoaded', function(){
  var b=document.getElementById('openOcr'); if(b) b.addEventListener('click', function(){ window.TahlilOCR.open(); });
});

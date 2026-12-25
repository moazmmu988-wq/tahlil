(function () {
  'use strict';
  var seg = (location.pathname.split('/').filter(Boolean)[0] || 'site');
  var KEY = 'greet:' + seg;
  var NAME_KEY = 'name:' + seg;

  function stored(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var name = stored(NAME_KEY);

  function showGreeting(n) {
    var host = document.querySelector('.brand > div');
    if (!host) return;
    var el = host.querySelector('.greet');
    if (!el) {
      el = document.createElement('p');
      el.className = 'greet';
      host.appendChild(el);
    }
    el.textContent = 'أهلاً يا ' + n;
  }

  if (name) { showGreeting(name); return; }
  if (stored(KEY) === 'done') return;

  function build() {
    var wrap = document.createElement('div');
    wrap.className = 'welcome';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'welcomeTitle');
    wrap.innerHTML =
      '<div class="welcome-card">' +
        '<img class="welcome-seal" src="seal-512.png" alt="">' +
        '<h2 id="welcomeTitle">أهلاً بيك</h2>' +
        '<p class="welcome-sub">الموقع ده مرجع مجاني، شغال أوفلاين على موبايلك. تحب نناديك بإيه؟</p>' +
        '<label class="welcome-label" for="welcomeName">اسمك (اختياري)</label>' +
        '<input id="welcomeName" class="welcome-input" type="text" autocomplete="given-name" maxlength="24" placeholder="اكتب اسمك">' +
        '<div class="welcome-actions">' +
          '<button id="welcomeGo" class="welcome-go" type="button">تمام</button>' +
          '<button id="welcomeSkip" class="welcome-skip" type="button">تخطي</button>' +
        '</div>' +
        '<p class="welcome-note">الاسم بيتحفظ على جهازك بس. مفيش سيرفر ولا حد تاني بيشوفه.</p>' +
      '</div>';
    document.body.appendChild(wrap);
    var input = wrap.querySelector('#welcomeName');
    function close(n) {
      save(KEY, 'done');
      if (n) { save(NAME_KEY, n); showGreeting(n); }
      wrap.parentNode && wrap.parentNode.removeChild(wrap);
    }
    wrap.querySelector('#welcomeGo').addEventListener('click', function () {
      var v = (input.value || '').trim();
      close(v || '');
    });
    wrap.querySelector('#welcomeSkip').addEventListener('click', function () { close(''); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); wrap.querySelector('#welcomeGo').click(); } });
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 120);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();

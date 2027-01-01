/* "About the physics": what the simulator models, what it leaves out, how it was checked and what has not been
   shown. While an Exam runs only the statement, the safety note and the version are shown. */
(function (root) {
  'use strict';
  const AT = root.AT, A = AT.app, $ = id => document.getElementById(id);
  let B = AT.T.about;
  const box = document.createElement('div');
  box.id = 'about'; box.className = 'overlay'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'abTitle');
  box.innerHTML = `<div class="sheet abSheet"><div class="exHead"><h2 id="abTitle" tabindex="-1">${B.title}</h2><button id="abClose">${B.close}</button></div><div id="abBody"></div></div>`;
  document.body.append(box);
  let from = null, under = [];
  const list = ([title, items], open) => `<details${open ? ' open' : ''}><summary>${title}</summary>` + (Array.isArray(items[0]) ? `<dl>${items.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : `<ul>${items.map(x => `<li>${x}</li>`).join('')}</ul>`) + '</details>';
  function open(opener) {
    const exam = A.context().exam; from = opener || document.activeElement;
    $('abBody').innerHTML = `<p class="abLead">${B.statement}</p><div class="fbNote"><b>${B.safetyTitle}.</b> ${B.safety}</div>` +
      (exam ? `<p>${B.exam}</p>` : Object.values(B.s).filter(s => s[1].length).map((s, i) => list(s, false)).join('')) + `<p class="quiet">${B.version(AT.VERSION)} ${B.more}</p><div class="fbButtons"><button id="abReport">${B.report}</button></div>`;
    $('abReport').onclick = () => AT.feedback.open('science', $('abReport'));
    under = ['progress', 'expDlg'].filter(id => !$(id).hidden); under.forEach(id => { $(id).inert = true; });
    document.querySelector('header').inert = document.querySelector('main').inert = true;
    box.hidden = false; box.scrollTop = 0; $('abTitle').focus({ preventScroll: true });
  }
  function close() {
    box.hidden = true; document.querySelector('header').inert = document.querySelector('main').inert = false; under.forEach(id => { $(id).inert = false; });
    if (from && from.isConnected && from.offsetParent !== null) from.focus(); else $('aboutBtn').focus();
  }
  $('abClose').onclick = close; AT.trapFocus(box, close);
  function refreshLabels() {
    B = AT.T.about;
    $('abClose').textContent = B.close;
    $('abTitle').textContent = B.title;
    document.querySelectorAll('[data-about]').forEach(b => { if (b.id === 'aboutBtn') b.setAttribute('aria-label', B.button); else b.textContent = B.button; b.title = B.button; b.onclick = () => open(b); });
  }
  refreshLabels();
  root.addEventListener('opticez-language', refreshLabels);
  AT.about = { open, close };
})(globalThis);

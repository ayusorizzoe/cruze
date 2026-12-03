(function () {
  'use strict';

  var toggle = document.querySelector('.bw-nav-toggle');
  var nav = document.getElementById('bw-nav');

  /* ========== DOCUMENTS ========== */

  var aliases = {
    'municipal-agreements': 'laguna-honda-agreement',
    'agendas-and-minutes': 'hearing-documentary-tourism'
  };
  function openTarget() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    var el = document.getElementById(aliases[id] || id);
    if (!el) return;
    var d = el.closest('details');
    var wasClosed = d && !d.open;
    if (d) d.open = true;
    /* On first load, wait until the page is parsed (the phone menu has collapsed) before scrolling */
    if (aliases[id] || wasClosed) {
      var go = function () { el.scrollIntoView(); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
      else go();
    }
  }

  openTarget();
  window.addEventListener('hashchange', openTarget);

  /* ========== HOME ========== */

  /* Read more: shown only with JavaScript; without it, everything stays readable */

  /* Mayor's statement: the rest of the letter after "I ask for their forgiveness." */
  var letterRow = document.querySelector('.bw-letter__body .bw-continue-row');
  var letterRest = document.getElementById('bw-letter-rest');
  if (letterRow && letterRest) {
    letterRest.hidden = true;
    letterRow.hidden = false;
    letterRow.querySelector('button').addEventListener('click', function () {
      var hadFocus = letterRow.contains(document.activeElement);
      letterRest.hidden = false;
      letterRow.hidden = true;
      if (hadFocus) {
        var first = letterRest.querySelector('p');
        first.setAttribute('tabindex', '-1');
        first.focus({ preventScroll: true });
      }
    });
  }

  /* Public hearing: the opening on the page; Read more adds the rest of the hearing below it, so the
     reader goes straight on to the next notice. The Public Records link appears once it is all shown. */
  var council = document.querySelector('.bw-council');
  if (council) {
    var more = document.getElementById('bw-council-more');
    var next = council.querySelector('.bw-council__next');
    var full = council.querySelector('.bw-council__full');
    more.hidden = true;
    next.hidden = false;
    full.hidden = true;
    next.addEventListener('click', function () {
      var hadFocus = document.activeElement === next;
      more.hidden = false;
      next.hidden = true;
      full.hidden = false;
      if (hadFocus) {
        var first = more.querySelector('.bw-tx__line');
        first.setAttribute('tabindex', '-1');
        first.focus({ preventScroll: true });
      }
    });
  }

  /* More notices: one fixed line, shown once; nothing is loaded */
  var moreNotices = document.querySelector('.bw-more-notices__button');
  var moreMsg = document.getElementById('bw-more-notices-msg');
  if (moreNotices && moreMsg) {
    moreMsg.hidden = true;
    moreNotices.hidden = false;
    moreNotices.addEventListener('click', function () {
      if (!moreMsg.hidden) return;
      moreMsg.hidden = false;
      moreNotices.setAttribute('aria-expanded', 'true');
    });
  }

  /* ========== NAVIGATION ========== */

  if (!toggle || !nav) return;

  document.body.classList.add('bw-js');

  toggle.addEventListener('click', function () {
    var open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.focus();
    }
  });
})();

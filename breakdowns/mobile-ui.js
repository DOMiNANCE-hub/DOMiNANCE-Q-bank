/* DOMiNANCE Breakdowns — question sheets and keyboard search.
 * On phones the questions inside a chapter open in their own sheet. Runs after each render (the 'dom:rendered' event). */
(() => {
  'use strict';
  const main = document.getElementById('main');
  if (!main) return;
  const phone = matchMedia('(max-width: 760px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // ---------- Understanding Checks open in their own sheet on phones ----------
  // The chapter shows one compact card per check; the questions open full height above the notes,
  // and go back into the page when the sheet closes, so answers and feedback are kept.
  let checkSheet = null, checkBlock = null, checkFocus = null, checkY = 0;
  const checkOpen = () => !!checkSheet && !checkSheet.hidden;
  function checkProgress(block) {
    const launch = block.querySelector('.check-launch');
    if (!launch) return;
    // Questions inside a Deep Dive are extra: they are named apart from the check's own.
    const body = block.querySelector('.check-body') || (block === checkBlock ? checkSheet?.querySelector('.check-body') : null);
    const all = body ? [...body.querySelectorAll('details:not(.figure-attribution)')] : [], questions = all.filter(d => !d.closest('.explorable')), extra = all.length - questions.length;
    const total = extra ? questions.length : Number(launch.dataset.questions) || 0;
    const done = questions.filter(d => d.open).length;
    const part = launch.dataset.part;
    const sub = launch.querySelector('.cl-sub'), go = launch.querySelector('.cl-go');
    const count = done ? `${done} of ${total} answered` : `${total} question${total === 1 ? '' : 's'}${extra ? ` and ${extra} more in the Deep Dive` : ''}`;
    sub.textContent = (part ? part + ' · ' : '') + count;
    go.textContent = !done ? 'Start' : done < total ? 'Continue' : 'Review';
    launch.classList.toggle('is-done', total > 0 && done >= total);
  }
  function buildCheckSheet() {
    checkSheet?.remove();
    checkSheet = document.createElement('div');
    checkSheet.className = 'check-sheet'; checkSheet.hidden = true;
    checkSheet.setAttribute('role', 'dialog'); checkSheet.setAttribute('aria-modal', 'true'); checkSheet.setAttribute('aria-labelledby', 'check-sheet-title');
    checkSheet.innerHTML = `<div class="cs-panel"><div class="cs-head"><div class="cs-title"><span class="cl-badge" aria-hidden="true">?</span><div><h2 id="check-sheet-title">Understanding Check</h2><p class="cs-part"></p></div></div>` +
      `<button type="button" class="sheet-close" aria-label="Close the questions">✕</button></div><div class="cs-body"></div>` +
      `<div class="cs-foot"><button type="button" class="btn btn-primary cs-done">Back to the notes</button></div></div>`;
    main.append(checkSheet);   // inside #main so tooltips and figure links keep working
    checkSheet.addEventListener('click', e => {
      if (e.target === checkSheet || e.target.closest('.sheet-close, .cs-done')) closeCheck();
      else if (e.target.closest('a[href^="#"]')) closeCheck(true);   // a link to the notes or another chapter: show it
    });
    checkSheet.addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (document.querySelector('.glossary-popup:not([hidden])')) return; e.preventDefault(); closeCheck(); }
      if (e.key === 'Tab') {
        const f = [...checkSheet.querySelectorAll('a[href],button:not(:disabled),summary,input,select')].filter(x => x.offsetParent);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    checkSheet.addEventListener('toggle', () => { if (checkBlock) checkProgress(checkBlock); }, true);
  }
  function openCheck(block) {
    if (!checkSheet || checkOpen()) return;
    checkBlock = block; checkFocus = block.querySelector('.check-launch'); checkY = window.scrollY;
    const body = block.querySelector('.check-body');
    checkSheet.querySelector('.cs-part').textContent = block.querySelector('.check-launch')?.dataset.part || '';
    checkSheet.querySelector('.cs-body').append(body);
    checkSheet.hidden = false;
    checkSheet.querySelector('.cs-body').scrollTop = 0;
    document.documentElement.classList.add('sheet-open');
    requestAnimationFrame(() => checkSheet.classList.add('is-open'));
    try { history.pushState({...history.state, domSheet: 'check'}, ''); } catch { /* back button closes nothing */ }
    checkSheet.querySelector('.sheet-close').focus({preventScroll: true});
  }
  function closeCheck(fromHistory = false) {
    if (!checkOpen()) return;
    const block = checkBlock, body = checkSheet.querySelector('.check-body');
    if (block && body) block.append(body);
    checkSheet.classList.remove('is-open');
    const done = () => { if (checkSheet && !checkSheet.classList.contains('is-open')) checkSheet.hidden = true; };
    if (reduce.matches) done(); else setTimeout(done, 220);
    document.documentElement.classList.remove('sheet-open');
    if (block) checkProgress(block);
    checkBlock = null;
    checkFocus?.focus({preventScroll: true});
    if (!fromHistory && history.state?.domSheet === 'check') history.back();
    else keepPlace(checkY);
  }
  const keepPlace = y => window.scrollTo({top: y, behavior: 'instant'});
  window.addEventListener('popstate', () => { if (checkOpen()) closeCheck(true); });
  main.addEventListener('click', e => {
    const launch = e.target.closest('.check-launch');
    if (launch && main.contains(launch) && !checkSheet?.contains(launch)) { e.preventDefault(); openCheck(launch.closest('.check-block')); }
  });
  function mountChecks() {
    closeCheck(true);
    checkSheet?.remove(); checkSheet = null;
    const blocks = main.querySelectorAll('.article-sheet:not(.is-skeleton) .check-block');
    if (!blocks.length) return;
    buildCheckSheet();
    blocks.forEach(checkProgress);
  }
  // / jumps to search on the library pages.
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable || checkOpen()) return;
    const search = document.getElementById('search');
    if (search) { e.preventDefault(); search.focus(); }
  });
  window.addEventListener('dom:rendered', mountChecks);
  window.addEventListener('hashchange', () => closeCheck(true));
  phone.addEventListener?.('change', () => { if (!phone.matches) closeCheck(); });
  mountChecks();
})();

(() => {
  'use strict';
  const topics = window.DOMINANCE_TOPICS || [];
  const bySlug = new Map(topics.map(t => [t.slug, t]));
  const main = document.getElementById('main');
  const {icons, inApp, setPage, appTopic} = window.DOMShell;
  // Subjects, their parts (groups) and lecture documents come from subjects/<id>.json via the build.
  const subjects = window.DOM_SUBJECTS || [];
  const subjectById = new Map(subjects.map(s => [s.id, s]));
  const subjectByRoute = new Map(subjects.map(s => [s.route, s]));
  const subjectOf = t => subjectById.get(t && t.subject) || subjects[0] || {id: 'cvs', route: 'cvs', name: 'Cardiovascular Physiology', short: 'CVS', crumb: 'Cardiovascular System', groups: [], lectures: []};
  const subjectTopics = s => topics.filter(t => t.subject === s.id);
  const groupInfo = (s, id) => (s.groups || []).find(g => g.id === id) || {};
  const subjectUrl = s => '#/physiology/' + s.route;
  // Each lecture links to the SAME canonical topic notes; duplicate PDFs are not duplicated.
  const lectures = subjects.flatMap(s => (s.lectures || []).map(l => ({...l, subject: s.id})));
  const byLecture = new Map(lectures.map(l => [l.slug, l]));
  // Saved preferences are optional: storage can be blocked (private browsing, in-app browsers) or hold corrupt values.
  const readStore = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const writeStore = (key, value) => { try { localStorage.setItem(key, value); } catch { /* preference is not saved */ } };
  // The retired last-minute mode left its own records on some devices; nothing reads them any more.
  try { for (const key of Object.keys(localStorage)) if (key.startsWith('dom-lamla-')) localStorage.removeItem(key); } catch { /* storage unavailable */ }
  const readCompleted = () => {
    try {
      const saved = JSON.parse(readStore('dom-completed') || '[]');
      return Array.isArray(saved) ? saved.filter(s => typeof s === 'string') : [];
    } catch { return []; }
  };
  const completed = new Set(readCompleted());
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  // ---------- on-demand loading: only the chapter being read is downloaded ----------
  const bundle = window.DOM_BUNDLE || {chapters: {}, core: [], widgets: {}};
  const scripts = new Map();
  const loadScript = src => {
    if (!scripts.has(src)) scripts.set(src, new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = false;   // keep execution order (widget files need teaching-widgets.js first)
      s.onload = resolve;
      s.onerror = () => { scripts.delete(src); s.remove(); reject(new Error('Could not load ' + src)); };
      document.head.append(s);
    }));
    return scripts.get(src);
  };
  const chapterHtml = slug => (window.DOM_CHAPTERS || {})[slug];
  const ensureChapter = t => chapterHtml(t.slug) != null ? Promise.resolve() :
    Promise.all([loadScript(bundle.chapters[t.slug]), loadScript(bundle.core[0])]);
  const loadCore = () => Promise.all(bundle.core.map(loadScript));
  const loadWidgetsFor = html => {
    const names = new Set([...html.matchAll(/data-widget="([a-z0-9-]+)"/g)].map(m => m[1]));
    const files = new Set([...names].map(n => bundle.widgets[n]).filter(Boolean));
    return Promise.all([...files].map(loadScript));
  };
  const searchIndex = () => window.DOM_SEARCH ? Promise.resolve() : loadScript(bundle.search);
  const prefetch = src => {
    if (!src || scripts.has(src) || document.querySelector(`link[href="${src}"]`)) return;
    const l = document.createElement('link'); l.rel = 'prefetch'; l.as = 'script'; l.href = src; document.head.append(l);
  };
  const idle = fn => (window.requestIdleCallback || (f => setTimeout(f, 1200)))(fn);
  let routeToken = 0;
  const markRendered = () => { main.dataset.route = location.hash || '#/'; main.removeAttribute('aria-busy'); };
  const topicUrl = (slug, from) => subjectUrl(subjectOf(bySlug.get(slug))) + '/' + slug + (from ? '?from=' + encodeURIComponent(from) : '');
  const sectionUrl = (slug, sec) => subjectUrl(subjectOf(bySlug.get(slug))) + '/' + slug + (sec ? '?section=' + encodeURIComponent(sec) : '');
  const lectureUrl = slug => subjectUrl(subjectById.get(byLecture.get(slug)?.subject) || subjects[0]) + '/lecture/' + slug;
  // Lecture tests: a lecture that repeats another one (Lecture 5) uses that lecture's test.
  const testFor = l => { const slug = l && (l.duplicateOf || l.slug); return slug && (bundle.tests || {})[slug] ? {slug, ...(bundle.tests[slug])} : null; };
  const testUrl = slug => lectureUrl(slug) + '/test';
  const testBest = slug => { try { return JSON.parse(localStorage.getItem('dom-test-' + slug) || 'null')?.best ?? null; } catch { return null; } };
  const testCard = (l, lead) => { const t = testFor(l); if (!t) return ''; const best = testBest(t.slug);
    return `<a class="test-card" href="${testUrl(t.slug)}"><span class="test-card-text"><span class="test-card-kicker">${lead}</span><strong>Take the lecture test</strong><span>${t.count} questions on the whole lecture · mark as you go or exam style${best != null ? ` · your best ${best}%` : ''}</span></span><span class="test-card-go" aria-hidden="true">→</span></a>`; };
  const subjectIcon = S => icons[S.icon] || icons.study;
  const chapterNumbers = new Map(subjects.flatMap(S => (S.plan || subjectTopics(S)).map((c, i) => [c.slug, i + 1])));
  const lastRead = () => { try { const last = JSON.parse(readStore('dom-last') || 'null'); return last && bySlug.has(last.slug) ? last : null; } catch { return null; } };
  const plannedCard = c => `<div class="topic-planned" aria-disabled="true"><span class="tn">${chapterNumbers.get(c.slug)}</span><div class="txt"><h3>${esc(c.title)}</h3><small>In preparation</small></div></div>`;
  // One row per chapter: its number, a small tick once it is reviewed, and a quiet "Reading" mark on the last one opened.
  const buildTopicCard = t => {
    const done = completed.has(t.slug), open = !done && lastRead()?.slug === t.slug;
    return `<a class="topic-card" href="${topicUrl(t.slug)}" aria-label="Open ${esc(t.title)}"><span class="tn">${chapterNumbers.get(t.slug)}</span><div class="txt"><h3>${esc(t.title)}</h3>${open ? '<small class="now-tag">Reading</small>' : ''}</div>${done ? `<span class="done-tag">${icons.check}<span class="tw-visually-hidden">Reviewed</span></span>` : ''}${icons.chev}</a>`;
  };
  const getFrom = () => {
    const raw = (location.hash || '').split('?')[1] || '';
    const m = new URLSearchParams(raw).get('from');
    return byLecture.get(m) || null;
  };

  // "Continue where you left off": the last chapter and section read on this device.
  // A short map of the whole subject, shown before the chapter list.
  function subjectOverview(S) {
    const o = S.overview;
    if (!o) return '';
    return `<section class="subject-overview" aria-labelledby="overview-heading"><h2 id="overview-heading">The whole subject in one chain</h2><p class="so-lead">${esc(o.lead)}</p><ol class="so-chain">${o.steps.map((st, i) => { const g = groupInfo(S, st.group); return `<li class="so-step" style="--so-bg:${g.background || '#eef3ff'};--so-color:${g.color || '#315fdf'}"><span class="so-num" aria-hidden="true">${i + 1}</span><div><h3>${esc(st.title)} <small>${esc(g.label || st.group)}</small></h3><p>${esc(st.text)}</p></div></li>`; }).join('')}</ol></section>`;
  }
  // The card at the top of the library: where the student stopped, or the first chapter on a first visit.
  function readingHero(S) {
    const last = lastRead(), going = last && (!S || bySlug.get(last.slug).subject === S.id);
    const t = going ? bySlug.get(last.slug) : subjectTopics(S || subjects[0])[0];
    if (!t) return '';
    const s = going && t.sections.find(x => x.id === last.id);
    return `<section class="hhero c-${S ? S.tone || 'blue' : 'study'}${going ? ' resume-card' : ''}">${window.DOMArt?.[S ? S.icon : 'study'] || ''}<p class="hl">${going ? 'Continue reading' : 'Start here'}</p><h2>${esc(t.title)}</h2><p class="hs">${esc(s ? s.title : subjectOf(t).name)}</p><div class="ha"><a class="btn" href="${topicUrl(t.slug)}${s ? '?section=' + encodeURIComponent(s.id) : ''}">${going ? 'Resume' : 'Read'} ${icons.arrowR}</a></div></section>`;
  }
  // Lecture PDFs that repeat another one are shown on that lecture's card, not as a card of their own.
  const twins = l => lectures.filter(d => d.duplicateOf === l.slug);
  const docName = f => String(f || '').replace(/\.pdf$/i, '').replace(/\s*\(\d+\)$/, '').trim();
  function subjectHome(S) {
    const baseUrl = subjectUrl(S), sTopics = subjectTopics(S), sLectures = lectures.filter(l => l.subject === S.id), groups = (S.groups || []).map(g => [g.id, g.description, g.label]);
    const written = new Set(sTopics.map(t => t.slug));
    const planned = (S.plan || []).filter(c => !written.has(c.slug));
    document.title = S.name + ' | DOMiNANCE Breakdowns';
    setPage({view: 'library', crumbs: [{label: 'Breakdowns', href: '#/'}]});
    main.innerHTML = `<h1>${esc(S.name)}</h1><p class="lead">${sTopics.length}${planned.length ? ' of ' + (sTopics.length + planned.length) : ''} breakdowns from ${sLectures.length === 1 ? 'one lecture document' : sLectures.length + ' lecture documents'}${S.status === 'preview' ? ' · early preview' : ''}</p>
      ${readingHero(S)}<h2 class="library-heading">Find a breakdown</h2>
      <label class="search-field">${icons.search}<span class="tw-visually-hidden">Search lectures and topics</span><input id="search" type="search" autocomplete="off" placeholder="Search lectures or topics"/></label>
      <div class="library-tabs" role="group" aria-label="Choose browsing method"><button class="library-tab" type="button" data-mode="lectures" aria-pressed="true">By lecture</button><button class="library-tab" type="button" data-mode="topics" aria-pressed="false">By topic</button></div>
      <div id="library-list"></div>${subjectOverview(S)}${S.id === 'cvs' ? practiceCard() : ''}<section class="offline-card" id="offline-card" aria-label="Offline reading"></section>`;
    const requestedView = new URLSearchParams((location.hash || '').split('?')[1] || '').get('view');
    let mode = requestedView === 'topics' ? 'topics' : (readStore('dom-library-view') === 'topics' ? 'topics' : 'lectures');
    let term = '';
    let group = 'All';
    const draw = () => {
      document.querySelectorAll('[data-mode]').forEach(b => {
        const chosen = b.dataset.mode === mode;
        b.classList.toggle('selected', chosen);
        b.setAttribute('aria-pressed', String(chosen));
      });
      document.querySelector('#search').placeholder = mode === 'lectures' ? 'Search lectures or topics' : 'Search any topic or concept';
      if (mode === 'lectures') {
        const relevant = sLectures.filter(l => !l.duplicateOf && `${l.file} ${l.name} ${l.overview} ${twins(l).map(d => `${d.file} ${d.name}`).join(' ')} ${l.modules.map(m => bySlug.get(m[0])?.title).join(' ')}`.toLowerCase().includes(term));
        const card = l => {
          const ready = l.modules.filter(m => bySlug.has(m[0])).length, seen = l.modules.filter(m => completed.has(m[0])).length;
          const count = ready === l.modules.length ? `${ready} breakdown${ready === 1 ? '' : 's'}` : `${ready} of ${l.modules.length} breakdowns ready`;
          return `<a class="lecture-card" href="${lectureUrl(l.slug)}"><span class="lecture-number">${l.index}</span><div class="txt"><h3>${esc(l.name)}</h3><p>${esc(l.overview)}</p><small>${esc(docName(l.file))} · ${count}${seen ? ` · ${seen} reviewed` : ''}</small>${twins(l).map(d => `<small>Same slides as ${esc(docName(d.file))}</small>`).join('')}</div>${icons.chev}</a>`;
        };
        document.getElementById('library-list').innerHTML = relevant.length ? `<div class="lecture-grid">${relevant.map(card).join('')}</div>` : '<div class="empty">No lecture matches your search.</div>';
        if (term && !relevant.length) window.dispatchEvent(new CustomEvent('dom:search-miss', {detail: term}));
      } else {
        const filtered = groups.map(([grp, desc]) => {
          if (group !== 'All' && group !== grp) return '';
          const selected = sTopics.filter(t => t.group === grp && (`${t.title} ${(window.DOM_SEARCH || {})[t.slug] || ''}`).toLowerCase().includes(term));
          const later = term ? [] : planned.filter(c => c.group === grp);
          return selected.length || later.length ? `<section class="topic-group"><h2 class="group-label">${esc(groupInfo(S, grp).label || grp)}<small>${esc(desc)}</small></h2><div class="cards">${selected.map(buildTopicCard).join('')}${later.map(plannedCard).join('')}</div></section>` : '';
        }).join('');
        document.getElementById('library-list').innerHTML = `<div class="filters" role="group" aria-label="Filter by section">${['All',...groups.map(g => g[0])].map(g => `<button class="filter ${group===g?'active':''}" type="button" data-group="${g}">${g === 'All' ? 'All topics' : esc(groups.find(x => x[0] === g)?.[2] && S.id !== 'cvs' ? groups.find(x => x[0] === g)[2] : g)}</button>`).join('')}</div>${filtered || (term && !window.DOM_SEARCH ? '<div class="empty" role="status">Searching all breakdowns…</div>' : '<div class="empty">No matching topics. Try another keyword.</div>')}`;
        document.querySelectorAll('[data-group]').forEach(b => b.addEventListener('click', () => {group = b.dataset.group; draw();}));
        if (term && !filtered && window.DOM_SEARCH) window.dispatchEvent(new CustomEvent('dom:search-miss', {detail: term}));   // feedback.js notes searches that found nothing
      }
    };
    document.querySelector('#search').addEventListener('input', e => {
      term = e.target.value.trim().toLowerCase(); draw();
      if (term && !window.DOM_SEARCH) searchIndex().then(() => { if (document.getElementById('library-list')) draw(); }).catch(() => {});
    });
    document.querySelector('#search').addEventListener('focus', () => idle(() => searchIndex().catch(() => {})), {once: true});
    document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {mode = b.dataset.mode; term = ''; group = 'All'; document.querySelector('#search').value = ''; writeStore('dom-library-view', mode); draw();}));
    draw();
  }

  function lecturePage(l) {
    document.title = l.name + ' | DOMiNANCE Breakdowns';
    const S = subjectById.get(l.subject) || subjects[0], baseUrl = subjectUrl(S);
    const rows = l.modules.map((m, i) => {
      const t = bySlug.get(m[0]);
      if (!t) {
        const c = (S.plan || []).find(x => x.slug === m[0]);
        return c ? `<div class="lecture-row lecture-row-planned" aria-disabled="true"><span class="lecture-order">${i + 1}</span><div class="txt"><strong>${esc(c.title)}</strong><small>${esc(m[2])} · in preparation</small></div></div>` : '';
      }
      return `<a class="lecture-row" href="${topicUrl(t.slug, l.slug)}"><span class="lecture-order">${i + 1}</span><div class="txt"><strong>${esc(t.title)}</strong><small>${esc(m[2])} · PDF pages ${esc(m[1])}</small></div>${completed.has(t.slug) ? `<span class="done-tag">${icons.check}<span class="tw-visually-hidden">Reviewed</span></span>` : ''}${icons.chev}</a>`;
    }).join('');
    const extra = l.supplements?.length ? `<section class="extra-foundations"><h3>Important foundations added for understanding</h3><p>The lecture refers to these concepts but does not explain them as a full standalone topic.</p>${l.supplements.map(slug => {const t=bySlug.get(slug);return t?`<a class="foundation-link" href="${topicUrl(slug, l.slug)}">${esc(t.title)} ${icons.chev}</a>`:''}).join('')}</section>` : '';
    const twinNote = twins(l).map(d => `<div class="duplicate-notice"><strong>Same slides:</strong> ${esc(docName(d.file))} repeats this lecture, so these notes cover both.</div>`).join('');
    const duplicate = l.duplicateOf ? `<div class="duplicate-notice"><strong>Shared material:</strong> This PDF substantially repeats <a href="${lectureUrl(l.duplicateOf)}">Circulation 3</a>. The links below deliberately use the same notes, so you only need to study them once.</div>` : '';
    setPage({view: 'library', crumbs: [{label: 'Breakdowns', href: '#/'}, {label: S.short, href: baseUrl}]});
    main.innerHTML = `<h1>${esc(l.name)}</h1><p class="lead">${esc(l.overview)}</p>${duplicate}${twinNote}<section class="lecture-outline"><h2>In this lecture</h2><p class="section-note">${esc(docName(l.file))} · ${l.pages} PDF pages. Page numbers help you follow your slides.</p><div class="lecture-rows">${rows}</div></section>${testCard(l, 'Finished the chapters?')}${extra}`;
  }

  // A lecture test: the questions and the test screen download only when a student opens it.
  function testPage(l, done) {
    const t = testFor(l);
    const token = ++routeToken;
    document.title = 'Lecture test: ' + l.name + ' | DOMiNANCE Breakdowns';
    if (!t) { lecturePage(l); done(); return; }
    const LS = subjectById.get(l.subject) || subjects[0];
    setPage({view: 'test', crumbs: [{label: LS.short, href: subjectUrl(LS)}, {label: l.name, href: lectureUrl(l.slug)}]});
    main.innerHTML = '<div class="lt-wrap"><p class="skeleton-note" role="status">Loading the test…</p></div>';
    Promise.all([loadScript(bundle.testApp), loadScript(bundle.tests[t.slug].file)]).then(() => {
      if (token !== routeToken) return;
      window.DOMLectureTest.mount(main, {test: window.DOM_TESTS[t.slug], lecture: byLecture.get(t.slug), topics,
        chapterUrl: sectionUrl, lectureUrl: lectureUrl(l.slug)});
      done();
    }, () => {
      if (token !== routeToken) return;
      main.innerHTML = `<div class="load-error" role="alert"><h1>Lecture test</h1><p>The test couldn’t be downloaded. Check your connection, then try again.</p><button class="btn btn-primary" type="button" id="retry-load">Try again</button></div>`;
      document.getElementById('retry-load').addEventListener('click', navigate);
      done();
    });
  }
  // Open a chapter: show its outline at once, download the chapter (cached after the first visit), then render.
  function article(t, done) {
    document.title = t.title + ' | DOMiNANCE Breakdowns';
    const token = ++routeToken;
    const ready = () => {
      if (token !== routeToken) return;
      renderArticle(t);
      done();
      const html = chapterHtml(t.slug);
      Promise.all([loadCore(), loadWidgetsFor(html)]).catch(() => {});
      const next = topics[topics.indexOf(t) + 1];
      if (next) idle(() => prefetch(bundle.chapters[next.slug]));
    };
    if (chapterHtml(t.slug) != null && window.DOM_DIAGRAMS) { ready(); return; }
    main.setAttribute('aria-busy', 'true');
    renderArticle(t, true);
    ensureChapter(t).then(ready, () => {
      if (token !== routeToken) return;
      main.removeAttribute('aria-busy');
      main.innerHTML = `<div class="load-error" role="alert"><h1>${esc(t.title)}</h1><p>This breakdown couldn’t be downloaded. Check your connection, then try again.</p><button class="btn btn-primary" type="button" id="retry-load">Try again</button></div>`;
      document.getElementById('retry-load').addEventListener('click', navigate);
    });
  }

  // After the last chapter of a lecture: an invitation to that lecture's test.
  function endTest(t, from) {
    const lecture = [from, ...lectures].find(l => { const tt = l && testFor(l); return tt && bundle.tests[tt.slug].chapters.slice(-1)[0] === t.slug; });
    return lecture ? testCard(lecture, `You’ve finished ${esc(lecture.name)}`) : '';
  }
  // Inside the app, the end of a chapter leads to its past questions, Originals and review.
  const practiseCard = (S, t) => S.app?.topics && inApp ? `<a class="practise-card" href="${appTopic(S, t.slug)}"><span class="seal t-blue">${icons.qbank}</span><span class="txt"><strong>Practise this topic</strong><small>Past questions, DOMiNANCE Originals and review</small></span>${icons.chev}</a>` : '';
  let lastLibrary = '';   // the last library page opened in this visit
  function renderArticle(t, skeleton = false) {
    const sourceLecture = getFrom();
    const S = subjectOf(t), baseUrl = subjectUrl(S), sTopics = subjectTopics(S);
    const idx = sTopics.indexOf(t);
    const relevant = (sourceLecture ? sourceLecture.modules.map(m => m[0]).concat(sourceLecture.supplements || []).filter((v,i,a) => a.indexOf(v)===i) : sTopics.map(t => t.slug)).filter(x => bySlug.has(x));
    const rIdx = relevant.indexOf(t.slug);
    const prev = bySlug.get(relevant[rIdx - 1]) || (!sourceLecture ? sTopics[idx - 1] : null);
    const next = bySlug.get(relevant[rIdx + 1]) || (!sourceLecture ? sTopics[idx + 1] : null);
    const plan = S.plan || [], planIdx = plan.findIndex(c => c.slug === t.slug);
    const chapterNo = planIdx >= 0 ? planIdx + 1 : idx + 1, chapterOf = plan.length || sTopics.length;
    const scope = sourceLecture?.modules.find(m => m[0] === t.slug);
    const parent = sourceLecture ? {href: lectureUrl(sourceLecture.slug), label: sourceLecture.name} : {href: baseUrl, label: 'All ' + S.short + ' topics'};
    const toc = t.sections.map(s => `<a href="#${esc(s.id)}" data-scroll="${esc(s.id)}"${s.depth === 'deep' ? ' class="depth-deep"' : ''}>${esc(s.title)}</a>`).join('');
    const html = skeleton ? '' : chapterHtml(t.slug);
    const minutes = Math.max(3, Math.round(html.replace(/<[^>]+>/g, ' ').split(/\s+/).length / 200));
    const questions = (html.match(/class="mcq-answer"/g) || []).length;
    const meta = [`${t.sections.length} sections`, html ? `about ${minutes} min` : '', questions ? `${questions} questions` : ''].filter(Boolean).join(' · ');
    const groupName = groupInfo(S, t.group).label || t.group;
    // Back goes to the library page the student came from, or else to this chapter's topic page in the app.
    setPage({view: 'reader', crumbs: [{label: sourceLecture ? sourceLecture.name : S.name, href: parent.href}], back: sourceLecture ? parent.href : lastLibrary || appTopic(S, t.slug) || parent.href});
    main.innerHTML =
      `<div class="article-layout"><article class="article-sheet${skeleton ? ' is-skeleton' : ''}"${skeleton ? ' aria-busy="true"' : ''}>` +
      `<p class="article-kicker">${esc(groupName)} · Chapter ${chapterNo} of ${chapterOf}</p><h1>${esc(t.title)}</h1>` +
      (t.depth ? depthSwitch() : '') +
      `<div class="article-summary"><span class="article-meta">${meta}</span>${sourceLecture ? `<span class="article-source">From ${esc(sourceLecture.file)}${scope ? `, slides ${esc(scope[1])}` : ''}</span>` : ''}</div>` +
      `<div class="mobile-sections"><label for="sections-select" class="group-label">Jump to a section</label><select id="sections-select"><option value="">Select section…</option>${t.sections.map(s => `<option value="${esc(s.id)}">${esc(s.title)}</option>`).join('')}</select></div>` +
      `<div class="article-text${S.depthModes ? ' auto-number' : ''}">${window.DOM_DIAGRAMS?.[t.slug] || ''}${skeleton ? '<p class="skeleton-note" role="status">Loading this breakdown…</p><div class="skeleton-lines" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' : html}</div>` +
      `<footer class="article-end">${next ? `<a class="next-card" href="${topicUrl(next.slug, sourceLecture?.slug)}"><span class="next-label">Next breakdown</span><span class="next-title">${esc(next.title)}</span></a>` : `<a class="next-card" href="${baseUrl}"><span class="next-label">You’ve reached the last breakdown</span><span class="next-title">Back to all ${esc(S.short)} topics</span></a>`}` +
      `${practiseCard(S, t)}${endTest(t, sourceLecture)}<div class="end-actions"><button id="mark-read" class="btn">${completed.has(t.slug) ? '✓ Reviewed' : 'Mark as reviewed'}</button>${sourceLecture ? `<a class="btn" href="${lectureUrl(sourceLecture.slug)}">Back to the lecture outline</a>` : ''}</div></footer></article>` +
      `<aside class="toc">${t.depth ? depthSwitch(true) : ''}<h2>In this breakdown</h2>${toc}<div class="nav-bottom">${prev ? `<a href="${topicUrl(prev.slug, sourceLecture?.slug)}">← ${esc(prev.title)}</a>` : ''}${next ? `<a href="${topicUrl(next.slug, sourceLecture?.slug)}">${esc(next.title)} →</a>` : ''}</div></aside></div>`;
    if (skeleton) return;
    setDepth(currentDepth(), {remember: false});
    document.getElementById('mark-read').addEventListener('click', () => {
      if (completed.has(t.slug)) completed.delete(t.slug); else completed.add(t.slug);
      writeStore('dom-completed', JSON.stringify([...completed]));
      document.getElementById('mark-read').textContent = completed.has(t.slug) ? '✓ Reviewed' : 'Mark as reviewed';
    });
    document.querySelectorAll('[data-scroll]').forEach(a => a.addEventListener('click', e => {e.preventDefault();document.getElementById(a.dataset.scroll)?.scrollIntoView({behavior:'smooth'});}));
    document.getElementById('sections-select')?.addEventListener('change', e => document.getElementById(e.target.value)?.scrollIntoView({behavior:'smooth'}));
  }

  // ---------- Learning depth: Core Breakdown or Deep Dive ----------
  // One chapter holds both depths; <html data-depth> decides what shows. The choice is remembered on this
  // device, a link can carry ?depth=deep, and switching keeps the paragraph you were reading in place.
  const currentDepth = () => document.documentElement.getAttribute('data-depth') === 'deep' ? 'deep' : 'core';
  const depthSwitch = (compact = false) => `<div class="depth-switch${compact ? ' depth-switch-compact' : ''}" role="group" aria-label="Learning mode"><button type="button" data-depth-set="core"><strong>${compact ? 'Core' : 'Core Breakdown'}</strong><small>Your lecture, fully explained</small></button><button type="button" data-depth-set="deep"><strong>Deep Dive</strong><small>Lecture + syllabus + beyond</small></button></div>`;
  function keepPlace(change) {
    const text = main.querySelector('.article-text');
    const top = 70;
    let anchor = null, offset = 0;
    if (text) for (const el of text.querySelectorAll('h2, h3, p, li, figure, table, .equation-block')) {
      if (el.closest('.depth-deep, .depth-core')) continue;
      const r = el.getBoundingClientRect();
      if (r.height && r.bottom > top) { anchor = el; offset = r.top; break; }
    }
    change();
    if (anchor) window.scrollTo({top: window.scrollY + anchor.getBoundingClientRect().top - offset, behavior: 'instant'});
  }
  function refreshArticleMeta() {
    const text = main.querySelector('.article-text'), meta = main.querySelector('.article-meta');
    if (!text || !meta || !main.querySelector('.depth-switch')) return;   // only chapters written in two learning modes
    const visible = el => !el.closest(currentDepth() === 'core' ? '.depth-deep' : '.depth-core');
    const words = (text.innerText || text.textContent || '').split(/\s+/).filter(Boolean).length;
    const sections = [...text.querySelectorAll('h2[id]')].filter(visible).length;
    const qs = [...main.querySelectorAll('.check-body details:not(.figure-attribution)')].filter(visible).length;
    meta.textContent = [`${sections} sections`, `about ${Math.max(3, Math.round(words / 200))} min`, qs ? `${qs} questions` : ''].filter(Boolean).join(' · ');
    const select = document.getElementById('sections-select');
    if (select) [...select.options].forEach(o => { if (o.value) { const h = document.getElementById(o.value); o.hidden = o.disabled = !!(h && !visible(h)); } });
  }
  function setDepth(depth, {remember = true} = {}) {
    document.documentElement.setAttribute('data-depth', depth);
    if (remember) writeStore('dom-depth', depth);
    document.querySelectorAll('[data-depth-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.depthSet === depth)));
    refreshArticleMeta();
    window.dispatchEvent(new CustomEvent('dom:depth', {detail: depth}));
  }
  function openExplore(block, open) {
    block.classList.toggle('is-open', open);
    block.querySelector('.explore-toggle')?.setAttribute('aria-expanded', String(open));
  }
  document.documentElement.setAttribute('data-depth', readStore('dom-depth') === 'deep' ? 'deep' : 'core');
  document.addEventListener('click', e => {
    const set = e.target.closest?.('[data-depth-set]');
    if (set) { const d = set.dataset.depthSet; if (d !== currentDepth()) keepPlace(() => setDepth(d)); return; }
    const toggle = e.target.closest?.('.explore-toggle');
    if (toggle) { const block = toggle.closest('.explorable'); openExplore(block, !block.classList.contains('is-open')); refreshArticleMeta(); }
  });

  // ---------- Practice questions ----------
  const practiceCard = () => `<a class="study-card" href="#/practice"><span class="seal t-gold">${icons.qbank}</span><span class="txt"><strong>Lecture tests</strong><small>Exam-style questions on a whole lecture</small></span>${icons.chev}</a>`;
  function practiceHome() {
    document.title = 'Lecture tests | DOMiNANCE Breakdowns';
    const ready = lectures.filter(l => !l.duplicateOf && testFor(l));
    setPage({view: 'library', crumbs: [{label: 'Breakdowns', href: '#/'}]});
    main.innerHTML = `<h1>Lecture tests</h1><p class="lead">Pick a lecture. Mark as you go, or submit at the end like an exam.</p>
    <div class="lecture-rows">${ready.map(l => {const t = testFor(l), best = testBest(t.slug); return `<a class="study-item" href="${testUrl(t.slug)}"><span class="lecture-order">${Number(l.index) || esc(l.index)}</span><span class="txt"><strong>${esc(l.name)}</strong><small>${t.count} questions${best != null ? ' · your best ' + best + '%' : ''}</small></span>${icons.chev}</a>`;}).join('')}</div>`;
  }
  function platformHome() {
    document.title = 'Breakdowns | DOMiNANCE';
    const card = S => { const n = subjectTopics(S).length, total = (S.plan || []).length, seen = subjectTopics(S).filter(t => completed.has(t.slug)).length;
      return `<a class="platform-available book c-${S.tone || 'blue'}" href="${subjectUrl(S)}"><span class="spine">${subjectIcon(S)}</span><span class="txt"><strong>${esc(S.name)}</strong><small>${total ? `${n} of ${total} breakdowns ready` : `${n} breakdowns`}${S.status === 'preview' ? ' · early preview' : ''}${seen ? ` · ${seen} reviewed` : ''}</small></span>${icons.chev}</a>`; };
    setPage({view: 'library'});
    main.innerHTML = `<h1>Breakdowns</h1><p class="lead">Your lectures, explained step by step.</p>${readingHero()}
      <section class="platform-library"><h2>Physiology</h2><div class="platform-grid">${subjects.map(card).join('')}</div><p class="library-note">More systems will be added when their breakdowns are ready.</p></section><h2>Test yourself</h2>${practiceCard()}`;
  }


  function navigate() {
    const path = (location.hash || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
    const section = new URLSearchParams((location.hash || '').split('?')[1] || '').get('section');
    const done = () => {
      markRendered();
      window.dispatchEvent(new CustomEvent('dom:rendered'));
      updateProgress();
      if (section) setTimeout(() => goToSection(section), 0);
    };
    window.scrollTo({top:0, behavior:'instant'});
    const requestedDepth = new URLSearchParams((location.hash || '').split('?')[1] || '').get('depth');
    if (requestedDepth === 'core' || requestedDepth === 'deep') setDepth(requestedDepth);
    const S = path[0] === 'physiology' ? subjectByRoute.get(path[1]) : null;
    if (S && bySlug.has(path[2]) && bySlug.get(path[2]).subject === S.id && path[2] !== 'lecture') { article(bySlug.get(path[2]), done); return; }
    ++routeToken;
    if (path[4] !== 'test') lastLibrary = location.hash || '#/';
    if (path[0] === 'practice') { practiceHome(); done(); return; }
    if (S && path[2] === 'lecture' && path[4] === 'test' && byLecture.has(path[3])) { testPage(byLecture.get(path[3]), done); return; }
    if (S && path[2] === 'lecture' && byLecture.has(path[3])) lecturePage(byLecture.get(path[3]));
    else if (S) subjectHome(S);
    else platformHome();
    done();
  }
  // Deep links: #/physiology/cvs/<slug>?section=<heading-id> opens a chapter at that section.
  function goToSection(id) {
    const target = document.getElementById(id);
    if (!target || !main.contains(target)) return;
    if (currentDepth() === 'core' && target.closest('.depth-deep')) {
      const block = target.closest('.explorable');
      if (block) openExplore(block, true); else setDepth('deep');
    }
    window.dispatchEvent(new CustomEvent('dom:section', {detail: id}));
    target.scrollIntoView({behavior: 'instant', block: 'start'});
    updateProgress();
  }
  // A link to a section of the chapter already open scrolls in place instead of re-rendering it.
  document.addEventListener('click', e => {
    const link = e.target.closest?.('a[href^="#/physiology/"]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const [path, query] = link.getAttribute('href').slice(1).split('?');
    const section = new URLSearchParams(query || '').get('section');
    const current = (location.hash || '').replace(/^#/, '').split('?')[0];
    if (!section || path !== current || !document.getElementById(section)) return;
    e.preventDefault();
    try { history.replaceState(null, '', link.getAttribute('href')); } catch {}
    goToSection(section);
  });
  // Reading progress bar: one update per frame, page height measured only when it can change.
  const bar = document.getElementById('scroll-progress');
  let maxScroll = 0, framePending = false;
  const measure = () => { maxScroll = document.documentElement.scrollHeight - window.innerHeight; };
  const paint = () => { framePending = false; bar.style.transform = `scaleX(${maxScroll > 0 ? Math.min(1, window.scrollY / maxScroll) : 0})`; };
  function updateProgress() { measure(); paint(); }
  const onScroll = () => { if (!framePending) { framePending = true; requestAnimationFrame(paint); } };
  window.addEventListener('hashchange', navigate);
  window.addEventListener('scroll', onScroll, {passive:true});
  window.addEventListener('resize', updateProgress, {passive:true});
  if (window.ResizeObserver) new ResizeObserver(measure).observe(main);
  navigate();
})();

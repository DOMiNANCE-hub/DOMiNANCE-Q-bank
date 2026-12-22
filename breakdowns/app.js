(() => {
  'use strict';
  const topics = window.DOMINANCE_TOPICS || [];
  const bySlug = new Map(topics.map(t => [t.slug, t]));
  const main = document.getElementById('main');
  const {icons, inApp, setPage, appTopic, appBack} = window.DOMShell, Place = window.DOMPlace;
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
    return `<section class="hhero c-${S ? S.tone || 'blue' : 'study'}${going ? ' resume-card' : ''}">${window.DOMArt?.[S ? S.icon : 'study'] || ''}<p class="hl">${going ? 'Continue reading' : 'Start here'}</p><h2>${esc(t.title)}</h2><p class="hs">${esc(s ? s.title : subjectOf(t).name)}</p><div class="ha"><a class="btn" href="${topicUrl(t.slug)}">${going ? 'Resume' : 'Read'} ${icons.arrowR}</a></div></section>`;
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
      loadCore().then(() => window.dispatchEvent(new CustomEvent('dom:tools')), () => {});
      loadWidgetsFor(html).catch(() => {});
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
    const toc = t.sections.map((s, i) => `<a href="#${esc(s.id)}" data-scroll="${esc(s.id)}"${s.depth === 'deep' ? ' class="is-deep"' : ''}>${/^\d+\./.test(s.title) ? '' : i + 1 + '. '}${esc(s.title)}</a>`).join('');
    const html = skeleton ? '' : chapterHtml(t.slug);
    const core = html.replace(/<!--deep-->[\s\S]*?<!--\/deep-->/g, ''), dives = (html.match(/<!--deep-->/g) || []).length;
    const minutes = Math.max(3, Math.round(core.replace(/<[^>]+>/g, ' ').split(/\s+/).length / 200));
    const questions = (core.match(/class="mcq-answer"/g) || []).length;
    const meta = [`${t.sections.length} sections`, html ? `about ${minutes} min` : '', questions ? `${questions} questions` : '', dives ? `${dives} Deep Dives` : ''].filter(Boolean).join(' · ');
    // Back returns to where reading began: the library page, or the exact page of the app that opened the chapter.
    setPage({view: 'reader', title: t.title, sub: `Chapter ${chapterNo} of ${chapterOf} · ${sourceLecture ? sourceLecture.name : S.name.replace(/ Physiology$/, '')}`,
      back: sourceLecture ? parent.href : lastLibrary || (appBack ? '/' + appBack : appTopic(S, t.slug)) || parent.href});
    main.innerHTML =
      `<div class="article-layout"><article class="article-sheet${skeleton ? ' is-skeleton' : ''}" data-slug="${esc(t.slug)}"${skeleton ? ' aria-busy="true"' : ''}>` +
      `<h1>${esc(t.title)}</h1>` +
      `<div class="article-summary"><span class="article-meta">${meta}</span>${sourceLecture ? `<span class="article-source">From ${esc(sourceLecture.file)}${scope ? `, slides ${esc(scope[1])}` : ''}</span>` : ''}</div>` +
      `<div class="article-text${S.depthModes ? ' auto-number' : ''}">${window.DOM_DIAGRAMS?.[t.slug] || ''}${skeleton ? '<p class="skeleton-note" role="status">Loading this breakdown…</p><div class="skeleton-lines" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' : html}</div>` +
      // reader.js fills .chapter-next: the Understanding Check and what to do after it.
      `<footer class="article-end"><div class="chapter-next" data-home="${esc(baseUrl)}"${next ? ` data-next="${esc(topicUrl(next.slug, sourceLecture?.slug))}" data-title="${esc(next.title)}" data-label="Next chapter"` : ` data-title="All ${esc(S.short)} chapters" data-label="You’ve reached the last chapter"`}></div>` +
      `${endTest(t, sourceLecture)}<div class="end-actions"><button id="mark-read" class="btn">${completed.has(t.slug) ? '✓ Reviewed' : 'Mark as reviewed'}</button>${sourceLecture ? `<a class="btn" href="${lectureUrl(sourceLecture.slug)}">Back to the lecture outline</a>` : ''}</div></footer></article>` +
      `<aside class="toc"><h2>In this chapter</h2>${toc}<div class="nav-bottom">${prev ? `<a href="${topicUrl(prev.slug, sourceLecture?.slug)}" data-turn>← ${esc(prev.title)}</a>` : ''}${next ? `<a href="${topicUrl(next.slug, sourceLecture?.slug)}" data-turn>${esc(next.title)} →</a>` : ''}</div></aside></div>`;
    if (skeleton) return;
    startDeep(t.slug);
    document.getElementById('mark-read').addEventListener('click', () => {
      if (completed.has(t.slug)) completed.delete(t.slug); else completed.add(t.slug);
      writeStore('dom-completed', JSON.stringify([...completed]));
      document.getElementById('mark-read').textContent = completed.has(t.slug) ? '✓ Reviewed' : 'Mark as reviewed';
    });
    document.querySelectorAll('[data-scroll]').forEach(a => a.addEventListener('click', e => {e.preventDefault();document.getElementById(a.dataset.scroll)?.scrollIntoView({behavior:'smooth'});}));
  }

  // ---------- Deep Dives ----------
  // Every Deep Dive is on the page, closed or open. <html data-depth> is how they start: core = closed, deep = open.
  // The preference is remembered (dom-depth), and so are the ones a student opens or closes by hand
  // (dom-deep = {chapter: {id: 1 open | 0 closed}}) until the preference changes. A link can carry ?depth=deep.
  const currentDepth = () => document.documentElement.getAttribute('data-depth') === 'deep' ? 'deep' : 'core';
  const byHand = () => { try { const x = JSON.parse(readStore('dom-deep')); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; } catch { return {}; } };
  function openDeep(block, open) {
    block.classList.toggle('is-open', open);
    block.querySelector('.explore-toggle')?.setAttribute('aria-expanded', String(open));
  }
  function startDeep(slug) {
    const mine = byHand()[slug] || {}, open = currentDepth() === 'deep';
    main.querySelectorAll('.explorable').forEach(b => openDeep(b, b.id in mine ? !!mine[b.id] : open));
  }
  function setDepth(depth) {
    document.documentElement.setAttribute('data-depth', depth);
    writeStore('dom-depth', depth); writeStore('dom-deep', '{}');
    document.querySelectorAll('.explorable').forEach(b => openDeep(b, depth === 'deep'));
  }
  // Opens the Deep Dive that holds an element, so that a link or a note can lead into it.
  function reveal(el) { const block = el?.closest?.('.explorable'); if (block && block.querySelector('.deep-body')?.contains(el)) openDeep(block, true); }
  window.DOMDepth = {set: setDepth, reveal};
  document.documentElement.setAttribute('data-depth', readStore('dom-depth') === 'deep' ? 'deep' : 'core');
  document.addEventListener('click', e => {
    const block = e.target.closest?.('.explore-toggle')?.closest('.explorable');
    if (!block) return;
    const open = !block.classList.contains('is-open'), all = byHand(), slug = main.querySelector('.article-sheet')?.dataset.slug;
    openDeep(block, open);
    if (slug) writeStore('dom-deep', JSON.stringify({...all, [slug]: {...all[slug], [block.id]: open ? 1 : 0}}));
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


  // Where to stand once a page is ready: where this step of the history was left, or the section a link names,
  // or, for a chapter opened again, where the student stopped reading.
  function settle(at, section, slug) {
    if (!slug) { Place.jump(at?.y || 0); return; }
    if (at && Place.hold(() => Place.restore(at))) return;
    if (section && Place.hold(() => goToSection(section))) return;
    const saved = Place.saved(slug);
    if (saved && !(saved.pct >= 99) && (saved.pct == null || saved.pct > 1 || saved.b > 2) && Place.hold(() => Place.restore(saved))) {
      if (scrollY > innerHeight) window.DOMNotify?.('Back where you stopped reading.', {action: 'Start from the top', onAction: () => Place.jump(0)});
      return;
    }
    Place.jump(0);
  }
  let shown = '';   // the chapter on screen, with the lecture it was opened from
  function navigate() {
    const [route, query] = (location.hash || '').replace(/^#\/?/, '').split('?');
    const path = route.split('/').filter(Boolean), asked = new URLSearchParams(query || ''), section = asked.get('section');
    const at = Place.arrive();
    let slug = '';
    const done = () => {
      markRendered();
      window.dispatchEvent(new CustomEvent('dom:rendered'));
      settle(at, section, slug);
      Place.open(slug, !!section && !at);
      paint();
    };
    const requestedDepth = asked.get('depth');
    if (requestedDepth === 'core' || requestedDepth === 'deep') setDepth(requestedDepth);
    const S = path[0] === 'physiology' ? subjectByRoute.get(path[1]) : null;
    if (S && bySlug.has(path[2]) && bySlug.get(path[2]).subject === S.id && path[2] !== 'lecture') {
      slug = path[2];
      const key = slug + '|' + (asked.get('from') || '');
      // Moving within the chapter on screen (a link to one of its sections, or Back from one) does not draw it again.
      if (key === shown && main.querySelector('.article-sheet:not(.is-skeleton)')) {
        main.dataset.route = location.hash; if (at || section) settle(at, section, slug); else Place.jump(0); Place.open(slug, !!section && !at); paint();
        return;
      }
      shown = key; Place.jump(0);
      article(bySlug.get(slug), done); return;
    }
    shown = ''; Place.jump(0);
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
    if (!target || !main.contains(target)) return false;
    reveal(target);
    target.scrollIntoView({behavior: 'instant', block: 'start'});
    return true;
  }
  const plainClick = e => !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  document.addEventListener('click', e => {
    if (!plainClick(e)) return;
    const link = e.target.closest?.('a[href]');
    if (!link) return;
    if (link.matches('.top-back') && document.documentElement.dataset.view === 'reader') {
      // Back retraces the steps taken here, then returns to the app's page that opened the chapter, as it was left.
      const from = (() => { try { const u = new URL(document.referrer); return inApp && u.origin === location.origin && !/\/breakdowns\//.test(u.pathname); } catch { return false; } })();
      if (Place.steps() > 0 || (from && history.length > 1)) { e.preventDefault(); history.back(); }
      return;
    }
    if (link.matches('[data-turn]')) { e.preventDefault(); Place.turn(link.getAttribute('href')); return; }
    // The same section link pressed twice: the address does not change, so go there directly.
    if (link.getAttribute('href') === location.hash) { const id = new URLSearchParams(location.hash.split('?')[1] || '').get('section'); if (id && goToSection(id)) e.preventDefault(); }
  });
  window.addEventListener('dom:open-deep', e => openDeep(e.detail, true));
  // Reading progress: one update per frame.
  const bar = document.getElementById('scroll-progress');
  let framePending = false;
  const paint = () => { framePending = false; bar.style.transform = `scaleX(${shown ? Place.progress() : 0})`; };
  const onScroll = () => { if (!framePending) { framePending = true; requestAnimationFrame(paint); } };
  window.addEventListener('hashchange', navigate);
  window.addEventListener('scroll', onScroll, {passive:true});
  window.addEventListener('resize', onScroll, {passive:true});
  navigate();
})();

/* Respiratory Physiology. One app, one hash router and one theme.
   The approved source lives in Breakdowns. See import_chapter.py for the snapshot. */
window.DQStudy = function ({store, esc, go, applyTheme, redraw}) {
  const home = '#/hb2/physiology/respiratory';
  const key = 'dq.study.hb2.resp-mechanics.v1';
  const prefs = store.get('dq.study.preferences', {});
  let deep = prefs?.deep === true, continuous = prefs?.continuous === true;
  let size = [16,18,20,22].includes(prefs?.size) ? prefs.size : 18;
  const state = {done:[], answers:{}, cards:{}, ...store.get(key,{})};
  const save = () => store.set(key,state);
  const savePrefs = () => store.set('dq.study.preferences',{deep,continuous,size});
  const $ = s => document.querySelector(s);
  const icons = {
    back:'M20 12H4m7-7-7 7 7 7', next:'M4 12h16m-7-7 7 7-7 7',
    list:'M8 6h13M8 12h13M8 18h13M3 6h.4M3 12h.4M3 18h.4',
    book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
    cards:'m3 16-1-11 12-2 1 3M7 8h14v13H7zM11 13h6m-6 4h3',
    check:'m5 12 4 4L19 6', quiz:'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3',
    summary:'M3 5h18M3 10h13M3 15h18M3 20h10',
    chart:'M4 20v-5m7 5V9m7 11V4', close:'M6 6l12 12M6 18 18 6',
    chevron:'m9 6 6 6-6 6', more:'M5 12h.1M12 12h.1M19 12h.1'
  };
  const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(name==='more'?4:1.85)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>';
  const lungs = '<svg class="ds-lungs" aria-hidden="true" viewBox="0 0 136 130" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="68" cy="68" r="60" stroke-dasharray="2 5" opacity=".45"/><circle cx="68" cy="68" r="51" opacity=".15"/><path fill="currentColor" fill-opacity=".11" stroke-width="2" d="M59 51V37Q56 19 42 32Q17 56 15 99Q15 111 27 107L53 98Q62 94 61 79L60 63M77 51V36Q79 20 93 32Q119 55 121 99Q121 111 109 107L84 98Q75 95 77 87Q88 77 76 64"/><path stroke="#ffcf60" stroke-width="3" d="M68 11v40L44 72l-8 20M68 51l26 22 7 17M52 65l-7-13m0 19-15 3m11 6 8 6M84 64l8-12m2 21 12 1m-8 8-6 6"/><path d="M63 17h10m-10 7h10m-10 7h10m-10 7h10" stroke-width="2"/></svg>';
  const name = 'How We Breathe';
  const back = (url,label) => '<a class="ds-back" href="'+url+'">'+icon('back')+esc(label)+'</a>';
  const link = (url,ico,title,sub='') => '<a href="'+url+'" class="ds-link"><i>'+icon(ico)+'</i><span><b>'+esc(title)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+icon('chevron')+'</a>';
  const bar = (n,total) => '<div class="ds-meter"><span style="width:'+100*n/total+'%"></span></div>';
  const entry = () => '<a class="ds-promo ds-grid" href="'+home+'"><span class="ds-eyebrow">HB2 · Study</span><strong>Respiratory Physiology</strong><span class="ds-invite">Open study space '+icon('next')+'</span>'+lungs+'</a>';
  const resume = () => state.last ? '<div class="ds-resume">'+link(home+'/read','book','Continue reading · '+name,state.lastTitle)+'</div>' : '';
  const returnLink = () => back(home,'Respiratory Physiology');
  let pending, cycle, material, sections, checks, recap, page, current = 0, index = 0;
  let controller, frame = 0, panel = '', active = false, previousScroll = 0;
  const effect = (target,type,fn) => target.addEventListener(type,fn,{signal:controller.signal,passive:type==='scroll'});
  function script(file) {
    return new Promise((resolve,reject)=>{
      const node = document.createElement('script');
      node.src = './study/'+file+'.js'; node.onload = resolve; node.onerror = reject;
      document.head.append(node);
    });
  }
  // Adapter for the existing self-contained respiratory model.
  window.DOMWidgets = {
    register(id, render) { if (id==='breathing-cycle') cycle=render; },
    helpers: {
      nextId: ()=>'ds-breath',
      keepDescription: el=>el.querySelector('p')?.remove(),
      svgOpen: (w,h,label)=>'<svg class="tw-svg" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(label)+'">'
    }
  };
  function load() {
    return pending ||= Promise.all([window.DQChapter || script('chapter'), cycle || script('resp-widgets')])
      .catch(error=>{pending=null; throw error;});
  }
  // Only the versioned, trusted, locally packaged chapter can supply lesson markup.
  function prepare() {
    material = document.createElement('div');
    material.innerHTML = window.DQChapter;
    if (!deep) material.querySelectorAll('.depth-deep').forEach(e=>e.remove());
    material.querySelectorAll('.explore-toggle,.syllabus-line').forEach(e=>e.remove());
    material.querySelectorAll('.deep-section').forEach(e=>e.replaceWith(...e.childNodes));
    sections = [];
    for (const head of material.querySelectorAll('h2')) {
      if (head.id==='understanding-check') break;
      let html='';
      for (let node=head.nextElementSibling;node && node.tagName!=='H2';node=node.nextElementSibling) html+=node.outerHTML;
      sections.push({id:head.id,title:head.textContent,html});
    }
    checks = [...material.querySelectorAll('.check-body details')].map((el,i)=>{
      const prompt=el.previousElementSibling.cloneNode(true);
      const options=[...prompt.querySelectorAll('.mcq-option')].map(x=>[x.dataset.option,x.textContent]);
      prompt.querySelector('.mcq-options')?.remove(); prompt.querySelector('strong')?.remove();
      return {id:el.dataset.qid || 'short-'+i,question:prompt.textContent.trim(),options,answer:el.dataset.answer,why:el.querySelector('p').innerHTML};
    });
    recap=[...material.querySelectorAll('#lock-it-in ~ * li')].map(li=>{
      const question=li.querySelector('strong').textContent;
      return {question,answer:li.textContent.slice(question.length).trim()};
    });
  }
  const completed = () => sections.filter(s=>state.done.includes(s.id)).length;
  const cardCount = () => cards().filter(([q])=>state.cards[q]).length;
  const countAnswers = () => checks.filter(q=>state.answers[q.id]).length;
  const depth = () => deep?'Deep Dive':'Core Breakdown';
  const currentIndex = () => Math.max(0,sections.findIndex(s=>s.id===state.last));
  function options(field,items,selected) {
    return '<div class="ds-seg">'+items.map(([v,label])=>'<button data-ds="'+field+'" data-value="'+v+'" aria-pressed="'+(v===selected)+'">'+label+'</button>').join('')+'</div>';
  }
  const depthPicker = () => options('depth',[['core','Core Breakdown'],['deep','Deep Dive']],deep?'deep':'core');
  const action = (cmd,label,btn='',value='') => '<button class="'+btn+'" data-ds="'+cmd+'" data-value="'+value+'">'+label+'</button>';
  const reviewLinks = () => '<nav class="ds-links">'+
    link(home+'/check','quiz','Chapter questions',countAnswers()+' of '+checks.length+' reviewed')+
    link(home+'/cards','cards','Flashcards',cardCount()+' of '+cards().length+' recalled')+
    link(home+'/summary','summary','Chapter summary','Lock It In')+
    link(home+'/bank','book','Q Bank','Mechanics of breathing and airways')+'</nav>';
  function hub(topbar) {
    const n=completed();
    return '<div class="wrap ds-home" id="main">'+topbar+back('#/hb2/physiology','HB2 · Physiology')+
      '<div class="ds-feature ds-grid"><span class="ds-eyebrow">HB2 · Study space</span><h1>Respiratory<br>Physiology</h1>'+lungs+'</div>'+
      '<div class="ds-split"><h2>Breakdowns</h2><a href="'+home+'/progress">'+icon('chart')+'My progress</a></div>'+
      '<div class="ds-chapter"><div class="ds-eyebrow">Chapter 01 &nbsp; / &nbsp; Mechanics of breathing</div><h2>'+name+'</h2><p>Pressures and the respiratory pump</p>'+
      depthPicker()+'<div class="ds-split"><small>'+n+' of '+sections.length+' sections complete</small><button data-ds="contents">Contents</button></div>'+bar(n,sections.length)+
      '<a class="ds-primary" href="'+home+'/read">'+(state.last?'Continue reading':'Start reading')+icon('next')+'</a></div>'+
      '<h2>Revise this chapter</h2>'+reviewLinks()+
      '<p class="ds-future">Chapter 02 · In preparation<br><b>Lung Volumes, Capacities and Spirometry</b></p></div>';
  }
  function contents() {
    return sections.map((s,i)=>action('jump','<span>'+(state.done.includes(s.id)?icon('check'):String(i+1).padStart(2,'0'))+'</span>'+esc(s.title),'ds-jump'+(i===current?' ds-current':''),i)).join('');
  }
  const groups = (label,html) => '<h3>'+label+'</h3>'+html;
  function showPanel(type) {
    panel=type;
    const titles = {contents:'Chapter contents',prefs:'Reading options',more:'Chapter 1'};
    const dialog=$('#ds-dialog');
    dialog.innerHTML='<div class="ds-split"><h2>'+titles[type]+'</h2><button aria-label="Close" data-ds="close">'+icon('close')+'</button></div>'+
      (type==='contents'?contents():type==='more'?'<button class="ds-primary" data-ds="contents">Chapter contents</button>'+reviewLinks()+'<p>Respiration.pdf · Slides 2–4, 7–9, 11</p>':
      groups('Learning mode',depthPicker())+groups('Reading layout',options('layout',[['sections','Sections'],['continuous','Continuous']],continuous?'continuous':'sections'))+
      groups('Text size',options('size',[16,18,20,22].map(n=>[n,n+' px']),size))+
      groups('Appearance',options('theme',[['light','Light'],['dark','Dark']],document.documentElement.dataset.theme))+
      action('close','Done','ds-primary'));
    dialog.showModal();
  }
  const label = i => 'Section '+(i+1)+' of '+sections.length;
  function reader() {
    const part = (s,i) => '<section class="ds-part" data-number="'+i+'" id="'+s.id+'">'+
      '<button class="ds-section-btn" data-ds="contents">'+icon('list')+label(i)+'</button><h2>'+esc(s.title)+'</h2>'+s.html+'</section>';
    const atEnd=continuous || current===sections.length-1;
    return '<main id="main" class="ds-reader" style="--ds-size:'+size+'px">'+
      '<div class="ds-line" aria-hidden="true"></div><header class="ds-bar"><a href="'+home+'" aria-label="Back to Respiratory Physiology">'+icon('back')+'</a>'+
      '<button data-ds="contents" class="ds-title">'+(current===0?'Chapter 1':name)+'</button><button data-ds="prefs" aria-label="Reading options">Aa</button><button data-ds="more" aria-label="More options">'+icon('more')+'</button></header>'+
      '<article class="ds-text">'+((current===0 || continuous)?'<header class="ds-banner ds-grid"><div class="ds-eyebrow">Respiratory · Chapter 01</div><h1>'+name+'</h1><p>Pressures and the respiratory pump</p>'+lungs+'</header>':'')+
      (continuous?sections.map(part).join(''):part(sections[current],current))+
      '<footer class="ds-foot">'+action('advance',(atEnd?'Finish chapter':'Next section')+icon('next'),'ds-primary')+
      (atEnd?'':'<small>'+esc(sections[current+1].title)+'</small>')+
      '<div class="ds-split">'+(!continuous&&current?action('jump',icon('back')+' Previous','',current-1):back(home,'Respiratory'))+action('contents',icon('list')+' Sections')+'</div></footer></article></main>';
  }
  function cards() {
    const extra = [
      ['How can pleural pressure be estimated?','Measure the pressure in a small balloon in the oesophagus.'],
      ['Why do basal alveoli receive more air when you’re upright?','Pleural pressure is less negative there. The alveoli start smaller and expand more readily.'],
      ['What happens to venous return during spontaneous inspiration?','It rises as pressure in the chest falls and pressure in the abdomen rises.']
    ];
    return recap.map((r,i)=>i<6?[r.question,r.answer]:extra[i-6]);
  }
  let revealed=false, deck=[], reviewed=0;
  function startDeck() {
    deck=cards().filter(([q])=>!state.cards[q]);
    if (!deck.length) deck=cards();
    reviewed=0;
    revealed=false;
  }
  function flash() {
    if (!deck.length) return '<div class="ds-box"><h2>Review complete</h2><p>'+cardCount()+' of '+cards().length+' cards marked recalled.</p>'+action('restart','Review again','ds-primary')+'</div>';
    const [front,answer]=deck[0];
    return '<div class="ds-box"><span class="ds-eyebrow">Card '+(reviewed+1)+' of '+(reviewed+deck.length)+'</span><h2>'+esc(front)+'</h2>'+
      (revealed?'<p>'+esc(answer)+'</p><div class="ds-pair">'+action('rate','Revise again','','again')+action('rate','Recalled','','known')+'</div>':action('flip','Show answer','ds-primary'))+'</div>';
  }
  const graded = () => checks.filter(q=>q.answer && state.answers[q.id]===q.answer).length;
  function questions() {
    const q=checks[index];
    if (!q) return '<div class="ds-box"><h2>Review complete</h2><p>'+graded()+' of '+checks.filter(c=>c.answer).length+' multiple-choice answers correct. Short answers are for self-review.</p>'+action('retry','Try again','ds-primary')+'</div>';
    const choice=state.answers[q.id];
    const buttons=q.options.map(([value,label])=>'<button data-ds="answer" data-value="'+value+'" '+(choice?'disabled':'')+' class="ds-option '+(choice?(value===q.answer?'ds-right':value===choice?'ds-wrong':''):'')+'">'+esc(label)+'</button>').join('');
    return '<div class="ds-box"><span class="ds-eyebrow">Question '+(index+1)+' of '+checks.length+'</span><h2>'+esc(q.question)+'</h2>'+
      (!revealed&&!choice?action('reveal',q.answer?'Show options':'Reveal answer','ds-primary'):buttons)+
      (choice?'<div class="ds-reason" tabindex="-1"><b>'+(q.answer?(choice===q.answer?'Correct':'You chose '+choice+'. The answer is '+q.answer+'.'):'Explanation')+'</b><p>'+q.why+'</p></div>'+action('next',index===checks.length-1?'View results':'Next question','ds-primary'):'')+
      (index?action('prev','Previous question','ds-prev'):'')+'</div>';
  }
  function secondary() {
    const titles={summary:'Lock It In',progress:'My progress',cards:'Flashcards',bank:'Q Bank',check:'Chapter questions',finish:completed()===sections.length?'Chapter complete':'End of chapter'};
    let body='';
    if (page==='summary') body='<ol class="ds-recap">'+recap.map((r,i)=>'<li><b>'+esc(r.question)+'</b>'+(i<6?' ':'')+esc(r.answer)+'</li>').join('')+'</ol>';
    if (page==='progress') body='<div class="ds-box"><b>'+completed()+' of '+sections.length+' sections complete</b>'+bar(completed(),sections.length)+contents()+'</div><p>Progress is saved in this browser on this device.</p>'+reviewLinks();
    if (page==='bank') body='<p>Practise the wider topic, including airways and lung volumes. Choose a collection to open quiz setup.</p><div class="ds-links">'+
      link('#/hb2/physiology/past/setup/resp-mech','quiz','Past questions')+
      link('#/hb2/physiology/curated/setup/resp-mech','book','DOMiNANCE Originals')+'</div>'+link(home+'/check','check','Just this chapter',checks.length+' questions');
    if (page==='finish') body='<p>'+completed()+' of '+sections.length+' sections complete</p>'+bar(completed(),sections.length)+
      (completed()<sections.length?action('jump','Continue unfinished sections','ds-primary',sections.findIndex(s=>!state.done.includes(s.id))):'')+
      '<h2>What would you like to do next?</h2>'+reviewLinks()+
      '<p class="ds-future">Chapter 02 · In preparation<br><b>Lung Volumes, Capacities and Spirometry</b></p>';
    if (page==='check') body=questions();
    if (page==='cards') body=flash();
    return '<main id="main" class="wrap ds-secondary">'+back(home,'Respiratory Physiology')+'<p class="ds-eyebrow">'+name+' · '+depth()+'</p><h1>'+titles[page]+'</h1>'+body+
      '<div class="ds-split">'+back(home,'Study space')+'<a href="'+home+'/read">Read chapter '+icon('book')+'</a></div></main>';
  }
  function view(request,topbar) {
    prepare();
    const next=['read','summary','cards','check','finish','progress','bank'].includes(request)?request:'hub';
    if (page!==next) {
      if (next==='cards') startDeck();
      if (next==='check') {
        index=Math.max(0,checks.findIndex(q=>!state.answers[q.id]));
        revealed=false;
      }
    }
    page=next;
    current=state.last && sections.some(s=>s.id===state.last) ? currentIndex() : state.last ? sections.length-1 : 0;
    document.title=(page==='hub'?'Respiratory Physiology':name)+' · DOMiNANCE';
    return '<div class="ds" data-page="'+page+'">'+(page==='read'?reader():page==='hub'?hub(topbar):secondary())+
      '<dialog id="ds-dialog" aria-label="Chapter controls"></dialog></div>';
  }
  function mark(i) {
    const id=sections[i].id;
    if (!state.done.includes(id)) state.done.push(id);
  }
  function remember(i,fraction=0) {
    current=i;
    Object.assign(state,{last:sections[i].id,lastTitle:sections[i].title,fraction});
    save();
  }
  function jump(i) {
    if(!sections[i]) return;
    remember(i,0);
    if (page==='read') redraw();
    else go(home+'/read');
  }
  function getPlace() {
    const points=[...document.querySelectorAll('.ds-part')];
    const pos=points.filter(e=>e.getBoundingClientRect().top<=80).pop() || points[0];
    if (!pos) return;
    const i=Number(pos.dataset.number), rect=pos.getBoundingClientRect();
    return {i,fraction:Math.min(1,Math.max(0,(76-rect.top)/rect.height))};
  }
  function track() {
    if(!active || page!=='read') return;
    const place=getPlace(); if(!place) return;
    const {i,fraction}=place;
    if(continuous && i>current) {
      for(let j=current;j<i;j++) mark(j);
    }
    if(state.last!==sections[i].id || state.fraction!==fraction) remember(i,fraction);
    const pixels=window.scrollY;
    const move=pixels-previousScroll;
    const toolbar=$('.ds-bar');
    const title = toolbar.querySelector('.ds-title');
    const caption = current===0 && pixels<150 ? 'Chapter 1' : name;
    if(title.textContent!==caption) title.textContent=caption;
    if(pixels<64||move < -5) toolbar.classList.remove('ds-away');
    else if (move>5 && !$('#ds-dialog').open) toolbar.classList.add('ds-away');
    if(Math.abs(move)>5) previousScroll=pixels;
    const travel=document.documentElement.scrollHeight-innerHeight;
    const part=travel>0?Math.min(1,Math.max(0,pixels/travel)):0;
    $('.ds-line').style.width=(100*(continuous?part:(i+part)/sections.length))+'%';
  }
  function mount() {
    if(controller) controller.abort();
    cancelAnimationFrame(frame);frame=0;
    controller=new AbortController();
    active=true;
    const root=$('.ds'), dialog=$('#ds-dialog');
    effect(root,'click',handle);
    effect(dialog,'close',()=>{panel=''});
    effect(dialog,'click',e=>{if(e.target===dialog && e.clientY<dialog.getBoundingClientRect().top) dialog.close()});
    if(page!=='read') {window.scrollTo(0,0); return;}
    const fig=$('.ds-reader .teaching-widget');
    if(fig) cycle(fig);
    const target=$('.ds-part[data-number="'+current+'"]');
    const ratio=Number(state.fraction)||0;
    const targetY=target.getBoundingClientRect().top+window.scrollY;
    const pos=ratio>0||continuous&&current>0?targetY+ratio*target.offsetHeight-76:0;
    window.scrollTo(0,pos);
    previousScroll=window.scrollY;
    track();
    effect(window,'scroll',()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;track()})});
    effect(window,'pagehide',track);
    effect(root,'focusin',e=>{if(e.target.closest('.ds-bar')) $('.ds-bar').classList.remove('ds-away')});
  }
  function leave() {
    if(active && page==='read')track();
    controller?.abort(); active=false;
    cancelAnimationFrame(frame);frame=0;panel='';page='';
  }
  function handle(e) {
    const btn=e.target.closest('[data-ds]'); if(!btn) return;
    if (btn.disabled) return;
    const cmd=btn.dataset.ds, v=btn.dataset.value;
    if (cmd==='close') return $('#ds-dialog').close();
    if (['prefs','contents','more'].includes(cmd)) return showPanel(cmd);
    if (cmd==='jump') return jump(Number(v));
    if (['depth','layout','size','theme'].includes(cmd)) {
      const reopen=panel==='prefs';
      if(page==='read')track();
      if(cmd==='depth')deep=v==='deep';
      if(cmd==='layout')continuous=v==='continuous';
      if(cmd==='size')size=Number(v);
      if(cmd==='theme'){store.set('dq.theme',v);applyTheme()}
      savePrefs();redraw();
      if(reopen)showPanel('prefs');
      return;
    }
    if (cmd==='advance') {
      mark(continuous?sections.length-1:current);save();
      if(!continuous && current+1<sections.length) return jump(current+1);
      return go(home+'/finish');
    }
    if(cmd==='flip') revealed=true;
    if(cmd==='restart')startDeck();
    if(cmd==='rate'){
      const item=deck.shift();
      state.cards[item[0]]=v==='known';reviewed++;revealed=false;save();
    }
    if(cmd==='reveal') {
      revealed=true;
      if(!checks[index].answer){state.answers[checks[index].id]='seen';save()}
    }
    if(cmd==='answer'){state.answers[checks[index].id]=v;save()}
    if(cmd==='next'||cmd==='prev'){index+=cmd==='next'?1:-1;revealed=false}
    if(cmd==='retry'){state.answers={};save();index=0;revealed=false}
    redraw();
    if(cmd==='answer'||cmd==='reveal') {
      const feedback=$('.ds-reason');
      if(feedback){feedback.focus({preventScroll:true});feedback.scrollIntoView({block:'nearest'})}
    }
  }
  return {load,entry,resume,view,mount,leave,returnLink};
};

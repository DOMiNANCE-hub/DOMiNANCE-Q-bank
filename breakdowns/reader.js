/* DOMiNANCE reader experience: continuous by default; optional focused modes. */
(() => {
'use strict';
const main=document.getElementById('main');
if(!main)return;
const allowed=['continuous','section','presentation'];
const safe=(key,fallback,values)=>{try{const x=localStorage.getItem(key);return values.includes(x)?x:fallback}catch{return fallback}};
let mode=safe('dom-reader-mode','continuous',allowed);
let scale=Number(safe('dom-reader-scale',window.DOMShell.appTextSize(),['90','100','110','120']));   // starts from the app's text size
let space=safe('dom-reader-space','standard',['compact','standard','relaxed']);
let width=safe('dom-reader-width','comfortable',['comfortable','wide']);
let currentSlug='',sections=[],activeSection=0,article=null,rendering=false;
const save=(key,value)=>{try{localStorage.setItem(key,String(value))}catch{}};
function findSlug(){return(location.hash.split('?')[0].split('/')[3]||'')}
function setClasses(){
 document.documentElement.dataset.readerScale=String(scale);
 document.documentElement.dataset.readerWidth=width;
 document.documentElement.dataset.readerSpace=space;
 document.documentElement.dataset.readerMode=mode;
}
function getSections(){
 const root=article.querySelector('.article-text');
 if(!root)return[];
 const children=[...root.children], groups=[];
 let current=null;
 for(const node of children){
   const deepSection=node.classList.contains('deep-section');
   if(node.tagName==='H2'||deepSection){
     const heading=deepSection?node.querySelector('h2'):node;
     current={heading,nodes:[node],name:(heading||node).textContent.trim(),deep:deepSection};
     groups.push(current);
   }else if(current){current.nodes.push(node)}
   else if(node.tagName==='H1'){current=null}   // the chapter's own title is hidden; it is not a card
   else{
     if(!groups.length)groups.push({heading:null,nodes:[],name:'Introduction'});
     groups[0].nodes.push(node)
   }
 }
 // Deep Dive sections are hidden in Core Breakdown, so they are not sections or cards there.
 return document.documentElement.dataset.depth==='core'?groups.filter(g=>!g.deep):groups;
}
function showSection(index){
 if(!sections.length)return;
 activeSection=Math.max(0,Math.min(index,sections.length-1));
 sections.forEach((s,i)=>s.nodes.forEach(n=>{n.hidden=mode!=='continuous'&&i!==activeSection}));
 const tracker=main.querySelector('#reader-position');
 if(tracker)tracker.textContent=`${mode==='presentation'?'Card':'Section'} ${activeSection+1} of ${sections.length}`;
 const previous=main.querySelector('#reader-prev'),next=main.querySelector('#reader-next');
 if(previous)previous.disabled=activeSection===0;
 if(next)next.disabled=activeSection===sections.length-1;
 const picker=main.querySelector('#sections-select');
 if(picker&&sections[activeSection].heading?.id)picker.value=sections[activeSection].heading.id;
 save('dom-last-section-'+currentSlug,activeSection);
}
function selectMode(newMode){
 mode=newMode;save('dom-reader-mode',mode);setClasses();
 panel.querySelectorAll('[data-reader-mode]').forEach(button=>{const chosen=button.dataset.readerMode===mode;button.setAttribute('aria-pressed',String(chosen));});
 const nav=main.querySelector('#reader-section-nav');
 if(article) article.setAttribute('aria-label',mode==='presentation'?'Focused presentation reading':'Chapter reading');
 if(nav)nav.hidden=mode==='continuous';
 if(mode==='continuous'){
   sections.forEach(s=>s.nodes.forEach(n=>{n.hidden=false}));
 }else showSection(activeSection);
}
function go(index){
 showSection(index);
 article.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
 article.querySelector('#reader-position')?.setAttribute('tabindex','-1');
}
// ---------- the Aa panel: a sheet on phones, a small panel under the button on wider screens ----------
const choices=(name,label,list)=>`<div class="rp-row"><span class="rp-label" id="rp-${name}">${label}</span><div class="seg" role="group" aria-labelledby="rp-${name}">${list.map(([v,t])=>`<button type="button" data-reader-${name}="${v}">${t}</button>`).join('')}</div></div>`;
const toggle=document.createElement('button');
toggle.type='button';toggle.className='reader-toggle small-icon';toggle.hidden=true;toggle.textContent='Aa';
toggle.setAttribute('aria-label','Reading options');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','reader-panel');
document.querySelector('.top-actions').prepend(toggle);
const panel=document.createElement('div');
panel.className='reader-panel';panel.id='reader-panel';panel.hidden=true;
panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Reading options');
panel.innerHTML='<div class="rp-row"><label class="rp-label" for="reader-size">Text size</label><div class="rp-size"><span aria-hidden="true">A</span><input type="range" id="reader-size" min="90" max="120" step="10"><span aria-hidden="true">A</span></div></div>'+
 choices('space','Line spacing',[['compact','Compact'],['standard','Standard'],['relaxed','Relaxed']])+
 choices('bg','Background',[['app',window.DOMShell.inApp?'Follow app':'Default'],['paper','Paper'],['sepia','Sepia'],['night','Night']])+
 choices('mode','Show',[['continuous','Whole page'],['section','Sections'],['presentation','Cards']])+
 choices('width','Line width',[['comfortable','Comfortable'],['wide','Wide']]);
document.body.append(panel);
function press(){
 const now={space,bg:window.DOMShell.background()||'app',mode,width};
 for(const key of Object.keys(now))panel.querySelectorAll(`[data-reader-${key}]`).forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('data-reader-'+key)===now[key])));
}
function showPanel(open){
 if(open===!panel.hidden)return;
 panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
 if(open){press();panel.querySelector('#reader-size').focus({preventScroll:true})}
}
toggle.addEventListener('click',()=>showPanel(panel.hidden));
document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!e.target.closest('.reader-panel,.reader-toggle'))showPanel(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.stopPropagation();showPanel(false);toggle.focus({preventScroll:true})}},true);
window.addEventListener('dom:theme',press);
const size=panel.querySelector('#reader-size');size.value=String(scale);
const sizeName=()=>size.setAttribute('aria-valuetext',{90:'Small',100:'Normal',110:'Large',120:'Extra large'}[scale]);
sizeName();
size.addEventListener('input',()=>{scale=Number(size.value);save('dom-reader-scale',scale);setClasses();sizeName()});
panel.addEventListener('click',e=>{
 const b=e.target.closest('.seg button');if(!b)return;
 const d=b.dataset;
 if(d.readerMode)selectMode(d.readerMode);
 else if(d.readerSpace){space=d.readerSpace;save('dom-reader-space',space);setClasses()}
 else if(d.readerWidth){width=d.readerWidth;save('dom-reader-width',width);setClasses()}
 else if(d.readerBg)window.DOMShell.setBackground(d.readerBg);
 press();
});
function mount(){
 if(rendering)return;
 const next=main.querySelector('.article-sheet:not(.is-skeleton)');
 if(!next){article=null;currentSlug='';toggle.hidden=true;showPanel(false);return}
 const slug=findSlug();
 if(next===article&&slug===currentSlug)return;
 rendering=true;
 article=next;currentSlug=slug;
 toggle.hidden=false;
 const nav=document.createElement('nav');nav.id='reader-section-nav';nav.className='reader-section-nav';
 nav.setAttribute('aria-label','Section reading navigation');
 nav.innerHTML='<button type="button" id="reader-prev">← Previous</button><span id="reader-position" aria-live="polite"></span><button type="button" id="reader-next">Next →</button>';
 article.querySelector('.article-text')?.after(nav);
 sections=getSections();
 const saved=Number(safe('dom-last-section-'+slug,'0',Array.from({length:sections.length},(_,i)=>String(i))));
 activeSection=Number.isInteger(saved)?saved:0;
 nav.querySelector('#reader-prev').addEventListener('click',()=>go(activeSection-1));
 nav.querySelector('#reader-next').addEventListener('click',()=>go(activeSection+1));
 article.addEventListener('keydown',event=>{
   if(mode!=='presentation'||event.altKey||event.ctrlKey||event.metaKey||/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(event.target.tagName))return;
   if(event.key==='ArrowRight'||event.key==='PageDown'){event.preventDefault();if(activeSection<sections.length-1)go(activeSection+1)}
   if(event.key==='ArrowLeft'||event.key==='PageUp'){event.preventDefault();if(activeSection>0)go(activeSection-1)}
 });
 // Cards mode on touch screens: swipe left/right to move between cards (not inside interactives or tables).
 let sx=0,sy=0,st=0;
 article.addEventListener('touchstart',e=>{if(mode!=='presentation'||e.touches.length!==1)return;const t=e.touches[0];sx=t.clientX;sy=t.clientY;st=Date.now()},{passive:true});
 article.addEventListener('touchend',e=>{
   if(mode!=='presentation'||!st)return;
   const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;st=0;
   if(e.target.closest('.teaching-widget,table,input,select,button,.view-switch,pre'))return;
   if(Math.abs(dx)>70&&Math.abs(dx)>2*Math.abs(dy)){if(dx<0&&activeSection<sections.length-1)go(activeSection+1);else if(dx>0&&activeSection>0)go(activeSection-1)}
 },{passive:true});
 main.querySelector('#sections-select')?.addEventListener('change',event=>{
   if(mode==='continuous')return;
   const index=sections.findIndex(s=>s.heading?.id===event.target.value);
   if(index>=0)go(index);
 });
 main.querySelectorAll('[data-scroll]').forEach(link=>link.addEventListener('click',()=>{
   if(mode==='continuous')return;
   const index=sections.findIndex(s=>s.heading?.id===link.dataset.scroll);
   if(index>=0)showSection(index);
 },true));
 selectMode(mode);setClasses();
 rendering=false;
}
window.addEventListener('dom:section',event=>{
 if(!article||mode==='continuous')return;
 const target=document.getElementById(event.detail);
 const index=sections.findIndex(s=>s.nodes.some(n=>n===target||n.contains(target)));
 if(index>=0)showSection(index);
});
window.addEventListener('dom:depth',()=>{
 if(!article)return;
 const id=sections[activeSection]?.heading?.id;
 sections=getSections();
 const index=sections.findIndex(s=>s.heading?.id===id);
 activeSection=index>=0?index:Math.min(activeSection,sections.length-1);
 if(mode!=='continuous')showSection(activeSection);
});
setClasses();
const observer=new MutationObserver(()=>{if(!rendering)mount()});
observer.observe(main,{childList:true});
mount();
})();
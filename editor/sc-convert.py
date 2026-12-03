"""Usage: python3 editor/sc-convert.py
Convert ChatGPT's steeplechase_past_questions_v1_with_answers.json + pool matches CSV
into data/steeplechase/past.json for the app. Stations show only when every question has
a checked answer (and, for image stations, a non-disputed pool image that has been processed).
Overrides from Claude's review live in review_past.json (station/question level)."""
# editorial notes (why a part was dropped, photo swaps) are for us, not students
EDITORIAL=__import__('re').compile(r"left out|isn't clear enough|not in the recalled paper|aren't readable|cannot be read",2)
def student_lead(t): return '' if EDITORIAL.search(t) else t
import json, csv, os, re, sys
import pathlib
R=str(pathlib.Path(__file__).resolve().parent.parent)+'/'; U=R+'editor/sc-source/'
d=json.load(open(U+'past_questions_with_answers.json'))
m={r['past_station_id']:r for r in csv.DictReader(open(U+'past_to_pool_image_matches.csv',encoding='utf-8-sig'))}
rev=json.load(open(U+'review_past.json')) if os.path.exists(U+'review_past.json') else {}
imgman=json.load(open(R+'img/sc/manifest.json')) if os.path.exists(R+'img/sc/manifest.json') else {}
SYS={'GI tract':('gi','GI tract','🍔'),'Oral cavity & salivary glands':('oral','Oral cavity & salivary glands','👅'),'Liver/gallbladder/pancreas':('liver','Liver, gallbladder & pancreas','🟤'),
 'Skin':('skin','Skin','✋'),'Muscle':('muscle','Muscle','💪'),'Male reproductive':('male','Male reproductive','♂️'),'Female reproductive':('female','Female reproductive','♀️'),
 'Urinary':('urinary','Urinary system','🫘'),'Respiratory':('resp','Respiratory system','🫁'),'Endocrine':('endo','Endocrine','🧪'),'Lymphoid':('lymph','Lymphoid organs','🛡️'),
 'Blood vessels/CVS':('cvs','Blood vessels & heart','🫀'),'Epithelium':('epi','Epithelium','🧱'),'Connective tissue':('ct','Connective tissue','🧵'),'Cartilage & bone':('bone','Cartilage & bone','🦴'),
 'Nervous tissue':('nerve','Nervous tissue','🧠'),'Special senses':('senses','Special senses','👁️'),'Other':('other','Mixed','🔬')}
SETS={'Obeng Steeplechase .pdf':('set-1','Past Set 1'),'HB2 steeplechase likely by Gyasi 1-1.pdf':('set-2','Past Set 2'),'Micro Steeplechase by OBENG.pdf':('set-3','Past Set 3 (recalled questions)'),'reproductive microsteeple sco.pdf':('set-4','Past Set 4 (male reproductive)')}
def qconv(q, ov):
    a=q['answer']; a=dict(a, **ov.get('answer',{}))
    t=a.get('type'); pts=a.get('key_points') or []
    out={'k':ov.get('k') or re.sub(r'[^\w]','',q.get('letter') or '') .lower() or '', 'text':ov.get('text') or q['text'],'explain':a.get('explanation') or ''}
    if t=='short' or (not pts and a.get('model_answer')):
        out.update(type='short',answer=a.get('model_answer',''),accept=a.get('accepted_answers') or [],marks=a.get('marks_hint') or 1)
    else:
        need=a.get('marks_hint') or len(pts); out.update(type='points',points=pts,need=min(need,len(pts)) if pts else 0,marks=need,answer=a.get('model_answer',''))
    ready=bool(a.get('model_answer') or pts) and bool(not a.get('needs_review') or ov.get('approved'))
    return out, ready
import glob as _g
LIB={}
for f in sorted(_g.glob(R+'data/steeplechase/learn-src/*.json')): LIB.update(json.load(open(f)))
json.dump(LIB,open(R+'data/steeplechase/learn.json','w'),ensure_ascii=False,separators=(',',':'))
LEARN_RULES=[('gastro-?oesophageal|gastroesophageal','gastro-oesophageal-junction'),('anorectal','anorectal-junction'),('oesophag|esophag','oesophagus'),
 ('pylor','stomach-pylorus'),('fundus|fundic|oxyntic|stomach','stomach-fundus'),('duoden','duodenum'),('jejun','jejunum'),(r'\bile|ileum','ileum'),
 ('appendix','appendix'),('colon|large intestin|rectum','colon'),('parotid','parotid'),('submandibular','submandibular'),('sublingual|subligual','sublingual'),
 ('pancrea','pancreas'),('liver','liver'),('gall','gallbladder'),('circumvallate|taste bud|tongue|papilla','tongue'),(r'\blip\b','lip'),('tooth','tooth'),
 ('thick skin','skin-thick'),('thin skin|\\bskin','skin-thin'),('skeletal muscle','skeletal-muscle'),('smooth muscle','smooth-muscle'),('cardiac muscle','cardiac-muscle'),
 ('lymph node','lymph-node'),('seminiferous|testis','testis'),('vas deferens|ductus deferens','vas-deferens'),('seminal vesicle','seminal-vesicle'),('prostat','prostate'),
 ('ovary','ovary'),('vagina','vagina'),('ureter','ureter'),('mammary','mammary'),('parathyroid','parathyroid'),('simple squamous','simple-squamous'),('glans','glans-penis')]
def learn_key(text):
    t=(text or '').lower()
    for pat,key in LEARN_RULES:
        if re.search(pat,t): return key if key in LIB else None
    return None
systems={}; stations=[]; stats={'shown':0,'hidden':0}
for s in d['stations']:
    sid=s['id']; so=rev.get(sid,{}); r=m.get(sid,{})
    sysname=so.get('system') or s.get('system') or 'Other'; sy=SYS.get(sysname,SYS['Other']); systems[sy[0]]={'id':sy[0],'title':sy[1],'emo':sy[2]}
    qs=[]; allready=True
    for i,q in enumerate(s['questions']):
        if so.get('q',{}).get(q['question_id'],{}).get('drop'): continue
        qq,ok=qconv(q, so.get('q',{}).get(q['question_id'],{}))
        if not re.fullmatch(r'[a-z]|[ivx]{1,4}|\d{1,2}',qq['k'] or ''): qq['k']='abcdefghij'[len(qs)]
        qs.append(qq); allready&=ok
    if len({q['k'] for q in qs})<len(qs):
        for j,q in enumerate(qs): q['k']='abcdefghijklmnop'[j]
    key=so.get('image') or (r.get('matched_image_key') if r.get('match_status','').startswith('Confirmed') and 'DISPUTED' not in r.get('final_consensus_identification','') else None)
    img=imgman.get(key) if key else None
    needs_img=s.get('has_image') and r.get('match_status')!='No image recorded'
    hidden=not qs or not allready or (needs_img and not img) or so.get('hide')
    st={'id':sid,'system':sy[0],'set':SETS.get(s['source_file'],('set-x','Other'))[0],'order':len(stations),'title':so.get('title') or ('Station '+str(s.get('original_number') or '').replace('[unclear]','').strip()).strip(),
        'lead':student_lead(so.get('lead') or s.get('station_heading') or ''),'image':img,'pointers':so.get('pointers',[]),'questions':qs}
    ident=r.get('final_consensus_identification','') if 'DISPUTED' not in r.get('final_consensus_identification','') else ''
    idq=[q for q in s.get('questions',[]) if re.match(r'(identify|which part|what part|comment|just comment)',(q.get('question_text') or q.get('text') or '').strip().lower())]
    ida=''
    for q in idq:
        a=q.get('answer') or {}
        ida=(a.get('model_answer') if isinstance(a,dict) else str(a)) or ''
        if ida: ida=re.split(r'[;:(]',ida)[0]; break
    lk=so.get('learn') or learn_key(ida) or learn_key(ident or r.get('prior_specimen') or (s.get('provisional_specimen') or {}).get('identification') or s.get('station_heading') or '')
    if lk: st['learn']=lk
    nm=so.get('name') or (re.split(r'[;(]',ident)[0].strip() if ident else '') or (ida.strip() if ida and not re.match(r'^[A-H]\s*:',ida) else '') or ((s.get('provisional_specimen') or {}).get('identification') or '')
    if not nm and lk: nm=LIB[lk]['title']
    nm=re.sub(r'\s*\((atlas[^)]*|higher magnification)\)','',nm).strip(' .')
    if nm and not re.search(r'DISPUTED|unclear',nm,re.I): st['name']=nm[:1].upper()+nm[1:]
    if hidden: st['hidden']=True; stats['hidden']+=1
    else: stats['shown']+=1
    stations.append(st)
# define terms as their own set
defs=[]
for t in d['define_terms']:
    so=rev.get(t['id'],{}); a=dict(t['answer'],**so.get('answer',{})); ok=bool(a.get('model_answer')) and (not a.get('needs_review') or so.get('approved'))
    sy=SYS.get(t.get('system') or 'Other',SYS['Other']); systems[sy[0]]={'id':sy[0],'title':sy[1],'emo':sy[2]}
    st={'id':t['id'],'system':sy[0],'set':'defs','order':1000+len(defs),'title':'Define: '+t['term'],'image':None,
        'questions':[{'k':'a','text':'Define: '+t['term'],'type':'points','points':a.get('key_points') or [a.get('model_answer')],'need':len(a.get('key_points') or [1]),'marks':len(a.get('key_points') or [1]),'answer':a.get('model_answer'),'explain':a.get('explanation') or ''}]}
    if not ok: st['hidden']=True
    defs.append(st)
out={'note':'Generated by convert.py from ChatGPT phase 1-2 files + Claude review overrides. Hidden stations await checking.',
 'systems':sorted(systems.values(),key=lambda x:x['title']),
 'sets':[{'id':v[0],'title':v[1]} for v in SETS.values()]+[{'id':'defs','title':'Definitions','sub':'All "define" terms from past steeplechases'}],
 'stations':stations+defs}
json.dump(out,open(R+'data/steeplechase/past.json','w'),ensure_ascii=False,separators=(',',':'))
print('learn linked',sum(1 for x in stations if x.get('learn')),'shown with learn',sum(1 for x in stations if x.get('learn') and not x.get('hidden')),'library',len(LIB));print(stats,'defs shown',sum(not x.get('hidden') for x in defs),'/',len(defs))

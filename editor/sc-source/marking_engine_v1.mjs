/** DOMiNANCE Steeplechase — pure JavaScript marking prototype, v1.2.
 * No UI, network, AI calls or deployment. Safe for browser/server import.
 * Use only with the trusted, independently approved question bank.
 * Never trust a student's client to supply approval metadata or authoritative exam results.
 * Run local tests: node steeplechase_marking_engine_v1.mjs --test
 * Pending or ambiguous records are not automatically marked. Preview self-assessment
 * is explicitly non-official and cannot enter formal scores.
 */
export const MARKING_VERSION = '1.2.0-draft';
export const MODES = Object.freeze(['reveal_self_mark', 'type_submit', 'mcq']);
export const CONFIDENCE = Object.freeze(['Again', 'Partly correct', 'Correct', 'Mastered']);

// Keep semantic distinctions: do not erase negation, punctuation inside responses,
// anatomical qualifiers, ordering, plurals or numerical labels. Explicit synonyms
// are authored in each question; never use substring / fuzzy / token-presence scoring.
export function normalizeAnswer(value) {
  if (typeof value !== 'string') return '';
  return value.normalize('NFKC').toLowerCase().trim()
    .replace(/[’‘]/gu, "'").replace(/\s+/gu, ' ').replace(/[.!?]+$/u, '').trim();
}
function assert(condition, message) { if (!condition) throw new TypeError(message); }
function isInt(v) { return Number.isInteger(v) && v >= 0; }
function validateRubric(question) {
  const a=question?.answer, r=a?.rubric;
  assert(typeof question?.question_id==='string' && question.question_id.length>0,'Missing question ID');
  assert(a && r && isInt(a.marks_hint) && a.marks_hint>0 && a.marks_hint===r.max_marks, 'Invalid max marks');
  assert(Array.isArray(r.point_bank) && r.point_bank.length>0,'Missing marking points');
  const ids=new Set(); let possible=0;
  for(const p of r.point_bank) {
    assert(typeof p.point_id==='string' && p.point_id && !ids.has(p.point_id),'Missing or duplicate point ID');
    assert(typeof p.criterion==='string' && p.criterion.trim() && isInt(p.marks) && p.marks>0,'Invalid marking point');
    ids.add(p.point_id); possible+=p.marks;
  }
  assert(possible>=r.max_marks,'Insufficient marks in point bank');
  return [a,r];
}
function stationApproved(station) {
  // Publication metadata must be written by trusted maintainers only.
  return station?.publishable===true && station?.review_status==='Approved' && station?.image_review_status==='Approved';
}
function questionApproved(station,question) {
  return stationApproved(station) && question?.review_status==='Approved' && question?.answer?.needs_review===false
    && question?.answer?.review_reason!==undefined && station.questions?.some(x=>x.question_id===question.question_id && x.review_status==='Approved' && x.answer?.needs_review===false && JSON.stringify(x.answer)===JSON.stringify(question.answer));
}
function mcqApproved(station,mcq) {
  return stationApproved(station) && mcq?.review_status==='Approved' && mcq?.needs_review===false && mcq?.publishable===true
    && mcq?.auto_mark_allowed===true && mcq.station_id===station.id && station.linked_mcq_ids?.includes(mcq.id);
}
function base(id, mode, maximum, context) {
  assert(typeof context?.attemptId==='string' && context.attemptId.trim(),'Missing attempt ID');
  assert(MODES.includes(mode),'Invalid mode');
  return {marking_version:MARKING_VERSION,question_id:id,attempt_id:context.attemptId,mode,max_marks:maximum,
    marks_awarded:null,provenance:null,confidence:null,needs_review:true,score_scope:'unscored',
    revealed_at:context.revealedAt??null,reason:''};
}
function block(result,reason) { return {...result,reason}; }
function scored(result,marks,provenance,context,approved,confidence=null) {
  return {...result,marks_awarded:marks,provenance,confidence,needs_review:!approved,
    score_scope:!approved?'preview_only':(context.revealedAt || context.seenBefore || context.practiceOnly || provenance==='self_assessed')?'practice_only':'unseen_assessment',reason:''};
}

export function gradeTyped(station, question, response, context) {
  const [a,r]=validateRubric(question), result=base(question.question_id,'type_submit',a.marks_hint,context);
  if (!questionApproved(station,question)) return block(result,'Not independently approved.');
  if (context.revealedAt || context.seenBefore) return block(result,'Answer already exposed; use self-mark practice.');
  if (!r.eligible_after_independent_approval || r.strategy!=='atomic_short' || r.max_marks!==1 || r.point_bank.length!==1 || r.point_bank[0].marks!==1 || r.order_required || r.require_correct_specimen_assignment || r.point_bank[0].requires_meaning_review || a.auto_mark_allowed!==true || r.auto_mark_allowed!==true) {
    return block(result,'This response requires meaning-aware self-check or human review.');
  }
  if (typeof response!=='string' || response.length>2000) return block(result,'Missing or invalid response; self-check required.');
  const exact=normalizeAnswer(response);
  // Only the maintainer-reviewed exact aliases in the rubric are authoritative.
  const accepted=new Set((r.point_bank[0].accepted_exact_examples??[]).map(normalizeAnswer).filter(Boolean));
  if (!exact || !accepted.has(exact)) return block(result,'Unmatched answer: compare with model answer; not automatically incorrect.');
  return scored(result,1,'auto_exact',context,true,'Correct');
}

export function gradeSelf(station,question,selection,context) {
  const [a,r]=validateRubric(question), result=base(question.question_id,'reveal_self_mark',a.marks_hint,context);
  const approved=questionApproved(station,question);
  if (!approved && context.preview!==true) return block(result,'Not independently approved.');
  if (!context.revealedAt) return block(result,'Reveal and compare with the model answer first.');
  const allowed=new Map(r.point_bank.map(p=>[p.point_id,p]));
  assert(Array.isArray(selection?.checkedPointIds),'Provide checked point IDs');
  const checked=new Set(selection.checkedPointIds);
  for(const id of checked) assert(allowed.has(id),'Unknown marking point');
  if (selection.contradictionOrUncertainty===true) return block(result,'Resolve contradictory or uncertain points before recording marks.');
  if ((r.order_required||r.strategy==='ordered_sequence') && checked.size && selection.orderConfirmed!==true) return block(result,'Confirm credited steps are in the correct relative order.');
  if ((r.require_correct_specimen_assignment||r.strategy==='paired_comparison'||r.strategy==='label_mapping') && checked.size && selection.assignmentConfirmed!==true) return block(result,'Confirm each feature is assigned to the correct specimen or label.');
  const other=selection.otherPoints??[];
  assert(Array.isArray(other),'otherPoints must be an array');
  if (other.length) {
    assert(r.allow_other_scientifically_valid_points===true && r.self_mark?.allow_manual_other_valid_points===true,'Extra alternative points not allowed');
    assert(selection.otherPointsConfirmed===true,'Confirm alternatives are scientifically valid and distinct');
    assert(other.every(x=>typeof x==='string'&&normalizeAnswer(x).length>0&&x.length<=1000),'Invalid alternative point');
  }
  // An alternative point with an exact known alias is the existing concept, not
  // an additional mark. Never infer semantic equivalence via text matching.
  const known=new Set();
  for(const p of r.point_bank) for(const x of [p.criterion,...(p.accepted_exact_examples??[])]) known.add(normalizeAnswer(x));
  const distinctOther=new Set(other.map(normalizeAnswer).filter(x=>!known.has(x)));
  const subtotal=[...checked].reduce((t,id)=>t+allowed.get(id).marks,0)+distinctOther.size;
  const score=Math.min(r.max_marks,subtotal);
  let confidence=selection.confidence??(score===0?'Again':score===r.max_marks?'Correct':'Partly correct');
  assert(CONFIDENCE.includes(confidence),'Invalid confidence');
  if(score===0) confidence='Again';
  else if(score<r.max_marks) confidence='Partly correct';
  else if(!['Correct','Mastered'].includes(confidence)) confidence='Correct';
  return scored(result,score,'self_assessed',context,approved,confidence);
}

export function gradeMCQ(station,mcq,selectedOption,context) {
  assert(typeof mcq?.id==='string' && mcq.id,'Missing MCQ ID');
  const result=base(mcq.id,'mcq',1,context);
  assert(mcq.options&&mcq.option_feedback&&['A','B','C','D'].every(x=>typeof mcq.options[x]==='string'&&typeof mcq.option_feedback[x]==='string'),'Invalid MCQ options or feedback');
  assert(Object.keys(mcq.options).length===4&&new Set(Object.values(mcq.options)).size===4&&['A','B','C','D'].includes(mcq.correct_answer),'Invalid MCQ structure');
  assert(Object.keys(mcq.option_feedback).length===4&&['A','B','C','D'].every(k=>mcq.options[k].trim()&&mcq.option_feedback[k].trim()),'Empty or extraneous MCQ option or feedback');
  assert(mcq.correct_answer_text===mcq.options[mcq.correct_answer]&&typeof mcq.explanation==='string'&&mcq.explanation.trim(),'MCQ key or explanation inconsistent');
  if(!mcqApproved(station,mcq)) return block(result,'MCQ not independently approved.');
  if(!['A','B','C','D'].includes(selectedOption)) return block(result,'Select one option.');
  const correct=selectedOption===mcq.correct_answer;
  return {...scored(result,correct?1:0,'mcq_auto',context,true,correct?'Correct':'Again'),
    correct_option:mcq.correct_answer,selected_option:selectedOption,
    feedback:{selected:mcq.option_feedback[selectedOption],correct:mcq.explanation,all_options:mcq.option_feedback,takeaway:mcq.teaching_takeaway}};
}

/** A mode switch is allowed; exposed content remains exposed for this attempt. */
export function switchMode(attempt,nextMode) {
  assert(MODES.includes(nextMode),'Unknown mode');
  return {...attempt,mode:nextMode,practiceOnly:!!(attempt.practiceOnly||attempt.revealedAt||attempt.seenBefore)};
}

/** Fixed initial review schedule, intentionally adjustable by the Q Bank team.
 * Date is an ISO UTC timestamp from caller. An Again item is requeued once at
 * session end; caller must cap repeated attempts to prevent endless loops.
 */
export function planReview(result, now, intervalDays={ 'Partly correct':1,'Correct':3,'Mastered':7 }) {
  assert(isInt(result?.marks_awarded)&&isInt(result?.max_marks)&&result.max_marks>0&&result.marks_awarded<=result.max_marks&&['practice_only','unseen_assessment'].includes(result?.score_scope)&&CONFIDENCE.includes(result?.confidence),'Only scored approved attempts can schedule review');
  const t=Date.parse(now); assert(Number.isFinite(t),'Invalid review timestamp');
  if(result.confidence==='Again') return {review_kind:'session_end',due_at:null,priority:0};
  const days=intervalDays[result.confidence];assert(Number.isFinite(days)&&days>0,'Invalid review interval');
  return {review_kind:'scheduled',due_at:new Date(t+days*86400000).toISOString(),priority:result.confidence==='Partly correct'?1:result.confidence==='Correct'?2:3};
}

/** Deduplicate results by question+attempt+mode, never blend score origins.
 * Store only latest validated attempt for a specific key at persistence layer;
 * multiple attempts can count toward review history, not a single-exam total.
 */
export function summarizeScores(results) {
  const seen=new Map(), output={};
  for(const x of results) {
    if(!x||x.marks_awarded===null||x.score_scope==='preview_only'||!['auto_exact','self_assessed','mcq_auto'].includes(x.provenance))continue;
    assert(isInt(x.marks_awarded)&&isInt(x.max_marks)&&x.max_marks>0&&x.marks_awarded<=x.max_marks,'Invalid recorded score');
    assert(['practice_only','unseen_assessment'].includes(x.score_scope)&&typeof x.question_id==='string'&&x.question_id&&typeof x.attempt_id==='string'&&x.attempt_id&&MODES.includes(x.mode),'Invalid score provenance or attempt');
    assert(x.provenance!=='self_assessed'||x.score_scope==='practice_only','Self-assessment cannot be unseen assessment');
    assert(({auto_exact:'type_submit',self_assessed:'reveal_self_mark',mcq_auto:'mcq'})[x.provenance]===x.mode,'Score provenance does not match mode');
    const key=JSON.stringify([x.question_id,x.attempt_id,x.mode]);
    const fingerprint=JSON.stringify([x.marks_awarded,x.max_marks,x.provenance,x.score_scope]);
    if(seen.has(key)){assert(seen.get(key)===fingerprint,'Conflicting duplicate score records');continue;}seen.set(key,fingerprint);
    const group=`${x.provenance}:${x.score_scope}`;
    output[group]??={marks:0,maximum:0,questions:0}; output[group].marks+=x.marks_awarded;output[group].maximum+=x.max_marks;output[group].questions++;
  } return output;
}

// Tests use explicit synthetic approvals only; never alter the actual question bank.
if(typeof process!=='undefined'&&process.argv?.includes('--test')) {
  const {default:assertNode}=await import('node:assert/strict');
  const {readFileSync}=await import('node:fs');
  const d=JSON.parse(readFileSync(new URL('./steeplechase_originals_v1.json',import.meta.url),'utf8'));
  const m=JSON.parse(readFileSync(new URL('./steeplechase_originals_linked_mcqs_v1.json',import.meta.url),'utf8'));
  const all=d.stations.flatMap(st=>st.questions.map(q=>[st,q]));
  let count=0;const test=(name,fn)=>{fn();count++;console.log('PASS',name);};
  const ctx={attemptId:'T001'}, revealed={...ctx,revealedAt:'2026-11-26T07:00:00Z'}, preview={...revealed,preview:true};
  const [origS,origQ]=all.find(([s,q])=>q.answer.rubric.eligible_after_independent_approval===true && !q.answer.rubric.point_bank[0].requires_meaning_review);
  function approve(st,q){const s=structuredClone(st),x=structuredClone(q);s.publishable=true;s.review_status='Approved';s.image_review_status='Approved';x.review_status='Approved';x.answer.needs_review=false;x.answer.auto_mark_allowed=true;x.answer.rubric.auto_mark_allowed=true;s.questions=s.questions.map(z=>z.question_id===x.question_id?x:z);return [s,x];}
  const [s,q]=approve(origS,origQ),alias=q.answer.rubric.point_bank[0].accepted_exact_examples[0];
  test('every real question rubric validates and is unapproved',()=>{for(const [s,q] of all){validateRubric(q);assertNode.equal(questionApproved(s,q),false);}});
  test('every real MCQ has four unique choices and four feedback entries',()=>{for(const mc of m.mcqs){assertNode.deepEqual(Object.keys(mc.options).sort(),['A','B','C','D']);assertNode.deepEqual(Object.keys(mc.option_feedback).sort(),['A','B','C','D']);assertNode.equal(mc.options[mc.correct_answer],mc.correct_answer_text);assertNode.equal(new Set(Object.values(mc.options)).size,4);}});
  test('Unicode, case, spaces and trailing punctuation normalisation',()=>assertNode.equal(normalizeAnswer('  BOWMAN’S   SPACE. '),"bowman's space"));
  test('normalisation preserves negation, numbers and anatomy',()=>assertNode.notEqual(normalizeAnswer('not type II'),normalizeAnswer('type I')));
  test('unapproved typed answer blocked',()=>assertNode.equal(gradeTyped(origS,origQ,alias,ctx).marks_awarded,null));
  test('approved exact alias scores',()=>assertNode.equal(gradeTyped(s,q,alias.toUpperCase()+' .',ctx).marks_awarded,1));
  test('approved alternatives individually score',()=>{for(const a of q.answer.rubric.point_bank[0].accepted_exact_examples)assertNode.equal(gradeTyped(s,q,a,ctx).marks_awarded,1);});
  test('keyword plus contradiction is not accepted',()=>assertNode.equal(gradeTyped(s,q,alias+' but not '+alias,ctx).marks_awarded,null));
  test('unlisted paraphrase is unscored, not wrong',()=>assertNode.equal(gradeTyped(s,q,'Unlisted wording',ctx).marks_awarded,null));
  test('typed already revealed answer blocked',()=>assertNode.equal(gradeTyped(s,q,alias,revealed).marks_awarded,null));
  test('self mark needs reveal',()=>assertNode.equal(gradeSelf(s,q,{checkedPointIds:[]},ctx).marks_awarded,null));
  test('self mark zero is a real zero only in approved practice',()=>{const x=gradeSelf(s,q,{checkedPointIds:[]},revealed);assertNode.equal(x.marks_awarded,0);assertNode.equal(x.score_scope,'practice_only');});
  test('unapproved self mark blocked unless explicit preview',()=>assertNode.equal(gradeSelf(origS,origQ,{checkedPointIds:[]},revealed).marks_awarded,null));
  test('draft preview excluded from scored progress',()=>assertNode.deepEqual(summarizeScores([gradeSelf(origS,origQ,{checkedPointIds:[]},preview)]),{}));
  const [multiS,multiQ]=all.find(([s,q])=>q.answer.rubric.point_bank.length>q.answer.marks_hint && q.answer.rubric.allow_other_scientifically_valid_points && !q.answer.rubric.order_required && !q.answer.rubric.require_correct_specimen_assignment);
  const [ms,mq]=approve(multiS,multiQ),ids=mq.answer.rubric.point_bank.map(p=>p.point_id);
  test('cap score to requested number of points',()=>assertNode.equal(gradeSelf(ms,mq,{checkedPointIds:ids},revealed).marks_awarded,mq.answer.marks_hint));
  test('duplicate point IDs count once',()=>assertNode.equal(gradeSelf(ms,mq,{checkedPointIds:[ids[0],ids[0]]},revealed).marks_awarded,mq.answer.rubric.point_bank[0].marks));
  test('unknown checklist ID rejected',()=>assertNode.throws(()=>gradeSelf(ms,mq,{checkedPointIds:['fake-id']},revealed)));
  test('exact alias of existing concept is not an extra mark',()=>assertNode.equal(gradeSelf(ms,mq,{checkedPointIds:[ids[0]],otherPoints:[mq.answer.rubric.point_bank[0].criterion],otherPointsConfirmed:true},revealed).marks_awarded,1));
  test('contradictory self-check unscored',()=>assertNode.equal(gradeSelf(ms,mq,{checkedPointIds:ids,contradictionOrUncertainty:true},revealed).marks_awarded,null));
  test('complex typed list cannot auto-score',()=>assertNode.equal(gradeTyped(ms,mq,mq.answer.model_answer,ctx).marks_awarded,null));
  const [ps,pq]=approve(...all.find(([s,q])=>q.answer.rubric.require_correct_specimen_assignment));
  test('paired feature assignment requires explicit confirmation',()=>assertNode.equal(gradeSelf(ps,pq,{checkedPointIds:[pq.answer.rubric.point_bank[0].point_id]},revealed).marks_awarded,null));
  const [os,oq]=approve(...all.find(([s,q])=>q.answer.rubric.order_required));
  test('ordered steps require explicit order confirmation',()=>assertNode.equal(gradeSelf(os,oq,{checkedPointIds:[oq.answer.rubric.point_bank[0].point_id]},revealed).marks_awarded,null));
  const realMC=m.mcqs[0], mcStation=d.stations.find(s=>s.id===realMC.station_id), acs={...mcStation,publishable:true,review_status:'Approved',image_review_status:'Approved'}, acm={...realMC,publishable:true,review_status:'Approved',needs_review:false,auto_mark_allowed:true};
  test('unapproved MCQ cannot score',()=>assertNode.equal(gradeMCQ(mcStation,realMC,realMC.correct_answer,ctx).marks_awarded,null));
  test('approved MCQ supplies full option feedback',()=>{const x=gradeMCQ(acs,acm,acm.correct_answer,ctx);assertNode.equal(x.marks_awarded,1);assertNode.equal(Object.keys(x.feedback.all_options).length,4);});
  const wrong=['A','B','C','D'].find(x=>x!==acm.correct_answer);
  test('incorrect MCQ gives zero and selected distractor feedback',()=>{const x=gradeMCQ(acs,acm,wrong,ctx);assertNode.equal(x.marks_awarded,0);assertNode.equal(x.feedback.selected,acm.option_feedback[wrong]);});
  test('revealed MCQ never contributes unseen-assessment score',()=>assertNode.equal(gradeMCQ(acs,acm,acm.correct_answer,revealed).score_scope,'practice_only'));
  test('switch after reveal is practice only',()=>assertNode.equal(switchMode({...revealed,mode:'reveal_self_mark'},'mcq').practiceOnly,true));
  test('weak question repeats at session end',()=>assertNode.equal(planReview(gradeMCQ(acs,acm,wrong,ctx),'2026-11-26T07:00:00Z').review_kind,'session_end'));
  test('correct answer scheduled three days later',()=>assertNode.equal(planReview(gradeMCQ(acs,acm,acm.correct_answer,ctx),'2026-11-26T07:00:00Z').due_at,'2026-11-29T07:00:00.000Z'));
  test('score origin separated; duplicate attempts not counted twice',()=>{const x=gradeTyped(s,q,alias,ctx),y=gradeMCQ(acs,acm,acm.correct_answer,ctx),z=gradeSelf(s,q,{checkedPointIds:[]},revealed);const sum=summarizeScores([x,x,y,z]);assertNode.equal(sum['auto_exact:unseen_assessment'].questions,1);assertNode.equal(sum['mcq_auto:unseen_assessment'].questions,1);assertNode.equal(sum['self_assessed:practice_only'].marks,0);});
  test('inconsistent MCQ answer text rejected',()=>assertNode.throws(()=>gradeMCQ(acs,{...acm,correct_answer_text:'Different answer'},acm.correct_answer,ctx)));
  test('blank distractor feedback rejected',()=>assertNode.throws(()=>gradeMCQ(acs,{...acm,option_feedback:{...acm.option_feedback,[wrong]:'  '}},wrong,ctx)));
  test('invalid schedule score rejected',()=>assertNode.throws(()=>planReview({max_marks:1,confidence:'Correct',score_scope:'practice_only'},'2026-11-26T07:00:00Z')));
  test('over-max or negative recorded score rejected',()=>{const x=gradeTyped(s,q,alias,ctx);for(const invalid of [-1,2])assertNode.throws(()=>summarizeScores([{...x,marks_awarded:invalid}]));});
  test('self-marked score cannot be treated as unseen exam',()=>assertNode.throws(()=>summarizeScores([{...gradeSelf(s,q,{checkedPointIds:[]},revealed),score_scope:'unseen_assessment'}])));
  test('stale or altered question object cannot bypass canonical approval',()=>{const altered=structuredClone(q);altered.answer.rubric.point_bank[0].accepted_exact_examples=['made-up answer'];assertNode.equal(gradeTyped(s,altered,'made-up answer',ctx).marks_awarded,null);});
  test('conflicting duplicate scores are rejected',()=>{const x=gradeTyped(s,q,alias,ctx);assertNode.throws(()=>summarizeScores([x,{...x,marks_awarded:0}]));});
  test('score provenance must correspond to the recorded practice mode',()=>{const x=gradeTyped(s,q,alias,ctx);assertNode.throws(()=>summarizeScores([{...x,mode:'mcq'}]));});
  console.log(`\n${count} tests passed; ${all.length} real question rubrics and ${m.mcqs.length} MCQ structures checked. No real records approved.`);
}

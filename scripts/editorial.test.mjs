import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {ROOT, registry, check, init, privateRoot, loadData, validate, validateWorkspace, transition, propose, route, context, contentHash, locked, index, updateData} from './editorial.mjs';
import {allowed, stage, verify, OUTPUT} from './stage-public-site.mjs';
const empty = () => JSON.parse(fs.readFileSync(path.join(ROOT,'editorial/templates/workspace.json')));
function fixture() {
  const d=empty();
  d.sources.push({id:'SRC-001',kind:'synthetic',locator:'Synthetic case: fallback design',revision:'fixture-v1',checked_at:'2026-12-02',disclosure:'public'});
  d.facts.push({id:'FACT-001',claim:'В учебной системе предусмотрен резервный провайдер.',source_id:'SRC-001',evidence:'Synthetic case explicitly describes a backup provider',status:'verified',scope:'synthetic fixture only'});
  d.items.push({id:'POST-001',title:'Резервный путь',channel:'telegram',thesis:'Когда нужен резервный провайдер',reader_problem:'Как продолжить при отказе',novel_angle:'Границы fallback',audience:'Учебный пример',writer:'writer-session',status:'idea',history:[{from:null,to:'idea',at:'2026-12-02',actor:'chief-editor',reason:'Synthetic acceptance'}],draft:'В учебной системе предусмотрен резервный провайдер. [[fact:FACT-001]]',claims:[{fact_id:'FACT-001',text:'В учебной системе предусмотрен резервный провайдер.'}],dependencies:[],brief:{goal:'Объяснить fallback',format:'Короткий пост',reviewer:'reviewer-session',acceptance:['Утверждения имеют источники'],write_set:['drafts/POST-001.md']},duplicate_check:{checked_ids:[],verdict:'unique',reason:'Only synthetic item in test archive',reviewer:'reviewer-session'}});
  return d;
}
function advance(d,to) {
  for(const s of ['brief','research','draft','review','owner_review','approved','published']) {
    d=transition(d,'POST-001',s,'chief-editor','Synthetic test progression');
    if(s===to)return d;
  }
  throw Error('Unknown target');
}
test('01 integrity, entrypoints, canonical roles and existing pipeline',()=>{
  assert.deepEqual(check(),[]);
  assert.deepEqual(registry.pipeline,['copywriter','humanizer','article-reviewer']);
  assert.equal(Object.keys(registry.roles).length,7);
});
test('02 chief editor routes draft to researcher, editor, independent reviewer',()=>{
  assert.deepEqual(route('draft').map(r=>r.role),['researcher','editor','reviewer']);
  assert.throws(()=>route('publish'));
});
test('03 case extraction records bounded provenance; source cannot disappear',()=>{
  const d=fixture();assert.deepEqual(validate(d).errors,[]);
  d.sources=[];assert.match(validate(d).errors.join('\n'),/unknown source/);
});
test('04 supported draft reaches review, claim marker and matching text required',()=>{
  assert.deepEqual(validate(advance(fixture(),'review')).errors,[]);
  const d=fixture();d.items[0].draft='Wrong text';
  assert.match(validate(d).errors.join('\n'),/claim text absent|missing fact marker/);
});
test('05 unsupported factual statement blocks review, not merely a warning',()=>{
  const d=fixture();d.facts[0].status='hypothesis';
  assert.throws(()=>advance(d,'review'),/unsupported claim/);
  const noSource=fixture();noSource.items[0].claims.push({fact_id:'FACT-MISSING',text:'invented result'});
  assert.match(validate(noSource).errors.join('\n'),/missing fact/);
});
test('06 owner feedback is a proposal; acceptance requires explicit decision',()=>{
  const d=propose(fixture(),'MEM-001','Do not promise uptime','synthetic','SRC-001');
  assert.equal(d.memory[0].status,'proposed');
  assert.equal(context(d).memory.length,0);assert.equal(context(d).proposals.length,1);
  d.memory[0].status='accepted';assert.match(validate(d).errors.join('\n'),/owner decision/);
  d.memory[0].decision_id='DEC-001';d.decisions.push({id:'DEC-001',actor:'owner',at:'2026-12-02',target_id:'MEM-001',decision:'rejected',evidence:'Synthetic rejection'});
  assert.match(validate(d).errors.join('\n'),/matching owner decision/);
  d.decisions[0].decision='accepted';assert.deepEqual(validate(d).errors,[]);
});
test('07 context restored by a new process from persistent private checkpoint',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'editorial-test-'));
  try {
    init(root);const d=fixture();d.sessions.push({id:'SESSION-001',goal:'Resume synthetic draft',updated_at:'2026-12-02T10:00:00Z',next_action:'Run independent review',assignments:{editor:'writer-session',reviewer:'reviewer-session'},write_sets:{editor:['drafts/POST-001.md'],reviewer:['reviews/POST-001.md']},versions:{},completed:['Synthetic evidence assembled'],blockers:[],active_items:['POST-001']});
    fs.writeFileSync(path.join(root,'data.json'),JSON.stringify(d));
    const restored=JSON.parse(execFileSync(process.execPath,['scripts/editorial.mjs','context','--private-root',root],{cwd:ROOT,encoding:'utf8'}));
    assert.equal(restored.next_action,'Run independent review');assert.equal(restored.active_items[0].id,'POST-001');
    assert.match(index(d),/POST-001/);
    init(root);assert.equal(loadData(root).items.length,1); // No overwriting during resume.
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
test('08 invalid transitions, duplicate IDs, duplicate theses and dependency cycles fail',()=>{
  assert.throws(()=>transition(fixture(),'POST-001','approved','chief-editor','Skip'),/Invalid transition/);
  const duplicate=fixture();duplicate.items.push(structuredClone(duplicate.items[0]));assert.match(validate(duplicate).errors.join('\n'),/Duplicate id/);
  const repeat=fixture(), item=structuredClone(repeat.items[0]);item.id='POST-002';repeat.items.push(item);assert.match(validate(repeat).errors.join('\n'),/duplicate thesis/);
  const cycle=fixture();cycle.items[0].dependencies=['POST-001'];assert.match(validate(cycle).errors.join('\n'),/cycle/);
});
test('09 independent review and exact-version owner approval enforced',()=>{
  let d=advance(fixture(),'review');assert.throws(()=>transition(d,'POST-001','owner_review','chief-editor','ready'),/review/);
  d.items[0].review={reviewer:'writer-session',verdict:'accepted',content_hash:contentHash(d.items[0],d),evidence:'Synthetic review'};
  assert.throws(()=>transition(d,'POST-001','owner_review','chief-editor','ready'),/independent review/);
  d.items[0].review.reviewer='reviewer-session';d=transition(d,'POST-001','owner_review','chief-editor','Synthetic independent acceptance');
  assert.throws(()=>transition(d,'POST-001','approved','chief-editor','ready'),/owner_approval|owner approval/);
  d.items[0].owner_approval={actor:'owner',at:'2026-12-02',evidence:'Synthetic owner approval (fixture only)',content_hash:contentHash(d.items[0],d),channel:'telegram'};
  d=transition(d,'POST-001','approved','chief-editor','Synthetic owner approval');
  const changedTitle=structuredClone(d);changedTitle.items[0].title='Unapproved factual promise';assert.match(validate(changedTitle).errors.join('\n'),/stale/);
  d.facts[0].evidence='Changed evidence after approval';assert.match(validate(d).errors.join('\n'),/stale/);
});
test('13 valid unstarted idea and malformed nested structures yield diagnostics',()=>{
  const d=fixture();delete d.items[0].draft;d.items[0].claims=[];assert.deepEqual(validate(d).errors,[]);
  for(const [field,value] of [['claims',[null]],['history',[null]],['thesis',42],['duplicate_check',{checked_ids:{}}],['dependencies',{}]]) {
    const bad=fixture();bad.items[0][field]=value;assert(validate(bad).errors.length>0,field);
  }
});
test('14 restore orders checkpoint instants across timezones and rejects invalid timestamps',()=>{
  const d=fixture();
  const s={id:'SESSION-OLD',goal:'Synthetic',updated_at:'2026-12-02T15:00:00+03:00',next_action:'old',assignments:{},write_sets:{},versions:{},completed:[],blockers:[],active_items:[]};
  d.sessions=[s,{...s,id:'SESSION-NEW',updated_at:'2026-12-02T13:00:00Z',next_action:'new'}];
  assert.equal(context(d).next_action,'new');
  d.sessions[1].updated_at='tomorrow';assert.match(validate(d).errors.join('\n'),/ISO timestamp/);
});
test('15 private models require fields and cannot be marked approved without evidence',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'editorial-models-'));
  try {
    init(root);assert.deepEqual(validateWorkspace(root).errors,[]);
    fs.writeFileSync(path.join(root,'voice.json'),JSON.stringify({status:'approved',entries:[],evidence:[],open_questions:[]}));
    assert.match(validateWorkspace(root).errors.join('\n'),/approved model requires/);
    fs.unlinkSync(path.join(root,'audience.json'));assert.match(validateWorkspace(root).errors.join('\n'),/model file missing/);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('10 published requires separate permission and observed URL; CLI never sends',()=>{
  let d=advance(fixture(),'review');const i=d.items[0], hash=contentHash(i,d);
  i.review={reviewer:'reviewer-session',verdict:'accepted',content_hash:hash,evidence:'Synthetic review'};
  d=transition(d,i.id,'owner_review','chief-editor','reviewed');
  d.items[0].owner_approval={actor:'owner',at:'2026-12-02',evidence:'Synthetic owner approval',content_hash:hash,channel:'telegram'};
  d=transition(d,i.id,'approved','chief-editor','approved');
  assert.throws(()=>transition(d,i.id,'published','chief-editor','observed'),/publication|publish_permission/);
  d.items[0].publish_permission={actor:'owner',at:'2026-12-02',evidence:'Synthetic separate send instruction',content_hash:hash};
  d.items[0].publication_url='https://example.invalid/synthetic-post';
  assert.equal(transition(d,i.id,'published','chief-editor','Synthetic observed publication').items[0].status,'published');
});
test('11 private storage inside repository, symlink escape and concurrent writes prohibited',()=>{
  assert.throws(()=>privateRoot(path.join(ROOT,'editorial-private')),/outside/);
  assert.throws(()=>privateRoot('relative'),/absolute/);
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'editorial-lock-'));
  try {init(root);locked(root,()=>assert.throws(()=>locked(root,()=>{}),/conflict/));assert(!fs.existsSync(path.join(root,'.write-lock')));
    fs.symlinkSync(ROOT,path.join(root,'checkout'));assert.throws(()=>privateRoot(path.join(root,'checkout','secret')),/outside/);
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
test('12 public export excludes instructions/drafts, preserves homepage and detects tampering',()=>{
  for(const p of ['editorial/registry.json','docs/career-profile.md','.kilo/agents/editor.md','site-pages/team-ai-enablement/vc-article-draft.md','assets/data.json','site-pages/private/notes.html'])assert.equal(allowed(p),false,p);
  const count=stage();assert(count>0);assert.equal(verify(),count);
  assert.equal(fs.readFileSync(path.join(OUTPUT,'index.html'),'utf8'),fs.readFileSync(path.join(ROOT,'index.html'),'utf8'));
  const injected=path.join(OUTPUT,'private.html');fs.writeFileSync(injected,'EDITORIAL_PRIVATE_ROOT');
  try {assert.throws(()=>verify(),/file list/);}finally{fs.unlinkSync(injected);}
  assert.equal(verify(),count);
});
test('16 workspace update validates before replacing the snapshot and releases the lock',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'editorial-update-'));
  try {
    init(root);
    updateData(root,()=>fixture());
    const expected=loadData(root);
    assert.throws(()=>updateData(root,data=>({...data,version:0})),/Workspace version/);
    assert.deepEqual(loadData(root),expected);
    updateData(root,data=>transition(data,'POST-001','brief','chief-editor','Synthetic test'));
    assert.equal(loadData(root).items[0].status,'brief');
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
test('17 checkpoint validates metadata and warns when a source cannot be read as a file',()=>{
  const d=fixture();
  const checkpoint={id:'SESSION-PATH',goal:'Synthetic',updated_at:'2026-12-02T10:00:00Z',next_action:'Review',assignments:{editor:'writer'},write_sets:{editor:['drafts/POST-001.md']},versions:{editorial:'0'.repeat(64),'missing.md':'0'.repeat(64)},completed:[],blockers:[],active_items:[]};
  d.sessions=[checkpoint];
  assert.deepEqual(validate(d).errors,[]);
  assert.equal(context(d).warnings.filter(w=>w.startsWith('Source version changed/unavailable')).length,2);
  checkpoint.versions={'../outside.json':'0'.repeat(64),editorial:'not-a-sha256'};
  checkpoint.assignments.editor=false;
  checkpoint.write_sets.editor='drafts/POST-001.md';
  const errors=validate(d).errors.join('\n');
  assert.match(errors,/assignments must map/);
  assert.match(errors,/write_sets.editor: expected array/);
  assert.match(errors,/versions must map/);
});

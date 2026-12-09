#!/usr/bin/env node
// Offline editorial tools. No network calls, credentials, or publishing capability.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {publicRoots, resolvePrivateRoot} from './editorial-roots.mjs';
import {checkAdapters} from './editorial-adapters.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
export const registry = read(path.join(ROOT, 'editorial/registry.json'));
const collections = ['sources', 'facts', 'items', 'series', 'memory', 'decisions', 'sessions'];
const sha = x => crypto.createHash('sha256').update(x).digest('hex');
const canonical = x => x === undefined ? null : x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canonical(x[k])]))
  : Array.isArray(x) ? x.map(canonical) : x;
const stable = x => JSON.stringify(canonical(x));
export function privateRoot(value) {
  return resolvePrivateRoot(value, ROOT);
}
export function loadData(root) { return read(path.join(privateRoot(root), 'data.json')); }
export function validateWorkspace(root, data = loadData(root)) {
  root=privateRoot(root);
  const result=validate(data);
  for(const name of ['voice','positioning','audience','rubrics']) {
    let m;
    try {m=read(path.join(root,`${name}.json`));} catch {result.errors.push(`${name}: model file missing or invalid JSON`);continue;}
    if(!m || !['unconfirmed','approved'].includes(m.status))result.errors.push(`${name}: invalid model status`);
    for(const k of ['entries','evidence','open_questions'])if(!Array.isArray(m?.[k]))result.errors.push(`${name}: missing array ${k}`);
    if(m?.status==='approved' && (!m.entries?.length || !m.evidence?.length))result.errors.push(`${name}: approved model requires entries and approval evidence`);
  }
  return result;
}
function save(root, data) {
  const p = path.join(privateRoot(root), 'data.json');
  const tmp = `${p}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', {mode: 0o600, flag: 'wx'});
  fs.renameSync(tmp, p);
}
export function locked(root, action) {
  const p = path.join(privateRoot(root), '.write-lock');
  try { fs.mkdirSync(p, {mode: 0o700}); }
  catch (e) { if (e.code === 'EEXIST') throw Error('Write conflict: .write-lock exists; do not remove another session lock'); throw e; }
  try { return action(); } finally { fs.rmdirSync(p); }
}
export function updateData(root, transform) {
  return locked(root, () => {
    const next = transform(loadData(root));
    const {errors} = validate(next);
    if (errors.length) throw Error(errors.join('\n'));
    save(root, next);
    return next;
  });
}
export function init(root) {
  root = privateRoot(root);
  fs.mkdirSync(root, {recursive: true, mode: 0o700});
  // Never overwrite an existing workspace. Partial init can be resumed safely.
  for (const [source, target] of [['workspace', 'data'], ['voice', 'voice'], ['positioning', 'positioning'], ['audience', 'audience'], ['rubrics', 'rubrics']]) {
    const p = path.join(root, `${target}.json`);
    if (!fs.existsSync(p)) fs.writeFileSync(p, fs.readFileSync(path.join(ROOT, `editorial/templates/${source}.json`)), {flag: 'wx', mode: 0o600});
  }
}
export function contentHash(item, data) {
  const facts = (item.claims || []).map(c => data.facts.find(f => f.id === c.fact_id)).filter(Boolean);
  const sources = [...new Set(facts.map(f => f.source_id))].sort().map(id => data.sources.find(s => s.id === id));
  return sha(stable({title: item.title, channel: item.channel, draft: item.draft, claims: item.claims, facts, sources}));
}
const nonempty = x => typeof x === 'string' && x.trim().length > 0;
const relativeFile = p => nonempty(p) && !p.includes('\\') && !p.includes('\0')
  && p.split('/').every(part => part && part !== '.' && part !== '..');
const normalize = x => x.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const url = x => typeof x === 'string' && /^https:\/\/[^\s/]+(?:\/[^\s]*)?$/.test(x);
export function validate(data) {
  const errors = [], warnings = [];
  const need = (obj, keys, label) => { for (const k of keys) if (!nonempty(obj?.[k])) errors.push(`${label}: missing string ${k}`); };
  const arr = (v, label, min = 0) => { if (!Array.isArray(v) || v.length < min) {errors.push(`${label}: expected array (min ${min})`); return [];} return v; };
  const obj = (v, label) => { if (!v || typeof v !== 'object' || Array.isArray(v)) {errors.push(`${label}: expected object`);return {};}return v;};
  if (!data || typeof data !== 'object' || data.version !== 1) return {errors: ['Workspace version must equal 1'], warnings};
  const lists = Object.fromEntries(collections.map(k => [k, arr(data[k], k)]));
  const ids = new Set();
  for (const [name, rows] of Object.entries(lists)) for (const row of rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {errors.push(`${name}: invalid record`); continue;}
    need(row, ['id'], name);
    if (!/^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+$/.test(row.id || '')) errors.push(`${name}: invalid id ${row.id}`);
    if (ids.has(row.id)) errors.push(`Duplicate id: ${row.id}`); ids.add(row.id);
  }
  if (errors.length) return {errors, warnings}; // Safe guards before traversing records.
  // Validate nested shapes before semantic traversal; malformed input must produce diagnostics.
  for (const i of lists.items) {
    need(i, ['title','channel','thesis','reader_problem','novel_angle','audience','writer','status'],i.id);
    if (i.draft !== undefined && typeof i.draft !== 'string') errors.push(`${i.id}: draft must be string`);
    for (const c of arr(i.claims,`${i.id}.claims`)) need(obj(c,`${i.id}.claim`),['fact_id','text'],`${i.id}.claim`);
    for (const h of arr(i.history,`${i.id}.history`,1)) {const value=obj(h,`${i.id}.history entry`);need(value,['to','at','actor','reason'],`${i.id}.history entry`);}
    for (const v of arr(i.dependencies,`${i.id}.dependencies`)) if (!nonempty(v)) errors.push(`${i.id}: dependency must be id string`);
    if(i.duplicate_check) for(const id of arr(i.duplicate_check.checked_ids,`${i.id}.duplicate_check.checked_ids`)) if(!nonempty(id)) errors.push(`${i.id}: comparison must be id string`);
    if(i.brief) for(const k of ['acceptance','write_set']) for(const v of arr(i.brief[k],`${i.id}.brief.${k}`,1)) if(!nonempty(v)) errors.push(`${i.id}: ${k} must contain strings`);
  }
  for(const s of lists.series) arr(s.item_ids,`${s.id}.item_ids`);
  for (const s of lists.sessions) {
    for (const [role, executor] of Object.entries(obj(s.assignments, `${s.id}.assignments`))) {
      if (!nonempty(role) || !nonempty(executor)) errors.push(`${s.id}: assignments must map roles to executor strings`);
    }
    for (const [role, writeSet] of Object.entries(obj(s.write_sets, `${s.id}.write_sets`))) {
      const files = arr(writeSet, `${s.id}.write_sets.${role}`);
      if (!nonempty(role) || files.some(file => !relativeFile(file))) errors.push(`${s.id}: write_sets must contain relative file paths`);
    }
    for (const [file, hash] of Object.entries(obj(s.versions, `${s.id}.versions`))) {
      if (!relativeFile(file) || typeof hash !== 'string' || !/^[a-f0-9]{64}$/i.test(hash)) errors.push(`${s.id}: versions must map repository-relative paths to SHA-256`);
    }
    for (const k of ['completed', 'blockers', 'active_items']) arr(s[k], `${s.id}.${k}`);
  }
  if(errors.length)return {errors,warnings};
  const maps = Object.fromEntries(collections.map(k => [k, new Map(lists[k].map(r => [r.id, r]))]));
  for (const s of lists.sources) {
    need(s, ['kind', 'locator', 'revision', 'checked_at', 'disclosure'], s.id);
    if (!['public', 'private', 'unknown'].includes(s.disclosure)) errors.push(`${s.id}: invalid disclosure`);
  }
  for (const f of lists.facts) {
    need(f, ['claim', 'source_id', 'evidence', 'status', 'scope'], f.id);
    if (!maps.sources.has(f.source_id)) errors.push(`${f.id}: unknown source`);
    if (!['verified', 'author_reported', 'hypothesis', 'disputed', 'rejected'].includes(f.status)) errors.push(`${f.id}: invalid fact status`);
  }
  const thesis = new Map(), episodes = new Set();
  for (const i of lists.items) {
    need(i, ['title', 'channel', 'thesis', 'reader_problem', 'novel_angle', 'audience', 'writer', 'status'], i.id);
    if (!['telegram', 'habr', 'vc'].includes(i.channel)) errors.push(`${i.id}: invalid channel`);
    if (!registry.transitions[i.status]) errors.push(`${i.id}: invalid status`);
    const key = `${i.channel}:${normalize(i.thesis || '')}`;
    if (thesis.has(key)) errors.push(`${i.id}: duplicate thesis/channel with ${thesis.get(key)}`); thesis.set(key, i.id);
    for (const other of lists.items.filter(x => x.id < i.id && x.channel !== i.channel))
      if (normalize(other.thesis) === normalize(i.thesis)) warnings.push(`${i.id}: cross-channel duplicate candidate ${other.id}; agent semantic review required`);
    if (i.adaptation_of && (!maps.items.has(i.adaptation_of) || i.adaptation_of === i.id)) errors.push(`${i.id}: invalid adaptation_of`);
    if (i.series_id) {
      if (!maps.series.has(i.series_id) || !Number.isInteger(i.episode) || i.episode < 1) errors.push(`${i.id}: invalid series/episode`);
      const ep = `${i.series_id}:${i.episode}`;
      if (episodes.has(ep)) errors.push(`${i.id}: duplicate series episode`); episodes.add(ep);
    }
    let previous = null;
    for (const h of arr(i.history, `${i.id}.history`, 1)) {
      need(h, ['to', 'at', 'actor', 'reason'], `${i.id}.history`);
      if (h.from !== previous || (previous === null ? h.to !== 'idea' : !registry.transitions[previous]?.includes(h.to))) errors.push(`${i.id}: invalid transition ${h.from} -> ${h.to}`);
      previous = h.to;
    }
    if (previous !== i.status) errors.push(`${i.id}: status/history mismatch`);
    if (i.fact_ids !== undefined) {
      const links = arr(i.fact_ids, `${i.id}.fact_ids`);
      const seen = new Set();
      for (const id of links) {
        if (!nonempty(id)) errors.push(`${i.id}: fact_ids must contain nonempty IDs`);
        else if (!maps.facts.has(id)) errors.push(`${i.id}: unknown idea fact ${id}`);
        if (seen.has(id)) errors.push(`${i.id}: duplicate idea fact ${id}`);
        seen.add(id);
      }
    }
    const claims = arr(i.claims, `${i.id}.claims`);
    const draft = typeof i.draft === 'string' ? i.draft : '';
    const markers = [...draft.matchAll(/\[\[fact:([A-Z0-9-]+)\]\]/g)].map(m => m[1]);
    for (const c of claims) {
      need(c, ['fact_id', 'text'], `${i.id}.claim`);
      if (!maps.facts.has(c.fact_id)) errors.push(`${i.id}: missing fact ${c.fact_id}`);
      if (!draft.includes(c.text || '\u0000')) errors.push(`${i.id}: claim text absent in draft`);
      if (!markers.includes(c.fact_id)) errors.push(`${i.id}: missing fact marker ${c.fact_id}`);
    }
    for (const m of markers) if (!claims.some(c => c.fact_id === m)) errors.push(`${i.id}: unregistered fact marker ${m}`);
    if (i.status !== 'idea' && i.status !== 'archived') {
      const b = obj(i.brief, `${i.id}.brief`);
      need(b, ['goal', 'format', 'reviewer'], `${i.id}.brief`);
      arr(b.acceptance, `${i.id}.brief.acceptance`, 1); arr(b.write_set, `${i.id}.brief.write_set`, 1);
      if (b.reviewer === i.writer) errors.push(`${i.id}: writer cannot be independent reviewer`);
    }
    if (['review', 'owner_review', 'approved', 'published'].includes(i.status)) {
      if (!nonempty(draft)) errors.push(`${i.id}: draft missing`);
      // Factual completeness still requires a semantic read by the independent reviewer.
      for (const c of claims) {
        const f = maps.facts.get(c.fact_id), s = f && maps.sources.get(f.source_id);
        if (!f || !['verified', 'author_reported'].includes(f.status)) errors.push(`${i.id}: unsupported claim ${c.fact_id}`);
        if (s?.disclosure !== 'public') errors.push(`${i.id}: claim not cleared for public disclosure ${c.fact_id}`);
      }
      const dc = obj(i.duplicate_check, `${i.id}.duplicate_check`);
      need(dc, ['verdict', 'reason', 'reviewer'], `${i.id}.duplicate_check`);
      arr(dc.checked_ids, `${i.id}.duplicate_check.checked_ids`);
      if (!['unique', 'adaptation', 'development'].includes(dc.verdict)) errors.push(`${i.id}: duplicate not resolved`);
      for (const id of dc.checked_ids || []) if (!maps.items.has(id) || id === i.id) errors.push(`${i.id}: invalid duplicate comparison ${id}`);
      if (dc.verdict === 'adaptation' && !i.adaptation_of) errors.push(`${i.id}: adaptation has no source item`);
    }
    const hash = contentHash(i, data);
    if (['owner_review', 'approved', 'published'].includes(i.status)) {
      const rv = obj(i.review, `${i.id}.review`);
      need(rv, ['reviewer', 'verdict', 'content_hash', 'evidence'], `${i.id}.review`);
      if (rv.reviewer === i.writer || rv.reviewer !== i.brief?.reviewer || rv.verdict !== 'accepted' || rv.content_hash !== hash) errors.push(`${i.id}: independent review missing/stale`);
    }
    if (['approved', 'published'].includes(i.status)) {
      const a = obj(i.owner_approval, `${i.id}.owner_approval`);
      need(a, ['actor', 'at', 'evidence', 'content_hash', 'channel'], `${i.id}.owner_approval`);
      if (a.actor !== 'owner' || a.content_hash !== hash || a.channel !== i.channel) errors.push(`${i.id}: owner approval missing/stale`);
    }
    if (i.status === 'published') {
      const permission = obj(i.publish_permission, `${i.id}.publish_permission`);
      need(permission, ['actor', 'at', 'evidence', 'content_hash'], `${i.id}.publish_permission`);
      if (permission.actor !== 'owner' || permission.content_hash !== hash || !url(i.publication_url)) errors.push(`${i.id}: publication requires separate owner permission and observed HTTPS URL`);
    }
  }
  // Detect dependency cycles, including adaptation chains.
  const visit = (id, visiting = new Set(), done = new Set()) => {
    if (visiting.has(id)) {errors.push(`Item dependency cycle at ${id}`);return;}
    if (done.has(id)) return;
    visiting.add(id);
    const i = maps.items.get(id);
    for (const dep of [...arr(i.dependencies, `${id}.dependencies`), ...(i.adaptation_of ? [i.adaptation_of] : [])]) {
      if (!maps.items.has(dep)) errors.push(`${id}: unknown dependency ${dep}`); else visit(dep, visiting, done);
    }
    visiting.delete(id); done.add(id);
  };
  for (const i of lists.items) visit(i.id);
  for (const s of lists.series) {need(s, ['question', 'reader_outcome', 'status'], s.id);arr(s.item_ids, `${s.id}.item_ids`);for (const id of s.item_ids || []) if (maps.items.get(id)?.series_id !== s.id) errors.push(`${s.id}: inconsistent item ${id}`);}
  for (const i of lists.items) if (i.series_id && !maps.series.get(i.series_id)?.item_ids?.includes(i.id)) errors.push(`${i.id}: absent in series registry`);
  for (const m of lists.memory) {
    need(m, ['rule', 'scope', 'source_id', 'status'], m.id);
    if (!maps.sources.has(m.source_id)) errors.push(`${m.id}: unknown memory source`);
    if (!['proposed', 'accepted', 'rejected', 'superseded'].includes(m.status)) errors.push(`${m.id}: invalid memory status`);
    if (m.status !== 'proposed') {
      const d = maps.decisions.get(m.decision_id);
      if (!d || d.actor !== 'owner' || d.target_id !== m.id || d.decision !== m.status) errors.push(`${m.id}: memory requires matching owner decision`);
    }
  }
  for (const d of lists.decisions) {need(d, ['actor', 'at', 'target_id', 'decision', 'evidence'], d.id); if (!ids.has(d.target_id)) errors.push(`${d.id}: unknown decision target`);}
  const continued = new Set();
  for (const s of lists.sessions) {
    need(s, ['goal', 'updated_at', 'next_action'], s.id);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(s.updated_at || '') || !Number.isFinite(Date.parse(s.updated_at))) errors.push(`${s.id}: updated_at must be an ISO timestamp with timezone`);
    if (s.previous_id !== undefined) {
      const previous = maps.sessions.get(s.previous_id);
      if (!previous || Date.parse(previous.updated_at) >= Date.parse(s.updated_at)) errors.push(`${s.id}: invalid predecessor checkpoint`);
      if (continued.has(s.previous_id)) errors.push(`${s.id}: predecessor already continued`);
      continued.add(s.previous_id);
    }
    if (s.next_role !== undefined && (!nonempty(s.next_role) || !Object.hasOwn(registry.roles, s.next_role) || !s.previous_id)) {
      errors.push(`${s.id}: invalid handoff role or missing predecessor`);
    }
    for (const id of s.active_items || []) if (!maps.items.has(id)) errors.push(`${s.id}: unknown active item ${id}`);
  }
  return {errors: [...new Set(errors)], warnings: [...new Set(warnings)]};
}
export function transition(data, id, to, actor, reason, at = new Date().toISOString()) {
  const before = validate(data); if (before.errors.length) throw Error(before.errors.join('\n'));
  const next = structuredClone(data), item = next.items.find(i => i.id === id);
  if (!item || !registry.transitions[item.status]?.includes(to)) throw Error(`Invalid transition to ${to}`);
  if (!nonempty(actor) || !nonempty(reason)) throw Error('Actor and reason required');
  item.history.push({from: item.status, to, at, actor, reason}); item.status = to;
  const result = validate(next); if (result.errors.length) throw Error(result.errors.join('\n'));
  return next;
}
export function propose(data, id, rule, scope, source_id) {
  const next = structuredClone(data);
  next.memory.push({id, rule, scope, source_id, status: 'proposed'});
  const v = validate(next); if (v.errors.length) throw Error(v.errors.join('\n'));
  return next;
}
function roleKey(name) {
  return name?.normalize('NFKC').toLowerCase().replace(/ё/g, 'е')
    .replace(/[«»"“”]/g, '').trim().replace(/[.!?]+$/, '').replace(/\s+/g, ' ')
    .replace(/^(?:прими роль|переключись на роль|смени роль на|запусти роль) /, '');
}
export function roleId(name) {
  const id = Object.entries(registry.roles).find(([id, role]) =>
    [id, role.title, ...role.aliases].some(alias => roleKey(alias) === roleKey(name)))?.[0];
  if (!id) throw Error(`Unknown editorial role: ${name || '(missing)'}`);
  return id;
}
export function roleInfo(name) {
  const id = roleId(name);
  const role = registry.roles[id];
  const skills = ids => Object.fromEntries(ids.map(id => [id, registry.skills[id]]));
  return {
    id, ...role,
    required_skill_paths: skills(role.required_skills),
    optional_skill_paths: skills(role.optional_skills),
    available_tools: toolList(id),
  };
}
function toolList(role) {
  const assigned = registry.roles[role]?.tools;
  return Object.fromEntries(Object.entries(registry.tools)
    .filter(([id, tool]) => !assigned || tool.audience === 'project' || assigned.includes(id)));
}
export function appendCheckpoint(data, input, {from, to} = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Checkpoint must be a JSON object');
  if (Object.hasOwn(input, 'previous_id') || Object.hasOwn(input, 'next_role')) throw Error('Set predecessor and next role via --from and --to');
  if (to && !from) throw Error('A handoff requires --from CHECKPOINT');
  const existing = data.sessions.find(session => session.id === input.id);
  const session = {
    ...input,
    updated_at: input.updated_at ?? existing?.updated_at ?? new Date().toISOString(),
    ...(from ? {previous_id: from} : {}),
    ...(to ? {next_role: roleId(to)} : {}),
  };
  if (existing && stable(existing) !== stable(session)) throw Error('Checkpoint ID already exists with different content');
  return existing ? data : {...data, sessions: [...data.sessions, session]};
}
function checkpointInput(root, file) {
  if (!relativeFile(file)) throw Error('Use a checkpoint JSON path relative to the authorized workspace');
  const target = fs.realpathSync.native(path.join(root, file));
  if (!relativeFile(path.relative(root, target))) throw Error('Checkpoint JSON must be inside the authorized workspace');
  return read(target);
}
export function route(task) {
  if (!Object.hasOwn(registry.routing, task)) throw Error(`Unknown task ${task}`);
  return registry.routing[task].map(role => ({role, ...registry.roles[role]}));
}
function versionMatches(file, hash) {
  try {
    const root = fs.realpathSync(ROOT);
    const target = fs.realpathSync(path.join(root, file));
    const relative = path.relative(root, target);
    return relativeFile(relative) && fs.statSync(target).isFile()
      && sha(fs.readFileSync(target)) === hash.toLowerCase();
  } catch (error) {
    if (!error.code) throw error;
    return false;
  }
}
export function context(data, id) {
  const result = validate(data); if (result.errors.length) throw Error(result.errors.join('\n'));
  const sessions = [...data.sessions].sort((a,b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
  const checkpoint = id ? sessions.find(session => session.id === id) : sessions.at(-1) || null;
  if (id && !checkpoint) throw Error(`Unknown checkpoint: ${id}`);
  const warnings = [...result.warnings];
  if (checkpoint) for (const [p, hash] of Object.entries(checkpoint.versions)) {
    if (!versionMatches(p, hash)) warnings.push(`Source version changed/unavailable: ${p}; reread before continuing`);
  }
  return {entrypoints: registry.entrypoints, private_artifacts: ['data.json','voice.json','positioning.json','audience.json','rubrics.json','INDEX.md'], role: registry.roles[checkpoint?.next_role || 'chief-editor'], checkpoint, active_items: checkpoint ? data.items.filter(i => checkpoint.active_items.includes(i.id)) : [], memory: data.memory.filter(m => m.status === 'accepted'), proposals: data.memory.filter(m => m.status === 'proposed'), warnings, next_action: checkpoint?.next_action || 'Confirm task and connect permitted sources; no prior checkpoint'};
}
export function index(data) {
  const v = validate(data); if (v.errors.length) throw Error(v.errors.join('\n'));
  return '# Private editorial index\n\n' + data.items.map(i => `- ${i.id} | ${i.channel} | ${i.status} | ${i.title.replace(/\s+/g,' ')} | data.json#${i.id}`).join('\n') + '\n';
}
export function publicIndex() {
  return '# Редакционный индекс инфраструктуры\n\nГенерируется `node scripts/editorial.mjs public-index`. Рабочий индекс создаётся только приватно.\n\n' + registry.entrypoints.map(p => `- [${p}](../${p})`).join('\n') + '\n\n## Роли\n\n' + Object.values(registry.roles).map(r => `- [${r.canonical}](../${r.canonical})`).join('\n') + '\n\n## Навыки\n\n' + Object.entries(registry.skills).map(([id,p]) => `- [${id}](../${p})`).join('\n') + '\n';
}
export function check() {
  const errors = [], paths = new Set([...registry.entrypoints, ...Object.values(registry.skills)]);
  const aliases = new Map();
  for (const [id, role] of Object.entries(registry.roles)) {
    paths.add(role.canonical);
    for (const alias of [id, role.title, ...role.aliases]) {
      const key = roleKey(alias);
      if (!key || (aliases.has(key) && aliases.get(key) !== id)) errors.push(`${id}: invalid or ambiguous activation ${alias}`);
      aliases.set(key, id);
    }
    if (!/^[a-z][a-z0-9-]+$/.test(id) || !/^\.kilo\/agents\/[a-z][a-z0-9_-]+\.md$/.test(role.kilo)) errors.push(`${id}: invalid role ID or Kilo path`);
    for (const skill of role.skills) if (!Object.hasOwn(registry.skills, skill)) errors.push(`${id}: unknown skill ${skill}`);
    const skills = [...role.required_skills, ...role.optional_skills];
    if (new Set(skills).size !== skills.length || skills.length !== role.skills.length || skills.some(skill => !role.skills.includes(skill))) {
      errors.push(`${id}: required and optional skills must partition the role skills`);
    }
    for (const tool of role.tools) if (!Object.hasOwn(registry.tools, tool)) errors.push(`${id}: unknown tool ${tool}`);
    for (const peer of role.collaborates_with) if (!Object.hasOwn(registry.roles, peer)) errors.push(`${id}: unknown peer ${peer}`);
    if (fs.existsSync(path.join(ROOT, role.canonical))) {
      const text = fs.readFileSync(path.join(ROOT, role.canonical), 'utf8');
      for (const [key, section] of Object.entries({authority: 'Полномочия', inputs_outputs: 'Вход и выход'})) {
        const link = `${role.canonical}#${section.toLowerCase().replaceAll(' ', '-')}`;
        if (role.contract[key] !== link || !text.split('\n').includes('## ' + section)) errors.push(`${id}: missing contract section ${section}`);
      }
    }
  }
  errors.push(...checkAdapters(ROOT, registry.roles));
  for (const [task, roles] of Object.entries(registry.routing)) for (const r of roles) if (!registry.roles[r]) errors.push(`${task}: unknown role ${r}`);
  for (const p of paths) if (!fs.existsSync(path.join(ROOT,p))) errors.push(`Missing: ${p}`);
  if (registry.pipeline.join('>') !== 'copywriter>humanizer>article-reviewer') errors.push('Existing pipeline changed');
  for (const [id,p] of Object.entries(registry.skills)) {
    if (!fs.existsSync(path.join(ROOT,p))) continue;
    const text = fs.readFileSync(path.join(ROOT,p),'utf8');
    if (!text.startsWith(`---\nname: ${id}\n`) || !/^description: .+$/m.test(text)) errors.push(`${id}: invalid skill frontmatter`);
    // Managed skill descriptions use JSON strings, a valid YAML subset; avoid colon-space ambiguity.
    const header=text.split('\n---\n')[0];
    try {const description=JSON.parse(header.match(/^description: (.+)$/m)?.[1] || 'null');if(!nonempty(description))throw Error();}
    catch {errors.push(`${id}: description must be a quoted JSON/YAML string`);}
    if (!['copywriter','humanizer','article-reviewer'].includes(id)) for (const section of ['Назначение','Условия активации','Входные данные','Алгоритм','Выходные артефакты','Ограничения','Критерии качества']) if (!text.includes(`## ${section}`)) errors.push(`${id}: missing ${section}`);
  }
  // Check relative Markdown links in this harness, including role pointers.
  const docs = [...paths, 'editorial/INDEX.md', 'editorial/policy.md', 'editorial/acceptance.md', 'editorial/data-contract.md', 'editorial/site-release.md', 'editorial/operations.md', ...Object.values(registry.adapters)];
  for (const p of new Set(docs)) {
    if (!fs.existsSync(path.join(ROOT,p))) {errors.push(`Missing: ${p}`);continue;}
    const text = fs.readFileSync(path.join(ROOT,p),'utf8');
    for (const m of text.matchAll(/\]\(([^\s)]+)\)/g)) {
      const ref = m[1].split('#')[0]; if (!ref || /^[a-z]+:/i.test(ref)) continue;
      if (!fs.existsSync(path.resolve(ROOT,path.dirname(p),ref))) errors.push(`${p}: broken link ${ref}`);
    }
  }
  const sourceMap = read(path.join(ROOT,'editorial/sources.json'));
  const sourceIds = new Set();
  for (const s of sourceMap.sources) {
    if (sourceIds.has(s.id)) errors.push(`Duplicate source-map id ${s.id}`);sourceIds.add(s.id);
    if (!fs.existsSync(path.join(ROOT,s.path))) errors.push(`Missing source-map path ${s.path}`);
  }
  const empty = read(path.join(ROOT,'editorial/templates/workspace.json'));
  if (validate(empty).errors.length || collections.some(k => empty[k].length)) errors.push('Public workspace template must be empty');
  for (const name of ['voice','audience','positioning','rubrics']) {
    const t = read(path.join(ROOT,`editorial/templates/${name}.json`));
    if (t.status !== 'unconfirmed' || t.entries.length || t.evidence.length || t.open_questions.length) errors.push(`Public ${name} template must be empty`);
  }
  if (fs.readFileSync(path.join(ROOT,'editorial/INDEX.md'),'utf8') !== publicIndex()) errors.push('Stale public index');
  return errors;
}
async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  const option = key => { const n=args.indexOf(`--${key}`);return n<0?undefined:args[n+1]; };
  const print = data => console.log(JSON.stringify(data, null, 2));
  if (!cmd || cmd === 'help') {print(registry.tools);return;}
  if (cmd === 'check') {const e=check();if(e.length)throw Error(e.join('\n'));console.log('PASS harness integrity, role/skill links, adapters, templates, index');return;}
  if (cmd === 'diagnose') {
    const errors = check();
    print({root: ROOT, node: process.version, registered_public_roots: publicRoots(ROOT).length, roles: Object.keys(registry.roles), adapters: registry.adapters, errors});
    if (errors.length) process.exitCode = 1;
    return;
  }
  if (cmd === 'public-index') {fs.writeFileSync(path.join(ROOT,'editorial/INDEX.md'),publicIndex());return;}
  if (cmd === 'roles') {
    print(Object.entries(registry.roles).map(([id, {title, aliases, canonical}]) => ({id, title, aliases, canonical, activation: `Прими роль ${aliases[0]}`})));
    return;
  }
  if (cmd === 'skills') {print(registry.skills);return;}
  if (cmd === 'role') {
    const role = roleInfo(args.join(' '));
    print({...role, instructions: fs.readFileSync(path.join(ROOT, role.canonical), 'utf8')});
    return;
  }
  if (cmd === 'tools') {print(toolList(args[0] ? roleId(args.join(' ')) : undefined));return;}
  if (cmd === 'route') {print(route(args[0]));return;}
  if (cmd === 'adapters-check' || cmd === 'adapters-sync') {
    const errors = checkAdapters(ROOT, registry.roles, cmd === 'adapters-sync');
    if (errors.length) throw Error(errors.join('\n'));
    console.log('PASS platform registrations match editorial/registry.json');
    return;
  }
  if (!Object.hasOwn(registry.tools, cmd)) throw Error(`Unknown command: ${cmd}. Run help.`);
  const root = privateRoot(option('private-root') || process.env.EDITORIAL_PRIVATE_ROOT);
  if (cmd === 'init') {init(root);console.log('Empty private workspace ready');return;}
  if (cmd === 'lock') {fs.mkdirSync(path.join(root,'.write-lock'),{mode:0o700});console.log('Lock acquired; unlock after manual edit');return;}
  if (cmd === 'unlock') {fs.rmdirSync(path.join(root,'.write-lock'));return;}
  if (cmd === 'checkpoint' || cmd === 'handoff') {
    const from = option('from'), to = option('to');
    if (cmd === 'handoff' && (!from || !to)) throw Error('Use handoff FILE --from CHECKPOINT --to ROLE');
    if (cmd === 'checkpoint' && to) throw Error('Use handoff to assign a next role');
    const input = checkpointInput(root, args[0]);
    updateData(root, data => appendCheckpoint(data, input, {from, to}));
    print({saved: input.id, next_role: to ? roleId(to) : null});
    return;
  }
  if (cmd === 'transition' || cmd === 'memory-propose') {
    updateData(root, data => cmd === 'transition'
      ? transition(data,args[0],args[1],option('actor'),option('reason'))
      : propose(data,args[0],option('rule'),option('scope'),option('source')));
    console.log('Saved private state');return;
  }
  if (cmd === 'validate') {const v=validateWorkspace(root);console.log(JSON.stringify(v,null,2));if(v.errors.length)process.exitCode=1;return;}
  const data = loadData(root);
  if (cmd === 'hash') {const i=data.items.find(i=>i.id===args[0]);if(!i)throw Error('Unknown publication');console.log(contentHash(i,data));return;}
  if (cmd === 'context') {const v=validateWorkspace(root,data);if(v.errors.length)throw Error(v.errors.join('\n'));console.log(JSON.stringify(context(data, option('session')),null,2));return;}
  if (cmd === 'index') {locked(root,()=>fs.writeFileSync(path.join(root,'INDEX.md'),index(loadData(root)),{mode:0o600}));console.log('Private index refreshed');return;}
  throw Error(`Command has no implementation: ${cmd}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e=>{console.error(e.message);process.exitCode=1;});

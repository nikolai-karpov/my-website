#!/usr/bin/env node
// Build a static artifact from tracked public files, never from a recursive checkout copy.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ROOT} from './editorial.mjs';
export const OUTPUT = path.join(ROOT, 'dist/site');
const roots = new Set(['assets','images','site-pages','webinars','curs','alt','downloads','landing','pir-s','resume','cases']);
const extensions = new Set(['.html','.css','.js','.mjs','.json','.png','.jpg','.jpeg','.gif','.webp','.avif','.svg','.ico','.woff','.woff2','.ttf','.otf','.mp3','.wav','.mp4','.webm','.pdf','.zip','.txt','.xml','.webmanifest']);
const forbiddenParts = /^(?:editorial|editorial-private|\.editorial-private|drafts?|private|runtime|node_modules|\.git|\.agents|\.kilo|\.hermes|\.sourcecraft|scripts|docs|vc|plans)$/i;
export function allowed(p) {
  const parts=p.split('/'), base=parts.at(-1);
  if (p === '.nojekyll') return true;
  if (parts.some(x=>x.startsWith('.') || forbiddenParts.test(x))) return false;
  if (/(?:^|[-_.])(?:draft|internal|private|checkpoint)(?:[-_.]|$)/i.test(base)) return false;
  if (['package.json','package-lock.json','data.json','voice.json','positioning.json','audience.json','rubrics.json'].includes(base)) return false;
  if (parts.length === 1) return path.extname(p) === '.html' || ['robots.txt','sitemap.xml'].includes(p);
  return roots.has(parts[0]) && extensions.has(path.extname(p).toLowerCase());
}
export function selected() {
  return execFileSync('git',['ls-files','-z'],{cwd:ROOT,encoding:'utf8'}).split('\0').filter(p=>p && allowed(p)).sort();
}
const hash = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
function safeFile(root,p) {
  let current=root;
  for (const part of p.split('/')) {
    current=path.join(current,part);
    if(fs.lstatSync(current).isSymbolicLink())throw Error(`Symlink prohibited: ${p}`);
  }
  if(!fs.statSync(current).isFile())throw Error(`Not regular file: ${p}`);
  if(['.html','.js','.mjs','.json','.txt','.xml','.svg'].includes(path.extname(p))) {
    const text=fs.readFileSync(current,'utf8');
    if (/EDITORIAL_PRIVATE_ROOT|\[\[fact:|"owner_approval"\s*:|"publish_permission"\s*:|"write_sets"\s*:/.test(text)) throw Error(`Editorial runtime content in artifact: ${p}`);
  }
  return current;
}
function walk(root,p='') {
  const out=[];
  for(const name of fs.readdirSync(path.join(root,p))) {
    const child=p?`${p}/${name}`:name, stat=fs.lstatSync(path.join(root,child));
    if(stat.isSymbolicLink())throw Error(`Symlink prohibited: ${child}`);
    if(stat.isDirectory())out.push(...walk(root,child));else out.push(child);
  }
  return out.sort();
}
export function verify(output=OUTPUT, files=selected()) {
  const actual=walk(output);
  if(JSON.stringify(actual)!==JSON.stringify(files))throw Error('Artifact file list differs from allowed tracked source files');
  for(const p of files) {
    if(!allowed(p))throw Error(`Forbidden artifact path: ${p}`);
    const src=safeFile(ROOT,p), dst=safeFile(output,p);
    if(hash(src)!==hash(dst))throw Error(`Artifact hash mismatch: ${p}`);
  }
  if(!fs.existsSync(path.join(output,'index.html')))throw Error('No homepage in artifact');
  const missing=removedReferences(output,files);
  if(missing.length)throw Error(`Export removed existing public references:\n${missing.join('\n')}`);
  return files.length;
}
export function removedReferences(output,files) {
  const tracked=new Set(execFileSync('git',['ls-files','-z'],{cwd:ROOT,encoding:'utf8'}).split('\0'));
  const problems=[];
  for(const p of files.filter(p=>p.endsWith('.html') || p.endsWith('.css'))) {
    const text=fs.readFileSync(path.join(ROOT,p),'utf8');
    const refs=[...text.matchAll(/(?:href|src)\s*=\s*["']([^"']+)["']|url\(\s*["']?([^\s)"']+)/g)].map(m=>m[1]||m[2]);
    for(let ref of refs) {
      if(/^(?:[a-z]+:|\/\/|#)/i.test(ref))continue;
      try {ref=decodeURIComponent(ref.split(/[?#]/)[0]);}catch{continue;}
      if(!ref)continue;
      const target=path.posix.normalize(ref.startsWith('/')?ref.slice(1):path.posix.join(path.posix.dirname(p),ref));
      // Private/source formats are intentionally unavailable. Catch regressions to real public resources.
      if(tracked.has(target) && allowed(target) && !fs.existsSync(path.join(output,target)))problems.push(`${p} -> ${target}`);
      if(tracked.has(target) && !allowed(target) && ['.html','.css','.js','.png','.jpg','.svg','.woff2'].includes(path.extname(target)))problems.push(`${p} -> ${target} (filtered public resource)`);
    }
  }
  return [...new Set(problems)];
}
export function stage() {
  // Only this fixed generated directory can be removed, never a caller-provided path.
  const dist=path.dirname(OUTPUT);
  if(fs.existsSync(dist) && fs.lstatSync(dist).isSymbolicLink())throw Error('dist symlink prohibited');
  if(fs.existsSync(OUTPUT) && fs.lstatSync(OUTPUT).isSymbolicLink())throw Error('Output symlink prohibited');
  const files=selected();
  for(const p of files)safeFile(ROOT,p); // Preflight before replacing previous artifact.
  fs.rmSync(OUTPUT,{recursive:true,force:true});fs.mkdirSync(OUTPUT,{recursive:true});
  for(const p of files) {const dst=path.join(OUTPUT,p);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(path.join(ROOT,p),dst);}
  return verify();
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {const count=process.argv.includes('--check')?verify():stage();console.log(`PASS public artifact: ${count} files; no editorial runtime/instructions; exact source hashes`);}
  catch(e){console.error(e.message);process.exitCode=1;}
}

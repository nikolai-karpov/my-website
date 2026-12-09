import fs from 'node:fs';
import path from 'node:path';

const marker = 'Generated from editorial/registry.json by node scripts/editorial.mjs adapters-sync.';

export function adapterFiles(roles) {
  const files = new Map();
  for (const [id, role] of Object.entries(roles)) {
    const name = JSON.stringify(id);
    const description = JSON.stringify(role.title + '. Загружает каноническую роль для текущего задания.');
    const pointer = 'Read AGENTS.md and editorial/AGENTS.md. Activate role ' + id
      + ' from editorial/registry.json and read ' + role.canonical
      + '. Follow the project policy and load its required and applicable skills.';

    files.set(role.kilo, '---\nname: ' + id + '\ndescription: ' + description + '\nmode: all\n---\n\n'
      + '<!-- ' + marker + ' -->\n\n' + pointer + '\n');
    const markdown = '---\nname: ' + id + '\ndescription: ' + description + '\n---\n\n'
      + '<!-- ' + marker + ' -->\n\n' + pointer + '\n';
    files.set('.cursor/agents/' + id + '.md', markdown);
    files.set('.grok/agents/' + id + '.md', markdown);
    files.set('.codex/agents/' + id + '.toml', '# ' + marker + '\nname = ' + name
      + '\ndescription = ' + description + '\ndeveloper_instructions = ' + JSON.stringify(pointer) + '\n');
  }
  return files;
}

export function checkAdapters(root, roles, sync = false) {
  const expected = adapterFiles(roles);
  const errors = [];
  for (const [file, text] of expected) {
    const target = path.join(root, file);
    const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
    if (current === text) continue;
    if (sync && current !== null && !current.includes(marker)) {
      errors.push('Registration at managed path needs review before replacement: ' + file);
      continue;
    }
    if (sync) {
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.writeFileSync(target, text);
    } else {
      errors.push('Missing or stale registration: ' + file);
    }
  }
  for (const dir of new Set([...expected.keys()].map(file => path.dirname(file)))) {
    const folder = path.join(root, dir);
    if (!fs.existsSync(folder)) continue;
    for (const entry of fs.readdirSync(folder, {withFileTypes: true})) {
      const file = path.join(dir, entry.name);
      if (expected.has(file) || !entry.isFile() || !/\.(?:md|toml)$/.test(file)) continue;
      if (fs.readFileSync(path.join(root, file), 'utf8').includes(marker)) {
        errors.push('Obsolete generated registration, review and remove: ' + file);
      }
    }
  }
  return errors;
}

import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

function git(cwd, args, allowMissingValue = false) {
  const env = {...process.env};
  for (const key of ['GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_CONFIG', 'GIT_CONFIG_COUNT', 'GIT_CONFIG_PARAMETERS']) {
    delete env[key];
  }
  const result = spawnSync('git', args, {cwd, env, encoding: 'utf8'});
  if (allowMissingValue && result.status === 1 && !result.stdout && !result.stderr) return '';
  if (result.status !== 0) throw Error('Cannot discover registered public checkouts through Git', {cause: result.error});
  return result.stdout;
}

function resolveFuture(file) {
  const tail = [];
  let existing = path.resolve(file);
  while (true) {
    try {
      fs.lstatSync(existing);
      return path.join(fs.realpathSync.native(existing), ...tail);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      // A dangling symlink must not be interpreted as a directory to be created.
      if (fs.lstatSync(existing, {throwIfNoEntry: false})) throw Error('Cannot resolve private/public root symlink');
      tail.unshift(path.basename(existing));
      existing = path.dirname(existing);
    }
  }
}

export function publicRoots(repository) {
  const registered = git(repository, ['config', '--local', '--null', '--get-all', 'editorial.publicRoot'], true)
    .split('\0').filter(Boolean);
  const roots = new Set([resolveFuture(repository)]);
  for (const checkout of [repository, ...registered]) {
    if (!path.isAbsolute(checkout)) throw Error('editorial.publicRoot must contain absolute paths');
    const listing = git(checkout, ['worktree', 'list', '--porcelain', '-z']);
    const worktrees = listing.split('\0\0').map(record => record.split('\0')[0])
      .filter(field => field.startsWith('worktree '));
    if (!worktrees.length) throw Error('Git returned an empty public worktree inventory');
    for (const field of worktrees) roots.add(resolveFuture(field.slice('worktree '.length)));
  }
  return [...roots];
}

export function resolvePrivateRoot(value, repository) {
  if (!value || !path.isAbsolute(value)) throw Error('Set an absolute EDITORIAL_PRIVATE_ROOT outside the repository');
  const resolved = resolveFuture(value);
  const contains = (parent, child) => {
    const relative = path.relative(parent, child);
    return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
  };
  if (resolved === path.parse(resolved).root || publicRoots(repository).some(root => contains(root, resolved) || contains(resolved, root))) {
    throw Error('Private root must be outside all registered public checkouts and worktrees and cannot contain them');
  }
  return resolved;
}

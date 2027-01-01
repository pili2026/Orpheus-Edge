import { spawnSync } from 'node:child_process'

/** One commit of a checkout, read through git: the working tree is never looked at. */
export interface SourceCommit {
  commit: string
  /** null: no version tag points at the commit. */
  tag: string | null
  committedAt: string
  list(folder: string): string[]
  /** The text with LF line endings. Throws when the commit does not have the file. */
  read(path: string): string
}

export function openCommit(checkout: string, ref: string): SourceCommit {
  const git = (...args: string[]): Buffer => runGit(checkout, args)
  const line = (...args: string[]): string =>
    git(...args)
      .toString('utf8')
      .trim()
  const commit = line('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`)

  return {
    commit,
    tag: findVersionTag(line, commit),
    committedAt: line('show', '--no-patch', '--format=%cI', commit),
    list: (folder) =>
      git('ls-tree', '-r', '-z', '--full-tree', '--name-only', commit, '--', folder)
        .toString('utf8')
        .split('\0')
        .filter((path) => path !== ''),
    read: (path) => decodeText(path, git('cat-file', 'blob', `${commit}:${path}`)),
  }
}

function runGit(checkout: string, args: string[]): Buffer {
  const result = spawnSync('git', ['-C', checkout, ...args], { maxBuffer: 256 * 1024 * 1024 })
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error(
      `git ${args.join(' ')} in ${checkout}: ${result.stderr.toString('utf8').trim()}`,
    )
  }
  return result.stdout
}

function findVersionTag(line: (...args: string[]) => string, commit: string): string | null {
  const hasVersionTag = line('tag', '--points-at', commit, '--list', 'v[0-9]*') !== ''
  if (!hasVersionTag) return null
  return line('describe', '--tags', '--exact-match', '--match', 'v[0-9]*', commit)
}

function decodeText(path: string, bytes: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replaceAll('\r\n', '\n')
  } catch (cause) {
    throw new Error(`${path}: not a UTF-8 text file`, { cause })
  }
}

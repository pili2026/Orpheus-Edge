import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/**
 * Puts the files in place of the folder. They are written next to it first, on the same disk, so
 * the replacement itself is two renames. When one fails, the folder is as it was before.
 */
export function replaceFolder(target: string, files: Map<string, string>): void {
  const work = mkdtempSync(join(dirname(target), '.mimic-core-'))
  const next = join(work, 'new')
  const previous = join(work, 'old')
  try {
    writeFiles(next, files)
    swapFolders(target, next, previous)
  } catch (error) {
    // When the old copy could not be put back, it is still in there.
    if (!existsSync(previous)) rmSync(work, { recursive: true, force: true })
    throw error
  }
  removeWorkFolder(work)
}

function writeFiles(folder: string, files: Map<string, string>): void {
  for (const [path, content] of files) {
    const file = join(folder, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
  }
}

function swapFolders(target: string, next: string, previous: string): void {
  const hasPrevious = existsSync(target)
  if (hasPrevious) renameSync(target, previous)
  try {
    renameSync(next, target)
  } catch (error) {
    if (hasPrevious) putBack(previous, target, error)
    throw error
  }
}

function putBack(previous: string, target: string, cause: unknown): void {
  try {
    renameSync(previous, target)
  } catch {
    // Not hidden: this error says where the old copy is and carries the first failure.
    throw new Error(`${target} could not be replaced, and its old copy is now in ${previous}`, {
      cause,
    })
  }
}

function removeWorkFolder(work: string): void {
  try {
    rmSync(work, { recursive: true, force: true })
  } catch (cause) {
    throw new Error(`The new copy is in place, but ${work} could not be deleted; delete it`, {
      cause,
    })
  }
}

import { syncMimic, type SyncResult } from './mimicSync/syncMimic'

const USAGE = 'usage: npm run mimic:sync -- <orpheus checkout> <tag or commit>'

try {
  const { checkout, ref } = readArguments(process.argv.slice(2))
  report(syncMimic({ checkout, ref, edgeRoot: process.cwd() }))
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}

function readArguments(args: string[]): { checkout: string; ref: string } {
  const [checkout, ref, ...others] = args
  if (!checkout || !ref || others.length > 0) throw new Error(USAGE)
  return { checkout, ref }
}

function report({ commit, tag, fileCount, messageCount }: SyncResult): void {
  if (tag === null) console.warn(`warning: ${commit} has no version tag; source.json records null`)
  console.log(
    `src/mimic-core: ${tag ?? commit}, ${fileCount} files, ${messageCount} messages per language`,
  )
}

// Remembers which files the quick checks last passed on, so they aren't run twice on the same ones.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const REPO = path.resolve(import.meta.dirname, '..')
const git = (...args) => execFileSync('git', args, { cwd: REPO, maxBuffer: 256 * 1024 * 1024 })

// Kept inside .git, so it's never committed.
const passedFile = () =>
  path.resolve(REPO, git('rev-parse', '--git-path', 'claude-check-passed').toString().trim())

/** A hash of the files as they are now: the commit, every change to tracked files, and new files. */
export function fingerprint() {
  const hash = createHash('sha256')
  hash.update(git('rev-parse', 'HEAD'))
  hash.update(git('diff', 'HEAD', '--binary'))
  const untracked = git('ls-files', '--others', '--exclude-standard', '-z')
    .toString()
    .split('\0')
    .filter(Boolean)
  for (const file of untracked) {
    hash.update(`\0${file}\0`)
    try {
      hash.update(readFileSync(path.join(REPO, file)))
    } catch {
      // Deleted since git listed it.
    }
  }
  return hash.digest('hex')
}

/** Whether the checks last passed on the files exactly as they are now. */
export function alreadyPassed() {
  try {
    return readFileSync(passedFile(), 'utf8').trim() === fingerprint()
  } catch {
    return false // They haven't passed here yet.
  }
}

export const recordPass = (files) => writeFileSync(passedFile(), `${files}\n`)

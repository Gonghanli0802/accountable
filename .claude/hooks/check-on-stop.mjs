// Claude Code Stop hook: run `npm run check:quick` when Claude finishes a turn.
// If a check fails, block the stop once and send the failure back to Claude to fix.
// When Claude is already continuing because of this hook, let it stop, so it can't loop forever.
// When the files haven't changed since the check last passed (a turn that only answered a
// question, say), skip the check.
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
if (input.stop_hook_active) process.exit(0)

const cwd = process.env.CLAUDE_PROJECT_DIR || process.cwd()
const git = (...args) => execFileSync('git', args, { cwd, maxBuffer: 256 * 1024 * 1024 })

/** A hash of the files as they are now: the commit, every change to tracked files, and new files. */
function fingerprint() {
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
      hash.update(readFileSync(path.join(cwd, file)))
    } catch {
      // Deleted since git listed it.
    }
  }
  return hash.digest('hex')
}

// Kept inside .git, so it's never committed.
const passedFile = path.resolve(cwd, git('rev-parse', '--git-path', 'claude-check-passed').toString().trim())
const now = fingerprint()
let lastPassed = ''
try {
  lastPassed = readFileSync(passedFile, 'utf8').trim()
} catch {
  // The check hasn't passed here yet.
}
if (now === lastPassed) process.exit(0)

// Coverage files of its own, outside the repo, so this check can run while the agent's own
// `npm run check` is still going: two Vitest runs can't share frontend/coverage (Vitest stops
// the second), and two pytest runs would overwrite each other's .coverage.
const repoId = createHash('sha256').update(cwd).digest('hex').slice(0, 12)
const coverageDir = path.join(tmpdir(), `accountable-check-on-stop-${repoId}`)
mkdirSync(coverageDir, { recursive: true })
const result = spawnSync('npm', ['run', 'check:quick'], {
  cwd,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
  env: {
    ...process.env,
    ACCOUNTABLE_COVERAGE_DIR: path.join(coverageDir, 'vitest'),
    COVERAGE_FILE: path.join(coverageDir, '.coverage'),
  },
})
if (result.status === 0) {
  writeFileSync(passedFile, `${now}\n`)
  process.exit(0)
}

const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trimEnd().split('\n')
const tail = output.slice(-150).join('\n')
process.stderr.write(
  `npm run check:quick failed. Fix what it found, then finish. (The last ${Math.min(150, output.length)} lines of its output:)\n\n${tail}\n`,
)
process.exit(2)

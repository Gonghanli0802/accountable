// Claude Code Stop hook: run `npm run check:quick` when Claude finishes a turn.
// If a check fails, block the stop once and send the failure back to Claude to fix.
// When Claude is already continuing because of this hook, let it stop, so it can't loop forever.
// When the files haven't changed since the check last passed (a turn that only answered a
// question, say), skip the check.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { alreadyPassed } from '../../scripts/checked-files.mjs'

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
if (input.stop_hook_active) process.exit(0)

const cwd = process.env.CLAUDE_PROJECT_DIR || process.cwd()

if (alreadyPassed()) process.exit(0)

// `check:quick` waits for one that's already going, and remembers the files it passed on
// (scripts/check-quick.mjs). Coverage files of its own, outside the repo, are for a test suite run
// by itself at the same time: two Vitest runs can't share frontend/coverage (Vitest stops the
// second), and two pytest runs would overwrite each other's .coverage.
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
if (result.status === 0) process.exit(0)

const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trimEnd().split('\n')
const tail = output.slice(-150).join('\n')
process.stderr.write(
  `npm run check:quick failed. Fix what it found, then finish. (The last ${Math.min(150, output.length)} lines of its output:)\n\n${tail}\n`,
)
process.exit(2)

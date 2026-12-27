// `npm run check:quick`: runs its steps (`npm run check:steps`), one run at a time. The end-of-turn
// hook can start it while an agent's own `npm run check` is still going. Two at once take over twice
// as long each, and slowed the unit tests until one of them gave up waiting. If the run it waited
// for passed on the same files, it doesn't run again: that second run went on beside the end-to-end
// tests, and slowed a drag until it failed.
import { spawnSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { alreadyPassed, fingerprint, recordPass } from './checked-files.mjs'

const RUNNING = path.resolve(import.meta.dirname, '../node_modules/.check-running')
// A check takes about two minutes. After this long, go ahead rather than wait for ever.
const LONGEST_WAIT_MS = 5 * 60_000

const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

/** Leaves this process's id for the next one to see. False if another's is there already. */
function claim() {
  try {
    writeFileSync(RUNNING, String(process.pid), { flag: 'wx' })
    return true
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    return false
  }
}

/** Whether the one that claimed it is still going: a stopped one leaves its id behind. */
function stillRunning() {
  try {
    process.kill(Number(readFileSync(RUNNING, 'utf8')), 0) // Signal 0 only asks.
    return true
  } catch {
    return false
  }
}

/** Says whether there was one to wait for. */
function waitForTurn() {
  const giveUpAt = Date.now() + LONGEST_WAIT_MS
  let told = false
  while (!claim()) {
    if (Date.now() > giveUpAt || !stillRunning()) {
      rmSync(RUNNING, { force: true })
      continue
    }
    if (!told) console.log('Another check is running. Waiting for it to finish.')
    told = true
    pause(500)
  }
  return told
}

const waited = waitForTurn()
if (waited && alreadyPassed()) {
  console.log('It passed on these same files, so there’s nothing more to check.')
  rmSync(RUNNING, { force: true })
  process.exit(0)
}
const files = fingerprint()
const { status } = spawnSync('npm run check:steps', { shell: true, stdio: 'inherit' })
// Not if a file changed on the way: some of the checks may have read it as it was before.
if (status === 0 && fingerprint() === files) recordPass(files)
rmSync(RUNNING, { force: true })
process.exit(status ?? 1)

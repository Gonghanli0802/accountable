// Claude Code PreToolUse hook: block any edit to a .env file, which holds the real secrets.
import { readFileSync } from 'node:fs'
import path from 'node:path'

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
const target = input.tool_input?.file_path ?? input.tool_input?.notebook_path ?? ''
if (path.basename(target) === '.env') {
  process.stderr.write('Editing .env is blocked: it holds secrets. Ask the user to change it.\n')
  process.exit(2)
}

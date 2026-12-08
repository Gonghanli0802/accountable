// Claude Code PreToolUse hook for the reviewer subagent: let Bash run only commands that read.
// Each part of a pipeline or chain must start with an allowed command, and nothing may write a
// file, run a nested command or hand control to another program.
import { readFileSync } from 'node:fs'

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
const command = String(input.tool_input?.command ?? '')

const GIT_SUBCOMMANDS = new Set([
  'diff',
  'log',
  'show',
  'status',
  'branch',
  'rev-parse',
  'merge-base',
  'ls-files',
  'blame',
  'grep',
  'shortlog',
  'describe',
  'cat-file',
])
const COMMANDS = new Set([
  'git',
  'grep',
  'rg',
  'ls',
  'cat',
  'head',
  'tail',
  'wc',
  'find',
  'sort',
  'uniq',
  'cut',
  'diff',
  'pwd',
  'echo',
  'tree',
])
// Arguments that write a file or run another program, whatever command they're given to.
const FORBIDDEN_ARGS = [
  /^--output/,
  /^-o$/,
  /^--pre(=|$)/,
  /^-O$/,
  /^--open-files-in-pager/,
  /^-(exec|execdir|ok|okdir|delete|fprint|fprint0|fprintf|fls)$/,
]
// `git branch` only lists: any other argument could create, rename or delete a branch.
const GIT_BRANCH_ARGS = new Set(['--show-current', '-a', '-r', '--list', '-v', '-vv', '--all'])

function deny(reason) {
  process.stderr.write(
    `The reviewer only runs commands that read (${reason}). Use git diff, git log, git show, grep, ls or cat, or the Read and Grep tools.\n`,
  )
  process.exit(2)
}

function checkGit(args) {
  const [subcommand, ...rest] = args[0] === '--no-pager' ? args.slice(1) : args
  if (!GIT_SUBCOMMANDS.has(subcommand)) deny(`git ${subcommand ?? ''} isn't allowed`)
  if (subcommand === 'branch' && rest.some((arg) => !GIT_BRANCH_ARGS.has(arg))) {
    deny('git branch may only list branches')
  }
}

function checkSegment(segment) {
  const words = segment.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return
  const [name, ...args] = words
  if (!COMMANDS.has(name)) deny(`${name} isn't allowed`)
  const bad = args.find((arg) => FORBIDDEN_ARGS.some((pattern) => pattern.test(arg)))
  if (bad) deny(`${name} ${bad} isn't allowed`)
  if (name === 'git') checkGit(args)
}

// The shell expands nothing inside single quotes, and only $(...) and backticks inside double
// quotes, so a quoted pattern such as 'a|b' or "=>" is a plain word, not a pipe or a redirection.
if (/"[^"]*(`|\$\()[^"]*"/.test(command)) deny('no nested commands')
const unquoted = command.replace(/'[^']*'|"[^"]*"/g, 'QUOTED')
// Discarding output and merging stderr into stdout are harmless; any other redirection writes.
const withoutSafeRedirects = unquoted.replace(/\d?>\s*\/dev\/null|2>&1/g, ' ')
if (/[`<>'"]|\$\(/.test(withoutSafeRedirects)) {
  deny('no redirection, nested commands or unmatched quotes')
}
withoutSafeRedirects.split(/\|\|?|&&?|;|\n/).forEach(checkSegment)

// Global PreToolUse hook: forces a permission prompt for dangerous shell commands.
// Claude Code sends the tool call as JSON on stdin.
// For a dangerous command it prints permissionDecision "ask", so the user must confirm
// every time (Claude cannot run it on its own). Safe commands: exit 0 with no output.
// Complements "permissions.ask" in settings.json: ask matches exact text,
// this script also catches other spellings (rm -r -f, rm -Rf, Remove-Item -Recurse -Force ...).

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { raw += chunk; });
process.stdin.on('end', () => {
  let command = '';
  try {
    const data = JSON.parse(raw);
    command = String(data?.tool_input?.command ?? '');
  } catch {
    process.exit(0); // unreadable input: never block everything by accident
  }
  if (!command) process.exit(0);

  const reason = findDanger(command);
  if (reason) {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: `⚠ Tehlikeli komut: ${reason}. Sadece sen istediysen onayla.`,
      },
    }));
  }
  process.exit(0);
});

function findDanger(cmd) {
  // Whole-command checks (pipes matter here)
  const whole = [
    [/\b(curl|wget)\b[^|]*\|\s*(sudo\s+)?(ba|z)?sh\b/i, 'piping a downloaded script into a shell (curl | bash)'],
    [/\b(irm|iwr|Invoke-RestMethod|Invoke-WebRequest)\b[^|]*\|\s*(iex|Invoke-Expression)\b/i, 'piping a downloaded script into PowerShell (irm | iex)'],
    [/\bgit\s+push\b[^;&|]*(\s--force(-with-lease)?\b|\s-[a-zA-Z]*f[a-zA-Z]*\b)/, 'force push (rewrites remote history)'],
    [/\bgit\s+reset\b[^;&|]*\s--hard\b/, 'git reset --hard (discards uncommitted work)'],
    [/\bgit\s+clean\b[^;&|]*\s-[a-zA-Z]*f/, 'git clean -f (deletes untracked files)'],
    [/\bprisma\s+migrate\s+reset\b/i, 'prisma migrate reset (drops the database)'],
    [/\bprisma\s+db\s+push\b[^;&|]*--force-reset\b/i, 'prisma db push --force-reset (drops the database)'],
    [/\bDROP\s+(DATABASE|SCHEMA)\b/i, 'DROP DATABASE / DROP SCHEMA'],
  ];
  for (const [re, why] of whole) if (re.test(cmd)) return why;

  // Per-segment check for recursive + forced deletes, in any spelling
  for (const segment of cmd.split(/&&|\|\||;|\||\n/)) {
    const tokens = segment.trim().split(/\s+/).filter(Boolean);
    if (tokens[0] === 'sudo') tokens.shift();
    const name = (tokens[0] ?? '').toLowerCase();
    const args = tokens.slice(1);

    if (['rm', 'remove-item', 'ri'].includes(name)) {
      let recursive = false;
      let force = false;
      for (const a of args) {
        if (a === '--recursive') recursive = true;
        else if (a === '--force') force = true;
        else if (/^-[A-Z][a-z]{2,}$/.test(a)) { // PowerShell style: -Recurse -Force (not short flags like -Rf)
          if (a.toLowerCase().startsWith('-rec')) recursive = true;
          if (a.toLowerCase().startsWith('-fo')) force = true;
        } else if (/^-[a-zA-Z]+$/.test(a)) { // short flag cluster: -rf, -fr, -Rf, -r -f
          if (/[rR]/.test(a)) recursive = true;
          if (/f/.test(a)) force = true;
        }
      }
      if (recursive && force) return 'recursive forced delete (rm -rf or equivalent)';
    }

    if (['rd', 'rmdir', 'del', 'erase'].includes(name)) {
      const lower = args.map((a) => a.toLowerCase());
      if (lower.includes('/s') && lower.includes('/q')) return 'silent recursive delete (rd /s /q or del /s /q)';
    }
  }
  return null;
}

// Stop hook: before Claude says "done", run typecheck + lint + build + tests.
// Adapted from the hotel project. Difference: the folder structure of this
// project is not decided yet, so this script finds the checks by itself:
//   - it looks for package.json in the project root, in server/ and in web/
//   - in each one it runs only the npm scripts that exist:
//     typecheck → lint → build → test
//   - if there is no package.json at all yet, there is nothing to check → Claude may stop.
// How it works:
//   - Runs only if mark-dirty.mjs left the marker (= code was changed).
//   - A failing step → exit 2: the error goes back to Claude and it keeps working.
//   - After MAX_ATTEMPTS failures Claude may stop and a human must look.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const MAX_ATTEMPTS = 3;
// Upper-case the Windows drive letter: CLAUDE_PROJECT_DIR can be "c:\...", and Vitest run from a
// lower-case drive cwd loads itself twice and fails every suite ("reading 'config'").
const root = (process.env.CLAUDE_PROJECT_DIR || process.cwd()).replace(/^[a-z]:/, (d) => d.toUpperCase());
const marker = join(root, '.claude', '.needs-verify');

// Folders that may hold their own package.json (change this list when the structure is decided).
const PACKAGE_DIRS = ['.', 'server', 'web'];
// Order of checks inside one package. Fastest first.
const SCRIPT_ORDER = ['typecheck', 'lint', 'build', 'test'];

process.stdin.resume();
process.stdin.on('data', () => {});
process.stdin.on('end', main);

function readScripts(pkgPath) {
  try {
    return JSON.parse(readFileSync(pkgPath, 'utf8')).scripts ?? {};
  } catch {
    return {};
  }
}

function buildSteps() {
  const steps = [];
  for (const dir of PACKAGE_DIRS) {
    const cwd = join(root, dir);
    const pkg = join(cwd, 'package.json');
    if (!existsSync(pkg)) continue;
    const scripts = readScripts(pkg);
    for (const name of SCRIPT_ORDER) {
      if (scripts[name]) steps.push({ label: `${dir}:${name}`, cmd: `npm run ${name}`, cwd });
    }
  }
  return steps;
}

function main() {
  if (!existsSync(marker)) process.exit(0);

  const steps = buildSteps();
  if (steps.length === 0) {
    // No package.json / no scripts yet: nothing to verify.
    unlinkSync(marker);
    process.exit(0);
  }

  const attempts = Number(readFileSync(marker, 'utf8') || '0');

  for (const { label, cmd, cwd } of steps) {
    try {
      execSync(cmd, { cwd, stdio: 'pipe', encoding: 'utf8', timeout: 540_000 });
    } catch (err) {
      const output = `${err.stdout || ''}\n${err.stderr || ''}`.trim().slice(-4000);
      const next = attempts + 1;

      if (next >= MAX_ATTEMPTS) {
        writeFileSync(marker, '0');
        console.log(JSON.stringify({
          systemMessage: `verify: "${label}" still failing after ${MAX_ATTEMPTS} attempts. Human review needed.`,
        }));
        process.exit(0);
      }

      writeFileSync(marker, String(next));
      process.stderr.write(
        `VERIFY FAILED at step "${label}" (\`${cmd}\`), attempt ${next}/${MAX_ATTEMPTS}.\n` +
          `Fix the root cause (do not skip or delete tests), then finish again.\n\n${output}\n`,
      );
      process.exit(2);
    }
  }

  unlinkSync(marker);
  process.exit(0);
}

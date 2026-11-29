// Global status line for Claude Code.
// Claude Code sends session info as JSON on stdin; the first line printed to stdout is shown
// at the bottom of the screen. Output: model │ folder │ ⎇ branch │ $cost
import { execFileSync } from 'node:child_process';
import path from 'node:path';

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { raw += chunk; });
process.stdin.on('end', () => {
  let data = {};
  try { data = JSON.parse(raw); } catch { /* show what we can */ }

  const parts = [];

  const model = data?.model?.display_name;
  if (model) parts.push(model);

  const dir = data?.workspace?.current_dir ?? data?.cwd ?? process.cwd();
  parts.push(path.basename(dir));

  const branch = gitBranch(dir);
  if (branch) parts.push(`⎇ ${branch}`);

  const cost = Number(data?.cost?.total_cost_usd);
  if (Number.isFinite(cost) && cost > 0) parts.push(`$${cost.toFixed(2)}`);

  process.stdout.write(parts.join(' │ '));
});

function gitBranch(cwd) {
  try {
    return execFileSync('git', ['branch', '--show-current'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 1500 }).trim();
  } catch {
    return '';
  }
}

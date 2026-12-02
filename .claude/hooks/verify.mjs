// Stop hook: Claude "bitti" deyip durmadan ÖNCE typecheck + build + testleri çalıştırır.
// Nasıl çalışır:
//   - Claude durmak istediğinde Claude Code bu scripti çalıştırır (.claude/settings.json → "Stop").
//   - Kod değişmediyse (işaret dosyası yoksa) hiçbir şey yapmaz, Claude durur.
//   - Bir adım başarısız olursa: exit 2 → hata çıktısı Claude'a geri gider ve Claude çalışmaya DEVAM eder.
//     Yani testler yeşil olmadan Claude "bitti" diyemez. Bu, ilandaki "verified ticket" fikridir.
//   - MAX_ATTEMPTS kez başarısız olursa Claude'un durmasına izin verir ve kullanıcıyı uyarır
//     (sonsuz döngü olmasın, insan baksın).
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

// En fazla kaç kez "düzelt ve tekrar dene" denecek.
const MAX_ATTEMPTS = 3;
const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
// mark-dirty.mjs'in oluşturduğu işaret dosyası.
const marker = join(root, '.claude', '.needs-verify');

// Claude Code stdin'den JSON gönderir. İçeriğe ihtiyacımız yok, ama okunmazsa script düzgün kapanmaz.
process.stdin.resume();
process.stdin.on('data', () => {});
process.stdin.on('end', main);

// package.json'da belirli bir npm script'i var mı?
function hasScript(pkgPath, name) {
  try {
    return Boolean(JSON.parse(readFileSync(pkgPath, 'utf8')).scripts?.[name]);
  } catch {
    return false;
  }
}

// Sırayla çalışacak kontroller. İlk başarısız olanda durulur.
function buildSteps() {
  const steps = [];
  const rootPkg = join(root, 'package.json');
  // 1) Backend tip kontrolü (en hızlı hata yakalayan adım, o yüzden ilk).
  steps.push(['typecheck', hasScript(rootPkg, 'typecheck') ? 'npm run typecheck' : 'npx tsc --noEmit']);
  // 2) Client (React) tip kontrolü.
  if (existsSync(join(root, 'client', 'tsconfig.json'))) {
    steps.push(['typecheck:client', 'npx tsc --noEmit -p client']);
  }
  // 3) Lint script'i varsa (bu projede şu an yok).
  if (hasScript(rootPkg, 'lint')) steps.push(['lint', 'npm run lint']);
  // 4) Build (bu projeye özel ekleme): tests/mcp/mcp-stdio.test.ts derlenmiş dist/'i çalıştırır.
  //    Yeni bir worktree'de dist/ olmadığı için build yapılmazsa bu test boşuna kırmızı yanar (ticket 001'de görüldü).
  if (hasScript(rootPkg, 'build')) steps.push(['build', 'npm run build']);
  // 5) Testler. Testler .env.test → Neon test branch'ine gider (tests/setup-env.ts).
  steps.push(['test', process.env.VERIFY_TEST_CMD || 'npm test']);
  return steps;
}

function main() {
  // Kod değişmedi → doğrulanacak bir şey yok → Claude durabilir.
  if (!existsSync(marker)) process.exit(0);

  // Şu ana kadarki başarısız deneme sayısı.
  const attempts = Number(readFileSync(marker, 'utf8') || '0');

  for (const [name, cmd] of buildSteps()) {
    try {
      execSync(cmd, { cwd: root, stdio: 'pipe', encoding: 'utf8', timeout: 540_000 });
    } catch (err) {
      // Hata çıktısının son 4000 karakteri Claude'a gönderilir (nerede kırıldığını görsün).
      const output = `${err.stdout || ''}\n${err.stderr || ''}`.trim().slice(-4000);
      const next = attempts + 1;

      if (next >= MAX_ATTEMPTS) {
        // Deneme hakkı bitti: sayacı sıfırla (bir sonraki değişiklik yeni haklarla başlasın),
        // Claude'un durmasına izin ver, kullanıcıya mesaj göster.
        writeFileSync(marker, '0');
        console.log(JSON.stringify({
          systemMessage: `verify: "${name}" still failing after ${MAX_ATTEMPTS} attempts. Human review needed.`,
        }));
        process.exit(0);
      }

      // Sayacı artır ve Claude'u geri gönder: exit 2 + stderr = "durma, bunu düzelt".
      writeFileSync(marker, String(next));
      process.stderr.write(
        `VERIFY FAILED at step "${name}" (\`${cmd}\`), attempt ${next}/${MAX_ATTEMPTS}.\n` +
          `Fix the root cause (do not skip or delete tests), then finish again.\n\n${output}\n`,
      );
      process.exit(2);
    }
  }

  // Hepsi yeşil: işareti sil, Claude durabilir.
  unlinkSync(marker);
  process.exit(0);
}

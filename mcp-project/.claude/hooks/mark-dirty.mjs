// PostToolUse hook: Claude bir kod dosyasını değiştirdiğinde projeyi "doğrulama gerekiyor" diye işaretler.
// Nasıl çalışır:
//   - Claude Edit/Write aracını her kullandığında Claude Code bu scripti çalıştırır (.claude/settings.json).
//   - Değişen dosya .md / .txt ise (ticket, doküman) hiçbir şey yapmaz: bunlar için test gerekmez.
//   - Kod dosyasıysa .claude/.needs-verify adında bir işaret dosyası oluşturur.
// verify.mjs (Stop hook) sadece bu işaret dosyası varsa testleri çalıştırır.
// Böylece Claude sadece soru cevapladığında her seferinde 2 dakikalık testler boşuna çalışmaz.
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Proje kökü: Claude Code bunu CLAUDE_PROJECT_DIR ile verir (worktree'de worktree klasörüdür).
const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
// İşaret dosyası. İçindeki sayı = şu ana kadar kaç kez başarısız doğrulama oldu.
const marker = join(root, '.claude', '.needs-verify');

// Claude Code, hangi aracın hangi dosyayı değiştirdiğini stdin'den JSON olarak gönderir.
let raw = '';
process.stdin.on('data', (c) => (raw += c));
process.stdin.on('end', () => {
  let filePath = '';
  try {
    const input = JSON.parse(raw || '{}');
    filePath = input.tool_input?.file_path || input.tool_input?.notebook_path || '';
  } catch {
    // JSON okunamadıysa güvenli taraf: işaretle (aşağıda devam eder).
  }
  // Sadece doküman/ticket değiştiyse test gerekmez.
  if (/\.(md|mdx|txt)$/i.test(filePath)) process.exit(0);
  // İşaret yoksa oluştur, deneme sayacı 0 ile başlar. Varsa dokunma (sayaç korunur).
  if (!existsSync(marker)) writeFileSync(marker, '0');
  process.exit(0);
});

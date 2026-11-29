# Global Notification hook: shows a Windows toast when Claude Code is waiting for you
# (needs a permission answer, or the prompt has been idle).
# Claude Code sends JSON on stdin with "message" and "cwd".
$ErrorActionPreference = 'SilentlyContinue'

$raw = [Console]::In.ReadToEnd()
$msg = 'Claude Code is waiting for you'
$project = ''
try {
  $data = $raw | ConvertFrom-Json
  if ($data.message) { $msg = $data.message }
  if ($data.cwd) { $project = Split-Path $data.cwd -Leaf }
} catch {}

$title = 'Claude Code'
if ($project) { $title = "Claude Code - $project" }

[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
$xml = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)
$texts = $xml.GetElementsByTagName('text')
[void]$texts.Item(0).AppendChild($xml.CreateTextNode($title))
[void]$texts.Item(1).AppendChild($xml.CreateTextNode($msg))
$toast = [Windows.UI.Notifications.ToastNotification]::new($xml)

# Windows PowerShell's built-in app id, so no extra app registration is needed
$appId = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe'
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId).Show($toast)
exit 0

# backup.ps1 - Sichert den aktuellen Stand des Vokabeltrainers
$source = Get-Location
$backupRoot = Join-Path $source "_backups"
$stamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
$target = Join-Path $backupRoot "backup_$stamp"

New-Item -ItemType Directory -Path $target -Force | Out-Null

$files = @("index.html", "app.js", "vocab.js", "auto.js", "grades.css", "style.css")
foreach ($file in $files) {
  $srcFile = Join-Path $source $file
  if (Test-Path $srcFile) {
    Copy-Item -Path $srcFile -Destination $target -Force
  }
}

$latestDir = Join-Path $backupRoot "latest"
if (Test-Path $latestDir) {
  Remove-Item -Path $latestDir -Recurse -Force
}
Copy-Item -Path $target -Destination $latestDir -Recurse -Force

Write-Host "Gesichert in: $target" -ForegroundColor Green
Write-Host "Letzter Stand aktualisiert in: $latestDir" -ForegroundColor Cyan

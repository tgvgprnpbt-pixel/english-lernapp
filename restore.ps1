# restore.ps1 - Stellt den letzten Stand aus _backups\latest wieder her
$source = Get-Location
$latestDir = Join-Path $source "_backups\latest"

if (-not (Test-Path $latestDir)) {
  Write-Host "Kein Backup unter _backups\latest gefunden!" -ForegroundColor Red
  exit 1
}

$files = @("index.html", "app.js", "vocab.js", "auto.js", "grades.css", "style.css")
foreach ($file in $files) {
  $srcFile = Join-Path $latestDir $file
  if (Test-Path $srcFile) {
    Copy-Item -Path $srcFile -Destination (Join-Path $source $file) -Force
    Write-Host "Wiederhergestellt: $file" -ForegroundColor Green
  }
}

Write-Host "Fertig! Jetzt auf GitHub pushen und im Browser Strg + F5 drücken." -ForegroundColor Cyan

# Guijia: build and deploy to Netlify
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$nodeBin = 'C:\Users\Gui\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin'
$pnpm = 'C:\Users\Gui\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs'
if (Test-Path $nodeBin) { $env:PATH = "$nodeBin;$env:PATH" }

$node = Join-Path $nodeBin 'node.exe'
if (-not (Test-Path $node)) {
  $node = (Get-Command node -ErrorAction SilentlyContinue).Source
}
if (-not $node) { throw 'Node.js not found. Check the DSH runtime installation.' }
if (-not (Test-Path $pnpm)) { throw "pnpm not found: $pnpm" }

Write-Host '1/4 Syntax check...'
Get-ChildItem src\*.js | ForEach-Object {
  & $node --check $_.FullName
  if ($LASTEXITCODE -ne 0) { throw "Syntax error: $($_.Name)" }
}
Get-ChildItem netlify\functions\health.js, netlify\functions\report.js | ForEach-Object {
  & $node --check $_.FullName
  if ($LASTEXITCODE -ne 0) { throw "Syntax error: $($_.Name)" }
}
& $node --check netlify\sync-source.js
if ($LASTEXITCODE -ne 0) { throw 'Syntax error: sync-source.js' }

Write-Host '2/4 Build single HTML...'
& $node build.mjs
if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }

Write-Host '3/4 Bundle sync function...'
& $node $pnpm dlx esbuild netlify\sync-source.js --bundle --platform=node --target=node20 --format=cjs --outfile=netlify\functions\sync.js
if ($LASTEXITCODE -ne 0) { throw 'Sync function bundle failed.' }
$bundle = Get-Content netlify\functions\sync.js -Raw
if ($bundle -match 'require\(["'']@netlify/blobs') { throw 'Sync bundle still references @netlify/blobs.' }

Write-Host '4/4 Deploy to Netlify production...'
$message = 'deploy-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
$outLog = Join-Path $env:TEMP 'guijia-netlify-out.log'
$errLog = Join-Path $env:TEMP 'guijia-netlify-err.log'
$deployArgs = @(
  $pnpm,
  '--package=netlify-cli',
  'dlx',
  'netlify',
  'deploy',
  '--prod',
  '--dir=dist',
  '--functions=netlify/functions',
  "--message=$message"
)
$proc = Start-Process -FilePath $node -ArgumentList $deployArgs -Wait -NoNewWindow -PassThru -RedirectStandardOutput $outLog -RedirectStandardError $errLog
Get-Content $outLog -Tail 30 | ForEach-Object { Write-Host $_ }
if (Test-Path $errLog) { Get-Content $errLog -Tail 8 | ForEach-Object { Write-Host $_ } }
if ($proc.ExitCode -ne 0) { throw "Netlify deploy failed with exit code $($proc.ExitCode)." }

Write-Host ''
Write-Host 'Published: https://guijia-life-coach.netlify.app/'
Write-Host 'Refresh the URL on your phone to see this build. localStorage data is preserved.'

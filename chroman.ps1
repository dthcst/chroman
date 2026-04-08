# CHROMAN · Wrapper PowerShell
# Drop-in replacement para Chrome MCP que mantiene DOM y screenshots FUERA del contexto LLM
# Autor: DTHCST / CudtreMan
# Uso:
#   .\chroman.ps1 snapshot <url> [--profile=name] [--wait=ms]
#   .\chroman.ps1 click <url> <selector> [--profile=name]
#   .\chroman.ps1 fill <url> <selector> <value> [--submit=selector] [--profile=name]
#   .\chroman.ps1 auth <profile-name> [start-url]
#   .\chroman.ps1 --version

param(
    [Parameter(Position = 0)]
    [string]$Command,

    [Parameter(Position = 1, ValueFromRemainingArguments = $true)]
    [string[]]$Args
)

$ErrorActionPreference = 'Stop'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

if ($Command -eq '--version' -or $Command -eq '-v') {
    $pkg = Get-Content (Join-Path $scriptDir 'package.json') | ConvertFrom-Json
    Write-Host "CHROMAN v$($pkg.version) - DTHCST"
    exit 0
}

$validCommands = @('snapshot', 'click', 'fill', 'auth')
if ($validCommands -notcontains $Command) {
    Write-Host 'CHROMAN - Chrome automation for Claude Code'
    Write-Host ''
    Write-Host 'Commands:'
    Write-Host '  snapshot <url> [--profile=name] [--wait=ms]'
    Write-Host '  click <url> <selector> [--profile=name] [--wait=ms]'
    Write-Host '  fill <url> <selector> <value> [--submit=selector] [--profile=name]'
    Write-Host '  auth <profile-name> [start-url]'
    Write-Host ''
    Write-Host '  --version    Show version'
    exit 1
}

$scriptPath = Join-Path $scriptDir "src/$Command.js"
if (-not (Test-Path $scriptPath)) {
    Write-Error "Script not found: $scriptPath"
    exit 1
}

# Log de la operacion
$logDir = Join-Path $scriptDir 'CHROMAN_LOGS'
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
$logFile = Join-Path $logDir ("chroman_$(Get-Date -Format 'yyyy-MM-dd').log")
$argsStr = if ($Args) { $Args -join ' ' } else { '' }
Add-Content -Path $logFile -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $Command $argsStr"

# Ejecutar Node directamente (no npm run, mas rapido)
Push-Location $scriptDir
try {
    & node $scriptPath @Args
    exit $LASTEXITCODE
} finally {
    Pop-Location
}

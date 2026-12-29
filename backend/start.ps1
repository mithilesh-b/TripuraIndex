param(
    [switch]$Reload,
    [int]$Port = 8000
)

$ErrorActionPreference = 'Stop'
$backendPython = Join-Path $PSScriptRoot '.venv/Scripts/python.exe'
$workspacePython = Join-Path $PSScriptRoot '../.venv/Scripts/python.exe'
$pythonCommand = if (Test-Path -LiteralPath $backendPython) {
    $backendPython
} elseif (Test-Path -LiteralPath $workspacePython) {
    $workspacePython
} else {
    'python'
}
$uvicornArgs = @('-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', "$Port", '--env-file', '.env')
if ($Reload) { $uvicornArgs += '--reload' }
Push-Location -LiteralPath $PSScriptRoot
try {
    if (-not (Test-Path -LiteralPath '.env')) { throw 'Create backend/.env using .env.example before starting the backend.' }
    & $pythonCommand @uvicornArgs
    if ($LASTEXITCODE -ne 0) { throw "Backend exited with code $LASTEXITCODE" }
} finally {
    Pop-Location
}

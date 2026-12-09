# Instala (ou atualiza) o VibeMovies para Windows:
#   1. compila o site (frontend/dist)
#   2. publica o app em %LOCALAPPDATA%\Programs\VibeMovies
#   3. cria os atalhos na Area de Trabalho e no Menu Iniciar
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File scripts/instalar-desktop.ps1
# Os seus dados (diario, login) ficam em %LOCALAPPDATA%\VibeMovies e nao sao apagados.
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$installDir = Join-Path $env:LOCALAPPDATA 'Programs\VibeMovies'
$exe = Join-Path $installDir 'VibeMovies.exe'

Write-Host '==> Compilando o site (frontend)...'
Push-Location (Join-Path $root 'frontend')
try {
    if (-not (Test-Path 'node_modules')) { npm install --no-audit --no-fund; if ($LASTEXITCODE) { throw 'npm install falhou' } }
    npm run build; if ($LASTEXITCODE) { throw 'npm run build falhou' }
} finally { Pop-Location }

# Fecha o app se ele estiver aberto a partir da pasta de instalacao (senao os arquivos ficam travados)
Get-Process VibeMovies -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -and $_.Path.StartsWith($installDir, [StringComparison]::OrdinalIgnoreCase) } |
    ForEach-Object { Write-Host '==> Fechando o VibeMovies aberto...'; $_.CloseMainWindow() | Out-Null; if (-not $_.WaitForExit(5000)) { $_.Kill() } }

Write-Host "==> Publicando o app em $installDir ..."
$proj = Join-Path $root 'backend\src\VibeMovies.App\VibeMovies.App.csproj'
dotnet publish $proj -c Release -r win-x64 --self-contained false -o $installDir -p:DebugType=None
if ($LASTEXITCODE) { throw 'dotnet publish falhou' }

$icon = Join-Path $installDir 'vibemovies.ico'
Copy-Item (Join-Path $root 'assets\vibemovies.ico') $icon -Force

function New-Shortcut([string]$path) {
    $shell = New-Object -ComObject WScript.Shell
    $lnk = $shell.CreateShortcut($path)
    $lnk.TargetPath = $exe
    $lnk.WorkingDirectory = $installDir
    $lnk.IconLocation = "$icon,0"
    $lnk.Description = 'VibeMovies - filmes pela vibe, onde assistir e diario de bordo'
    $lnk.Save()
    Write-Host "==> Atalho: $path"
}

New-Shortcut (Join-Path ([Environment]::GetFolderPath('Desktop')) 'VibeMovies.lnk')
New-Shortcut (Join-Path ([Environment]::GetFolderPath('Programs')) 'VibeMovies.lnk')

Write-Host '==> Pronto! Abra o VibeMovies pelo icone na Area de Trabalho.'

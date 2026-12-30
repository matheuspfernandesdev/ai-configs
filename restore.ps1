<#
.SYNOPSIS
  Restaura as configs de IA deste repositorio no PC atual.

.DESCRIPTION
  Copia OpenCode, Claude Code e ~/.agents (skills) para os caminhos originais,
  recria as junctions de ~/.claude/skills e roda npm install nas pastas do OpenCode.
  O Kiro so e restaurado com -Kiro.
  Antes de sobrescrever, faz backup do que ja existe em ~/.ai-configs-backup/<data-hora>.

.EXAMPLE
  .\restore.ps1              # OpenCode + Claude + ~/.agents + npm install
  .\restore.ps1 -Kiro        # inclui o Kiro
  .\restore.ps1 -WhatIf      # so mostra o que faria, sem alterar nada
  .\restore.ps1 -SkipNpm     # pula o npm install
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [switch]$Kiro,
    [switch]$SkipNpm
)

$ErrorActionPreference = 'Stop'
$Root       = $PSScriptRoot
$HomeDir    = $env:USERPROFILE
$OldHome    = 'C:\Users\matheus.pires'
$BackupRoot = Join-Path $HomeDir (".ai-configs-backup\" + (Get-Date -Format 'yyyyMMdd-HHmmss'))
$Quiet      = @('/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/R:1', '/W:1')

# Skills de ~/.agents que o Claude Code usa (junctions em ~/.claude/skills)
$ClaudeSkills = 'bootstrap', 'code-review', 'dotnet-backend-patterns', 'grill-me', 'grilling',
                'prototype', 'sql-optimization', 'web-design-guidelines'

# Src = pasta no repo | Dst = destino | Files = so esses arquivos (vazio = pasta inteira)
$Map = @(
    @{ Group = 'opencode'; Src = 'opencode\config';            Dst = "$HomeDir\.config\opencode" }
    @{ Group = 'opencode'; Src = 'opencode\dot-opencode';      Dst = "$HomeDir\.opencode" }
    @{ Group = 'agents';   Src = 'agents';                     Dst = "$HomeDir\.agents" }
    @{ Group = 'claude';   Src = 'claude';                     Dst = "$HomeDir\.claude"; Files = @('settings.json') }
    @{ Group = 'claude';   Src = 'claude\memory';              Dst = "$HomeDir\.claude\memory" }
    @{ Group = 'claude';   Src = 'claude\plans';               Dst = "$HomeDir\.claude\plans" }
    @{ Group = 'kiro';     Src = 'kiro\agents';                Dst = "$HomeDir\.kiro\agents" }
    @{ Group = 'kiro';     Src = 'kiro\skills';                Dst = "$HomeDir\.kiro\skills" }
    @{ Group = 'kiro';     Src = 'kiro\settings';              Dst = "$HomeDir\.kiro\settings" }
    @{ Group = 'kiro';     Src = 'kiro\video-workflow';        Dst = "$HomeDir\.kiro\video-workflow" }
    @{ Group = 'kiro';     Src = 'kiro\landingpage-workflow';  Dst = "$HomeDir\.kiro\landingpage-workflow" }
)

function Invoke-Robocopy([string]$From, [string]$To, [string[]]$Extra) {
    $robocopyArgs = @($From, $To) + $Extra + $Quiet
    & robocopy @robocopyArgs | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "robocopy falhou ($LASTEXITCODE): $From -> $To" }
}

function Backup-Target($Entry) {
    $dst = $Entry.Dst
    if (-not (Test-Path $dst)) { return }
    $rel  = $dst.Substring($HomeDir.Length).TrimStart('\')
    $dest = Join-Path $BackupRoot $rel
    if ($Entry.Files) {
        $existing = @($Entry.Files | Where-Object { Test-Path (Join-Path $dst $_) })
        if ($existing.Count -eq 0) { return }
        Invoke-Robocopy $dst $dest $existing
    } else {
        Invoke-Robocopy $dst $dest @('/E', '/XD', 'node_modules')
    }
}

function Update-HomePaths([string]$Dir) {
    # Os arquivos do Kiro (video-workflow) tem o caminho do PC antigo escrito por extenso.
    if ($HomeDir -ieq $OldHome -or -not (Test-Path $Dir)) { return }
    $pairs = @(
        @($OldHome.Replace('\', '\\'), $HomeDir.Replace('\', '\\')),
        @($OldHome,                    $HomeDir),
        @($OldHome.Replace('\', '/'),  $HomeDir.Replace('\', '/'))
    )
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    Get-ChildItem $Dir -Recurse -File -Include *.json, *.md, *.mjs, *.yaml, *.jsonc | ForEach-Object {
        $text = [IO.File]::ReadAllText($_.FullName)
        $new  = $text
        foreach ($p in $pairs) { $new = $new.Replace($p[0], $p[1]) }
        if ($new -ne $text) { [IO.File]::WriteAllText($_.FullName, $new, $utf8) }
    }
}

$groups = @('opencode', 'agents', 'claude')
if ($Kiro) { $groups += 'kiro' }
$entries = $Map | Where-Object { $groups -contains $_.Group }

Write-Host "Restaurando: $($groups -join ', ')"
Write-Host "Backup em:   $BackupRoot`n"

foreach ($e in $entries) {
    $src = Join-Path $Root $e.Src
    if (-not (Test-Path $src)) { Write-Warning "Nao existe no repo: $($e.Src)"; continue }
    $what = if ($e.Files) { $e.Files -join ', ' } else { 'pasta inteira' }
    if ($PSCmdlet.ShouldProcess($e.Dst, "copiar $($e.Src) ($what)")) {
        Backup-Target $e
        $extra = if ($e.Files) { $e.Files } else { @('/E') }
        Invoke-Robocopy $src $e.Dst $extra
        if ($e.Group -eq 'kiro') { Update-HomePaths $e.Dst }
        Write-Host "[ok] $($e.Src) -> $($e.Dst)"
    }
}

# Junctions de ~/.claude/skills -> ~/.agents/skills (igual ao PC antigo)
$claudeSkillsDir = "$HomeDir\.claude\skills"
foreach ($name in $ClaudeSkills) {
    $link   = Join-Path $claudeSkillsDir $name
    $target = "$HomeDir\.agents\skills\$name"
    if (Test-Path $link) { Write-Host "[skip] $link ja existe"; continue }
    if ($PSCmdlet.ShouldProcess($link, "criar junction -> $target")) {
        if (-not (Test-Path $target)) { Write-Warning "Skill nao encontrada: $target"; continue }
        New-Item -ItemType Directory -Path $claudeSkillsDir -Force | Out-Null
        New-Item -ItemType Junction -Path $link -Target $target | Out-Null
        Write-Host "[ok] junction $link"
    }
}

# Dependencias dos plugins do OpenCode
if (-not $SkipNpm) {
    if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
        Write-Warning 'npm nao encontrado. Instale o Node.js e rode: npm install em ~/.config/opencode e ~/.opencode'
    } else {
        foreach ($dir in "$HomeDir\.config\opencode", "$HomeDir\.opencode") {
            if (-not (Test-Path "$dir\package.json")) { continue }
            if ($PSCmdlet.ShouldProcess($dir, 'npm install')) {
                Push-Location $dir
                $prevEap = $ErrorActionPreference
                $ErrorActionPreference = 'Continue'   # avisos do npm vao para stderr e nao sao erro
                try {
                    cmd /c "npm install --no-fund --no-audit 2>&1" | ForEach-Object { Write-Host "    $_" }
                    if ($LASTEXITCODE -ne 0) { Write-Warning "npm install falhou em $dir (codigo $LASTEXITCODE)" }
                    else { Write-Host "[ok] npm install em $dir" }
                } finally {
                    $ErrorActionPreference = $prevEap
                    Pop-Location
                }
            }
        }
    }
}

Write-Host "`nPronto. Faca login no OpenCode (opencode auth login) e no Claude Code."
Write-Host 'Plugin do Claude: /plugin marketplace add anthropics/claude-plugins-official e /plugin install postman@claude-plugins-official'

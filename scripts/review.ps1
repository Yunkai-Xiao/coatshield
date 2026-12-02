#Requires -Version 7.0
<#
.SYNOPSIS
  Independent, read-only review of the current branch by Codex CLI and Antigravity CLI (agy), run in parallel.

.DESCRIPTION
  Reviews everything on this branch since it left -Base, including uncommitted and untracked files.
  Both reviewers get the same brief (scripts/review/prompt.md) and never see each other's report.
  Reports land in .reviews/<branch>/round-N/{codex,agy}.md (git-ignored); summary.md lists every reviewer
  that has run in that round, so retrying one reviewer with -Round N keeps the other's result.
  The script warns if a reviewer changed the working tree, the index, or HEAD.

  UI review: when the change touches anything a user sees (pages, components, CSS, copy), the script first
  captures screenshots of every page at desktop / laptop / mobile widths plus automatic layout checks
  (scripts/ui/snapshots.mjs) into the round's ui/ folder, and adds the UI checklist
  (scripts/review/ui-checklist.md) to the brief, so reviewers judge the rendered pages, not only the code.
  It uses -BaseUrl if given, otherwise starts `next dev` on -UiPort and stops it afterwards.
  -UiAudit reviews the whole product's UI instead of the diff (reports in .reviews/<branch>/ui-audit-N).

.EXAMPLE
  pwsh -NoProfile -File scripts/review.ps1 -Plan docs/plans/2026-12-01-supabase-store.md

.EXAMPLE
  # whole-product UI audit (not a diff review), against a dev server that is already running
  pwsh -NoProfile -File scripts/review.ps1 -UiAudit -BaseUrl http://localhost:3000

.EXAMPLE
  # retry only Codex in the existing round 1
  pwsh -NoProfile -File scripts/review.ps1 -Plan docs/plans/2026-12-01-supabase-store.md -Round 1 -Reviewers codex
#>
param(
    [string]$Base = "main",
    [string]$Plan = "",
    [int]$Round = 0,  # 0 = next unused round number
    [ValidateSet("both", "codex", "agy")]
    [string]$Reviewers = "both",
    [string]$CodexModel = $env:CODEX_REVIEW_MODEL,  # empty = model from ~/.codex/config.toml
    [string]$AgyModel = $(if ($env:AGY_REVIEW_MODEL) { $env:AGY_REVIEW_MODEL } else { "gemini-4-neon-high" }),
    [int]$TimeoutMinutes = 25,
    [ValidateSet("auto", "on", "off")]
    [string]$Ui = "auto",  # auto = on when the diff touches UI files
    [string]$BaseUrl = "",  # a running app to screenshot; empty = start `next dev` on -UiPort
    [int]$UiPort = 3199,
    [switch]$UiAudit  # audit the whole product's UI instead of reviewing the diff
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new()

function Invoke-Git {
    # Runs git with UTF-8 paths left unquoted; throws on failure instead of continuing with bad output.
    $out = & git -c core.quotePath=false @args
    if ($LASTEXITCODE -ne 0) { throw "git $($args -join ' ') failed (exit $LASTEXITCODE)." }
    return $out
}

# Resolve -Plan against the caller's directory before moving to the repo root.
if ($Plan -and (Test-Path -LiteralPath $Plan -PathType Leaf)) { $Plan = (Resolve-Path -LiteralPath $Plan).Path }

$repo = (Invoke-Git rev-parse --show-toplevel).Trim()
Set-Location $repo

function Get-RelPath([string]$p) { [IO.Path]::GetRelativePath($repo, $p).Replace('\', '/') }

function Get-Untracked {
    @(Invoke-Git ls-files --others --exclude-standard) | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Leaf) }
}

# Fingerprint of HEAD, index, working tree and untracked files, to detect a reviewer writing anything.
function Get-TreeFingerprint {
    $tmp = [IO.Path]::GetTempFileName()
    try {
        $parts = @(
            (& git symbolic-ref -q HEAD),
            (Invoke-Git rev-parse HEAD)
        )
        Invoke-Git diff --no-ext-diff --no-color --cached --binary --output="$tmp" | Out-Null
        $parts += "index=" + (Get-FileHash -LiteralPath $tmp).Hash
        Invoke-Git diff --no-ext-diff --no-color --binary --output="$tmp" | Out-Null
        $parts += "worktree=" + (Get-FileHash -LiteralPath $tmp).Hash
        foreach ($f in Get-Untracked) { $parts += "$f=" + (Get-FileHash -LiteralPath $f).Hash }
        return ($parts -join "`n")
    } finally { Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue }
}

# --- locate tools ---------------------------------------------------------
$names = switch ($Reviewers) { "both" { @("codex", "agy") } default { @($Reviewers) } }
$codexCmd = (Get-Command codex -ErrorAction SilentlyContinue).Source
$agyCmd = (Get-Command agy -ErrorAction SilentlyContinue).Source
if (-not $agyCmd -and (Test-Path "$env:LOCALAPPDATA\agy\bin\agy.exe")) { $agyCmd = "$env:LOCALAPPDATA\agy\bin\agy.exe" }
if ("codex" -in $names -and -not $codexCmd) { throw "codex CLI not found on PATH." }
if ("agy" -in $names -and -not $agyCmd) { throw "agy (Antigravity CLI) not found on PATH or in %LOCALAPPDATA%\agy\bin." }
if ($Plan -and -not (Test-Path -LiteralPath $Plan -PathType Leaf)) { throw "Plan file not found: $Plan" }

# --- is there anything to review? (checked before touching .reviews/) ---------
$null = & git rev-parse --verify --quiet "$Base^{commit}"
if ($LASTEXITCODE -ne 0) { throw "Base '$Base' is not a valid branch or commit." }
$mergeBase = (Invoke-Git merge-base $Base HEAD).Trim()
$pathspec = @("--", ".", ":(exclude)package-lock.json")  # lockfile diff is noise in the patch, but still counts as a change
& git diff --quiet --no-ext-diff $mergeBase
$hasTrackedChanges = $LASTEXITCODE -ne 0
& git diff --quiet --no-ext-diff $mergeBase -- package-lock.json
$lockfileChanged = $LASTEXITCODE -ne 0
$untracked = @(Get-Untracked)
if (-not $UiAudit -and -not $hasTrackedChanges -and $untracked.Count -eq 0) {
    Write-Host "Nothing to review: no changes since $Base ($($mergeBase.Substring(0, 10)))."
    exit 0
}

# --- does the change touch the UI? ------------------------------------------
$changedFiles = @(Invoke-Git diff --name-only $mergeBase) + $untracked
$uiPattern = '^(src/(app|components|content)/|public/)|\.css$|^src/lib/(i18n|fonts)\.ts$'
$uiFiles = @($changedFiles | Where-Object { $_ -match $uiPattern -and $_ -notmatch '^src/app/api/' })
$uiOn = $UiAudit -or $Ui -eq "on" -or ($Ui -eq "auto" -and $uiFiles.Count -gt 0)

# --- output folder --------------------------------------------------------
$branch = (Invoke-Git rev-parse --abbrev-ref HEAD).Trim()
$slug = $branch -replace '[^A-Za-z0-9._-]', '-'
$root = Join-Path $repo ".reviews/$slug"
$prefix = if ($UiAudit) { "ui-audit" } else { "round" }
if ($Round -le 0) { $Round = 1; while (Test-Path (Join-Path $root "$prefix-$Round")) { $Round++ } }
$dir = Join-Path $root "$prefix-$Round"
New-Item -ItemType Directory -Force $dir | Out-Null

# --- screenshots + layout checks (before the diff snapshot: `next dev` may rewrite generated files) ---
$uiDir = Join-Path $dir "ui"
$uiStatus = $null
if ($uiOn) {
    $server = $null
    $url = $BaseUrl
    try {
        if (-not $url) {
            $url = "http://localhost:$UiPort"
            # A server already on the port (another worktree, say) would be screenshotted instead of this one.
            $probe = New-Object System.Net.Sockets.TcpClient
            try { $probe.Connect("127.0.0.1", $UiPort); $busy = $true } catch { $busy = $false } finally { $probe.Dispose() }
            if ($busy) { throw "Port $UiPort is already in use. Stop that server, pick another -UiPort, or pass -BaseUrl to review a server you started from this worktree." }
            Write-Host "UI review: starting next dev on port $UiPort ..."
            $server = Start-Process -FilePath "npx" -ArgumentList @("next", "dev", "-p", "$UiPort") -PassThru -WindowStyle Hidden `
                -RedirectStandardOutput (Join-Path $dir "ui-server.log") -RedirectStandardError (Join-Path $dir "ui-server.err.log")
            $deadline = (Get-Date).AddMinutes(3)
            do {
                Start-Sleep -Seconds 2
                try { $ok = (Invoke-WebRequest "$url/api/v1/health" -UseBasicParsing -TimeoutSec 5).StatusCode -eq 200 } catch { $ok = $false }
            } until ($ok -or (Get-Date) -gt $deadline -or $server.HasExited)
            if (-not $ok -or $server.HasExited) { throw "next dev did not come up on $url (see ui-server*.log in $(Get-RelPath $dir))." }
        }
        Write-Host "UI review: capturing screenshots from $url ..."
        Remove-Item -LiteralPath $uiDir -Recurse -Force -ErrorAction SilentlyContinue
        & node scripts/ui/snapshots.mjs $url $uiDir *> (Join-Path $dir "ui-snapshots.log")
        # snapshots.mjs exits 1 when its checks found problems; that is a finding for reviewers, not a failure.
        if ($LASTEXITCODE -gt 1 -or -not (Test-Path (Join-Path $uiDir "checks.md"))) {
            throw "scripts/ui/snapshots.mjs failed (see ui-snapshots.log in $(Get-RelPath $dir))."
        }
        $uiStatus = (Get-Content -LiteralPath (Join-Path $uiDir "checks.md") -Encoding utf8 | Select-Object -Skip 2 -First 1)
    } finally {
        if ($server -and -not $server.HasExited) { & taskkill /PID $server.Id /T /F *> $null }
    }
}

# --- snapshot the change (git writes the files itself, so zh/ja/ko text is never re-encoded) ---
$patch = Join-Path $dir "diff.patch"
$stat = Join-Path $dir "diff-stat.txt"
$commits = Join-Path $dir "commits.txt"
Invoke-Git diff --no-ext-diff --no-color $mergeBase --output="$patch" @pathspec | Out-Null
Invoke-Git diff --no-ext-diff --no-color $mergeBase --stat=200 --output="$stat" | Out-Null
Invoke-Git log --no-color --stat --output="$commits" "$mergeBase..HEAD" | Out-Null

$untrackedText = if ($untracked.Count) { ($untracked | ForEach-Object { "``$_``" }) -join ", " } else { "none" }
$planText = if ($Plan) { "``" + (Get-RelPath (Resolve-Path -LiteralPath $Plan)) + "``" } else { "none was given; review the change on its own merits and skip plan conformance." }
$lockfileText = if ($lockfileChanged) { "``package-lock.json`` changed but is left out of the diff; check dependency changes with ``git diff $($mergeBase.Substring(0, 10)) -- package.json`` and, if needed, the lockfile itself." } else { "``package-lock.json`` is unchanged." }

# Identity of what is being reviewed: the patch, every untracked file, and the plan.
# Stored with each verdict so a same-round retry can't silently pair verdicts on different code.
$inputParts = @((Get-FileHash -LiteralPath $patch).Hash)
foreach ($f in $untracked) { $inputParts += "$f=" + (Get-FileHash -LiteralPath $f).Hash }
if ($Plan) { $inputParts += "plan=" + (Get-FileHash -LiteralPath $Plan).Hash }
$inputId = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($inputParts -join "`n"))).Substring(0, 12).ToLower()

$uiText = if ($uiOn) {
    (Get-Content -Raw -Encoding utf8 (Join-Path $repo "scripts/review/ui-checklist.md")).
        Replace("{{SNAPSHOTS}}", (Get-RelPath $uiDir) + "/").
        Replace("{{CHECKS}}", (Get-RelPath (Join-Path $uiDir "checks.md")))
} else {
    "## UI & visual design review`n`nThis change touches no page, component, stylesheet or copy file; skip UI review."
}
$promptName = if ($UiAudit) { "ui-audit.md" } else { "prompt.md" }
$prompt = Get-Content -Raw -Encoding utf8 (Join-Path $repo "scripts/review/$promptName")
$vars = [ordered]@{
    "{{UI}}"         = $uiText
    "{{CHECKLIST}}"  = $uiText
    "{{BRANCH}}"     = $branch
    "{{BASE}}"       = $Base
    "{{MERGE_BASE}}" = $mergeBase.Substring(0, 10)
    "{{DIFF}}"       = Get-RelPath $patch
    "{{STAT}}"       = Get-RelPath $stat
    "{{COMMITS}}"    = Get-RelPath $commits
    "{{UNTRACKED}}"  = $untrackedText
    "{{LOCKFILE}}"   = $lockfileText
    "{{PLAN}}"       = $planText
}
foreach ($k in $vars.Keys) { $prompt = $prompt.Replace($k, [string]$vars[$k]) }
$promptFile = Join-Path $dir "prompt.md"
Set-Content -LiteralPath $promptFile -Value $prompt -Encoding utf8

# Short single-line instruction; the full brief is in the file (avoids shell quoting of a long prompt).
$instruction = "Read the file '$(Get-RelPath $promptFile)' in this repository and follow it exactly: it is your complete review brief. Stay read-only. Your final message must be the review report in the format it specifies." +
    $(if ($uiOn) { " It asks you to look at screenshots (PNG files): open them with your image-viewing or file-reading tool." } else { "" })

# --- run reviewers in parallel -------------------------------------------
foreach ($n in $names) {
    # A retry must never be mistaken for the previous attempt's result.
    foreach ($ext in "md", "log", "status") { Remove-Item -LiteralPath (Join-Path $dir "$n.$ext") -ErrorAction SilentlyContinue }
}

$before = Get-TreeFingerprint
$jobs = @()
$started = Get-Date

if ("codex" -in $names) {
    $jobs += Start-Job -Name "codex" -ArgumentList $repo, $codexCmd, $instruction, (Join-Path $dir "codex.md"), (Join-Path $dir "codex.log"), $CodexModel -ScriptBlock {
        param($repo, $cmd, $instruction, $out, $log, $model)
        [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new()
        Set-Location $repo
        $a = @("exec", "--sandbox", "read-only", "--ephemeral", "--output-last-message", $out)
        if ($model) { $a += @("--model", $model) }
        & $cmd @a $instruction *> $log
        $LASTEXITCODE
    }
}

if ("agy" -in $names) {
    # Note: agy --sandbox restricts its terminal but not its file tools; read-only relies on the brief
    # plus the fingerprint check below.
    $jobs += Start-Job -Name "agy" -ArgumentList $repo, $agyCmd, $instruction, (Join-Path $dir "agy.md"), (Join-Path $dir "agy.log"), $AgyModel, $TimeoutMinutes -ScriptBlock {
        param($repo, $cmd, $instruction, $out, $log, $model, $timeout)
        [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new()
        Set-Location $repo
        $a = @("--print", $instruction, "--sandbox", "--disable-slash-commands", "--print-timeout", "$($timeout)m")
        if ($model) { $a += @("--model", $model) }
        & $cmd @a 1> $out 2> $log
        $LASTEXITCODE
    }
}

Write-Host "Round ${Round}: running $($jobs.Name -join ' + ') on $branch vs $Base ... (reports in $(Get-RelPath $dir))"
$null = Wait-Job $jobs -Timeout (($TimeoutMinutes + 2) * 60)

function Get-Verdict([string]$report) {
    # First non-empty line after "## Verdict", case-sensitive, so prose like "cannot approve" never counts.
    try {
        $lines = @(Get-Content -LiteralPath $report -Encoding utf8)
        for ($i = 0; $i -lt $lines.Count - 1; $i++) {
            if ($lines[$i] -match '^\s*#+\s*Verdict\s*$') {
                $next = @($lines[($i + 1)..($lines.Count - 1)] | Where-Object { "$_".Trim() }) | Select-Object -First 1
                if ("$next" -cmatch '^\W*(REQUEST_CHANGES|APPROVE_WITH_NITS|APPROVE)\b') { return $Matches[1] }
                return $null
            }
        }
    } catch { }
    return $null
}

$failed = $false
foreach ($j in $jobs) {
    $report = Join-Path $dir "$($j.Name).md"
    if ($j.State -eq "Running") {
        Stop-Job $j
        $status = "TIMED OUT after $TimeoutMinutes min"
        $failed = $true
    } else {
        $exit = Receive-Job $j -ErrorAction Continue | Select-Object -Last 1
        $hasReport = (Test-Path -LiteralPath $report) -and ((Get-Item -LiteralPath $report).Length -gt 0)
        if ($exit -ne 0 -or -not $hasReport) { $failed = $true }
        $status = "exit $exit" + $(
            if ($hasReport) { $v = Get-Verdict $report; ", verdict: $(if ($v) { $v } else { 'unparsed, read the report' })" }
            else { ", NO REPORT (see $($j.Name).log)" })
    }
    Remove-Job $j -Force
    "- $($j.Name) ($((Get-Date).ToString('s'))) [input $inputId]: $status -> $(Get-RelPath $report)" |
        Set-Content -LiteralPath (Join-Path $dir "$($j.Name).status") -Encoding utf8
}

# summary.md covers every reviewer that has run in this round, including earlier invocations.
$summary = @("# $(if ($UiAudit) { 'UI audit' } else { 'Review round' }) $Round", "", "- Branch: $branch vs $Base ($($mergeBase.Substring(0, 10)))", "- Plan: $planText", "- Input: $inputId",
    "- UI review: $(if ($uiOn) { "on ($uiStatus) -> $(Get-RelPath $uiDir)/" } else { 'off (no UI files changed)' })", "")
foreach ($n in "codex", "agy") {
    $s = Join-Path $dir "$n.status"
    if (-not (Test-Path -LiteralPath $s)) { continue }
    $line = (Get-Content -LiteralPath $s -Encoding utf8 | Select-Object -First 1)
    if ($line -notmatch "\[input $inputId\]") {
        $line += "  **STALE: this verdict is for different code or a different plan; rerun $n in this round.**"
    }
    $summary += $line
}

$tampered = (Get-TreeFingerprint) -ne $before
if ($tampered) {
    $summary += ""
    $summary += "WARNING: HEAD, the index or the working tree changed while reviewers ran ($($started.ToString('s')) onward). A reviewer may have edited files; inspect 'git status', 'git diff' and 'git log' before continuing."
}

$summary | Set-Content -LiteralPath (Join-Path $dir "summary.md") -Encoding utf8
$summary | ForEach-Object { Write-Host $_ }

# 0 = every requested reviewer produced a report (whatever its verdict); 1 = a reviewer failed; 2 = tree changed.
if ($tampered) { exit 2 }
if ($failed) { exit 1 }
exit 0

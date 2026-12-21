# Study Hub AI bridge watcher (v2)
# ---------------------------------------------------------------------------
# Keeps the free "Ask AI" path alive on the PC:
#   1. Magpie local gateway       -> 127.0.0.1:3425
#   2. ai-hub relay (OpenAI API)  -> 127.0.0.1:8899 (with CORS for the site)
#   3. Tunnelmole HTTPS tunnel   -> https://<random>.tunnelmole.net -> 8899
#      (free HTTPS tunnel, much faster than throttled localhost.run)
#   4. Publishes the current public endpoint to the public gist
#      aacfa442254b722d06b78f4ff05e5d86 (file ai-endpoint.json) so the
#      static site on phone/PC can discover the newest URL automatically.
#
# Run manually: pwsh -NoProfile -ExecutionPolicy Bypass -File tools\ai-bridge.ps1
# Scheduled by Windows Task Scheduler ("StudyHub AI Bridge"): at logon and a
# lightweight periodic self-check. Exits quickly when everything is healthy.
# ---------------------------------------------------------------------------

param(
  [switch]$ForceRestart,
  [switch]$NoPublish
)

$ErrorActionPreference = "Continue"

$root = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $root "test-results"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir "ai-bridge.log"
$stateFile = Join-Path $logDir "ai-bridge-state.json"
$tunnelOut = Join-Path $logDir "localhostrun-tunnel.out.log"
$tunnelErr = Join-Path $logDir "localhostrun-tunnel.err.log"

$aiHubRoot = "E:\deepseek-harness\default-workspace\ai-hub"
$relayScript = Join-Path $aiHubRoot "scripts\relay_up.ps1"
$magpieExe = Join-Path $env:LOCALAPPDATA "Programs\magpie\magpie.exe"
$gistId = "aacfa442254b722d06b78f4ff05e5d86"
$model = "dashscope-aliyuncs/deepseek-v4.1-flash-1214"
$origin = "https://lmq-star.github.io"
$localHealth = "http://127.0.0.1:8899/health"
$tunnelProvider = "tunnelmole"
$tunnelHostRegex = "https://[a-zA-Z0-9-]+\.tunnelmole\.net"
$tunnelmoleBin = Join-Path $env:LOCALAPPDATA "StudyHubTools\tunnelmole\node_modules\tunnelmole\dist\bin\tunnelmole.js"

function Write-Log {
  param([string]$Message)
  try {
    if ((Test-Path $logFile) -and ((Get-Item $logFile).Length -gt 1MB)) {
      Move-Item -Force $logFile ($logFile + ".old")
    }
    Add-Content -Path $logFile -Value ((Get-Date).ToString("yyyy-MM-dd HH:mm:ss") + " " + $Message) -Encoding UTF8
  } catch { }
}

function Test-Port {
  param([int]$Port)
  $client = $null
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $ar = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
    if (-not $ar.AsyncWaitHandle.WaitOne(700)) { return $false }
    $client.EndConnect($ar)
    return $true
  } catch {
    return $false
  } finally {
    if ($null -ne $client) { $client.Close() }
  }
}

function Test-HealthUrl {
  param([string]$Url, [int]$TimeoutSec = 8)
  if (-not $Url) { return $false }
  try {
    $r = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec $TimeoutSec -Headers @{
      "Origin" = $origin
      "User-Agent" = "studyhub-ai-bridge/2.0"
    }
    if ($r.StatusCode -ne 200) { return $false }
    if ($r.Content -notmatch '"ok"\s*:\s*true') { return $false }
    $acao = $r.Headers["Access-Control-Allow-Origin"]
    if ($acao) {
      $joined = ($acao -join ",")
      if ($joined -notmatch [regex]::Escape($origin)) { return $false }
    }
    return $true
  } catch {
    return $false
  }
}

function Test-PublicEndpoint {
  param([string]$Endpoint, [int]$Attempts = 2, [int]$TimeoutSec = 6)
  if (-not $Endpoint) { return $false }
  if ($Endpoint -notmatch '^https://') { return $false }
  $health = [regex]::Replace($Endpoint, "/v1/chat/completions$", "/health")
  for ($i = 1; $i -le $Attempts; $i++) {
    if (Test-HealthUrl -Url $health -TimeoutSec $TimeoutSec) { return $true }
    if ($i -lt $Attempts) { Start-Sleep -Seconds 2 }
  }
  return $false
}

function Get-TunnelProcess {
  $procs = @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match "tunnelmole" -and $_.CommandLine -match "8899" } |
    Sort-Object CreationDate -Descending)
  if ($procs.Count -gt 0) { return $procs[0] }
  return $null
}

function Stop-TunnelProcesses {
  $procs = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
    Where-Object {
      ($_.Name -eq "node.exe" -and $_.CommandLine -match "tunnelmole" -and $_.CommandLine -match "8899") -or
      ($_.Name -eq "ssh.exe" -and $_.CommandLine -match "8899" -and ($_.CommandLine -match "localhost\.run" -or $_.CommandLine -match "serveo\.net"))
    })
  foreach ($p in $procs) {
    Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
  }
  if ($procs.Count -gt 0) { Write-Log ("stopped old tunnel process(es): " + (($procs | ForEach-Object { $_.ProcessId }) -join ",")) }
}

function Stop-LegacyServeoTunnels {
  $procs = @(Get-CimInstance Win32_Process -Filter "Name='ssh.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match "serveo\.net" -and $_.CommandLine -match "8899" })
  foreach ($p in $procs) {
    Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
    Write-Log ("stopped legacy Serveo tunnel pid=" + $p.ProcessId)
  }
}

function Ensure-Magpie {
  if (Test-Port 3425) { return $true }
  $procs = @(Get-Process -Name "magpie" -ErrorAction SilentlyContinue)
  if (-not $procs) {
    if (-not (Test-Path $magpieExe)) { Write-Log "magpie.exe not found at $magpieExe"; return $false }
    Start-Process -FilePath $magpieExe -WindowStyle Minimized | Out-Null
    Write-Log "started magpie"
  }
  for ($i = 0; $i -lt 24; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-Port 3425) { return $true }
  }
  if ($procs) {
    $procs | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    if (Test-Path $magpieExe) {
      Start-Process -FilePath $magpieExe -WindowStyle Minimized | Out-Null
      Write-Log "restarted magpie after port 3425 did not open"
      for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Milliseconds 500
        if (Test-Port 3425) { return $true }
      }
    }
  }
  Write-Log "magpie port 3425 still unavailable"
  return $false
}

function Resolve-Pythonw {
  $candidates = @(
    (Join-Path $env:LOCALAPPDATA "Programs\Python\Python312\pythonw.exe"),
    (Join-Path $env:LOCALAPPDATA "Programs\Python\Python312\python.exe")
  )
  foreach ($c in $candidates) { if (Test-Path $c) { return $c } }
  foreach ($name in @("pythonw.exe", "python.exe")) {
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd -and $cmd.Source -notmatch "sandbox_runtime") { return $cmd.Source }
  }
  return ""
}

function Ensure-Relay {
  if (Test-Port 8899) {
    if (Test-HealthUrl -Url $localHealth -TimeoutSec 5) { return $true }
    Start-Sleep -Milliseconds 800
    if (Test-HealthUrl -Url $localHealth -TimeoutSec 5) { return $true }
    Write-Log "port 8899 is open but /health failed; restarting ai-hub relay"
  }
  $procs = @(Get-CimInstance Win32_Process -Filter "Name='python.exe' OR Name='pythonw.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match "hub\.relay" })
  if ($procs) {
    $procs | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 1
  }
  $pythonw = Resolve-Pythonw
  $started = $false
  if ($pythonw) {
    $aiLogs = Join-Path $aiHubRoot "logs"
    New-Item -ItemType Directory -Force -Path $aiLogs | Out-Null
    $out = Join-Path $aiLogs "relay.out.log"
    $err = Join-Path $aiLogs "relay.err.log"
    try {
      $p = Start-Process -FilePath $pythonw -ArgumentList @("-m", "hub.relay") -WorkingDirectory $aiHubRoot `
        -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err -PassThru
      if ($p) { $started = $true; Write-Log ("started ai-hub relay pid=" + $p.Id + " using " + $pythonw) }
    } catch {
      Write-Log ("direct relay start failed: " + $_.Exception.Message)
    }
  }
  if (-not $started -and (Test-Path $relayScript)) {
    & $relayScript | Out-Null
    $started = $true
    Write-Log "started ai-hub relay via relay_up.ps1"
  }
  if (-not $started) { Write-Log "cannot start ai-hub relay (python/script missing)"; return $false }
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 500
    if ((Test-Port 8899) -and (Test-HealthUrl -Url $localHealth -TimeoutSec 3)) { return $true }
  }
  Write-Log "ai-hub relay port 8899 still unavailable"
  return $false
}

function Start-Tunnel {
  Stop-TunnelProcesses
  Start-Sleep -Milliseconds 400
  Remove-Item -Force $tunnelOut, $tunnelErr -ErrorAction SilentlyContinue
  if (-not (Test-Path -LiteralPath $tunnelmoleBin)) { Write-Log ("tunnelmole CLI not found at " + $tunnelmoleBin); return $null }
  $node = Get-Command node.exe -ErrorAction SilentlyContinue
  if (-not $node) { Write-Log "node.exe not found"; return $null }
  try {
    $proc = Start-Process -FilePath $node.Source -ArgumentList @($tunnelmoleBin, "8899") -PassThru -WindowStyle Hidden `
      -RedirectStandardOutput $tunnelOut -RedirectStandardError $tunnelErr -ErrorAction Stop
  } catch {
    Write-Log ("failed to launch tunnelmole: " + $_.Exception.Message)
    return $null
  }
  Write-Log ("launched tunnelmole pid=" + $proc.Id)
  $endpoint = ""
  for ($i = 0; $i -lt 35; $i++) {
    Start-Sleep -Seconds 1
    $text = ""
    try { if (Test-Path $tunnelOut) { $text += [string](Get-Content -Raw $tunnelOut -ErrorAction SilentlyContinue) } } catch { }
    try { if (Test-Path $tunnelErr) { $text += [string](Get-Content -Raw $tunnelErr -ErrorAction SilentlyContinue) } } catch { }
    $m = [regex]::Match($text, $tunnelHostRegex)
    if ($m.Success) {
      $endpoint = $m.Value.TrimEnd("/") + "/v1/chat/completions"
      break
    }
    $proc.Refresh()
    if ($proc.HasExited) {
      Write-Log ("tunnelmole exited early code=" + $proc.ExitCode)
      break
    }
  }
  if ($endpoint) {
    if (Test-PublicEndpoint -Endpoint $endpoint -Attempts 4 -TimeoutSec 6) {
      Write-Log ("new tunnelmole endpoint: " + $endpoint + " pid=" + $proc.Id)
      return @{ endpoint = $endpoint; pid = [int]$proc.Id }
    }
    Write-Log ("tunnelmole URL appeared but public health check failed: " + $endpoint)
  } else {
    Write-Log "tunnelmole tunnel URL did not appear"
  }
  try { $proc.Refresh(); if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue } } catch { }
  return $null
}

function Resolve-Gh {
  $cmd = Get-Command gh -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $pattern = Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Packages\GitHub.cli_*\*\bin\gh.exe"
  $found = Get-ChildItem -Path $pattern -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($found) { return $found.FullName }
  return ""
}

function Publish-Endpoint {
  param([string]$Endpoint)
  if (-not $Endpoint) { return $false }
  if ($NoPublish) { Write-Log "NoPublish set; skipped gist publish"; return $false }
  $json = [ordered]@{
    endpoint = $Endpoint
    model = $model
    provider = $tunnelProvider
    updatedAt = (Get-Date).ToUniversalTime().ToString("o")
  } | ConvertTo-Json -Compress
  $body = @{
    files = @{
      "ai-endpoint.json" = @{ content = $json }
    }
  } | ConvertTo-Json -Depth 6 -Compress
  $gh = Resolve-Gh
  if (-not $gh) { Write-Log "gh not found; cannot publish gist"; return $false }
  try {
    $output = $body | & $gh api --method PATCH ("/gists/" + $gistId) --input - 2>&1
    if ($LASTEXITCODE -eq 0) {
      Write-Log ("published endpoint to gist: " + $Endpoint)
      return $true
    }
    Write-Log ("gh gist update failed, exit " + $LASTEXITCODE + ": " + (($output | Out-String).Trim()))
  } catch {
    Write-Log ("gh gist update error: " + $_.Exception.Message)
  }
  return $false
}

function Read-State {
  if (Test-Path $stateFile) {
    try {
      $raw = Get-Content -Raw $stateFile -ErrorAction SilentlyContinue | ConvertFrom-Json
      $tunnelPid = 0
      if ($raw.tunnelPid) { $tunnelPid = [int]$raw.tunnelPid }
      elseif ($raw.sshPid) { $tunnelPid = [int]$raw.sshPid }
      return @{
        endpoint = [string]$raw.endpoint
        tunnelPid = $tunnelPid
        provider = [string]$raw.provider
        publishedEndpoint = [string]$raw.publishedEndpoint
        publishedModel = [string]$raw.publishedModel
        failCount = [int]$raw.failCount
        gistSynced = [bool]$raw.gistSynced
      }
    } catch { }
  }
  return @{ endpoint = ""; tunnelPid = 0; provider = ""; publishedEndpoint = ""; publishedModel = ""; failCount = 0; gistSynced = $false }
}

function Save-State {
  param($State)
  $out = [ordered]@{
    endpoint = [string]$State.endpoint
    tunnelPid = [int]$State.tunnelPid
    provider = $tunnelProvider
    publishedEndpoint = [string]$State.publishedEndpoint
    publishedModel = [string]$State.publishedModel
    failCount = [int]$State.failCount
    gistSynced = [bool]$State.gistSynced
    updatedAt = (Get-Date).ToUniversalTime().ToString("o")
  }
  $out | ConvertTo-Json -Depth 4 | Set-Content -Path $stateFile -Encoding UTF8
}

function Invoke-Bridge {
  $state = Read-State

  Stop-LegacyServeoTunnels

  if (-not (Ensure-Magpie)) { return }
  if (-not (Ensure-Relay)) { return }

  $proc = Get-TunnelProcess
  $healthy = $false
  if (-not $ForceRestart -and $proc -and $state.endpoint) {
    $healthy = Test-PublicEndpoint -Endpoint $state.endpoint -Attempts 2
    if (-not $healthy) { Write-Log ("public tunnel check failed for " + $state.endpoint + " pid=" + $proc.ProcessId) }
  }

  if (-not $healthy) {
    if ($ForceRestart) { Write-Log "ForceRestart requested" }
    elseif (-not $proc) { Write-Log "no tunnelmole tunnel process; starting a fresh one" }
    else { Write-Log "tunnel unavailable; restarting tunnelmole" }
    $started = Start-Tunnel
    if (-not $started) {
      $state.failCount = [int]$state.failCount + 1
      Save-State $state
      return
    }
    $state.endpoint = [string]$started.endpoint
    $state.tunnelPid = [int]$started.pid
    $state.failCount = 0
    $state.gistSynced = $false
    $state.publishedEndpoint = ""
  } elseif (-not $state.tunnelPid -or $state.tunnelPid -ne [int]$proc.ProcessId) {
    $state.tunnelPid = [int]$proc.ProcessId
    if ($state.provider -ne $tunnelProvider) { $state.gistSynced = $false }
  }

  if (-not $state.gistSynced -or $state.publishedEndpoint -ne $state.endpoint -or $state.publishedModel -ne $model) {
    if (Publish-Endpoint $state.endpoint) {
      $state.gistSynced = $true
      $state.publishedEndpoint = $state.endpoint
      $state.publishedModel = $model
    }
  }

  Save-State $state
}

$mutex = New-Object System.Threading.Mutex($false, "Local\StudyHubAIBridge")
$acquired = $false
try {
  try { $acquired = $mutex.WaitOne(0) } catch { $acquired = $false }
  if ($acquired) { Invoke-Bridge }
} catch {
  Write-Log ("watcher error: " + $_.Exception.Message)
} finally {
  if ($acquired) { try { $mutex.ReleaseMutex() } catch { } }
  $mutex.Dispose()
}
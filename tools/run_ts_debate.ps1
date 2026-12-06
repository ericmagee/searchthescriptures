param(
  [string]$Topic = 'Did Christ have a biological father?',
  [string]$DefenderEngine = 'minimax4',
  [string]$DefenderFam = 'openrouter',
  [string]$ChallengerEngine = 'spark',
  [string]$ChallengerFam = 'meta',
  [string]$ResumeToken = '',
  [string]$BaseUrl = 'https://bhffmkginddovmdcpnty.supabase.co/functions/v1/debate-engine-ts'
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Net.Http

$token = $env:ENGINE_AUTH_TOKEN
if (-not $token) {
  $sec = Read-Host 'Enter ENGINE_AUTH_TOKEN (hidden)' -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try {
    $token = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}
if ($token) {
  $token = $token.Trim().Trim('"').Trim("'")
  $token = ($token -replace '^(?i)Bearer\s+', '').Trim()
}
if (-not $token) {
  throw 'ENGINE_AUTH_TOKEN is required.'
}
Write-Host ("[{0}] Auth token loaded ({1} chars)." -f (Get-Date -Format 'HH:mm:ss'), $token.Length) -ForegroundColor DarkGray

$httpClient = New-Object System.Net.Http.HttpClient
$httpClient.Timeout = [TimeSpan]::FromSeconds(420)

function Invoke-StagePost([string]$Url, [string]$JsonBody) {
  for ($attempt = 1; $attempt -le 3; $attempt++) {
    $req = $null
    $resp = $null
    $respStream = $null
    $reader = $null
    try {
      $req = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::Post, $Url)
      $req.Headers.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue('Bearer', $token)
      $req.Headers.Accept.Add((New-Object System.Net.Http.Headers.MediaTypeWithQualityHeaderValue('application/x-ndjson')))
      $req.Content = New-Object System.Net.Http.StringContent($JsonBody, [System.Text.Encoding]::UTF8, 'application/json')

      $resp = $httpClient.SendAsync($req, [System.Net.Http.HttpCompletionOption]::ResponseHeadersRead).GetAwaiter().GetResult()
      $statusCode = [int]$resp.StatusCode
      if (-not $resp.IsSuccessStatusCode) {
        $errBody = $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        if ($attempt -lt 3 -and ($statusCode -in 429, 502, 503, 504)) {
          Write-Warning "Transient HTTP error (attempt $attempt/3, HTTP $statusCode): $errBody -- retrying in 5s..."
          Start-Sleep -Seconds 5
          continue
        }
        throw "Request failed (HTTP $statusCode): $errBody"
      }

      $mediaType = if ($resp.Content.Headers.ContentType) { $resp.Content.Headers.ContentType.MediaType } else { '' }
      if ($mediaType -ieq 'application/x-ndjson') {
        $respStream = $resp.Content.ReadAsStreamAsync().GetAwaiter().GetResult()
        $reader = New-Object System.IO.StreamReader($respStream, [System.Text.Encoding]::UTF8)
        $resultData = $null
        $streamErr = $null
        $streamErrStatus = $null

        while ($null -ne ($line = $reader.ReadLine())) {
          $trimmed = $line.Trim()
          if (-not $trimmed) { continue }
          $evt = $trimmed | ConvertFrom-Json
          if ($evt.type -eq 'started') {
            Write-Host ("[{0}] ... started {1}" -f (Get-Date -Format 'HH:mm:ss'), $evt.stage) -ForegroundColor DarkGray
          } elseif ($evt.type -eq 'heartbeat') {
            $sec = [int][Math]::Round(([double]$evt.elapsed_ms) / 1000.0)
            Write-Host ("[{0}] ... still running {1} ({2}s)" -f (Get-Date -Format 'HH:mm:ss'), $evt.stage, $sec) -ForegroundColor DarkGray
          } elseif ($evt.type -eq 'result') {
            $resultData = $evt.data
          } elseif ($evt.type -eq 'error') {
            $streamErr = [string]$evt.error
            $streamErrStatus = $evt.status
          }
        }

        if ($streamErr) {
          if ($attempt -lt 3 -and ($null -eq $streamErrStatus -or [int]$streamErrStatus -in 429, 502, 503, 504)) {
            Write-Warning "Transient stream error (attempt $attempt/3, HTTP $streamErrStatus): $streamErr -- retrying in 5s..."
            Start-Sleep -Seconds 5
            continue
          }
          throw "Stream failed (HTTP $streamErrStatus): $streamErr"
        }

        if ($null -ne $resultData) {
          return $resultData
        }

        if ($attempt -lt 3) {
          Write-Warning "NDJSON stream ended without result (attempt $attempt/3) -- retrying in 5s..."
          Start-Sleep -Seconds 5
          continue
        }
        throw 'NDJSON stream ended without result payload.'
      }

      $fullText = $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
      return ($fullText | ConvertFrom-Json)
    } catch {
      $detail = $_.Exception.Message
      if ($attempt -lt 3 -and ($detail -notmatch '^Request failed \(HTTP 4\d\d\)' -and $detail -notmatch '^Stream failed \(HTTP 4\d\d\)')) {
        Write-Warning "Transient error (attempt $attempt/3): $detail -- retrying in 5s..."
        Start-Sleep -Seconds 5
        continue
      }
      throw
    } finally {
      if ($reader) { $reader.Dispose() }
      if ($respStream) { $respStream.Dispose() }
      if ($resp) { $resp.Dispose() }
      if ($req) { $req.Dispose() }
    }
  }
}

try {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $res = $null

  if ($ResumeToken) {
    Write-Host ("[{0}] Resuming run {1} ..." -f (Get-Date -Format 'HH:mm:ss'), $ResumeToken) -ForegroundColor Cyan
    $stepBody = @{ run_token = $ResumeToken; auto_chain = $false; stream = $true } | ConvertTo-Json -Compress
    $res = Invoke-StagePost "$BaseUrl/v1/debate/step" $stepBody
  } else {
    Write-Host ("[{0}] Starting TypeScript debate: {1} (Oracle) vs {2} (Plain) on '{3}'" -f (Get-Date -Format 'HH:mm:ss'), $DefenderEngine, $ChallengerEngine, $Topic) -ForegroundColor Cyan
    $startBody = @{
      topic      = $Topic
      defender   = @{ engine = $DefenderEngine; profile = 'oracle'; fam = $DefenderFam }
      challenger = @{ engine = $ChallengerEngine; profile = 'plain'; fam = $ChallengerFam }
      auto_chain = $false
      stream     = $true
    } | ConvertTo-Json -Depth 5 -Compress
    $res = Invoke-StagePost "$BaseUrl/v1/debate/start" $startBody
  }

  $runToken = $res.run_token
  Write-Host ("[{0}] Run token: {1} | Next stage: {2} | Completed: {3}" -f (Get-Date -Format 'HH:mm:ss'), $runToken, $res.stage_cursor, ($res.completed_stages -join ',')) -ForegroundColor Green

  while (-not $res.done) {
    $stepBody = @{ run_token = $runToken; auto_chain = $false; stream = $true } | ConvertTo-Json -Compress
    $res = Invoke-StagePost "$BaseUrl/v1/debate/step" $stepBody
    $lastStage = if ($res.completed_stages -and $res.completed_stages.Count -gt 0) { $res.completed_stages[$res.completed_stages.Count - 1] } else { '-' }
    Write-Host ("[{0}] Elapsed {1:mm\:ss} | Finished: {2} -> Next: {3} | Calls: {4} | Done: {5}" -f (Get-Date -Format 'HH:mm:ss'), $sw.Elapsed, $lastStage, $res.stage_cursor, $res.call_costs_count, $res.done) -ForegroundColor Yellow
  }

  $sw.Stop()
  Write-Host ''
  Write-Host ("=== RUN FINISHED in {0:mm\:ss} ===" -f $sw.Elapsed) -ForegroundColor Cyan
  $res | ConvertTo-Json -Depth 6
} finally {
  if ($httpClient) { $httpClient.Dispose() }
}

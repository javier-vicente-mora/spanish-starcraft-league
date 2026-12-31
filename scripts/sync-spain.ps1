param(
  [switch]$FromJsonClipboard,
  [string]$JsonFile,
  [string]$Json,
  [string]$Authorization = $env:SB_AUTH_HEADER,
  [switch]$IncludeLadder,
  [string]$LadderFile,
  [string]$Channel = '75',
  [string]$OutputFile = (Join-Path $PSScriptRoot '..\js\chat-members.js')
)

$ErrorActionPreference = 'Stop'
$offlineMode = $FromJsonClipboard -or $JsonFile -or $Json

if ($offlineMode) {
  if ($JsonFile) { $rawText = Get-Content -LiteralPath $JsonFile -Raw }
  elseif ($Json) { $rawText = $Json }
  else {
    try { $rawText = (Get-Clipboard -Raw) } catch { throw 'No se pudo leer el portapapeles. Usa -JsonFile <ruta>.' }
  }
  if (-not $rawText -or -not $rawText.Trim()) { throw 'No hay JSON que procesar.' }
  $rawText = $rawText.Trim()
  try { $payload = $rawText | ConvertFrom-Json }
  catch {
    $lines = $rawText -split '[\r\n,;]+' | ForEach-Object { $_.Trim() } | Where-Object { $_ }
    if (-not $lines.Count) { throw 'El texto no es JSON válido ni contiene nicks.' }
    $payload = @{ users = @($lines) }
  }
} elseif ($Authorization) {
  $Authorization = ($Authorization -replace '^\s*authorization\s*:\s*', '').Trim()
  if ($Authorization -notmatch '^Bearer\s+\S+') { $Authorization = "Bearer $Authorization" }
  $headers = @{ Authorization = $Authorization; Accept = 'application/json' }
  $response = Invoke-WebRequest -Uri "https://shieldbattery.net/api/1/chat/$Channel/users3" -Headers $headers -UseBasicParsing -TimeoutSec 25
  if ($response.StatusCode -ne 200) { throw "users3 devolvió HTTP $($response.StatusCode)" }
  $payload = $response.Content | ConvertFrom-Json
} else {
  throw 'Usa -FromJsonClipboard o -JsonFile <ruta> (sin red ni credenciales), o define SB_AUTH_HEADER / pasa -Authorization para sincronizar en vivo.'
}

$rawUsers = @()
if ($payload -is [array]) { $rawUsers = @($payload) }
elseif ($payload.users) { $rawUsers = @($payload.users) }
elseif ($payload.memberIds) { $rawUsers = @($payload.memberIds | ForEach-Object { @{ id = [string]$_ } }) }
elseif ($payload.userInfos) { $rawUsers = @($payload.userInfos) }
elseif ($payload -is [string]) { $rawUsers = @($payload) }

$infos = @{}
if ($payload.users) {
  foreach ($u in @($payload.users)) {
    if ($u -and $u.id -and ($u.name -or $u.nick -or $u.avatarUrl)) { $infos[[string]$u.id] = $u }
  }
}

if (-not $offlineMode) {
  $ids = @($rawUsers | ForEach-Object {
    if ($_ -is [string] -or $_ -is [int] -or $_ -is [long]) { [string]$_ }
    elseif ($_.id) { [string]$_.id }
    elseif ($_.userId) { [string]$_.userId }
  } | Where-Object { $_ -match '^\d+$' } | Select-Object -Unique)
  for ($i = 0; $i -lt $ids.Count; $i += 80) {
    $batch = @($ids | Select-Object -Skip $i -First 80)
    $query = ($batch | ForEach-Object { "u=$_" }) -join '&'
    try {
      $infoRes = Invoke-WebRequest -Uri "https://shieldbattery.net/api/1/users/batch-info?$query" -Headers @{ Accept = 'application/json' } -UseBasicParsing -TimeoutSec 25
      if ($infoRes.StatusCode -eq 200) {
        $infoData = $infoRes.Content | ConvertFrom-Json
        foreach ($u in @($infoData.userInfos)) { $infos[[string]$u.id] = $u }
      }
    } catch { Write-Warning "No se pudo enriquecer el bloque ${i}: $($_.Exception.Message)" }
  }
}

$prevRaw = ''
if (Test-Path -LiteralPath $OutputFile) { $prevRaw = Get-Content -LiteralPath $OutputFile -Raw }
$existingUsers = @()
if ($prevRaw) {
  $jsonPart = $prevRaw -replace '^\s*window\.SSL_CHAT_MEMBERS\s*=\s*', '' -replace ';\s*$', ''
  try { $prev = $jsonPart | ConvertFrom-Json; if ($prev.users) { $existingUsers = @($prev.users) } } catch {}
}

function Get-MemberParts($u) {
  if ($u -is [string] -or $u -is [int] -or $u -is [long]) {
    return [pscustomobject]@{ id = [string]$u; name = ''; avatarUrl = '' }
  }
  if (-not $u) { return $null }
  $id = if ($null -ne $u.id) { [string]$u.id } elseif ($null -ne $u.userId) { [string]$u.userId } else { '' }
  $name = if ($u.name) { [string]$u.name } elseif ($u.nick) { [string]$u.nick } elseif ($u.displayName) { [string]$u.displayName } else { '' }
  $avatar = if ($u.avatarUrl) { [string]$u.avatarUrl } elseif ($u.avatar) { [string]$u.avatar } else { '' }
  return [pscustomobject]@{ id = $id; name = $name; avatarUrl = $avatar }
}

$merged = New-Object System.Collections.Generic.List[object]
$seen = New-Object 'System.Collections.Generic.HashSet[string]'
foreach ($item in @($existingUsers) + @($rawUsers)) {
  $part = Get-MemberParts $item
  if (-not $part) { continue }
  $info = if ($part.id -and $infos.ContainsKey($part.id)) { $infos[$part.id] } else { $null }
  if ($info) {
    $infoPart = Get-MemberParts $info
    if ($infoPart.name) { $part.name = $infoPart.name }
    if ($infoPart.avatarUrl) { $part.avatarUrl = $infoPart.avatarUrl }
  }
  $key = if ($part.id -match '^\d+$') { "id:$($part.id)" }
         elseif ($part.name) { "nick:$($part.name.ToLowerInvariant())" }
         elseif ($part.id) { "raw:$($part.id)" }
         else { '' }
  if (-not $key -or -not $seen.Add($key)) { continue }
  $merged.Add([pscustomobject]@{
    id = $part.id
    name = $part.name
    avatarUrl = $part.avatarUrl
  })
}

$ladderRows = @()
if ($LadderFile -or $IncludeLadder) {
  if ($LadderFile) { $ladderJson = Get-Content -LiteralPath $LadderFile -Raw }
  else {
    $ladderRes = Invoke-WebRequest -Uri 'https://shieldbattery.net/api/1/ladder/1v1' -Headers @{ Accept = 'application/json' } -UseBasicParsing -TimeoutSec 40
    if ($ladderRes.StatusCode -ne 200) { throw "ladder 1v1 devolvió HTTP $($ladderRes.StatusCode)" }
    $ladderJson = $ladderRes.Content
  }
  $ladder = $ladderJson | ConvertFrom-Json
  $memberIds = @($merged | ForEach-Object { $_.id } | Where-Object { $_ -match '^\d+$' })
  $ladderRows = @($ladder.players | Where-Object { $memberIds -contains [string]$_.userId })
  foreach ($u in @($ladder.users)) {
    if ($memberIds -contains [string]$u.id) { $infos[[string]$u.id] = $u }
  }
  foreach ($m in $merged) {
    $info = if ($m.id -and $infos.ContainsKey($m.id)) { $infos[$m.id] } else { $null }
    if ($info) {
      $infoPart = Get-MemberParts $info
      if ($infoPart.name) { $m.name = $infoPart.name }
      if ($infoPart.avatarUrl) { $m.avatarUrl = $infoPart.avatarUrl }
    }
  }
}

$result = [pscustomobject]@{
  updatedAt = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  onlineOnly = $false
  users = $merged.ToArray()
  players = $ladderRows
  lastUpdated = if ($ladder) { $ladder.lastUpdated } else { $null }
  season = if ($ladder) { $ladder.season } else { $null }
}
$js = 'window.SSL_CHAT_MEMBERS = ' + ($result | ConvertTo-Json -Depth 8 -Compress) + ';' + [Environment]::NewLine
[IO.File]::WriteAllText((Resolve-Path -LiteralPath $OutputFile), $js, (New-Object System.Text.UTF8Encoding($false)))
Write-Output "OK: $($merged.Count) miembro(s) de #Spain (online + desconectados) escritos en $OutputFile"

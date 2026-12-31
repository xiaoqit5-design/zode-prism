param([string]$Executable)
$ErrorActionPreference = 'Stop'
$currentSession = [Diagnostics.Process]::GetCurrentProcess().SessionId
$mains = @(Get-CimInstance Win32_Process -Filter "Name='ZCode.exe'" | Where-Object {
  $_.SessionId -eq $currentSession -and $_.ExecutablePath -eq $Executable -and
  $_.CommandLine -notmatch '(?:^|\s)--type=' -and
  $_.CommandLine -notmatch '(?:\.cjs|\.mjs|\.js)(?:"|\s|$)'
})
$listeners = @()
foreach ($main in $mains) {
  if ($main.CommandLine -match '(?:^|\s)--remote-debugging-port=(\d+)(?:\s|$)') {
    $requestedPort = [int]$Matches[1]
    $listeners += @(Get-NetTCPConnection -State Listen -OwningProcess $main.ProcessId -ErrorAction SilentlyContinue |
      Where-Object { $_.LocalAddress -eq '127.0.0.1' -and ($requestedPort -eq 0 -or $_.LocalPort -eq $requestedPort) } |
      ForEach-Object { [int]$_.LocalPort })
  }
}
@{ running=($mains.Count -gt 0); pids=@($mains | ForEach-Object { $_.ProcessId }); ports=@($listeners) } | ConvertTo-Json -Compress

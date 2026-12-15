#!/usr/bin/env pwsh
<# Stop only the isolated standalone instance (ports 3101/5174). #>
foreach ($port in @(3101, 5174)) {
  $listeners = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  foreach ($procId in ($listeners | Select-Object -ExpandProperty OwningProcess -Unique)) {
    Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
  }
}
'Standalone SiroTest stopped.'

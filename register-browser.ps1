param([string]$Binary='nervodive.exe')
$ErrorActionPreference='Stop'
$exe=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot $Binary)).Path
$manifest=Join-Path $PSScriptRoot 'native-host.json'
$key='HKCU:\Software\Google\Chrome\NativeMessagingHosts\live.codevs.nervodive'
if ((Test-Path -LiteralPath $key) -and (Get-Item -LiteralPath $key).GetValue('') -ne $manifest) { throw 'Another NervoDive host exists.' }
$obj=@{name='live.codevs.nervodive';description='NervoDive Blood modules';path=$exe;type='stdio';allowed_origins=@('chrome-extension://noanfdpkcnebcaiaidnpehfknnkopfpe/')}
[IO.File]::WriteAllText($manifest,($obj|ConvertTo-Json),[Text.UTF8Encoding]::new($false))
if (!(Test-Path -LiteralPath $key)) {New-Item -Path $key -Force | Out-Null}
Set-Item -LiteralPath $key -Value $manifest

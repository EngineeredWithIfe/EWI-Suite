$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$base=Join-Path $HOME '.ewi\releases'
$dest=Join-Path $base '89d5b532a677'
$launch='Start EWI Suite (Windows).bat'
function Verified([string]$path,[string]$hash) {
    (Test-Path -LiteralPath $path -PathType Leaf) -and ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -eq $hash)
}
function Start-Suite([string]$dir) {
    $bat=Join-Path $dir $launch
    if ((Verified $bat 'a7f03521aa5746b0c5e04b085abfe8221ffa33e9181fed87bbe2883f886c165e') -and (Verified (Join-Path $dir 'setup.py') 'a3696aabee31f59527ed2a936672686b2cd4aae2969f742b2864d276253b5bd2')) {
        Write-Host "Opening $dir"
        & $bat
        if ($LASTEXITCODE) { throw 'Setup stopped. See the message above.' }
        return
    }
    throw "Incomplete setup files"
}
Write-Host 'Looking for EWI Suite...'
$known=Join-Path $dest 'EWI-Suite'
if (Verified (Join-Path $known $launch) 'a7f03521aa5746b0c5e04b085abfe8221ffa33e9181fed87bbe2883f886c165e') {
    if (Verified (Join-Path $known 'setup.py') 'a3696aabee31f59527ed2a936672686b2cd4aae2969f742b2864d276253b5bd2') { Start-Suite $known; return }
}
$roots=@((Join-Path $HOME 'Downloads'),[Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('MyDocuments'))
$zip=$null
foreach ($dir in $roots) {
    if (!$dir -or !(Test-Path -LiteralPath $dir)) { continue }
    foreach ($item in (Get-ChildItem -LiteralPath $dir -File -Recurse -Depth 3 -Filter $launch -ErrorAction SilentlyContinue)) {
        if ((Verified $item.FullName 'a7f03521aa5746b0c5e04b085abfe8221ffa33e9181fed87bbe2883f886c165e') -and (Verified (Join-Path $item.DirectoryName 'setup.py') 'a3696aabee31f59527ed2a936672686b2cd4aae2969f742b2864d276253b5bd2')) {
            Start-Suite $item.DirectoryName
            return
        }
    }
    if (!$zip) {
        foreach ($item in (Get-ChildItem -LiteralPath $dir -File -Recurse -Depth 3 -Filter '*ewi*suite*.zip' -ErrorAction SilentlyContinue)) {
            if (Verified $item.FullName '89d5b532a677e720947c365f579d23e3992de94ab23c9382bf7b5c31b5c81e73') { $zip=$item.FullName; break }
        }
    }
}
$tmp=Join-Path $base ([guid]::NewGuid().ToString())
New-Item -Type Directory -Path $tmp -Force | Out-Null
try {
    $file=Join-Path $tmp 'verified.zip'
    if ($zip) { Copy-Item -LiteralPath $zip -Destination $file }
    else { Write-Host 'Downloading the current Suite...'; Invoke-WebRequest -UseBasicParsing 'https://engineeredwithife.github.io/EWI-Suite/downloads/ewi-suite.zip?v=89d5b532a677' -OutFile $file }
    if (!(Verified $file '89d5b532a677e720947c365f579d23e3992de94ab23c9382bf7b5c31b5c81e73')) { throw 'Download changed. Refresh the Setup page and copy its new command.' }
    Write-Host 'Checking and extracting files...'
    $new=Join-Path $tmp 'new'
    Expand-Archive -LiteralPath $file -DestinationPath $new
    if (Test-Path -LiteralPath $dest) { Move-Item -LiteralPath $dest -Destination ($dest+'.previous.'+[guid]::NewGuid()) }
    Move-Item -LiteralPath $new -Destination $dest
} finally { Remove-Item -LiteralPath $tmp -Recurse -Force }
Start-Suite $known

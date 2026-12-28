@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
if not defined EWI_HOME set "EWI_HOME=%USERPROFILE%\.ewi"
set "ARCH=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "ARCH=%PROCESSOR_ARCHITEW6432%"
echo EWI Suite - Windows %ARCH%
set "BASE=%EWI_HOME%\runtime-win-%ARCH%"
set "PY=%BASE%\python\python.exe"
if exist "%PY%" (
  "%PY%" -I -c "import ssl,venv,ensurepip,sqlite3" >nul 2>&1
  if not errorlevel 1 goto launch
)
if "%EWI_PRIVATE_PYTHON%"=="1" goto download
for %%V in (3.12 3.13 3.11 3.10) do (
  py -%%V -I -c "import ssl,venv,ensurepip,sqlite3" >nul 2>&1
  if not errorlevel 1 (
    py -%%V -I setup.py
    if errorlevel 1 goto fail
    exit /b 0
  )
)
for /f "delims=" %%P in ('where python.exe 2^>nul ^| findstr /i /v WindowsApps') do (
  "%%P" -I -c "import ssl,sys,venv,ensurepip,sqlite3;sys.exit(not (3,10)<=sys.version_info[:2]<=(3,13))" >nul 2>&1
  if not errorlevel 1 (
    set "PY=%%P"
    goto launch
  )
)
:download
set "EWI_TARGET="
@WINHASHES@
if not defined EWI_TARGET goto fail
echo Getting private Python 3.12 for EWI...
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; $tmp=$env:BASE+'-'+[guid]::NewGuid(); New-Item -Type Directory -Path $tmp -Force | Out-Null; $f=Join-Path $tmp 'python.tgz'; Invoke-WebRequest -UseBasicParsing ('@PYURL@'+$env:EWI_TARGET+'-pc-windows-msvc-install_only_stripped.tar.gz') -OutFile $f; if((Get-FileHash -LiteralPath $f).Hash -ne $env:EWI_HASH){throw 'Invalid download'}; tar.exe -xzf $f -C $tmp; if($LASTEXITCODE -or !(Test-Path -LiteralPath (Join-Path $tmp 'python\python.exe'))){throw 'Unable to extract Python'}; Remove-Item -LiteralPath $f; if(Test-Path -LiteralPath $env:BASE){Move-Item -LiteralPath $env:BASE -Destination ($tmp+'.previous')}; Move-Item -LiteralPath $tmp -Destination $env:BASE"
if errorlevel 1 goto fail
:launch
"%PY%" -I setup.py
if not errorlevel 1 exit /b 0
:fail
echo Setup stopped. Check your internet connection and free space, then reopen.
echo If needed, install Python 3.12 from https://www.python.org/downloads/
pause
exit /b 1

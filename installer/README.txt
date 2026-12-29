EWI Suite | Start here

1. Extract the ZIP. Windows users should choose Extract All before opening it.
2. Inside EWI-Suite, open the file for your system.
   Mac       Start EWI Suite (Mac).command
   Windows   Start EWI Suite (Windows).bat
   Linux     Start EWI Suite (Linux).sh  (choose Run in Terminal)
3. Keep the window open. Setup checks Python and installs missing tools.
   Allow several minutes on the first run. Type a menu number and press Enter.
   Use Enter to stop the selected apps, R to repair, or Q to quit.

If your computer opens the file as text, visit the Setup section of
https://engineeredwithife.github.io/EWI-Suite/ and use the command instead.
The command finds matching releases in Downloads, Desktop and Documents.
It can also get a verified copy. Only run commands you trust.

First setup needs internet access, free disk space and permission to run downloaded
software. Use a supported desktop with Bash, curl and tar (macOS or Linux),
or Windows 10/11 with Windows PowerShell 5.1 and tar.exe. The command also
uses unzip or bsdtar on Unix. Python 3.10–3.13 with venv can be reused.
Otherwise setup downloads checksum-verified standalone CPython 3.12 from
Astral's python-build-standalone releases into your own .ewi folder.
Python tools are installed from PyPI in .ewi/suite-venv. The installer checks
FFmpeg, FFprobe, Deno and curl. Some tools have limited platform support.
If tools fail, use R after reconnecting. On Linux, install curl, ffmpeg or
deno through your distribution if a compatible package is unavailable.
A first transcription can also download a speech model.

Keep your own files outside the app folder. Repair checks the shipped files,
preserves changed copies under .previous names and restores the matching
release when available. If the release changed, use the latest site command.
Do not disable security protections. If blocked, ask your administrator.

On Mac, choose 18 or type dock for EWI Dock at http://localhost:8716/.
All apps includes it on macOS. Use its local switch to enable trackpad controls.

"""Run on each desktop OS in a disposable home. Requires network on first run."""
from pathlib import Path
import os,sys,tempfile,subprocess,shutil,hashlib,json
downloads=Path(__file__).resolve().parents[1]/'downloads'
archive=downloads/'ewi-suite.zip'
assert hashlib.sha256(archive.read_bytes()).hexdigest()==json.loads((downloads/'version.json').read_text())['sha256']
with tempfile.TemporaryDirectory() as tmp:
    home=Path(tmp)/'First user'
    folder=home/'Downloads'
    folder.mkdir(parents=True)
    shutil.copyfile(archive,folder/'EWI-Suite (2).zip')
    env=dict(os.environ,HOME=str(home),USERPROFILE=str(home),EWI_HOME=str(home/'.ewi'),EWI_PRIVATE_PYTHON='1')
    cmd=['powershell.exe','-NoProfile','-File',str(downloads/'find.ps1')] if os.name=='nt' else ['bash',str(downloads/'find.sh')]
    for i in range(2):
        proc=subprocess.run(cmd,env=env,cwd=tmp,input=b'q\n',capture_output=True,timeout=800)
        out=proc.stdout.decode(errors='replace')
        print(out[-1200:],proc.stderr.decode(errors='replace')[-900:])
        assert proc.returncode==0 and 'Ready. All checks passed.' in out
        assert '2  EWI Trading Command Center (ETCC)' in out and '1  All apps' in out
        if i:assert 'Installing ' not in out and 'extracting' not in out
        else:assert 'extracting' in out and 'Getting private Python' in out

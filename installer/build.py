from pathlib import Path as P
import hashlib,datetime,json,re,zipfile,io,os
os.chdir(P(__file__).resolve().parent)
D=P('../downloads')
zipfile_path=D/'ewi-suite.zip'
sha=lambda data:hashlib.sha256(data).hexdigest()
pins=json.loads(P('python.json').read_text())
url='https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.12.16%2B20261215-'
bash='\n'.join('    '+t+') hash='+v+';;' for t,v in pins.items() if 'windows' not in t)
win='\n'.join('if /i "%ARCH%"=="'+arch+'" (set "EWI_TARGET='+t+'" & set "EWI_HASH='+pins[t+'-pc-windows-msvc']+'")' for arch,t in [('AMD64','x86_64'),('ARM64','aarch64'),('x86','i686')])
sh=P('run.sh').read_text().replace('@HASHES@',bash).replace('@PYURL@',url).encode()
bat=P('run.bat').read_text().replace('@WINHASHES@',win).replace('@PYURL@',url.replace('%','%%')).replace('\n','\r\n').encode()
apps=[]
names=['EWI Trading Command Center','Lens','Mind','Reel','Cosmos','Cut','Pulse','DJ','Forge','Grid','Matrix','Scholar','Stat','Browser Cloud','ClipForge','Folio']
for name,port in zip(names,[8642,8720,8710,8704,8706,8709,8713,8714,8708,8705,8707,8712,8711,8701,8703,8715]):
 folder={8642:'ewi-trading-platform',8701:'working-samples/01-browser-cloud',8703:'working-samples/03-clipforge'}.get(port,'ewi-'+name.lower())
 apps.append((name,folder,'server.py' if port in (8642,8701,8703) else 'serve.py',port))
# Ship only the portable files. Never copy machine preferences or inventory.
dock_files = ['ewi-dock/eq.applescript', 'ewi-dock/EWITrackpad.app/Contents/Info.plist', 'ewi-dock/EWITrackpad.app/Contents/MacOS/EWITrackpad', 'ewi-dock/EWITrackpad.app/Contents/_CodeSignature/CodeResources', 'ewi-dock/README.txt', 'ewi-dock/Start EWI Dock (Mac).command', 'ewi-dock/fixture.webm', 'ewi-dock/index.html', 'ewi-dock/native.js', 'ewi-dock/player.js', 'ewi-dock/serve.py']
with zipfile.ZipFile(zipfile_path) as old:
 files={n.split('/',1)[1]:old.read(n) for n in old.namelist() if '/ewi-dock/' not in n and not n.endswith('/') and n.startswith('EWI-Suite/')}
 for n in dock_files:files[n]=old.read('EWI-Suite/'+n)
apps.append(('EWI Dock','ewi-dock','serve.py',8716))
for n in ['suite-files.json','setup.py']:files.pop(n,None)
for name,body in [('Mac).command',sh),('Linux).sh',sh),('Windows).bat',bat)]:files['Start EWI Suite ('+name]=body
for n in ('README.txt','requirements.txt'):files[n]=P(n).read_bytes()
for _,folder,script,_ in apps:assert folder+'/'+script in files
manifest=json.dumps({n:sha(v) for n,v in files.items()},sort_keys=True).encode()
files['suite-files.json']=manifest
setup=P('setup.py').read_text().replace('@DIGEST@',sha(manifest)).replace('[]  # generated',repr(apps)).encode()
files['setup.py']=setup
with zipfile.ZipFile(zipfile_path.with_suffix('.tmp'),'w',zipfile.ZIP_DEFLATED) as z:
 for n,data in files.items():
  info=zipfile.ZipInfo('EWI-Suite/'+n)
  info.external_attr=(0o100755 if n in ('ewi-lens/ocr','ewi-dock/EWITrackpad.app/Contents/MacOS/EWITrackpad') or n.endswith(('.command','.sh')) else 0o100644)<<16
  z.writestr(info,data,compress_type=zipfile.ZIP_DEFLATED)
zipfile_path.with_suffix('.tmp').replace(zipfile_path)
digest=sha(zipfile_path.read_bytes())
version=digest[:12]
def script(name):
 data=P(name).read_text()
 for k,v in dict(MAC=sha(sh),LINUX=sha(sh),WIN=sha(bat),ZIP=digest,SETUP=sha(setup),VERSION=version).items():data=data.replace('@'+k+'@',v)
 (D/name).write_bytes(data.encode())
 return sha(data.encode())
s=script('find.sh')
w=script('find.ps1')
site='https://engineeredwithife.github.io/EWI-Suite/downloads/'
commands={}
for key,tool in [('mac','shasum -a 256'),('linux','sha256sum')]:
 commands[key]=f'''( f=$(mktemp) && trap 'rm -f "$f"' EXIT && curl -fsSL --retry 2 '{site}find.sh?v={version}' -o "$f" && echo "{s}  $f" | {tool} -c - && bash "$f" )'''
commands['win']=f"""& {{ $f=New-TemporaryFile; try {{ Invoke-WebRequest -UseBasicParsing '{site}find.ps1?v={version}' -OutFile $f.FullName; if ((Get-FileHash -LiteralPath $f.FullName).Hash -ne '{w}') {{throw 'Refresh Setup and copy again'}}; & ([scriptblock]::Create([IO.File]::ReadAllText($f.FullName))) }} finally {{ Remove-Item -LiteralPath $f.FullName }} }}"""
for path,var in [('../ewi-runhelp.js','CMD'),('../ewi-home-update.js','LAUNCH_CMD')]:
 p=P(path)
 p.write_text(re.sub('  var '+var+' = .*',lambda _:'  var '+var+' = '+json.dumps(commands)+';',p.read_text()))
stamp=datetime.datetime.now(datetime.timezone.utc)
(D/'version.json').write_text(json.dumps(dict(version=stamp.strftime('%Y%m%d-%H%M%S'),bytes=zipfile_path.stat().st_size,sha256=digest,built=stamp.strftime('%Y-%m-%dT%H:%M:%SZ')),indent=2)+'\n')

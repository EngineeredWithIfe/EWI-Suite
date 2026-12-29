"""Local setup and launcher. Requires only the standard library to start."""
import hashlib, json, os, platform, shutil, socket, subprocess as sp, sys, time
import tempfile, urllib.request, webbrowser, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HOME = Path(os.getenv('EWI_HOME') or Path.home()/'.ewi').resolve()
WIN = os.name == 'nt'
ENV = HOME/'suite-venv'
BIN = ENV/('Scripts' if WIN else 'bin')
PY = BIN/('python.exe' if WIN else 'python')
BASE = 'https://engineeredwithife.github.io/EWI-Suite/downloads/'
MANIFEST = '@DIGEST@'
APPS = []  # generated
# dock-launch is local to macOS
if sys.platform!='darwin':APPS=[a for a in APPS if a[3]!=8716]
PACKAGES = {'yt_dlp':'yt-dlp[default]', 'fpdf':'fpdf2', 'pypdf':'pypdf',
            'faster_whisper':'faster-whisper>=1.2.1', 'tzdata':'tzdata', 'certifi':'certifi'}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest() if path.is_file() else ''


def verify_files():
    m = ROOT/'suite-files.json'
    expected = json.loads(m.read_bytes()) if digest(m)==MANIFEST else {}
    bad = [name for name, sha in expected.items() if digest(ROOT/name)!=sha]
    if expected and not bad:
        return
    print('Restoring missing or changed Suite files. Previous versions will be backed up.')
    with tempfile.TemporaryDirectory() as folder:
        archive = Path(folder)/'repair.zip'
        url=BASE+'ewi-suite.zip?v='+MANIFEST[:12]
        if shutil.which('curl'):
            sp.run(['curl','-q','-fL','--retry','2','--connect-timeout','15',
                    '--max-time','120','-o',archive,url],check=True)
        else:
            with urllib.request.urlopen(url,timeout=45) as source, archive.open('wb') as dest:
                shutil.copyfileobj(source,dest)
        with zipfile.ZipFile(archive) as z:
            raw=z.read('EWI-Suite/suite-files.json')
            if hashlib.sha256(raw).hexdigest()!=MANIFEST:
                raise RuntimeError('A newer version is available. Use Setup on the EWI site to install it.')
            repair = json.loads(raw)
            for name, sha in {**repair,'suite-files.json':MANIFEST}.items():
                target=ROOT/name
                if not target.resolve().is_relative_to(ROOT):
                    raise RuntimeError('Unexpected shortcut in the app folder.')
                if digest(target)==sha:
                    continue
                data=z.read('EWI-Suite/'+name)
                if hashlib.sha256(data).hexdigest()!=sha:
                    raise RuntimeError('Download verification failed.')
                target.parent.mkdir(parents=True,exist_ok=True)
                if target.exists():
                    target.rename(target.with_name(target.name+'.previous-'+str(time.time_ns())))
                target.write_bytes(data)
                if name.endswith(('.sh','.command')) or name in ('ewi-lens/ocr','ewi-dock/EWITrackpad.app/Contents/MacOS/EWITrackpad'):
                    target.chmod(0o755)


def works(*args):
    try:
        return sp.run(args,stdout=sp.DEVNULL,stderr=sp.DEVNULL,timeout=40).returncode==0
    except (OSError,sp.TimeoutExpired):
        return False


def environment():
    HOME.mkdir(parents=True,exist_ok=True)
    if not works(PY,'-I','-c','import pip,ssl,sys;assert (3,10)<=sys.version_info[:2]<=(3,13) and sys.prefix!=sys.base_prefix'):
        if ENV.exists() or ENV.is_symlink():
            ENV.rename(HOME/('previous-env-'+str(time.time_ns())))
        print('Creating your private workspace…',flush=True)
        sp.run([sys.executable,'-I','-m','venv',ENV],check=True)
    os.environ['PATH']=str(BIN)+os.pathsep+os.environ.get('PATH','')
    os.environ.pop('PYTHONPATH',None)
    os.environ.pop('PYTHONHOME',None)
    os.environ['PYTHONNOUSERSITE']='1'
    os.environ['PIP_DISABLE_PIP_VERSION_CHECK']='1'


def pip(*packages,repair=False):
    print('Installing '+', '.join(packages)+' …',flush=True)
    args=[PY,'-I','-m','pip','install','--prefer-binary','--timeout','60','--retries','2']
    if repair:
        args+=['--force-reinstall']
    return sp.run(args+list(packages)).returncode==0


def missing():
    code="""import importlib,json
bad=[]
for name in %r:
 try:
  mod=importlib.import_module(name)
  if name=='fpdf': assert mod.__version__.startswith('2.')
 except Exception: bad.append(name)
print(json.dumps(bad))""" % list(PACKAGES)
    return json.loads(sp.check_output([PY,'-I','-c',code],text=True).splitlines()[-1])


def media():
    def ff_ok():
        return all(works(name,'-version') for name in ('ffmpeg','ffprobe'))
    def add_ff():
        result=sp.run([PY,'-I','-c','import ffmpeg;print(ffmpeg.FFMPEG_FOLDER or "")'],capture_output=True,text=True)
        if result.returncode==0 and result.stdout.strip():
            os.environ['PATH']=result.stdout.strip()+os.pathsep+os.environ['PATH']
    if not ff_ok():
        add_ff()
    if not ff_ok():
        pip('ffmpeg-binaries==1.1.0',repair=True)
        add_ff()
    if not works('deno','--version'):
        pip('deno',repair=True)
    return [n for n,flag in [('ffmpeg','-version'),('ffprobe','-version'),('deno','--version'),('curl','--version')] if not works(n,flag)]


def setup():
    print('1/3  Checking your Suite files…',flush=True)
    verify_files()
    print('2/3  Python',platform.python_version(),'·',platform.system(),platform.machine(),flush=True)
    environment()
    print('3/3  Checking app tools. First setup can take several minutes.',flush=True)
    need=missing()
    if need:
        for name in need:
            spec=PACKAGES[name]
            installed=works(PY,'-I','-m','pip','show',spec.split('[')[0].split('>')[0])
            pip(spec,repair=installed)
        need=missing()
    pending=need+media()
    if not works(PY,'-I','-m','pip','check'):
        print('Repairing package compatibility…')
        pip(*PACKAGES.values())
        pending=missing()+media()
        if not works(PY,'-I','-m','pip','check'):
            pending.append('package compatibility')
    if pending:
        print('Limited setup. Still needed:',', '.join(pending))
        print('Some features may be unavailable. Reopen to retry or press R in the menu.')
    else:
        print('Ready. All checks passed.')


def ready(port):
    try:
        with socket.create_connection(('127.0.0.1',port),timeout=.25):
            return True
    except OSError:
        return False


def launch(apps):
    children=[]
    logs=HOME/'logs'
    logs.mkdir(exist_ok=True)
    try:
        for name,folder,script,port in apps:
            if ready(port):
                print(name,'already using port',port,'— check the existing window.')
                if len(apps)==1:
                    webbrowser.open('http://localhost:%s/'%port)
                continue
            log=logs/(str(port)+'.log')
            with log.open('wb') as f:
                proc=sp.Popen([PY,'-u',script,str(port)],cwd=ROOT/folder,stdout=f,stderr=sp.STDOUT)
            children.append((proc,name,port,log))
        until=time.monotonic()+25
        for proc,name,port,log in children:
            while proc.poll() is None and not ready(port) and time.monotonic()<until:
                time.sleep(.15)
            if proc.poll() is not None or not ready(port):
                print(name,'could not start. See',log)
                continue
            url='http://localhost:%s/'%port
            print(name,url)
            if len(apps)==1:
                webbrowser.open(url)
        if any(p.poll() is None for p,*_ in children):
            input('Keep this window open. Press Enter to stop these apps and return. ')
    except KeyboardInterrupt:
        pass
    finally:
        for proc,*_ in children:
            if proc.poll() is None:
                proc.terminate()
                try:proc.wait(timeout=4)
                except sp.TimeoutExpired:proc.kill()


def menu():
    while True:
        print('\nEWI Suite   |   Type a number and press Enter\n  1  All apps\n  2  '+APPS[0][0]+' (ETCC)')
        for k,app in enumerate(APPS[1:],3):
            print(f'{k:3}  {app[0]}')
        print('  F  Flow Dictation     R  Repair     Q  Quit')
        choice=input('Your choice > ').strip().lower()
        if choice=='q':return
        if choice=='r':setup()
        elif choice in ('dock','ewi dock') and sys.platform=='darwin':launch([a for a in APPS if a[3]==8716])
        elif choice=='f':webbrowser.open((ROOT/'working-samples/02-flow-dictation/index.html').as_uri())
        elif choice in ('1','all','a','='):launch(APPS)
        elif choice in ('2','etcc'):launch(APPS[:1])
        elif choice.isdecimal() and 3<=int(choice)<=len(APPS)+1:launch([APPS[int(choice)-2]])
        else:print('Choose one of the numbers or letters above.')


if __name__=='__main__':
    if WIN:
        sys.stdout.reconfigure(errors='replace')
    try:
        setup()
        menu()
    except (EOFError,KeyboardInterrupt):
        pass
    except Exception as exc:
        sys.exit('Setup needs attention: '+str(exc))

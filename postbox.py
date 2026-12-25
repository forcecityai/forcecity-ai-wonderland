"""24 hour demo mailbox. Only the separate opt-in phone port serves the LAN."""
import base64,hashlib,secrets,time,os,socket,threading,json,sys,ipaddress,re,sqlite3
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from contextlib import closing
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here/'postlibs'))
try:
    from Cryptodome.Cipher import AES
except ImportError:
    AES=None
data=Path(os.getenv('FC_POST_HOME',Path.home()/'.forcecity-post-demo'))
lock=threading.RLock()
limit=42*1024**2
mobile=''
def connect():
    return sqlite3.connect(data/'post.db',timeout=8)
def clean():
    with closing(connect()) as db:
        db.execute('DELETE FROM box WHERE born<=?',(time.time()-86400,))
        db.commit()
def start():
    if not AES:
        print('Post demo requires pycryptodomex. Local browser mode only.')
        return
    data.mkdir(mode=0o700,parents=True,exist_ok=True)
    with closing(connect()) as db:
        db.execute('CREATE TABLE IF NOT EXISTS box (id text primary key,born real,slots text,salt blob,payload blob,fails int,until real)')
    clean()
    def sweep():
        while True:
            time.sleep(300)
            try:clean()
            except sqlite3.Error: pass
    threading.Thread(target=sweep,daemon=True).start()
def key(pin,salt):
    return hashlib.pbkdf2_hmac('sha256',pin.encode(),salt,600000,32)
def aes(secret,code,i,born,nonce):
    cipher=AES.new(secret,AES.MODE_GCM,nonce=nonce)
    cipher.update(f'{code}/{i}/{born:.3f}'.encode())
    return cipher
def act(op,d):
    pin=d.get('pin','')
    if op!='status' and not re.fullmatch('[0-9]{6}',pin):raise ValueError()
    with lock,closing(connect()) as db:
        now=time.time()
        if op=='seal':
            entries=d['letters']
            if not isinstance(entries,list) or len(entries)!=3 or not any(entries):raise ValueError()
            if db.execute('select coalesce(sum(length(payload)),0) from box').fetchone()[0]>512*1024**2:
                return {'error':'体验信箱已满，请联系店员'}
            code=secrets.token_urlsafe(24)
            salt=os.urandom(16)
            secret=key(pin,salt)
            enc=[]
            for i,obj in enumerate(entries):
                if not obj:
                    enc.append(None)
                    continue
                if not isinstance(obj,dict) or set(obj)-{'media','text'} or not isinstance(obj.get('text'),str) or len(obj['text'])>1000:raise ValueError()
                if not obj['text'].strip() and not obj.get('media'):raise ValueError()
                if 'media' in obj and not re.match(r'^data:(audio|video)/(webm|mp4|ogg|quicktime|mpeg|wav|x-wav|aac|3gpp|amr);base64,',obj['media']):raise ValueError()
                if 'media' in obj:base64.b64decode(obj['media'].split(',',1)[1],validate=True)
                nonce=os.urandom(12)
                ct,tag=aes(secret,code,i,now,nonce).encrypt_and_digest(json.dumps(obj,ensure_ascii=False).encode())
                enc.append(base64.b64encode(nonce+tag+ct).decode())
            slots=list(map(bool,enc))
            db.execute('insert into box values (?,?,?,?,?,0,0)',(code,now,json.dumps(slots),salt,json.dumps(enc).encode()))
            db.commit()
            return dict(code=code,born=now,slots=slots,now=time.time())
        code=d['code']
        if not re.fullmatch('[a-zA-Z0-9_-]{32}',code):raise ValueError()
        row=db.execute('select born,slots,fails,until from box where id=?',(code,)).fetchone()
        if not row or now>=row[0]+86400:return {'error':'找不到这封信，或已超过 24 小时体验期'}
        born,slots,fails,until=row
        slots=json.loads(slots)
        if op=='status':return dict(code=code,born=born,slots=slots,now=now)
        if until>now:return {'error':'请稍后再试，连续输错后需等一分钟'}
        i=slots.index(True) if op=='destroy' else int(d['index'])
        if i not in range(3) or not slots[i]:raise ValueError()
        if op=='open' and now<born+30*(i+1):return {'error':'这封信还没到开启时间'}
        salt,payload=db.execute('select salt,payload from box where id=?',(code,)).fetchone()
        raw=base64.b64decode(json.loads(payload)[i])
        try:
            msg=aes(key(pin,salt),code,i,born,raw[:12]).decrypt_and_verify(raw[28:],raw[12:28])
        except ValueError:
            db.execute('update box set fails=?,until=? where id=?',((fails+1)%5,now+60 if fails>=4 else 0,code))
            db.commit()
            return {'error':'口令不正确，请重新输入'}
        if op=='destroy':
            db.execute('delete from box where id=?',(code,))
            db.commit()
            return dict(deleted=True)
        db.execute('update box set fails=0,until=0 where id=?',(code,))
        db.commit()
        return dict(letter=json.loads(msg))
# Short-lived pairing. A writer receives no access to the kiosk poll secret.
pairs={}
def dispatch(op,d,desk):
    if not isinstance(d,dict):raise ValueError()
    if op in ('status','open','destroy'):return act(op,d)
    with lock:
        now=time.time()
        for k in list(pairs):
            if pairs[k]['expiry']<=now:del pairs[k]
        if op=='invite' and desk:
            if len(pairs)>=100:return {'error':'请稍后重试'}
            k=secrets.token_urlsafe(18)
            pairs[k]=dict(secret=secrets.token_urlsafe(24),writer=None,expiry=now+180,code=None)
            return dict(invite=k,secret=pairs[k]['secret'])
        if op=='seal' and desk:return act(op,d)
        k=d.get('invite')
        p=pairs.get(k)
        if not p:return {'expired':True,'error':'扫码已过期，请回到邮局首页重新扫码'}
        if op in ('poll','detach') and desk and secrets.compare_digest(p['secret'],d.get('secret','')):
            if op=='detach':
                del pairs[k]
                return {'ok':True}
            if p['code']:
                return {'delivery':act('status',{'code':p['code']})}
            return {'paired':bool(p['writer'])}
        w=d.get('writer','')
        if not re.fullmatch('[a-zA-Z0-9_-]{32}',w):raise ValueError()
        if op=='join' and not p['writer']:
            p.update(writer=w,expiry=now+900)
        if not p['writer'] or not secrets.compare_digest(p['writer'],w):
            return {'error':'这次扫码已被使用，请扫描大屏上的新码'}
        if p['code']:return act('status',{'code':p['code']})
        if op=='join':return {'ok':True}
        if op=='seal':
            r=act(op,d)
            if 'code' in r:p.update(code=r['code'],expiry=now+120)
            return r
        raise ValueError()

gate=threading.BoundedSemaphore(4)
def handle(h):
    op=h.path[6:]
    try:
        if not AES:return h.reply({'error':'本机服务未安装加密组件'},503)
        host=h.headers.get('Host','')
        allowed={f'127.0.0.1:{h.server.server_port}',f'localhost:{h.server.server_port}',h.server.server_address[0]+':'+str(h.server.server_port)}
        if host not in allowed:return h.reply({},403)
        if op=='info' and h.command=='GET':
            return h.reply(dict(phone=mobile,enabled=True,handset=isinstance(h,Phone) and h.server.server_port!=8787))
        if h.command!='POST' or op not in ('seal','status','open','destroy','invite','detach','join','poll') or h.headers.get('Origin')!='http://'+host or h.headers.get_content_type()!='application/json':return h.reply({},403)
        n=int(h.headers.get('Content-Length','0'))
        if not 0<n<=(limit if op=='seal' else 1024):return h.reply({'error':'信件太大，请缩短录制时间'},413)
        if not gate.acquire(False):return h.reply({'error':'邮局正忙，请稍后再试'},503)
        try:
            h.connection.settimeout(40)
            result=dispatch(op,json.loads(h.rfile.read(n)),not isinstance(h,Phone) or h.server.server_port==8787)
        finally:gate.release()
        return h.reply(result)
    except (KeyError,ValueError,TypeError,AttributeError,IndexError):return h.reply({'error':'格式不支持，请重新填写'},400)
    except (sqlite3.Error,OSError):return h.reply({'error':'保存失败，请检查存储空间'},500)
class Phone(BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def send(self,b,t,status=200):
        self.send_response(status)
        self.send_header('Content-Type',t)
        self.send_header('Content-Length',str(len(b)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Frame-Options','DENY')
        self.end_headers()
        self.wfile.write(b)
    def reply(self,d,status=200):self.send(json.dumps(d,ensure_ascii=False).encode(),'application/json',status)
    def do_GET(self):
        if self.path=='/post/info':return handle(self)
        if self.path.split('?')[0]=='/post':
            f=here/'post.html'
            if not f.exists():f=here/'experiences'/'post.html'
            return self.send(f.read_bytes(),'text/html; charset=utf-8')
        self.send_error(404)
    def do_POST(self):
        if self.path.startswith('/post/'):return handle(self)
        self.send_error(404)
def lan():
    global mobile
    if not AES:return
    ip=os.getenv('FC_POST_IP')
    try:
        if not ip:
            with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as s:
                s.connect(('192.0.2.1',80))
                ip=s.getsockname()[0]
        if not any(ipaddress.ip_address(ip) in ipaddress.ip_network(n) for n in ('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16')):raise ValueError()
        srv=ThreadingHTTPServer((ip,8788),Phone)
        mobile='http://'+ip+':8788/post'
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        print('LAN demo (trusted Wi-Fi only):',mobile)
    except (OSError,ValueError):print('LAN unavailable. Set FC_POST_IP to local IPv4. Local demo still available.')
if __name__=='__main__':
    start()
    if '--lan' in sys.argv:lan()
    if '--no-browser' not in sys.argv:
        import webbrowser
        threading.Timer(.45,lambda:webbrowser.open('http://127.0.0.1:8787/post')).start()
    print('http://127.0.0.1:8787/post')
    ThreadingHTTPServer(('127.0.0.1',8787),Phone).serve_forever()

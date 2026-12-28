// Takes the pictures of the app that the page uses, from the copy that real.py made (or demo.py, with `node shots.js demo`), and writes them to site/img. `only=library` takes one of them.
const {chromium}=require('playwright'),os=require('os'),path=require('path'),fs=require('fs'),{execFileSync}=require('child_process');
const T=path.join(os.tmpdir(),'loadout-shots'),raw=path.join(T,'raw');fs.mkdirSync(raw,{recursive:true});
const demo=process.argv[2]=='demo';
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});
/* the game page shows a game that is not among the samples, so that not every picture has the same one */
const ONE=demo?{id:'eldenring'}:{id:'silksong',t:'Hollow Knight: Silksong',hrs:46,pct:59,got:33,tot:56,size:8,path:'D:\\Games\\Hollow Knight Silksong',tags:['Metroidvania','Indie','Hard'],year:2025,dev:'Team Cherry',art:'cave',pal:'red',also:[{src:'gog',inst:'none',drive:'',path:'',size:0,h:6}]};
const page=async(w,h,d)=>{const p=await(await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:d})).newPage();await p.addInitScript(([demo,one])=>{window.ONE=one;sessionStorage.setItem('loadout-open',1);window.SEED=S=>{S.hi=1;S.conn.pass=0;S.before=[];S.ui.splash=0;S.ui.tabs={free:0};S.stones=['firstfinish','perfect','done','closer','century','collector','genremaster','everywhere','critic','trophywall','saga','perfectionist','fullloadout','month','streak'];
 const t={eldenring:'Put out the third sun. The mirror city is east, past the well.',rdr2:'Train stopped at the ridge.',alanwake2:'Room 9 needs a key. The clerk has it.'};if(demo)S.games.forEach(g=>{if(g.stops)g.stops[0].t=t[g.id]||'';});S.mon.ids[2]='celeste';S.ui.video=0;if(!demo){if(location.hash=='#game-'+window.ONE.id)S.games.push({src:'steam',inst:'installed',drive:'d',stat:'playing',rate:5,f:0,last:Date.now(),added:Date.now(),notes:'',cols:[],...window.ONE});S.games=S.games.filter(g=>g.id!='alanwake2');S.mon.ids=S.mon.ids.map(i=>i=='alanwake2'?'forza5':i)}}},[demo,ONE]);return p};
const open=async(p,h)=>{await p.goto('file://'+T+(demo?'/demo':'/real')+'/index.html#'+h);await p.reload();await p.waitForTimeout(1800)},f=n=>({path:path.join(raw,n+'.png')});
const scroll=async(p,y)=>{await p.mouse.move(200,500);await p.mouse.wheel(0,y);await p.waitForTimeout(900);await p.mouse.move(2,2);await p.waitForTimeout(400)};
const jobs=[
async()=>{const p=await page(1600,1000,1.5);await open(p,'home');await p.screenshot(f('home'))},
async()=>{const p=await page(1600,1000,1.5);await open(p,'library');await scroll(p,505);await p.screenshot(f('library'));},
async()=>{const p=await page(1600,1000,1.5);await open(p,'game-'+ONE.id);await p.screenshot(f('game'))},
async()=>{const p=await page(420,780,2);await open(p,'home');await p.screenshot(f('home-phone'))},
async()=>{const p=await page(420,780,2);await open(p,'library');await scroll(p,300);await p.screenshot(f('library-phone'))},
async()=>{const p=await page(420,780,2);await open(p,'game-'+ONE.id);if(!demo){await p.addStyleTag({content:'.hero .art img{object-position:62% 50%!important}'});await p.waitForTimeout(300)}await p.screenshot(f('game-phone'))},
async()=>{const p=await page(1440,900,1.5);await open(p,'home');await p.click('[data-a=wrap2]');await p.waitForTimeout(1300);for(const i of[3,8]){await p.locator('[data-y=to]').nth(i).click();await p.waitForTimeout(1900)}
 const c=await p.evaluate(()=>document.querySelector('canvas[aria-label="Your card to share"]').toDataURL());fs.writeFileSync(path.join(raw,'year-card.png'),Buffer.from(c.split(',')[1],'base64'))}];
const only=process.argv.find(a=>a.startsWith('only='))?.slice(5);if(only)for(const n of fs.readdirSync(raw))fs.unlinkSync(path.join(raw,n));
await Promise.all(jobs.filter(j=>!only||j.toString().includes(`f('${only}')`)).map(j=>j()));await b.close();
execFileSync('python3',['-c',`
import sys,os
from PIL import Image
raw,out,art=sys.argv[1:]
W={'year-card':720}
def put(a,b,m):
  im=Image.open(a).convert('RGB');m=min(m,im.width);im.resize((m,round(im.height*m/im.width)),Image.LANCZOS).save(b,quality=83,method=6)
for f in os.listdir(raw):
  n=f[:-4];put(raw+'/'+f,out+'/'+n+'.webp',W.get(n,800 if n.endswith('phone') else 2000))
`,raw,path.join(__dirname,'../img'),T],{stdio:'inherit'})})();

// Takes the pictures of the app that the page uses, from the copy that real.py made (or demo.py, with `node shots.js demo`), and writes them to site/img.
const {chromium}=require('playwright'),os=require('os'),path=require('path'),fs=require('fs'),{execFileSync}=require('child_process');
const T=path.join(os.tmpdir(),'loadout-shots'),raw=path.join(T,'raw');fs.mkdirSync(raw,{recursive:true});
const demo=process.argv[2]=='demo';
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});
const page=async(w,h,d)=>{const p=await(await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:d})).newPage();await p.addInitScript(demo=>{sessionStorage.setItem('loadout-open',1);window.SEED=S=>{S.hi=1;S.conn.pass=0;S.before=[];S.ui.splash=0;S.ui.tabs={free:0};S.stones=['firstfinish','perfect','done','closer','century','collector','genremaster','everywhere','critic','trophywall','saga','perfectionist','fullloadout','month','streak'];
 const t={eldenring:'Put out the third sun. The mirror city is east, past the well.',rdr2:'Train stopped at the ridge.',alanwake2:'Room 9 needs a key. The clerk has it.'};if(demo)S.games.forEach(g=>{if(g.stops)g.stops[0].t=t[g.id]||'';});S.mon.ids[2]='celeste';S.ui.video=0;if(!demo){S.games=S.games.filter(g=>g.id!='alanwake2');S.mon.ids=S.mon.ids.map(i=>i=='alanwake2'?'forza5':i)}}},demo);return p};
const open=async(p,h)=>{await p.goto('file://'+T+(demo?'/demo':'/real')+'/index.html#'+h);await p.reload();await p.waitForTimeout(1800)},f=n=>({path:path.join(raw,n+'.png')});
const scroll=async(p,y)=>{await p.mouse.move(200,500);await p.mouse.wheel(0,y);await p.waitForTimeout(900);await p.mouse.move(2,2);await p.waitForTimeout(400)};
const jobs=[
async()=>{const p=await page(1600,1000,1.5);await open(p,'home');await p.screenshot(f('home'));await p.locator('#plan').screenshot(f('plan'))},
async()=>{const p=await page(1600,1000,1.5);await open(p,'library');await scroll(p,330);await p.screenshot(f('library'))},
async()=>{const p=await page(1600,1000,1.5);await open(p,'game-eldenring');await p.screenshot(f('game'));await p.click('text=On this PC');await p.waitForTimeout(1200);/* the other screens would be cut in half */await p.evaluate(()=>{const f=document.querySelector('.fit'),e=[...f.querySelectorAll('*')].find(x=>x.firstChild?.nodeType==3&&x.textContent.trim()=='Somewhere else');if(!e)return;let k=e;while(k.parentElement!=f&&k.parentElement.children.length<2)k=k.parentElement;k.nextElementSibling?.remove();k.remove()});await p.locator('.fit').first().screenshot(f('runs'))},
async()=>{const p=await page(700,900,2);await open(p,'game-eldenring');await p.locator('.achs').first().screenshot(f('achievements'))},
async()=>{const p=await page(420,780,2);await open(p,'home');await p.screenshot(f('home-phone'));await p.setViewportSize({width:420,height:1900});await p.waitForTimeout(600);await p.locator('#plan').screenshot(f('plan-phone'))},
async()=>{const p=await page(420,780,2);await open(p,'library');await scroll(p,300);await p.screenshot(f('library-phone'))},
async()=>{const p=await page(420,780,2);await open(p,'game-eldenring');await p.screenshot(f('game-phone'))},
async()=>{const p=await page(1440,900,1.5);await open(p,'home');await p.click('[data-a=wrap2]');await p.waitForTimeout(1300);for(const i of[3,7]){await p.locator('[data-y=to]').nth(i).click();await p.waitForTimeout(1900);if(i==3)await p.screenshot(f('year-pick'))}
 const c=await p.evaluate(()=>document.querySelector('canvas[aria-label="Your card to share"]').toDataURL());fs.writeFileSync(path.join(raw,'year-card.png'),Buffer.from(c.split(',')[1],'base64'))}];
await Promise.all(jobs.map(j=>j()));await b.close();
execFileSync('python3',['-c',`
import sys,os
from PIL import Image
raw,out,art=sys.argv[1:]
W=dict(plan=2200,runs=890,achievements=1200)|{'year-card':720,'year-pick':1500}
def put(a,b,m):
  im=Image.open(a).convert('RGB');m=min(m,im.width);im.resize((m,round(im.height*m/im.width)),Image.LANCZOS).save(b,quality=83,method=6)
for f in os.listdir(raw):
  n=f[:-4];put(raw+'/'+f,out+'/'+n+'.webp',W.get(n,800 if n.endswith('phone') else 2000))
`,raw,path.join(__dirname,'../img'),T],{stdio:'inherit'})})();

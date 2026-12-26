# Copies prototype/ to a temporary folder and puts the invented games of art.js in it, in place of the real ones.
import re,json,random,shutil,tempfile,os
H=os.path.dirname(os.path.abspath(__file__));T0=os.path.join(tempfile.gettempdir(),'loadout-shots');D=T0+'/demo/'
shutil.rmtree(D,ignore_errors=True)
shutil.copytree(H+'/../../prototype',D,ignore=shutil.ignore_patterns('covers','heroes','badges','shots','videos','logos'))
for k in('covers','heroes'):shutil.copytree(T0+'/out/'+k,D+k)
os.makedirs(D+'badges');src=open(H+'/art.js').read()
s=open(D+'app.js').read();a="\nsamples();\n";assert a in s
open(D+'app.js','w').write(s.replace(a,"\nsamples();window.SEED?.(S);sync();\n",1))
L=re.findall(r"\['(\w+)','([^']+)','(\w+)'",src[src.index('const LIST'):]);T={a:b.replace('|',' ') for a,b,_ in L}
DEV=dict(eldenring='Cinder Atlas',hollowknight='Wick & Hollow',cyberpunk='Neon Parish',hades='Blackforge',alanwake2='Vacancy Games',forza5='Loose Surface',outerwilds='Quiet Orbit',witcher3='Old Crown',seaofthieves='Saltwind',celeste='Small Summit',rdr2='Copper & Steam',stardew='Juniper',control='Meridian Works',halo='Far Ring',subnautica='Fathom Nine',portal2='Fold Studio',ori='Dusk Wing',disco='Night Shift',homm3='Bone Table',factorio='Smokestack',terraria='Root Games',ftl='Grey Hull')
DESC=dict(eldenring='Nine suns burn over a desert that forgot how to be dark. Walk under each one, and put it out.')
s=open(D+'sample.js').read()
a=s.index('const G=`')+9;b=s.index('`;',a);out=[]
for l in s[a:b].split('\n'):
  f=l.split('|');i=f[0];f[1]=T[i];f[14]=DEV[i];out.append('|'.join(f))
s=s[:a]+'\n'.join(out)+s[b:]
# catalogue: only the invented games
a=s.index('const CAT=`')+11;b=s.index("`.split('\\n')",a)
s=s[:a]+'\n'.join(f"{i}|{T[i]}|Adventure,Indie|steam,epic,gog" for i in ['portal2','ftl','homm3','disco','ori','control'])+s[b:]
s=re.sub(r"wish:\[\[.*?\]\]\.map",r"wish:[].map",s)
s=re.sub(r"const FEATURED=.*",'const FEATURED=["portal2","ori"];',s);s=re.sub(r"const VID=.*",'const VID=new Set();',s);s=re.sub(r"const FREE=.*",'const FREE=[];',s);s=re.sub(r"const PASS=.*",'const PASS=[];',s)
s=re.sub(r"const LOCALID=.*",'const LOCALID={};',s);s=re.sub(r"const FOUND=.*",'const FOUND=[];',s);s=re.sub(r"const LOGO=.*",'const LOGO={};',s);s=re.sub(r"const SHOTS=.*",'const SHOTS=new Set();',s);s=re.sub(r"const SETS=.*",'const SETS=[];',s);s=re.sub(r"const SAVES=.*",'const SAVES=[];',s);s=re.sub(r"^const READER=.*",'const READER={factorio:"its save",terraria:"its save"};',s,flags=re.M)
open(D+'sample.js','w').write(s)
d=open(D+'data.js').read()
NM="First steps|Out of the dark|Long way home|Quiet hands|Nobody left behind|The hard door|Second wind|Map maker|Night owl|A fair trade|Steady aim|Old friends|Deeper still|All the lights|No map needed|Under a new sky|Kept the promise|Last one standing|Full pockets|The long road|Against the wind|Every corner|True north|One more try|The seventh gate|Paid in full|Rain or shine|Lost and found|Small mercies|Clean sweep|The other ending|Untouched|Record time|Collector|Storm chaser|Out of reach|Keeper|What remains|The high path|Master of none|Eclipse|Everything".split('|')
SUN="First light|The bent sun|Glass dunes|A well with no water|The second sun|Shade seller|Bone caravan|The mirror city|The third sun|Walk at noon|Salt oath|The blind guide|The fourth sun|Sand in the clock|No shadow|The buried choir|The fifth sun|Red lantern|Hold the ridge|Storm of ash|The sixth sun|The drowned road|Last merchant|Both blades|The seventh sun|A name in the sand|Never drank|The glass crown|The eighth sun|Dune runner|Every shrine|Mercy|The ninth sun|Night at last|The long dark|Unburnt|Alone at dusk|Nine for nine|The hidden sun|Swift eclipse|All relics|First night".split('|')
info={};ach={};random.seed(4)
got={l.split('|')[0]:l.split('|') for l in out}
req=[104,170,100,146,8,16,"GTX 1060 or RX 580","RTX 2070 or RX 5700 XT","Core i5-8400 or Ryzen 5 2600","Core i7-8700K or Ryzen 5 3600X"]
R={}
for i in T:
  n=int(got[i][9+1]) if got[i][10].isdigit() else 0
  info[i]=[1,0,19.99,0,"Mar 4, "+got[i][13],1500000000000,0,n,DESC.get(i,''),DEV[i],20]
  names=SUN if i=='eldenring' else random.sample(NM,len(NM))
  if n: ach[i]=[[names[k%len(names)]+(' II' if k>=len(names) else ''),{0:'Finish the first chapter'}.get(k,['Find what was hidden here','Win without being hit','Complete the area','Help everyone who asks','Defeat the guardian'][k%5]),round(82*(.93**k)+1.2,1),0] for k in range(n)]
  R[i]=req
def sw(name,v):
  global d
  a=re.search(r'^const '+name+r'=\{',d,re.M).start();b=d.index('\n};',a)+3
  d=d[:a]+f'const {name}='+json.dumps(v)[:-1]+'\n};'+d[b:]
sw('INFO',info);sw('ACH',ach);sw('REQ',R)
open(D+'data.js','w').write(d)
# badge icons: a sheet of glyphs in each game's own colours
from PIL import Image,ImageDraw,ImageFilter
import math
for i in T:
  im=Image.open(D+f'covers/{i}.jpg').convert('RGB');n=max(1,len(ach.get(i,[1])));z=88;W=Image.new('RGB',(z*10,z*math.ceil(n/10)))
  for k in range(n):
    r=random.Random(i+str(k));w=r.randint(130,230);x=r.randint(0,600-w);y=r.randint(180,900-w);W.paste(im.crop((x,y,x+w,y+w)).resize((z,z),Image.LANCZOS),(k%10*z,k//10*z))
  W.save(D+f'badges/{i}.jpg',quality=88)

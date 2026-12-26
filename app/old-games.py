#!/usr/bin/env python3
"""Makes src-tauri/data/old-games.gz: the names of old games, and where the picture of each one is.

First, one bare clone of each part of github.com/libretro-thumbnails, without the pictures:
    git clone --depth 1 --filter=blob:limit=400 --no-checkout https://github.com/libretro-thumbnails/<part>.git <folder>/<part>
Then: python3 old-games.py <folder> src-tauri/data/old-games.gz
"""
import subprocess,re,sys,gzip,collections
root=sys.argv[1];out=sys.argv[2]
SYS=[('ps2','Sony_-_PlayStation_2'),('xb','Microsoft_-_Xbox'),('gc','Nintendo_-_GameCube'),('wii','Nintendo_-_Wii'),('ps3','Sony_-_PlayStation_3'),('x360','Microsoft_-_Xbox_360'),('wiiu','Nintendo_-_Wii_U'),('dos','DOS'),('scumm','ScummVM'),('psp','Sony_-_PlayStation_Portable'),('vita','Sony_-_PlayStation_Vita'),('ps1','Sony_-_PlayStation'),('dc','Sega_-_Dreamcast'),('sat','Sega_-_Saturn'),('n64','Nintendo_-_Nintendo_64'),('md','Sega_-_Mega_Drive_-_Genesis'),('snes','Nintendo_-_Super_Nintendo_Entertainment_System'),('nes','Nintendo_-_Nintendo_Entertainment_System'),('3ds','Nintendo_-_Nintendo_3DS'),('nds','Nintendo_-_Nintendo_DS'),('gba','Nintendo_-_Game_Boy_Advance'),('gbc','Nintendo_-_Game_Boy_Color'),('gb','Nintendo_-_Game_Boy'),('scd','Sega_-_Mega-CD_-_Sega_CD'),('sms','Sega_-_Master_System_-_Mark_III'),('ami','Commodore_-_Amiga')]
BAD=re.compile(r'\((?:[^)]*\b(?:demo|beta|proto|prototype|sample|taikenban|unl|pirate|hack|aftermarket|homebrew|kiosk|program|test|alt|bios|disc [2-9]|side b|disk [2-9]|playable game preview|promo|video|dlc|update|theme|psn minis|virtual console|wiiware|ps2 classics?)\b[^)]*)\)|\[|\bdemo\b|^bios',re.I)
def rank(tags):
    t=' '.join(tags);n=0
    n+=0 if 'USA' in t else 1 if 'World' in t else 2 if re.search('Europe|UK|Australia',t) else 3 if not tags else 5 if re.search('Japan|Korea|China|Taiwan|Asia',t) else 4
    return n,len(t)
lines=[];tot=0;seen=set()
for k,r in SYS:
    g=['git','-C',f'{root}/{r}','-c','core.quotepath=off'];sha=subprocess.check_output(g+['rev-parse','HEAD'],text=True).strip()
    ent={};links={}
    for l in subprocess.check_output(g+['ls-tree','-rz','HEAD'],text=True).split('\0'):
        if not l: continue
        m,p=l.split('\t',1);mode,_,h=m.split();d,_,n=p.partition('/')
        if d not in('Named_Boxarts','Named_Snaps','Named_Titles') or not n.endswith('.png'):continue
        ent[d,n[:-4]]=1
        if mode=='120000':links[d,n[:-4]]=h
    if links:
        o=subprocess.run(g+['cat-file','--batch'],input='\n'.join(links.values())+'\n',capture_output=True,text=True).stdout.split('\n')
        i=0;c={}
        while i<len(o)-1:
            a=o[i].split()
            if len(a)==3 and a[1]=='blob':
                c[a[0]]=o[i+1];i+=2
            else:i+=1
        for q,h in links.items():
            t=c.get(h,'').strip();t=t[:-4] if t.endswith('.png') else ''
            for _ in range(4):
                if (q[0],t) in links:t=(c.get(links[q[0],t],'').strip())[:-4]
                else:break
            if (q[0],t) in ent and (q[0],t) not in links: ent[q]=t
            else: ent.pop(q,None)
    real=lambda d,n:(ent.get((d,n)) if ent.get((d,n))!=1 else n)
    by=collections.defaultdict(list)
    for (d,n) in ent:
        if d=='Named_Titles' or BAD.search(n) or '\t' in n or '\n' in n:continue
        tags=re.findall(r'\(([^)]*)\)',n);t=re.sub(r'\s*\([^)]*\)','',n).strip();by[t].append((rank(tags),d,n))
    lines.append(f'#{k}\t{r}\t{sha}');c=0
    for t,a in sorted(by.items()):
        a.sort();b=next((real('Named_Boxarts',n) for _,d,n in a if d=='Named_Boxarts'),'');s=next((real('Named_Snaps',n) for _,d,n in a if d=='Named_Snaps'),'')
        if not b:continue
        if a[0][0][0]==5 :continue
        cut=lambda x:'' if not x else '='+x[len(t):] if x.startswith(t) else x
        cb,cs=cut(b),cut(s);lines.append(t+'\t'+cb+('' if not cs else '\t' if cs==cb else '\t'+cs));c+=1;seen.add(re.sub(r'\W','',t.lower()))
    print(k,c);tot+=c
data='\n'.join(lines).encode();open(out,'wb').write(gzip.compress(data,9,mtime=0));print(tot,len(seen),len(data),len(gzip.compress(data,9)))

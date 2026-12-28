/* Sample library, stores and drives for the prototype in a browser. The Windows app loads its own live.js in place of data.js and this file. Load after data.js and before app.js. */
const HOST=null;
const DAY=864e5,NOW=Date.now();
const G=`eldenring|Nine Red Suns|steam|installed|d|60|112|playing|68|27|42|5|RPG,Open world,Hard|2022|Cinder Atlas|tree|gold|0|0
hollowknight|Lantern Below|steam|installed|c|9|41|done|100|44|63|5|Metroidvania,Indie,Hard|2017|Wick & Hollow|cave|blue|0|12
cyberpunk|Midnight Circuit|gog|installed|d|92|57|playing|45|19|57|4|RPG,Open world,Sci-fi|2020|Neon Parish|city|acid|1|2
hades|Emberfall Keep|steam|installed|c|15|73|done|100|38|49|5|Roguelike,Action,Indie|2020|Blackforge|hall|red|4|31
alanwake2|Low Tide Motel|epic|installed|d|88|9|playing|32|11|67|4|Horror,Story,Action|2023|Vacancy Games|pines|red|1|5
forza5|Gravel Kings|xbox|installed|e|142|36|paused|40|29|60|4|Racing,Open world|2021|Loose Surface|road|dusk|1|21
outerwilds|Vega Is Silent|steam|none||0|22|done|100|17|31|5|Exploration,Sci-fi,Indie|2019|Quiet Orbit|planet|dusk|2|140
witcher3|Old Crown Road|gog|setup|h|51|0|new|0|0|78|0|RPG,Open world,Story|2015|Old Crown|castle|sand|0|
seaofthieves|Saltwind Harbor|xbox|installed|e|121|14|paused|15|21|90|3|Co-op,Adventure,Open world|2018|Saltwind|sea|teal|4|60
celeste|Kestrel Peak|epic|installed|c|1.2|12|playing|74|14|32|5|Platformer,Indie,Hard|2018|Small Summit|peak|ice|3|8
rdr2|Copper Valley Rail|steam|installed|d|120|48|paused|52|16|51|5|Open world,Story,Action|2019|Copper & Steam|road|sand|1|44
stardew|Juniper Farm|steam|installed|c|0.7|64|playing|60|22|49|4|Farming,Indie,Relaxing|2016|Juniper|farm|leaf|3|3
control|The Quiet Meridian|epic|none||0|18|archived|55|28|67|3|Action,Sci-fi,Story|2019|Meridian Works|hall|mono|1|300
halo|Orbit of Ash|xbox|installed|e|70|11|new|0|0|119|0|Shooter,Sci-fi|2021|Far Ring|ringworld|blue|2|
subnautica|Deep Station Nine|epic|none||0|6|paused|18|5|17|4|Survival,Exploration,Sci-fi|2018|Fathom Nine|deep|teal|2|95
portal2|Paper Lighthouse|steam|installed|c|12|17|done|100|51|51|5|Puzzle,Sci-fi,Co-op|2011|Fold Studio|portal|mono|2|210
ori|Moth and Ember|xbox|none||0|13|done|100|24|37|5|Metroidvania,Platformer|2020|Dusk Wing|tree|blue|4|180
disco|The Last Signalman|steam|none||0|4|new|10|3|45|0|RPG,Story,Indie|2019|Night Shift|city|dusk|4|120
homm3|Briar and Bone|local|installed|c|1.1|19|playing|35|0|0|4|Strategy,Classic|1999|Bone Table|castle|leaf|0|10
factorio|Smokestack Republic|local|installed|d|2.4|38|playing|0|16|38|5|Strategy,Building,Indie|2020|Smokestack|works|sand|1|6
terraria|Under Rootcellar|local|installed|d|0.6|29|paused|0|41|115|4|Survival,Building,Indie|2011|Root Games|farm|night|3|75
ftl|Tidebreaker|local|setup|h|0.3|0|new|0|0|0|0|Roguelike,Strategy,Sci-fi|2012|Grey Hull|planet|night|2|`;

/* the first save of the demo */
const seed=()=>({v:1,v2:3,games:G.split('\n').map((l,i)=>{const[id,t,src,inst,drive,size,hrs,stat,pct,got,tot,rate,tags,year,dev,art,pal,f,last]=l.split('|');const dir={d:'D:\\Games\\',c:'C:\\Games\\',e:'E:\\XboxGames\\',h:'H:\\Setups\\'}[drive];return{id,t,src,inst,drive,path:dir?dir+t.replace(/:/g,''):'',size:+size,hrs:+hrs,stat,pct:+pct,got:+got,tot:+tot,rate:+rate,tags:tags.split(','),year:+year,dev,art,pal,f:+f,last:last===''?0:NOW-last*DAY,added:NOW-i*DAY*9,notes:'',cols:[]}}),
 cols:[{id:'c1',n:'Finish this winter'},{id:'c2',n:'Couch co-op'},{id:'c3',n:'All-time favourites'}],
 drives:[{id:'c',n:'System SSD',l:'C:',cap:500,other:290,on:1},{id:'d',n:'Games NVMe',l:'D:',cap:1000,other:560,on:1},{id:'e',n:'Second SSD',l:'E:',cap:500,other:20,on:1},{id:'h',n:'External HDD',l:'H:',cap:2000,other:640,ext:1,on:0,scan:NOW-9*DAY}],
 wish:[].map(([id,al])=>({id,al,target:0})),
 claimed:[],saves:{auto:1,drive:'d',by:{}},conn:{steam:1,epic:1,xbox:1,gog:1,local:1,pass:1},sub:null,folders:[{path:'D:\\Games',kind:''}],ui:{view:'grid',size:168,sort:'last',sview:'grid',video:1}});
const CAT=`portal2|Paper Lighthouse|Adventure,Indie|steam,epic,gog
ftl|Tidebreaker|Adventure,Indie|steam,epic,gog
homm3|Briar and Bone|Adventure,Indie|steam,epic,gog
disco|The Last Signalman|Adventure,Indie|steam,epic,gog
ori|Moth and Ember|Adventure,Indie|steam,epic,gog
control|The Quiet Meridian|Adventure,Indie|steam,epic,gog`.split('\n').map(l=>{const[id,t,tags,st]=l.split('|'),i=INFO[id]||[];return{id,t,tags:tags.split(','),stores:st?st.split(','):[],dev:i[9]||'CD Projekt Red',year:i[5]?new Date(i[5]).getFullYear():0,rel:i[4]||'Release date to be announced',time:i[5]||0,soon:i[6]??1,meta:i[1]||0,art:'pines',pal:'ice',f:0}});
const FEATURED=["portal2","ori"];
const VID=new Set();
const FREE=[];
const PASS=[];
const READER={factorio:"its save",terraria:"its save"};
const LOCALID={};
const FOUND=[];
/* how long players spend in a game, read from Steam's reviews on 28 December 2026: a quarter stay under the first, the middle one, a quarter go over the third, how many players */
const SPAN={eldenring:[13,45.5,124.9,100],hollowknight:[8.8,25.6,49.9,100],cyberpunk:[18.8,45.5,79.3,100],hades:[9.9,20.5,56,100],forza5:[6.3,18.1,44.6,99],outerwilds:[15.9,24.9,38.9,100],witcher3:[14.9,72,179.2,100],seaofthieves:[6.9,14.8,39.7,100],celeste:[8.8,22.5,46.4,100],rdr2:[10.5,36,79.2,100],stardew:[10.4,23.6,63.7,100],control:[7,14.4,28.2,100],halo:[11.3,24.2,85.8,100],subnautica:[10.5,21.6,39.2,100],portal2:[6.3,9.2,18.3,100],ori:[9.7,18.6,23.7,100],disco:[15.1,26.7,42,100],homm3:[17.2,42.4,109.7,100],factorio:[26.7,110.2,375.7,100],terraria:[11.1,36,192.9,100],ftl:[30.4,57.7,140.6,100],cuphead:[4.9,11.4,32.2,100],intothebreach:[11.7,29.5,57.6,100],timberborn:[21.9,51.2,147.9,100],openttd:[9.2,26.5,83.4,100],dwarf:[35.5,106.1,222.6,100],silksong:[17.3,41.7,87.6,100],clair:[21.9,39.1,64.7,100],hades2:[11.1,27.2,77.5,100],blueprince:[14,29.7,63.6,100],splitfiction:[9.9,14.1,19.3,100],kcd2:[15.2,62,120,100],doomdark:[6.5,15.9,31.8,100],avowed:[16.1,37.2,57.2,100],balatro:[7.2,18.6,62.9,100],animalwell:[10.6,16.4,23.6,100],wukong:[15.7,32.9,62.3,100],bg3:[25.3,85.8,159.7,100],dredge:[11.6,17.6,29.3,100],sifu:[4.8,8.7,20.8,100],tunic:[14,18.8,24.8,100],requiem:[10.8,17.4,29.3,100],crimsondesert:[16.6,48.5,104.5,100],poe2:[20,52,135.7,100],dow4:[12,26.2,47.2,100],acecombat8:[14.3,20.5,27.6,100],galacticracer:[5.7,11.6,20.8,100]};
const LEN=Object.fromEntries(Object.entries(SPAN).map(([k,v])=>[k,Math.round(v[1])]));
const LOGO={};
const PCS={laptop:{n:'Thin laptop',cpu:['Intel Core i5-1235U',95],gpu:['Intel Iris Xe',27],vram:0,ram:8,scr:[1920,1080,60]},mid:{n:'GTX 1650',cpu:['Intel Core i5-10400F',118],gpu:['GeForce GTX 1650',78],vram:4,ram:16,scr:[1920,1080,60]},good:{n:'RTX 3060',cpu:['AMD Ryzen 5 5600',146],gpu:['GeForce RTX 3060',170],vram:12,ram:16,scr:[2560,1440,144],scrs:[[2560,1440,144],[3840,2160,60]]},high:{n:'RTX 4080 Super',cpu:['AMD Ryzen 7 7800X3D',215],gpu:['GeForce RTX 4080 Super',345],vram:16,ram:32,scr:[3840,2160,144]}};
const SHOTS=new Set();
const T={cuphead:['Platformer','Hard','Co-op'],intothebreach:['Strategy','Sci-fi','Indie'],timberborn:['Building','Strategy'],openttd:['Strategy','Building','Classic'],dwarf:['Strategy','Building','Survival']};
const SCAN={'D:\\Games':[['Wick & Hollow','installed',9],['Paper Lighthouse','installed',.6],['Unknown build 7','installed',2.4]],
'D:\\Setups':[['Neon_Parish_v2.1','setup',38],['Nine Red Suns','setup',52],['Old backups','setup',7]],'H:\\Setups':[['Vacancy','setup',19]],'C:\\Games':[['Blackforge','installed',14]]};
/* games found by the saves they left */
const SAVES=[];
/* series: which games belong together */
const SETS=[];
/* a made-up year for the prototype: when each sample game was played, so that "Your year in games" has something to show */
let demoPast;
const PASTDEMO=games=>{if(demoPast)return demoPast;let x=7;const r=()=>((x=(x*1664525+1013904223)>>>0)/4294967296),log=[],un={},ft={},y0=new Date(new Date().getFullYear(),0,1).getTime();
 for(const g of games){if(!g.hrs||!g.last)continue;const span=Math.max(9,Math.min(200,g.hrs*1.6)),part=g.hrs>60?.55:1;let left=g.hrs*60*part,n=0;while(left>20&&n++<160){const d=new Date(g.last-Math.pow(r(),1.4)*span*DAY),m=Math.min(left,30+Math.round(r()*r()*200)),we=[0,5,6].includes(d.getDay());d.setHours(r()<.12?10+r()*5:(we?18:20)+r()*4.5,r()*60);if(d.getTime()<Date.now()-36e5*3){log.push([g.id,Math.round(d/1000),m,'l']);if(r()<.35&&d>y0)(un[g.id]??=[]).push(Math.round(d/1000)+900)}left-=m}ft[g.id]=[Math.round((g.last-span*DAY)/1000)-(part<1?4e7:0),Math.round(g.last/1000),g.hrs*60]}
 log.sort((a,b)=>a[1]-b[1]);return demoPast={log,un,ft,yr:{},sh:{},sv:{},win:{}}};

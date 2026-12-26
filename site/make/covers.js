const {chromium}=require('playwright'),fs=require('fs');const{LIST,svg}=require('./art.js');(async()=>{
const b=await chromium.launch(),only=process.argv[2]?.split(',');process.chdir(require('os').tmpdir());fs.mkdirSync('loadout-shots',{recursive:true});process.chdir('loadout-shots');fs.mkdirSync('out/covers',{recursive:true});fs.mkdirSync('out/heroes',{recursive:true});
const fam=[...new Set(LIST.map(g=>`family=${g[3].replace(/ /g,'+')}${g[8]?':wght@'+g[8]:''}`)),'family=Monoton','family=Anton'].filter((x,i,a)=>a.indexOf(x)==i).join('&');
const p=await b.newPage({viewport:{width:1920,height:1000}});await p.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fam}"><style>body{margin:0}svg{display:block}</style><div id="a"></div>`);await p.waitForLoadState('networkidle');
for(const g of LIST){if(only&&!only.includes(g[0]))continue;
 for(const[k,W,H,x,u,q]of[['covers',600,900,300,1,86],['heroes',1920,820,1330,1,84]]){await p.evaluate(async s=>{a.innerHTML=s;await document.fonts.ready;await Promise.all([...document.querySelectorAll('text')].map(t=>document.fonts.load(`${t.getAttribute('font-weight')||400} 40px "${t.getAttribute('font-family').replace(/'/g,'')}"`,t.textContent)))},svg(W,H,x,u,g,k=='covers'));await p.locator('#a svg').screenshot({path:`out/${k}/${g[0]}.jpg`,quality:q,type:'jpeg'})}}
await b.close()})()

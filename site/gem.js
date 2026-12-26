/* Loadout stones: cut gems drawn with light. A gem is a set of flat faces; each pixel follows a ray in, around and out of it. */
(()=>{
const D=Math.PI/180,rgb=x=>[1,3,5].map(i=>(parseInt(x.slice(i,i+2),16)/255)**2.2);
/* outlines: how far the edge sits in each direction */
const OUT={round:()=>.86,oval:t=>Math.hypot(.74*Math.cos(t),.9*Math.sin(t)),wide:t=>Math.hypot(.92*Math.cos(t),.74*Math.sin(t)),pear:t=>Math.max(-.30*Math.sin(t)+.66,.90*Math.sin(t)+.07),hex:()=>.80,octa:()=>.84,
 tall:t=>{const c=Math.abs(Math.cos(t)),s=Math.abs(Math.sin(t));return c>.9?.60:s>.99?1.02:.60*c+.70*s},cushion:t=>.80*(Math.abs(Math.cos(t))**1.25+Math.abs(Math.sin(t))**1.25)**.62,trillion:t=>Math.max(...[90,210,330].map(a=>.56*Math.cos(t-a*D)))+.40};
const CUT={round:[8,22.5,'b'],oval:[8,0,'b'],wide:[8,0,'b'],pear:[10,18,'b'],cushion:[8,0,'b'],trillion:[9,10,'b'],hex:[6,0,'s'],octa:[8,0,'s'],tall:[6,0,'s']};
function faces(k){const h=OUT[k],[N,ph,kind]=CUT[k],P=[],g=.07,add=(t,sl,r,z)=>P.push([Math.cos(t)*Math.sin(sl*D),Math.sin(t)*Math.sin(sl*D),Math.cos(sl*D),r*Math.sin(sl*D)+z*Math.cos(sl*D)]),low=(t,sl,r,z)=>P.push([Math.cos(t)*Math.sin(sl*D),Math.sin(t)*Math.sin(sl*D),-Math.cos(sl*D),r*Math.sin(sl*D)+z*Math.cos(sl*D)]);
 const st=2*Math.PI/N;
 if(kind=='b'){for(let i=0;i<N;i++){const t=ph*D+i*st,o=t+st/2;add(t,90,h(t),0);add(o,90,h(o),0);
   add(t,36,h(t),g);add(t+st/4,43,h(t+st/4)*.995,g);add(t-st/4,43,h(t-st/4)*.995,g);add(o,25,h(o)*.70,g+h(o)*.225);
   low(t,42,h(t),g);low(o,44,h(o)*.99,g);low(o,38,h(o)*.6,g+h(o)*.37)}P.push([0,0,1,g+.86*.30])}
 else{for(let i=0;i<N;i++){const t=ph*D+i*st,o=t+st/2;add(t,90,h(t),0);
   add(t,56,h(t),g);add(t,40,h(t)-.13,g+.185);add(t,24,h(t)-.27,g+.30);add(o,34,(h(t)+h(t+st))/2/Math.cos(st/2)*.80,g+.20);
   low(t,58,h(t),g);low(t,46,h(t)-.16,g+.25);low(t,34,h(t)-.36,g+.46);low(o,42,(h(t)+h(t+st))/2/Math.cos(st/2)*.80,g+.20)}P.push([0,0,1,g+.345])}
 return P.slice(0,96)}
const FS=`#version 300 es
precision highp float;uniform vec2 R;uniform vec4 P[96];uniform int NP,AA;uniform mat3 M;uniform vec3 A,B,C;uniform float W,on,iri,seed,T,zoom;out vec4 o;
float h(vec3 p){p=fract(p*.3183+vec3(.1,.17,.13)+seed*.07);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+1.7;a*=.5;}return s;}
/* the slot of the logo */
float sl(vec2 q){float a=q.y-.577*q.x,s=.30;float d1=max(abs(a-s)*.866,-q.x),d2=max(abs(a+s)*.866,q.x),d3=max(abs(q.x),abs(a)-s);return min(min(d1,d2),d3);}
float hull(vec3 p){float d=-1e9;for(int i=0;i<NP;i++)d=max(d,dot(P[i].xyz,p)-P[i].w);return d;}
vec3 hue(float t){return clamp(abs(fract(t+vec3(0.,.67,.33))*6.-3.)-1.,0.,1.);}
/* the room: a big window up left, a ring of lamps round the viewer, dark behind the camera so faces flash light and dark */
vec3 env(vec3 r){float az=atan(r.y,r.x),el=acos(clamp(r.z,-1.,1.));vec3 c=vec3(.03,.035,.04)+vec3(.16,.18,.20)*smoothstep(-.2,1.,r.y);
 float ring=smoothstep(.26,.42,el)*smoothstep(1.35,.95,el);float seg=smoothstep(.05,.55,sin(az*5.+T*.6+seed)*.6+sin(az*3.-1.+T*.35)*.55);c+=vec3(2.3,2.35,2.4)*ring*seg;
 vec3 k=normalize(vec3(-.55,.72,.62));c+=vec3(5.6,5.5,5.2)*smoothstep(.90,.96,dot(r,k));k=normalize(vec3(.78,.10,.62));c+=vec3(2.2,2.5,2.9)*smoothstep(.95,.985,dot(r,k));k=normalize(vec3(.2,-.75,.6));c+=vec3(1.6,1.5,1.4)*smoothstep(.93,.98,dot(r,k));
 c+=vec3(9.)*smoothstep(.9965,.9995,dot(r,normalize(vec3(.35*sin(T*.9),.42,.85))));return c;}
float exitT(vec3 p,vec3 d,out vec3 N){float t=1e9;N=vec3(0);for(int i=0;i<NP;i++){float k=dot(P[i].xyz,d);if(k>1e-5){float x=(P[i].w-dot(P[i].xyz,p))/k;if(x<t){t=x;N=P[i].xyz;}}}return max(t,0.);}
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
/* one colour of light, bouncing inside */
float inside(vec3 p,vec3 rd,vec3 N,float ior,vec3 ch,out float path){vec3 d=refract(rd,N,1./ior);float w=1.,s=0.;path=0.;p-=N*1e-3;for(int b=0;b<6;b++){vec3 m;float t=exitT(p,d,m);p+=d*t;path+=t;vec3 g=refract(d,-m,ior);float c=max(dot(d,m),0.);float F=1.;if(dot(g,g)>.01){float f0=(ior-1.)/(ior+1.);f0*=f0;F=f0+(1.-f0)*pow(1.-c,5.);s+=w*(1.-F)*dot(env(M*g),ch)*exp(-path*.10);}w*=F;if(w<.02)break;d=reflect(d,m);p-=m*1e-3;}return s;}
/* the closed stone: dark, chipped by hand, with veins of the gem's colour running through it and more of it in the crack */
vec3 hv(vec3 i){return vec3(h(i),h(i+7.3),h(i+13.1))-.5;}
float chip(vec3 p){vec3 x=p*2.15+seed*3.1,i=floor(x),f=x-i;float d=9.;vec3 c=vec3(0),r=vec3(0);for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int e=-1;e<2;e++){vec3 g=vec3(a,b,e),o=hv(i+g)*.9+.5,v=g+o-f;float q=dot(v,v);if(q<d){d=q;c=i+g;r=v;}}
 vec3 k=hv(c+3.7);return hull(p)+.045+.09*k.x+dot(normalize(k),r)*.085;}
float body(vec3 p){return max(chip(p)+.012*(fb(p*9.+seed)-.5),W*1.1-sl(p.xy));}
float vein(vec3 p){float a=abs(fb(p*2.1+seed*2.)-.47),b=fb(p*5.+seed);return smoothstep(.022,.0,a)*smoothstep(.35,.62,b);}
vec4 rock(vec3 ro,vec3 rd,vec3 L){float t=2.6;bool hit=false;vec3 p;for(int i=0;i<150;i++){p=ro+rd*t;float d=body(p);if(d<.002){hit=true;break;}t+=d*.42;if(t>5.4)break;}if(!hit)return vec4(0);
 vec2 e=vec2(.005,0);vec3 N=normalize(vec3(body(p+e.xyy)-body(p-e.xyy),body(p+e.yxy)-body(p-e.yxy),body(p+e.yyx)-body(p-e.yyx)));
 float df=max(dot(N,L),0.),deep=smoothstep(.02,-.12,chip(p)),nv=max(dot(N,-rd),0.),g=fb(p*3.+seed),v=vein(p);vec3 H=normalize(L-rd),R2=reflect(rd,N);
 vec3 c=mix(vec3(.030,.034,.042),vec3(.105,.115,.135),g)*(.30+1.5*df);c+=vec3(.55,.62,.72)*pow(max(dot(N,H),0.),26.)*.55;c+=min(env(M*R2),vec3(2.))*(.018+.16*pow(1.-nv,4.));
 c+=mix(A,vec3(.6,.7,.8),.45)*pow(1.-nv,3.)*.16;c=mix(c,A*(.30+.55*df),v*.75);
 c=mix(c,A*(.20+.75*smoothstep(-.8,.7,p.y)),deep*.85);return vec4(c,1.);}
vec4 shade(vec2 uv){vec3 ro=M_(vec3(uv*.10,4.)),rd=normalize(M_(normalize(vec3(uv*.245*zoom,-1.))));ro=M_(vec3(0,0,4.6));vec3 L=normalize(M_(vec3(-.5,.75,.65)));
 if(on<.5)return rock(ro,rd,L);
 float a=-1e9,b=1e9;vec3 N=vec3(0);for(int i=0;i<NP;i++){float k=dot(P[i].xyz,rd),x=(P[i].w-dot(P[i].xyz,ro))/k;if(k<0.){if(x>a){a=x;N=P[i].xyz;}}else b=min(b,x);}if(a>b)return vec4(0);
 vec3 p=ro+rd*a;float s=sl(p.xy)-W;
 if(s<0.){/* in the slot: walk to its wall, or straight through to the dark behind */float t=a;bool wall=false;for(int i=0;i<40;i++){vec3 q=ro+rd*t;float d=W-sl(q.xy);if(d<.0015){wall=true;p=q;break;}t+=max(d,.002);if(t>b)break;}if(!wall)return vec4(A*.0,.0);
  vec2 e=vec2(.003,0);vec3 wn=-normalize(vec3(W-sl(p.xy+e.xy)-W+sl(p.xy-e.xy),W-sl(p.xy+e.yx)-W+sl(p.xy-e.yx),0.));float dep=clamp((t-a)*1.6,0.,1.);vec3 c=mix(mix(A,vec3(1),.35)*1.25,A*.22,dep)*(.55+.7*max(dot(wn,L),0.));return vec4(c,1.);}
 vec3 col;float d0,d1,d2;col.r=inside(p,rd,N,1.62,vec3(1,0,0),d0);col.g=inside(p,rd,N,1.66,vec3(0,1,0),d1);col.b=inside(p,rd,N,1.71,vec3(0,0,1),d2);float d=(d0+d1+d2)/3.;
 float gy=smoothstep(-.75,.8,p.y+.45*p.x+.35*N.x);vec3 tint=mix(B,A,gy);tint=mix(tint,C,smoothstep(.62,1.,gy+.25*(fb(p*1.6+seed)-.4))*.55);
 vec3 ab=exp(-(1.-tint)*(.75+.80*d));float lum=dot(col,vec3(.3,.55,.15));col=mix(vec3(lum),col,.72+.28*iri);vec3 c=col*ab*1.22+tint*(.07+.15*clamp(d*.25,0.,1.));c=max(mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.22),0.);
 if(iri>.2){float q=fb(p*2.2+N*1.3+seed);c+=hue(q*1.6+dot(N,rd)*1.2+T*.05)*smoothstep(.35,.8,lum)*iri*.75*tint;c+=hue(q*2.+N.x+N.y)*iri*.10;}
 float nv=max(dot(N,-rd),0.),F=.055+.945*pow(1.-nv,5.);vec3 er=env(M*reflect(rd,N));c+=min(er,vec3(2.6))*F*1.05;
 /* light caught along the cut and the outer rim */ c+=mix(A,vec3(1),.6)*smoothstep(.016,.0,s)*(.35+.8*max(dot(N,L),0.));
 return vec4(c,1.);}
void main(){vec4 s=vec4(0);for(int i=0;i<AA;i++)for(int j=0;j<AA;j++){vec2 uv=((gl_FragCoord.xy+(vec2(i,j)+.5)/float(AA)-.5)*2.-R)/R.y;vec4 k=shade(uv);k.rgb=pow(aces(k.rgb*1.02),vec3(1./1.78));s+=vec4(k.rgb*k.a,k.a);}float n2=float(AA*AA);o=vec4(s.rgb/n2,s.a/n2);}`.replace(/M_\(/g,'(transpose(M)*');
/* one canvas for every stone, made once. The graphics card builds the program beside the page, so opening a stone never waits for it.
   Gives a promise of the drawing part, or of null when this machine cannot */
let ready;
window.gemReady=()=>ready??=make().catch(()=>null);
async function make(){const cv=document.createElement('canvas');cv.width=cv.height=8;const gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});if(!gl)return null;
 cv.addEventListener('webglcontextlost',()=>ready=null);
 const beside=gl.getExtension('KHR_parallel_shader_compile'),rest=t=>new Promise(r=>setTimeout(r,t)),P=gl.createProgram();
 for(const[t,c]of[[gl.VERTEX_SHADER,'#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}'],[gl.FRAGMENT_SHADER,FS]]){const x=gl.createShader(t);gl.shaderSource(x,c);gl.compileShader(x);gl.attachShader(P,x)}
 gl.linkProgram(P);if(beside)while(!gl.getProgramParameter(P,beside.COMPLETION_STATUS_KHR))await rest(30);
 if(!gl.getProgramParameter(P,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(P));gl.useProgram(P);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 const u=n=>gl.getUniformLocation(P,n),U={};for(const n of['R','P','NP','AA','M','A','B','C','W','on','iri','seed','T','zoom'])U[n]=u(n);let was;
 /* how long one picture takes, asked without holding the page */
 const done=async()=>{const f=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();const t=performance.now();while(gl.clientWaitSync(f,0,0)==gl.TIMEOUT_EXPIRED&&performance.now()-t<4000)await rest(4);gl.deleteSync(f);return performance.now()-t};
 const G={cv,gl,done,draw(s,o={}){const w=cv.width,{rx=0,ry=0,rz=0,t=0,on=1,aa=2,zoom=1}=o;gl.viewport(0,0,w,cv.height);if(was!=s){was=s;const f=faces(s.k);gl.uniform4fv(U.P,new Float32Array(f.flat()));gl.uniform1i(U.NP,f.length);gl.uniform3fv(U.A,rgb(s.a));gl.uniform3fv(U.B,rgb(s.b));gl.uniform3fv(U.C,rgb(s.c));gl.uniform1f(U.iri,s.iri||0);gl.uniform1f(U.seed,s.seed||1)}
  const X=rx*D,Y=ry*D,Z=rz*D,cx=Math.cos(X),sx=Math.sin(X),cy=Math.cos(Y),sy=Math.sin(Y),cz=Math.cos(Z),sz=Math.sin(Z);
  gl.uniformMatrix3fv(U.M,false,[cy*cz+sy*sx*sz,cx*sz,-sy*cz+cy*sx*sz,-cy*sz+sy*sx*cz,cx*cz,sy*sz+cy*sx*cz,sy*cx,-sx,cy*cx]);
  gl.uniform2f(U.R,w,cv.height);gl.uniform1i(U.AA,aa);gl.uniform1f(U.W,s.cut||.046);gl.uniform1f(U.on,on);gl.uniform1f(U.T,t);gl.uniform1f(U.zoom,zoom);gl.clearColor(0,0,0,0);gl.clear(16384);gl.drawArrays(gl.TRIANGLES,0,3)}};
 /* the first picture is the slow one, so a tiny one is drawn now */
 G.draw(GEMS.done);await done();return G}
window.GEMS={bronze:{k:'oval',a:'#ff9a4a',b:'#a33a10',c:'#ffe0a0',iri:.1},silver:{k:'wide',a:'#e6f1ff',b:'#7d95b4',c:'#ffffff',iri:.5},gold:{k:'hex',a:'#ffd23c',b:'#d07400',c:'#fff6b8',iri:.1},platinum:{k:'tall',a:'#7ff8ea',b:'#0b8f96',c:'#e8fff4',iri:.3},diamond:{k:'round',a:'#9ccdff',b:'#2a55ff',c:'#f3e2ff',iri:.7},legend:{k:'pear',a:'#c6ff00',b:'#1fae3c',c:'#8dfff0',iri:.7},
done:{k:'round',a:'#c6ff00',b:'#4fae00',c:'#f4ffc0',iri:.1},perfect:{k:'hex',a:'#ffb52e',b:'#ff5a00',c:'#fff3a0',iri:.6},firstfinish:{k:'oval',a:'#4df59a',b:'#0b9a56',c:'#d8ffd0',iri:.12},closer:{k:'octa',a:'#19e58a',b:'#00805a',c:'#a8ffda',iri:.15},perfectionist:{k:'pear',a:'#ff7a26',b:'#e01a10',c:'#ffe24a',iri:.45},flawlessfive:{k:'octa',a:'#ff3f5c',b:'#c00030',c:'#ffb0c0',iri:.1},collector:{k:'tall',a:'#b27bff',b:'#5a1fe0',c:'#f3c8ff',iri:.25},century:{k:'cushion',a:'#4a78ff',b:'#1b22c8',c:'#4dffe6',iri:.7},genremaster:{k:'trillion',a:'#ff5fae',b:'#c01a8a',c:'#ffd0ea',iri:.35},everywhere:{k:'wide',a:'#22e2ee',b:'#0a86c4',c:'#d6fff6',iri:.2},critic:{k:'round',a:'#ff9ccb',b:'#f0488e',c:'#fff0f6',iri:.3},trophywall:{k:'octa',a:'#56a0ff',b:'#1448e0',c:'#d0ecff',iri:.4},fullloadout:{k:'hex',a:'#c6ff00',b:'#35b800',c:'#7dfff0',iri:.75}};
Object.assign(GEMS,{streak:{k:'trillion',a:'#ff7d6b',b:'#d8245a',c:'#ffe2c8',iri:.2},month:{k:'cushion',a:'#7fb4ff',b:'#2f5fd8',c:'#e6f4ff',iri:.15},saga:{k:'pear',a:'#5cf0d0',b:'#6a35e8',c:'#ffe9b0',iri:.45}});
Object.values(GEMS).forEach((g,i)=>g.seed=(i+1)*1.37);
/* higher grades: the same cut in a new colour, with more fire. The last one is always an opal with a hint of the first colour */
const UP={saga:[['#ffb84a','#e0357a','#fff0b8'],['#5aa8ff','#7a1ae0','#c8ffe8'],['#f4fff8','#8ff0dc','#ffc8f0']],closer:[['#18d6ff','#0048c8','#c8fbff'],['#a06bff','#4a10d8','#ffd0ff'],['#f4fff8','#7de8c0','#ffd6f4']],perfectionist:[['#ff3f7a','#b80048','#ffd0b0'],['#d24dff','#6a0fd0','#ffd9a0'],['#fff6dc','#ffb44a','#ff9ad8']],fullloadout:[['#3dffb0','#008a6a','#e4ff70'],['#3fd0ff','#1550e8','#c6ff00'],['#f6ffd8','#a8f000','#8dfff0']],collector:[['#ff6ad0','#a010b0','#ffe0f4'],['#ff5a4a','#b0001c','#ffd08a'],['#f8f0ff','#b28cff','#9dfff0']],century:[['#20d8ff','#0064d0','#d0fff0'],['#8a5cff','#3a08c8','#ff9ae8'],['#eef4ff','#6a98ff','#ffd8f6']],genremaster:[['#ff7a4a','#c81838','#ffe6a0'],['#ffc93a','#d05a00','#fff7c8'],['#fff0f8','#ff86c4','#a8e8ff']],critic:[['#ff8f6a','#e03a5a','#fff0c0'],['#c88aff','#7a28e0','#ffe0fa'],['#fffafc','#ffb0d4','#b8f0ff']],trophywall:[['#2ee6d0','#00788c','#e0fff4'],['#b070ff','#4a1ad8','#ffd8ff'],['#f0f8ff','#7ab4ff','#ffe6b8']],streak:[['#ffc24a','#e06a00','#fff6c8'],['#4ff0c0','#0a8a8a','#f0ffd0'],['#fff4f0','#ff9a8a','#c8f4ff']],month:[['#b98aff','#6a28e0','#ffe0fa'],['#c6ff00','#35b800','#7dfff0']]};
for(const[id,l]of Object.entries(UP))l.forEach(([a,b,c],i)=>GEMS[`${id}-${i+2}`]={...GEMS[id],a,b,c,iri:Math.max(GEMS[id].iri,[.5,.75,1][i])});
})();

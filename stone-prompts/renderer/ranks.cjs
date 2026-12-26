/* The rank badges: struck metal, not stones. node ranks.cjs <size> <folder> [names]. Each rank adds a pair of wings, then a crown. */
const {chromium}=require('playwright'),fs=require('fs');
const FS=`#version 300 es
precision highp float;uniform vec2 R;uniform vec3 A,B,E;uniform float wings,crown,glow,off,iri;out vec4 o;
float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
float seg(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
/* a hexagon standing on its corner, a little taller */
float hex(vec2 p,float r,float k){p=abs(p);p.y-=min(p.y,k);float d=max(p.x,p.x*.5+p.y*.866)-r;return d;}
/* the logo: two halves and the slot between them */
float mark(vec2 p){p/=.235;float body=max(abs(p.x),abs(p.x)*.5+abs(p.y)*.866)-1.;float a=p.y-.577*p.x,s=.36;float d1=max(abs(a-s)*.866,-p.x),d2=max(abs(a+s)*.866,p.x),d3=max(abs(p.x),abs(a)-s);float sl=min(min(d1,d2),d3);return max(body,.17-sl)*.235;}
float up(float d,float w){float x=clamp(-d/w,0.,1.);return sqrt(1.-(1.-x)*(1.-x));}
const float HX=.40,HK=.10;
float wing(vec2 p){float m=9.;p.x=abs(p.x);for(float i=0.;i<4.;i++){if(i>=wings)break;float y=.20-i*.165,l=.40-i*.075;vec2 a=vec2(.47,y),b=a+vec2(.866,.5)*l;m=min(m,seg(p,a,b,.054-i*.004));}return m;}
float top(vec2 p){if(crown<.5)return 9.;p.y-=.70;p.x=abs(p.x);float m=min(seg(p,vec2(0,.13),vec2(.12,.06),.038),9.);if(crown>1.5)m=min(m,seg(p,vec2(.21,.045),vec2(.31,.10),.034));if(crown>1.5)m=min(m,length(p-vec2(0,.255))-.045);return m;}
/* height of the metal, and what is enamel */
float H(vec2 p){float h=hex(p,HX,HK),w=wing(p),t=top(p),z=0.;z=max(z,.115*up(w,.052));z=max(z,.11*up(t,.036));
 float rim=.17*up(max(h,-(h+.088)),.044);float inner=h+.10;z=max(z,rim);if(h<0.)z=max(z,.055);if(inner<0.){float in2=hex(p,HX-.135,HK);z=max(.05,.05+.02*smoothstep(-.02,.02,-in2)*0.);z=max(z,.05+.075*up(max(in2,-(in2+.014)),.007));}
 float m=mark(p);if(m<0.)z=max(z,.05+.12*up(m,.030));return z;}
vec3 hue(float t){return clamp(abs(fract(t+vec3(0.,.67,.33))*6.-3.)-1.,0.,1.);}
vec3 room(vec3 r){float s=smoothstep(-.35,.95,r.y);vec3 c=mix(vec3(.05,.055,.065),vec3(.62,.66,.72),s*s);c+=vec3(2.6)*smoothstep(.80,.97,dot(r,normalize(vec3(-.45,.75,.55))));c+=vec3(1.1,1.2,1.35)*smoothstep(.86,.98,dot(r,normalize(vec3(.8,.15,.6))));c+=vec3(.55)*smoothstep(.04,.0,abs(r.y+.12+.25*r.x))*.8;c*=mix(.35,1.,smoothstep(-.62,-.2,r.y));return c;}
vec4 px(vec2 p){float h=hex(p,HX,HK),w=wing(p),t=top(p),d=min(h,min(w,t));float a=smoothstep(.004,-.004,d);if(a<=0.)return vec4(0);
 vec2 e=vec2(.0035,0);vec3 N=normalize(vec3(-(H(p+e.xy)-H(p-e.xy))/(2.*e.x),-(H(p+e.yx)-H(p-e.yx))/(2.*e.x),1.15));
 float br=ns(vec2(p.x*7.+p.y*3.,p.y*160.))*.5+ns(p*26.)*.5;N=normalize(N+vec3(0.,(br-.5)*.07,0.));
 vec3 r=reflect(vec3(p*.18,-1.),N);vec3 L=normalize(vec3(-.5,.8,.7));vec3 met=mix(B,A,smoothstep(-.6,.7,p.y+N.y*.5));
 vec3 c=met*room(r)*1.25+met*(.10+.28*max(dot(N,L),0.));if(iri>0.)c+=hue(dot(N,vec3(.7,.5,.3))*1.1+p.y*.7+p.x*.4)*iri*.22*met;
 /* enamel lies in the field inside the rim */
 bool en=h+.10<0.&&mark(p)>.0&&abs(hex(p,HX-.135,HK)+.007)>.0085;if(en){float g=smoothstep(-.5,.5,p.y);vec3 x=mix(E*.30,E,g*.9);x*=.75+.35*ns(p*5.);x+=E*glow*.35*exp(-3.2*max(mark(p),0.)*5.);vec3 rr=reflect(vec3(p*.3,-1.),normalize(vec3(p*.55,1.)));c=x+room(rr)*.06+vec3(.30)*smoothstep(.0,.03,.02-abs(p.y-.577*p.x-.26))*smoothstep(-.05,.5,p.y)*.35;}
 c*=mix(.55,1.,smoothstep(0.,.03,-d));
 /* soft shade of the raised parts */ float sh=0.;for(int i=1;i<6;i++)sh+=max(0.,H(p+vec2(-.5,.8)*float(i)*.012)-H(p)-float(i)*.012*.55);c*=1.-min(.55,sh*2.2);
 if(off>.5){float l=dot(c,vec3(.3,.55,.15));c=mix(vec3(l),c,.10)*vec3(.40,.42,.46)*.62;}
 c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return vec4(pow(clamp(c,0.,1.),vec3(1./1.95)),a);}
void main(){vec4 s=vec4(0);for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 u=((gl_FragCoord.xy+(vec2(i,j)+.5)/4.-.5)*2.-R)/R.y;u.y+=crown>.5?.10:.02;u*=wings<.5?.82:.96;vec4 k=px(u);s+=vec4(k.rgb*k.a,k.a);}s/=16.;o=s;}`;
const C=s=>[1,3,5].map(i=>(parseInt(s.slice(i,i+2),16)/255)**2.2);
const RANK={bronze:{a:'#f0a878',b:'#8a4a26',e:'#5a2410',wings:0},silver:{a:'#f2f6fc',b:'#7f8a9c',e:'#26364f',wings:1},gold:{a:'#ffdf7e',b:'#b5761a',e:'#7a2a08',wings:2},platinum:{a:'#dffcf8',b:'#5f9c9e',e:'#07535a',wings:3},diamond:{a:'#e6eeff',b:'#6a86d8',e:'#1a2fa8',wings:3,crown:1,iri:1,glow:.6},legend:{a:'#fbffe0',b:'#7f9a3a',e:'#5f8f00',wings:4,crown:2,iri:.8,glow:1.2}};
(async()=>{const[,,W,out,...only]=process.argv,b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.setContent('<canvas id=c></canvas>');fs.mkdirSync(out,{recursive:true});
await p.evaluate(([FS,W])=>{c.width=c.height=W;const gl=window.gl=c.getContext('webgl2',{premultipliedAlpha:true,preserveDrawingBuffer:true}),sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x},P=window.P=gl.createProgram();gl.attachShader(P,sh(gl.VERTEX_SHADER,'#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}'));gl.attachShader(P,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(P);gl.useProgram(P);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.viewport(0,0,W,W)},[FS,+W]);
for(const[n,r]of Object.entries(RANK))if(!only.length||only.includes(n))for(const off of[0,1]){const d=await p.evaluate(([r,off,A,B,E,W])=>{const u=n=>gl.getUniformLocation(P,n);gl.uniform2f(u('R'),W,W);gl.uniform3fv(u('A'),A);gl.uniform3fv(u('B'),B);gl.uniform3fv(u('E'),E);for(const k of['wings','crown','glow','iri'])gl.uniform1f(u(k),r[k]||0);gl.uniform1f(u('off'),off);gl.clearColor(0,0,0,0);gl.clear(16384);gl.drawArrays(gl.TRIANGLES,0,3);gl.finish();return c.toDataURL('image/webp',.92)},[r,off,C(r.a),C(r.b),C(r.e),+W]);fs.writeFileSync(`${out}/${n}${off?'-off':''}.webp`,Buffer.from(d.split(',')[1],'base64'))}await b.close()})();

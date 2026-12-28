"""The word "requeue", drawn with straight lines and arcs. Units: the letters are 81 tall, the line they stand on is y=92."""
from math import sqrt
C=51.5;R=42.4
def e(x):
    c=x+R;rx,ry=20,23
    at=lambda y:rx*sqrt(1-((y-C)/ry)**2)
    return (f'M{c+R:.2f} 57.5H{c-at(57.5):.2f}A{rx} {ry} 0 0 0 {c+at(66):.2f} 66L{c+sqrt(R*R-15.5**2):.2f} 67A{R} {R} 0 1 1 {c+R:.2f} {C}Z'
            f'M{c-at(43):.2f} 43H{c+at(43):.2f}A{rx} {ry} 0 0 0 {c-at(43):.2f} 43Z')
def q(x):
    c=x+R;l=c+R-23.7;y=C+sqrt(R*R-(l-c)**2);r=20.2
    return f'M{l:.2f} 115H{c+R:.2f}V{C}A{R} {R} 0 1 0 {l:.2f} {y:.2f}ZM{c-r:.2f} {C}a{r} {r} 0 1 1 {2*r} 0a{r} {r} 0 1 1 {-2*r} 0Z'
def u(x):
    return f'M{x} 11H{x+23.7:.1f}V55.5a15.3 15.3 0 0 0 30.6 0V11H{x+78:.1f}V55a39 39 0 0 1 -78 0Z'
def r(x):
    return f'M{x} 92V41a30 30 0 0 1 30 -30h25a2 2 0 0 1 2 2v18.5a2 2 0 0 1 -2 2H{x+38.7:.1f}a14 14 0 0 0 -14 14V92Z'
def word():
    d='';x=0
    for f,w,gap in ((r,57,5),(e,84.8,10),(q,84.8,12),(u,78,11),(e,84.8,10),(u,78,10),(e,84.8,0)):
        d+=f(round(x,2));x+=w+gap
    return d,round(x,1)

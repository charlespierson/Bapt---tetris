# trait au crayon : python trait.py sortie.png largeur hauteur epaisseur graine  -> gris sur blanc, ligne moyenne au milieu
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d
out,W,H,E,S=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4]),int(sys.argv[5]); K=2
r=np.random.default_rng(S); w,h=W*K,H*K; e=E*K; x=np.arange(w)
def bruit(s,a): n=gaussian_filter1d(r.standard_normal(w+8*int(s)),s)[4*int(s):4*int(s)+w]; return a*n/n.std()
img=np.zeros((h,w)); y=np.arange(h)[:,None]
grain=gaussian_filter(r.standard_normal((h,w)),1.15*K); grain/=grain.std(); fibre=gaussian_filter(r.standard_normal((h,w)),(1.0*K,5*K)); fibre/=fibre.std()
HAUT=None
for k,(dec,forc,ep,a,b) in enumerate([(0,1.0,1.0,-.01,1.01),(.55,.62,.55,-.01,.63),(-.6,.5,.45,.38,1.01)]):      # un passage principal, deux reprises plus légeres, comme on repasse un trait a main levee
    if k==0: C0=h/2+bruit(w/9,.95*e)*.6+bruit(w/40,.30*e)+bruit(w/220,.09*e)
    c=C0 if k==0 else C0+dec*e*.62+bruit(w/14,.20*e)+bruit(w/120,.07*e)
    if k==0: HAUT=c-e/2
    ep_=e*ep*(1+bruit(w/30,.16)+bruit(w/300,.09)); f=forc*(1+bruit(w/24,.13)); d=np.abs(y-c)/(ep_/2)
    prof=np.clip(1.25-d**2.2,0,1); t=np.clip((x/w-a)/.012,0,1)*np.clip((b-x/w)/.012,0,1)
    enc=np.clip(prof*(f*1.55-.42*np.clip(grain*.7+fibre*.75+.45,-.2,3)),0,1)*t; img=1-(1-img)*(1-np.clip(enc,0,1)*.96)
img=gaussian_filter(img,.45*K); g=Image.fromarray((255*(1-img)).clip(0,255).astype('uint8')).resize((W,H),Image.LANCZOS); g.save(out)
np.save(out[:-4]+'.npy',(HAUT/K)[::K].astype('f4'))

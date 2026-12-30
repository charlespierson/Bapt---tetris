# python montage.py dossier version sortie.webp graine epaisseur
import sys, json, os, subprocess, numpy as np
from PIL import Image
D,out,S,E=sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4]; NV=int(sys.argv[5]); ME=int(sys.argv[6]); J=json.load(open(D+'/x.json')); ppm=J['ppm']; W=round((J['fin']-.62)*ppm); HA=round(2.2*ppm); BA=round(.32*ppm); H=HA+BA; TH=2*min(BA,round(.3*ppm))
subprocess.run([sys.executable,'-I',os.path.join(os.path.dirname(os.path.abspath(__file__)),'trait.py'),D+'/trait.png',str(W),str(TH),E,S],check=True)
T=np.asarray(Image.open(D+'/trait.png').convert('L'),dtype='f4')/255; P=np.load(D+'/trait.npy'); fond=np.ones((H,W),'f4'); fond[HA-TH//2:HA+TH//2]=T; P=P-TH/2+HA
L=[]; bw,bh=round(3*ppm),round(2.4*ppm); sol=round(2.2*ppm)
for i,px in enumerate(J['x']):
    g=Image.open(f'{D}/{i:03d}.png').convert('L'); g=np.asarray(g.resize((bw,bh),Image.BOX),dtype='f4')/255      # le sol est a 2,2 m du haut de la boite
    a=max(0,min(W-1,px-round(.2*ppm))); b=max(1,min(W,px+round(.2*ppm))); y=int(round(P[a:b].mean()+1.5))-sol; f=fond.copy(); x=px-bw//2; X0,X1=max(0,x),min(W,x+bw); Y0,Y1=max(0,y),min(H,y+bh)
    if X1>X0: f[Y0:Y1,X0:X1]*=g[Y0-y:Y1-y,X0-x:X1-x]
    q=np.round(f*NV)/NV; L.append(Image.fromarray((q*255).round().astype('uint8')).convert('RGB'))
ips=J['ips']; du=[round((k+1)*1000/ips)-round(k*1000/ips) for k in range(len(L))]; du[-1]+=260
L[0].save(out,save_all=True,append_images=L[1:],duration=du,loop=0,lossless=True,quality=100 if ME>4 else 60,method=ME,minimize_size=False); L[0].save(D+'/premiere.png')
print(out,W,H,'trait a',round(HA/H*100,2),'%',len(L),'images',sum(du),'ms',os.path.getsize(out)//1024,'Ko')

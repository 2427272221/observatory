"""离线绘制青金色星河与山脊。仅依赖 Pillow 和 numpy，运行时只加载压缩后的底图。"""
from pathlib import Path
import math,random
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
rng=np.random.default_rng(47)
random.seed(47)
out=Path(__file__).resolve().parents[1]/'public'/'art'
out.mkdir(exist_ok=True, parents=True)

def noise(w,h,n,m=None):
    m=m or int(n*h/w+1)
    grid=rng.normal(size=(m+1,n+1)).astype('float32')
    return np.asarray(Image.fromarray(grid).resize((w,h),Image.Resampling.BICUBIC))
def field(w,h,k,layers=6,rough=.56,m=None):
    return sum(noise(w,h,k*2**i,None if m is None else m*2**i)*rough**i for i in range(layers))

def glow(draw,x,y,r,fill):
    draw.ellipse((x-r,y-r,x+r,y+r),fill)
def save(a,name,q=90):
    img=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    img.save(out/(name+'.webp'),quality=q,method=6)
    img.thumbnail((1120,720))
    img.save(out/(name+'.jpg'),quality=92)

def galaxy():
    w,h=2400,1440
    y,x=np.mgrid[0:h,0:w].astype('float32')
    u,v=x/w-.53,y/h-.5
    W=field(w,h,6,8,.61)
    V=field(w,h,4,8,.56)
    B=field(w,h,9,7,.65,16)
    F=field(w,h,22,7,.66)
    d=v+.78*u+.042*np.sin(12*u+1.3)+.052*V+.028*W
    neb=np.exp(-(d/.20)**2)
    # 云丝在相邻的低频噪声域上偏转，亮部留出层次，暗尘打断中心带。
    ridge=np.maximum(0,1-np.abs((d+.16*np.sin(u*6+1.3)+B*.018)*8))
    clouds=(.34+.31*np.clip(B+W*.6+1,0,3)+F*.12)
    blue=(.82*neb+.52*ridge)*np.maximum(clouds,0)
    dust=np.exp(-((d-.022*B-.027*F+.02)/.032)**2)
    pale=np.exp(-((d+W*.018)/.075)**2)*np.maximum(0,.63+W*.24+B*.2+F*.12)
    fil=np.exp(-abs((d-.02*W+.012*F-.02)*31))*np.maximum(0,1+B*.42+F*.28)
    mist=np.exp(-((v-.36-.018*B-.024*V)/.123)**2)
    vig=1-.69*np.clip((u*1.48)**2+(v*1.38)**2,0,1)
    base=np.array([6,14,30]) + (V*.85+B*.45+F*.23)[:,:,None]*[1.5,2.6,4]
    base+=blue[:,:,None]*[15,33,47]+pale[:,:,None]*[56,44,34]+fil[:,:,None]*[27,20,13]
    base+=mist[:,:,None]*[41,60,74] * np.clip(1-.3*B+.15*F,0,1.4)[:,:,None]
    base*=((1-.48*dust)*vig)[:,:,None]
    stars=np.zeros((h,w),np.float32)
    for n,scale in ((95000,.069),(140000,.018)):
        sx=rng.integers(0,w,n)
        u0=sx/w-.53
        sy=((.5-.78*u0-.042*np.sin(u0*12+1.3)+rng.normal(size=n)*scale)*h).astype(int)
        sy=np.clip(sy,0,h-1)
        sy=np.clip(sy-((V[sy,sx]*.046+W[sy,sx]*.03)*h).astype(int),0,h-1)
        np.add.at(stars,(sy,sx),rng.exponential(25,n))
    base+=(stars*vig*(1-dust*.8))[:,:,None]*[1,.87,.63]
    save(base,'river',89)

def shanshui():
    w,h=3000,780
    x=np.arange(w)/w
    y=np.arange(h)[:,None]
    A=np.zeros((h,w,4),dtype='float32')
    # 手定主峰和谷口，递归叠加山脊碎石肌理。
    layers=[
        ([.30,.17,.29,.35,.30,.46,.42,.50,.38,.57,.63,.54,.62,.41,.48,.28,.31,.22,.32,.15,.26],[46,70,87],[97,116,125]),
        ([.26,.42,.30,.21,.43,.37,.61,.53,.65,.59,.68,.67,.65,.53,.47,.33,.38,.44,.28,.36,.22],[24,44,65],[65,91,105]),
        ([.27,.39,.44,.48,.52,.64,.56,.71,.78,.65,.74,.67,.73,.59,.64,.46,.53,.47,.39,.25,.29],[15,30,52],[47,64,78]),
        ([.48,.56,.48,.66,.59,.72,.74,.81,.77,.87,.81,.86,.78,.73,.61,.67,.59,.51,.55,.46,.37],[6,15,30],[32,48,63]),
        ([.40,.49,.66,.70,.74,.82,.84,.93,.89,.95,.95,.92,.91,.87,.79,.74,.68,.63,.69,.65,.55],[4,10,21],[10,22,33])
    ]
    light=np.zeros((h,w),dtype='float32')
    for j,(pts,low,high) in enumerate(layers):
        z=np.interp(x,np.linspace(0,1,len(pts)),pts)
        rid=field(w,1,50,7,.65,1)[0]
        z=(z+.024*rid*(1.3-j*.14))*h
        if j==4:
            z+=(.61*h-z)*np.exp(-abs((x-.852)/.019)**4)
        # 斜向皴法，山体突出部位勾金
        shift=field(w,h,16,5,.57)*18
        lines=field(w,h,100,5,.68,5)
        lines=np.take_along_axis(lines,((np.arange(w)+shift+y*.28)%w).astype('int32'),axis=1)
        dist=y-z
        mask=dist>=0
        sh=np.clip(.5+lines*.28+field(w,h,22,5)*.2,0,1)
        fog=np.exp(-((dist-h*(.19 if j<3 else .27))/(h*.128))**2)
        a=np.clip(.6*sh+.68*fog,0,1)[:,:,None]
        color=np.array(low)+(np.array(high)-low)*a
        silver=np.exp(-abs(dist)/(1.8 if j<3 else 1))*sh**2
        color+=silver[:,:,None]*[138,109,67]
        A[mask,:3]=color[mask]
        A[mask,3]=[158,215,245,255,255][j]
        light[mask]=0
        if j>=2:
            for _ in range({2:190,3:90,4:48}[j]):
                xx=random.randint(0,w-5)
                yy=int(z[xx]+rng.exponential(26)+8)
                if yy<h and (xx<w*.35 or xx>w*.62):
                    light[yy:yy+random.choice([1,2,3]),xx:xx+random.choice([1,2,4])]=random.uniform(.4,1.0)
    # 远村的暖灯和蒙蒙山雾
    src=Image.fromarray((light*255).astype('uint8'))
    A[:,:,:3]+=(light+np.asarray(src.filter(ImageFilter.GaussianBlur(6)))*.07)[:,:,None]*[240,155,69]
    A[:,:,:3]+=rng.normal(size=(h,w,1))*1.7
    img=Image.fromarray(np.clip(A,0,255).astype(np.uint8))
    img.save(out/'hills.webp',quality=88,method=6)
    test=Image.new('RGB',img.size,(22,40,61))
    test.paste(img,mask=img.getchannel('A'))
    test.resize((1200,312)).save(out/'hills.jpg',quality=92)

galaxy()
shanshui()

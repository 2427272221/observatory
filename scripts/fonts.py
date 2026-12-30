"""把 Fontsource 分片中的目标字形重新组合，只保留星盘需要的字；随文件保留 OFL。"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
import shutil
root=Path(__file__).resolve().parents[1]
dest=root/'public'/'fonts'
dest.mkdir(exist_ok=True,parents=True)
def build(package,weight,chars,name):
    orig=root/'node_modules'/'@fontsource'/package
    left=set(map(ord,chars.replace(' ','').replace('\n','')))
    cmap={}
    glyphs={'.notdef':TTGlyphPen(None).glyph()}
    metrics={'.notdef':(1000,0)}
    for file in sorted((orig/'files').glob('*-'+str(weight)+'-normal*.woff2')):
        if not left: break
        with TTFont(file) as f:
            codes=f.getBestCmap()
            todo=left.intersection(codes)
            if not todo: continue
            gset=f.getGlyphSet()
            for cp in todo:
                gn=codes[cp]
                rec=DecomposingRecordingPen(gset)
                gset[gn].draw(rec)
                pen=TTGlyphPen(None)
                rec.replay(pen)
                lab=f'uni{cp:04X}'
                cmap[cp]=lab
                glyphs[lab]=pen.glyph()
                metrics[lab]=f['hmtx'][gn]
            left-=todo
            size=f['head'].unitsPerEm
            asc,desc=f['hhea'].ascent,f['hhea'].descent
            copyright=f['name'].getDebugName(0)
    b=FontBuilder(size,isTTF=True)
    b.setupGlyphOrder(list(glyphs))
    b.setupCharacterMap(cmap)
    b.setupGlyf(glyphs)
    b.setupHorizontalMetrics(metrics)
    b.setupHorizontalHeader(ascent=asc,descent=desc)
    b.setupNameTable({'familyName':name,'styleName':'Regular','psName':name,'fullName':name,'copyright':copyright or '', 'licenseDescription':'SIL Open Font License, Version 1.1','licenseInfoURL':'https://openfontlicense.org/'})
    b.setupOS2(sTypoAscender=asc,sTypoDescender=desc,usWinAscent=asc,usWinDescent=-desc)
    b.setupPost()
    b.font.flavor='woff2'
    b.save(dest/(name+'.woff2'))
    shutil.copyfile(orig/'LICENSE',dest/(name+'-OFL.txt'))
    print(name,len(cmap),'missing:',''.join(map(chr,sorted(left))))
build('ma-shan-zheng',400,'学完就去看世界观星台造物研究视觉影像声音文字生活远方青龙朱雀白虎玄武图鉴集册夜游八境年轮星环时间胶囊','Brush')
# 守夜人的短句、明信片与年轮标签使用同一份本地宋体，避免逐字混用系统字体。
companions=['starmap/nightwatch.ts','starmap/years.ts','ui/Capsule.astro','ui/Collection.astro','starmap/capsules.ts']
extra=''.join(sorted({ch for path in companions for ch in (root/'src'/'components'/path).read_text(encoding='utf-8') if '\u4e00'<=ch<='\u9fff'}))
build('noto-serif-sc',500,extra+'''
学完就去看世界观星台造物研究视觉影像声音文字生活远方东西南北青龙白虎玄武朱雀中国宿二十八四象
斗牛女虚危室壁角亢氐房心尾箕井鬼柳星张翼轸奎娄胃昴毕觜参
春分清明谷雨立夏小满芒种夏至小暑大暑立秋处暑白露秋分寒露霜降立冬小雪大雪冬至小寒大寒立春雨水惊蛰
鉴集册夜游八境已访阅亮分享卡下载直达链接复制当日章打盖印当地设备仅存浏览器未今日无节气四象七宿进度开启查看继续下沉穿云生活小镇返回足迹句
盈亏凸新月上弦下残蛾眉望朔晦相光照今夜
个人图索引录目录册星盘定位回正重播开场跳过返回收起进入探索暂停继续动画全屏退出放大缩小还原点击拖动旋转滚轮缩放双指轻点查看聚焦跃迁
灯火可亲日子有光把奇想落成器物循着微光追问万物把人间画成星图让光阴在此停一停听见夜色里的回响一笔一画写下所思向山海也向未知
三羊开泰十图四色体系说明单细胞与空间转录组图谱协和雪景壁纸青金圣夜工具实验设备折腾记录考前专注歌单
''','Atlas')

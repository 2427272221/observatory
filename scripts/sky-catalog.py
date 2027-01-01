"""从 HYG v4.0 和 Stellarium 中国星图构建北天投影用的独立 CC BY-SA 数据包。"""
import csv
import gzip
import hashlib
import io
import json
import struct
from pathlib import Path

# 输入的上游路径、作者与授权见 public/sky/NOTICE.txt。原表留在 .cache。
source = Path(".cache/hyg.csv.gz")
culture = Path(".cache/chinese-sky.json")
target = Path("public/sky")
target.mkdir(parents=True, exist_ok=True)
sky = json.loads(culture.read_text(encoding="utf8"))
groups = sky["constellations"]
names = "角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸"
lines = {s: next(g["lines"] for g in groups if g["common_name"]["native"] == s + "宿") for s in names}
required = {hip for paths in lines.values() for path in paths for hip in path}
with gzip.open(source, "rt", encoding="utf8") as f:
    stars = sorted((r for r in csv.DictReader(f) if r["hip"] and r["mag"]), key=lambda r: float(r["mag"]))
by_hip = {int(r["hip"]): r for r in reversed(stars)}
assert not required - by_hip.keys(), required - by_hip.keys()
# 预留较暗的星官成员，再由亮到暗补足 3000 颗。
keep = required.copy()
for r in stars:
    if len(keep) == 3000:
        break
    keep.add(int(r["hip"]))
ordered = sorted(keep, key=lambda hip: (float(by_hip[hip]["mag"]), hip))
index = {hip: i for i, hip in enumerate(ordered)}
b = io.BytesIO()
b.write(struct.pack("<4sH", b"HYG4", len(ordered)))
for hip in ordered:
    r = by_hip[hip]
    ra = round(float(r["ra"]) * 65536 / 24) % 65536
    dec = round(float(r["dec"]) * 32767 / 90)
    mag = round((float(r["mag"]) + 2) * 24)
    color = min(255, max(0, round((float(r["ci"] or .42) + .4) * 100)))
    b.write(struct.pack("<HhBB", ra, dec, mag, color))
paths = {s: [[index[hip] for hip in path] for path in paths] for s, paths in lines.items()}
b.write(json.dumps(paths, ensure_ascii=False, separators=(",", ":")).encode())
packed = gzip.compress(b.getvalue(), mtime=0)
(target / "hyg4.bin").write_bytes(packed)
# 与投影底表严格同序。中文星名优先，缺名时保留 HYG 专名或 HIP 编号。
labels = []
for hip in ordered:
    native = next((n["native"] for n in sky["common_names"].get(f"HIP {hip}", []) if n.get("native")), "")
    labels.append([native or by_hip[hip]["proper"] or f"HIP {hip}", round(float(by_hip[hip]["mag"]), 2)])
(target / "names.bin").write_bytes(gzip.compress(json.dumps(
    labels, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0))
print(len(labels), "labels", sum(s[0].startswith("HIP ") for s in labels), "HIP only")
for f in [source, culture]:
    print(f, hashlib.sha256(f.read_bytes()).hexdigest())
print(len(ordered), "stars,", len(required), "members,", len(paths), "mansions,", len(packed), "bytes")

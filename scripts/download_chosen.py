import json, pathlib, urllib.request
from PIL import Image
data = json.loads(pathlib.Path(r"D:\DP\wildwatch\seed\candidates\candidates.json").read_text(encoding="utf-8"))
wanted = {
  "eurasian-otter": [20, 0, 15],
  "common-kingfisher": [1, 17, 21],
  "red-squirrel": [14, 15, 19],
  "barn-owl": [7, 9, 18, 20],
  "great-tit": [0, 17, 22],
}
out = pathlib.Path(r"D:\DP\wildwatch\seed\candidates\chosen"); out.mkdir(parents=True, exist_ok=True)
for slug, indices in wanted.items():
    for i in indices:
        c = data[slug][i]
        dest = out / f"{slug}-{i:02d}.jpg"
        if not dest.exists():
            req = urllib.request.Request(c["largeUrl"], headers={"User-Agent": "WildWatchCoursework/1.0"})
            with urllib.request.urlopen(req, timeout=120) as r:
                dest.write_bytes(r.read())
        try:
            im = Image.open(dest)
            print(slug, i, dest.name, im.size)
        except Exception as e:
            print("ERR", slug, i, e)

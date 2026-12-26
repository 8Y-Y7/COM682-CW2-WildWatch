import json
from pathlib import Path
data = json.loads(Path(r"D:\DP\wildwatch\seed\candidates\candidates.json").read_text(encoding="utf-8"))
wanted = {
  "eurasian-otter": [20, 0, 15, 18],
  "common-kingfisher": [0, 1, 4, 8, 17, 21],
  "red-squirrel": [0, 14, 15, 19, 20],
  "barn-owl": [7, 9, 18, 20, 21],
  "great-tit": [0, 1, 17, 21, 22],
}
for slug, indices in wanted.items():
    print("==", slug)
    for i in indices:
        c = data[slug][i]
        print(i, "obs", c["observationId"], "photo", c["photoId"], "dim", c["width"], "x", c["height"], "landscape", c["landscape"], c["license"], c["attribution"], c["largeUrl"])

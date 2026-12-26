from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
files = sorted(Path(r"D:\DP\wildwatch\seed\candidates\chosen").glob("*.jpg"))
W,H = 360, 300
cols = 4
rows = (len(files)+cols-1)//cols
sheet = Image.new("RGB",(W*cols,H*rows),(17,31,23))
d = ImageDraw.Draw(sheet)
for i,f in enumerate(files):
    im = Image.open(f).convert("RGB")
    im.thumbnail((W,H-24))
    x = (i%cols)*W + (W-im.width)//2
    y = (i//cols)*H
    sheet.paste(im,(x,y))
    d.text(((i%cols)*W+6, y+H-20), f.stem, fill=(199,239,109))
sheet.save(r"D:\DP\wildwatch\seed\candidates\chosen_sheet.jpg", quality=90)
print(sheet.size)

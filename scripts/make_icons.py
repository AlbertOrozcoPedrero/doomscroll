"""The app icon, favicon, splash and Android icon from the icon's picture (made with ChatGPT: reports/chatgpt-relay/assetsbuild.py).
Run: python3 scripts/make_icons.py <picture>   (needs Pillow)
The Android monochrome icon (a one-colour outline, for themed icons) is still the first one."""
import sys
from PIL import Image, ImageDraw

pic = Image.open(sys.argv[1]).convert("RGB")
S = pic.width
# the phone and its heart, closer than in the picture
side, cx, cy = int(S * 0.68), int(S * 0.51), int(S * 0.49)
near = pic.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2)).resize((1024, 1024), Image.LANCZOS)
near.save("assets/icon.png", optimize=True)
near.resize((48, 48), Image.LANCZOS).save("assets/favicon.png")
# Android cuts its icon to the middle two thirds by itself: the whole picture
pic.resize((1024, 1024), Image.LANCZOS).save("assets/android-icon-foreground.png", optimize=True)
# the splash: the icon with round corners, on the app's dark background
mask = Image.new("L", (2048, 2048), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, 2047, 2047], radius=460, fill=255)
near.putalpha(mask.resize((1024, 1024), Image.LANCZOS))
near.save("assets/splash-icon.png", optimize=True)

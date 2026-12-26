import pathlib
import zipfile

ROOT = pathlib.Path(r"D:\DP\wildwatch")
BUILD = ROOT / "build"
BUILD.mkdir(exist_ok=True)

FUNCTIONS_ZIP = BUILD / "functions.zip"
PACKAGE_ZIP = BUILD / "wildwatch-package.zip"

with zipfile.ZipFile(FUNCTIONS_ZIP, "w", zipfile.ZIP_DEFLATED) as archive:
    for path in sorted((ROOT / "functions").rglob("*")):
        if path.is_file() and "__pycache__" not in path.parts and path.suffix != ".pyc":
            archive.write(path, path.relative_to(ROOT / "functions").as_posix())

with zipfile.ZipFile(PACKAGE_ZIP, "w", zipfile.ZIP_DEFLATED) as archive:
    for relative in [
        "infra/main.bicep",
        "infra/logic/create.json",
        "infra/logic/list.json",
        "infra/logic/get.json",
        "infra/logic/update.json",
        "infra/logic/delete.json",
        "scripts/seed.py",
        "scripts/deploy.sh",
        "seed/seed_records.json",
        "build/functions.zip",
        "CREDITS.md",
    ]:
        path = ROOT / relative
        if path.exists():
            archive.write(path, relative)
    for pattern in [
        "seed/images/*",
        "frontend/dist/**/*",
        "functions/**/*",
    ]:
        for path in sorted(ROOT.glob(pattern)):
            if path.is_file() and "__pycache__" not in path.parts and path.suffix != ".pyc":
                archive.write(path, path.relative_to(ROOT).as_posix())

print("Wrote", FUNCTIONS_ZIP, FUNCTIONS_ZIP.stat().st_size)
print("Wrote", PACKAGE_ZIP, PACKAGE_ZIP.stat().st_size)

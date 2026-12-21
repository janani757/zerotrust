from pathlib import Path
import shutil
import sys

root = Path("backend")
changed = []

for path in root.rglob("*.py"):
    content = path.read_text(encoding="utf-8-sig")
    if "\ufeff" in content:
        destination = Path(sys.argv[1]) / path
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, destination)

        content = content.replace("\ufeff", "")
        path.write_text(content, encoding="utf-8")
        changed.append(str(path))

print("Removed hidden U+FEFF characters from:")
for item in changed:
    print("  FIXED:", item)

if not changed:
    print("No U+FEFF characters found in backend Python files.")

errors = []
for path in root.rglob("*.py"):
    try:
        source = path.read_text(encoding="utf-8")
        compile(source, str(path), "exec")
    except Exception as exc:
        errors.append((str(path), str(exc)))

if errors:
    print("\nCOMPILE ERRORS:")
    for filename, error in errors:
        print(filename, ":", error)
    sys.exit(1)

print("\nPASS: All backend Python files compile successfully.")

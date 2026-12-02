"""Runs scripts/data/presidential.py into a temporary folder and prints its output files (gzip, base64)
so they can be reviewed and committed by hand: a new workflow can't be started until it is on the default
branch. Prints only; writes nothing in the repository."""
import base64, gzip, os, sys, tempfile
sys.path.insert(0, "scripts/data")
import presidential  # noqa: E402

tmp = tempfile.mkdtemp()
presidential.OUT = tmp
presidential.main(presidential.YEARS)
for name in sorted(os.listdir(tmp)):
    data = open(os.path.join(tmp, name), "rb").read()
    print(f"@@FILE {name} {len(data)}")
    b = base64.b64encode(gzip.compress(data, mtime=0)).decode()
    for i in range(0, len(b), 3000):
        print("@@" + b[i:i + 3000])
    print(f"@@END {name}")

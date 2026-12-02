"""Nebraska 2024 General Canvass Book (official results), pages 11-15: President statewide and by
congressional district. Prints only; writes nothing."""
import subprocess, sys, tempfile, urllib.request
sys.stdout.reconfigure(line_buffering=True)
URL = "https://sos.nebraska.gov/sites/default/files/doc/elections/2024/2024%20General%20Canvass%20Book.pdf"
b = urllib.request.urlopen(urllib.request.Request(URL, headers={"User-Agent": "civic-atlas data check (github.com/christofogis/civic-atlas)"}), timeout=120).read()
with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
    f.write(b); f.flush()
    for p in range(11, 16):
        t = subprocess.run(["pdftotext", "-layout", "-f", str(p), "-l", str(p), f.name, "-"], capture_output=True, text=True).stdout
        lines = [l for l in t.splitlines() if l.strip()]
        print(f"\n===== page {p}: {len(lines)} lines")
        # Print headings and total rows; counties in between are many.
        for l in lines[:14] + [l for l in lines if any(k in l.upper() for k in ("TOTAL", "DISTRICT", "CONGRESSIONAL"))][:40] + lines[-6:]:
            print(l[:250])
print("DONE")

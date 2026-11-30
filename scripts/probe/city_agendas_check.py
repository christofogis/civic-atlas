"""Probe: why some Legistar cities show no meetings or few items (Nov 30, 2026 check).
For each Legistar city: council-like body names, upcoming events of every body in 60 days,
and for each council event the raw item counts (all / with file / with attachments)."""
import sys, os, re
from datetime import date, timedelta
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "data"))
import city_agendas as ca

today = date.today()
for city, client in ca.CITIES.items():
    print(f"\n## {city} ({client})")
    try:
        bodies = ca.legistar_get(client, "bodies")
        names = [(b["BodyId"], b["BodyName"]) for b in bodies if re.search(r"council|city", b.get("BodyName") or "", re.I)]
        print("  bodies:", names[:8])
        ev = ca.legistar_get(client, "events", **{"$filter": f"EventDate ge datetime'{today.isoformat()}' and EventDate le datetime'{(today + timedelta(days=60)).isoformat()}'", "$orderby": "EventDate"})
        for e in ev[:12]:
            print(f"  ev {e['EventDate'][:10]} body={e.get('EventBodyId')} {e.get('EventBodyName')!r} status={e.get('EventAgendaStatusName')} file={'y' if e.get('EventAgendaFile') else 'n'}")
        council_ids = {b for b, n in names if re.search(r"city council", n, re.I)}
        for e in [e for e in ev if e.get("EventBodyId") in council_ids][:2]:
            raw = ca.legistar_get(client, f"events/{e['EventId']}/eventitems", AgendaNote=1, Attachments=1)
            wf = sum(1 for i in raw if i.get("EventItemMatterFile"))
            wa = sum(1 for i in raw if i.get("EventItemMatterAttachments"))
            print(f"  items for {e['EventDate'][:10]}: all={len(raw)} with_file={wf} with_att={wa} kept={len(ca.legistar_items(raw))}")
            for i in (raw if client == 'fullerton' else raw[:6]):
                print("     ", repr((i.get('EventItemAgendaNumber') or '')), "|", (i.get("EventItemTitle") or "")[:110].replace("\n", " "), "| file", i.get("EventItemMatterFile"), "| att", len(i.get("EventItemMatterAttachments") or []), "| seq", i.get("EventItemAgendaSequence"), "| matter", i.get("EventItemMatterId"), "| action", (i.get("EventItemActionText") or "")[:30])
    except Exception as x:
        print("  ERROR", x)

print("\n## Seal Beach (PrimeGov)")
try:
    print(ca.primegov_city("sealbeach", today))
except Exception as x:
    print("  ERROR", x)

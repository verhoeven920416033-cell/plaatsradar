"""Test de NDW-verwerking op een (ingekorte) uitsnede van de echte feed van 2 nov 2026.
Draai: python3 tests/test_ndw.py
"""
import datetime as dt
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import ophalen as O  # noqa: E402

FEED = Path(__file__).with_name("ndw_voorbeeld.feed")
P = json.loads((Path(__file__).resolve().parent.parent / "gemeenten.json").read_text("utf-8"))["gemeenten"]
assert len(P) == 138 and {g["provincie"] for g in P} == {"Gelderland", "Limburg", "Noord-Brabant"}
now = dt.datetime(2026, 11, 2, 12, tzinfo=dt.timezone.utc)
stats = {"situaties": 0, "zonder_locatie": 0, "in_gebied": 0, "actief": 0}
ruw = O.parse_ndw(open(FEED, "rb"), P, now, now + dt.timedelta(days=45), stats)
items = {i["id"]: i for i in O.finish_ndw(ruw)}
assert stats["situaties"] == 3 and len(items) == 3, (stats, list(items))

a = items["NDW03_629500"]
assert a["titel"].startswith("Wilgenroosstraat Eindhoven") and "(629500)" not in a["titel"], a
assert a["label"] == "Weg dicht" and a["hinder"] == "middel", a  # woonstraat, klasse 1
assert a["bron"] == "Gemeente Eindhoven" and "Weg dicht in beide richtingen" in a["toelichting"], a
assert "Voorbeeld" not in str(a), "contactpersoon mag niet in de data"

b = items["AND01_90A02E4FA2D3452E8E78404A8AD8DD8F"]
assert b["plaats"] == "Helmond" and b["fiets"] and b["hinder"] == "laag" and b["label"] == "Fiets-/voetpad dicht", b
assert "omgeleid via Twentehof" in b["toelichting"], b

c = items["RWS01_SM1184084_D2"]
assert c["plaats"] == "Best" and c["snelweg"] and c["label"] == "Op-/afrit dicht" and c["hinder"] == "hoog", c
assert c["titel"].startswith("Op de A58 is de toerit Best"), c
assert c["bron"] == "RWS Zuid-Nederland", c
assert c["start"] == "2026-11-11T20:00" and c["eind"] == "2026-11-12T05:00", c
print("NDW OK:", [(i["plaats"], i["label"], i["hinder"]) for i in items.values()])

# toewijzing aan gemeente: bron gaat voor; buiten de drie provincies valt af
z = O.maak_zoeker(P)
assert z([(51.45, 5.46)], "Gemeente Helmond")[0]["naam"] == "Helmond"
assert z([(51.59, 4.76)], "RWS")[0]["naam"] == "Breda"
assert z([(50.85, 5.70)], "")[0]["provincie"] == "Limburg"
assert z([(52.37, 4.90)], "Gemeente Amsterdam") is None
assert z([(52.09, 5.12)], "Provincie Utrecht") is None
assert z([(53.2, 6.56)], "") is None
assert z([(51.45, 3.6)], "") is None

# vensters: nachtwerk telt alleen in de nacht
r = O.merge_periods([(now, now + dt.timedelta(hours=2)), (now + dt.timedelta(hours=1), now + dt.timedelta(hours=3)),
                     (now + dt.timedelta(days=1), now + dt.timedelta(days=2))])
assert len(r) == 2 and r[0][1] == now + dt.timedelta(hours=3), r
print("vensters OK")

# postcodegebied: punt-in-vlak, ook met gat
vl = [{"pc4": "5611", "bb": [5.0, 51.0, 6.0, 52.0], "r": [[[5.0, 51.0], [6.0, 51.0], [6.0, 52.0], [5.0, 52.0], [5.0, 51.0]],
                                                     [[5.4, 51.4], [5.6, 51.4], [5.6, 51.6], [5.4, 51.6], [5.4, 51.4]]]},
      {"pc4": "5612", "bb": [5.4, 51.4, 5.6, 51.6], "r": [[[5.4, 51.4], [5.6, 51.4], [5.6, 51.6], [5.4, 51.6], [5.4, 51.4]]]}]
its = [{"lat": 51.2, "lon": 5.2}, {"lat": 51.5, "lon": 5.5}, {"lat": 53.0, "lon": 5.5}, {"_pts": [(51.2, 5.2), (51.5, 5.5)], "lat": 51.3, "lon": 5.3}]
assert O.ken_pc4(its, vl) == 3
assert [i.get("pc4") for i in its] == [["5611"], ["5612"], None, ["5611", "5612"]], its
assert "_pts" in its[3]  # blijft staan: main maakt er de vorm (pts) van
assert "_pts" in O.finish_ndw(ruw)[0]
print("postcodes OK")

root = Path(__file__).resolve().parent.parent
pc = json.loads((root / 'postcodes.json').read_text())
markt = json.loads((root / 'weekmarkten.json').read_text()) + json.loads((root / 'config.json').read_text())['markten']
assert {n for ns in pc.values() for n in ns} == {g['naam'] for g in json.loads((root/'gemeenten.json').read_text())['gemeenten']}
assert all(m['plaats'] in pc[m['pc4'][0]] for m in markt)
items = O.build_markets({'markten':markt}, dt.date(2026,12,23), dt.date(2027,1,20))
assert len(items) == len({x['id'] for x in items})
assert all(x['start'] < x['eind'] for x in items)
for n,date in [('Asten','2027-01-13'),('Someren','2027-01-06')]:
    assert next(x['start'][:10] for x in items if x['plaats']==n and x['start'].startswith('2027'))==date
print('Regiomarkten OK')
assert O.markt_toegang({"pc4":["5541"],"dag":4},dt.date(2027,1,8))["wegvak"]==["Wilhelminalaan"]
assert not O.markt_toegang({"pc4":["5541"],"dag":4},dt.date(2027,1,15))
assert not O.markt_toegang({"pc4":["5541"],"dag":4},dt.date(2026,12,25))
assert any(x.get('historisch') and x['plaats']=='Simpelveld' for x in items)
assert any(x['locatie']=="Beekstraat, Meerssen" and x["afsluituren"]=="05:00–17:00" for x in items)
assert any(x.get('wegvak')==['Raadhuisplein'] and x['plaats']=='Best' for x in items)
d=dt.date(2027,2,5)
assert any("Oude Doesburgseweg" in x["locatie"] for x in O.build_markets({'markten':markt},d,d))

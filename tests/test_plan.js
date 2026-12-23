// Test planning op geogroepen met verzonnen gebieden. Draai: node tests/test_plan.js
const assert = require("assert"), path = require("path");
const K = require(path.join(__dirname, "..", "site", "plan-kern.js"));
const X = require(path.join(__dirname, "..", "site", "xlsx.js"));
const J = "Ja", N = "Nee";
const rijen = [["Locatie groep", "Routenummer", "Omschrijving", "Branche", "Van", "Tot", "Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag", "Zaterdag", "Zondag"],
  ["GROEP_A", "Testroute", "Testdorp", 4, "1111 AA", "1111 ZZ", J, N, N, J, N, N, N],
  ["GROEP_B", "Testroute", "Testdorp", 4, "1111 AA", "1111 ZZ", J, J, J, J, J, N, N],
  ["GROEP_A", "Testroute", "Teststad", 4, "2222 AA", "2223 ZZ", N, J, N, N, N, N, N],
  ["GROEP_B", "Testroute", "Teststad", 4, "2222 AA", "2223 ZZ", N, J, N, N, N, N, N]];
const g = K.leesGeogroepen(rijen);
assert.equal(g.gebieden.length, 4); assert.deepEqual(g.groepen, ["GROEP_A", "GROEP_B"]);
assert.deepEqual(g.gebieden[2].pc4, ["2222", "2223"]);
assert.throws(() => K.leesGeogroepen([["iets", "anders"]]));
assert.equal(K.weekdag("2026-11-09"), 0);  // maandag
assert.equal(K.weekdag("2026-11-15"), 6);  // zondag

const items = [
  {id: "1", plaats: "Testgem", cat: "weg", titel: "Weg dicht", hinder: "hoog", pc4: ["1111"], perioden: [["2026-11-09T07:00", "2026-11-09T16:00"]]},
  {id: "2", plaats: "Testgem", cat: "weg", titel: "Ander werk", hinder: "middel", pc4: ["2223"], start: "2026-11-01", eind: "2026-11-30"},
  {id: "3", plaats: "Testgem", cat: "weg", titel: "Snelheid", hinder: "laag", pc4: ["1111"], start: "2026-11-01", eind: "2026-11-30"},
  {id: "4", plaats: "Testgem", cat: "weg", titel: "Fietspad", hinder: "hoog", fiets: true, pc4: ["1111"], start: "2026-11-01", eind: "2026-11-30"},
  {id: "5", plaats: "Testgem", cat: "evenement", titel: "Feest zonder plek", hinder: "middel", start: "2026-11-09"},
  {id: "6", plaats: "Testgem", cat: "weg", titel: "Buiten gebied", hinder: "hoog", pc4: ["9999"], start: "2026-11-01", eind: "2026-11-30"},
];
const wp = [{naam: "Testdorp", gemeente: "Testgem"}, {naam: "Teststad", gemeente: "Testgem"}];
let d = K.planDag(g.gebieden, items, {datum: "2026-11-09", woonplaatsen: wp});  // maandag: alleen Testdorp
assert.equal(d.dag, "maandag");
assert.deepEqual(d.plaatsen.map(p => [p.plaats, p.groepen.join("+"), p.rijen.map(r => r.x.id).join()]), [["Testdorp", "GROEP_A+GROEP_B", "1"]], JSON.stringify(d.plaatsen));
assert.deepEqual(d.zonder.map(z => z.rijen.map(x => x.id)), [["5"]]);
d = K.planDag(g.gebieden, items, {datum: "2026-11-10", woonplaatsen: wp, groepen: new Set(["GROEP_A"])});  // dinsdag, alleen A
assert.deepEqual(d.plaatsen.map(p => [p.plaats, p.rijen.map(r => r.x.id).join()]), [["Teststad", "2"]]);
d = K.planDag(g.gebieden, items, {datum: "2026-11-09", laag: true});
assert.deepEqual(d.plaatsen[0].rijen.map(r => r.x.id), ["1", "3"]);

// filter op postcode, straat of plaats
const F = K.maakFilter("2223, Weg dicht");
assert.deepEqual(F, {pc: [[2223, 2223]], tk: ["weg dicht"]});
assert.deepEqual(K.maakFilter("5611 AB; 5600-5615 , Vestdijk").pc, [[5611, 5611], [5600, 5615]]);
assert.equal(K.maakFilter("  "), null);
const alle = {datum: "2026-11-10", woonplaatsen: wp};  // dinsdag: Teststad (2222-2223), ook Testdorp via GROEP_B
const wk = [...items, {id: "7", plaats: "Testgem", cat: "weg", titel: "Kerkstraat dicht", hinder: "middel", pc4: ["1111"], start: "2026-11-01", eind: "2026-11-30"}];
let f1 = K.planDag(g.gebieden, wk, {...alle, filter: K.maakFilter("2223")});
assert.deepEqual(f1.plaatsen.map(p => p.rijen.map(r => r.x.id).join()), ["2"]); assert.equal(f1.meldingen, 1);
f1 = K.planDag(g.gebieden, wk, {...alle, filter: K.maakFilter("kerkstraat")});
assert.deepEqual(f1.plaatsen.map(p => [p.plaats, p.rijen.map(r => r.x.id).join()]), [["Testdorp", "7"]]);
f1 = K.planDag(g.gebieden, wk, {...alle, filter: K.maakFilter("teststad")});
assert.deepEqual(f1.plaatsen.map(p => p.plaats), ["Teststad"]);
const wk2 = [...wk, {id: "8", plaats: "Testgem", cat: "weg", titel: "Kerkstraat richting Teststad", hinder: "hoog", pc4: ["1111"], start: "2026-11-01", eind: "2026-11-30"}];
f1 = K.planDag(g.gebieden, wk2, {...alle, filter: K.maakFilter("teststad")});
assert.deepEqual(f1.plaatsen.map(p => p.plaats), ["Teststad"], "plaatsnaam in de tekst van een andere plaats telt niet");
f1 = K.planDag(g.gebieden, wk, {...alle, filter: K.maakFilter("9999")});
assert.equal(f1.plaatsen.length, 0); assert.equal(f1.zonder.length, 0);
assert.equal(K.synchronisatie(g.gebieden, null, K.maakFilter("2222")).length, 0);
assert.equal(K.synchronisatie(g.gebieden, null, K.maakFilter("1100-1200")).length, 1);

const s = K.synchronisatie(g.gebieden);
assert.deepEqual(s.map(r => [r.pc4, r.samen, r.diensten.GROEP_A, r.diensten.GROEP_B]), [["1111", "ma do", "ma do", "ma di wo do vr"]]);  // Teststad is gelijk
(async () => {
  if (typeof Blob === "undefined" || typeof DecompressionStream === "undefined") { console.log("plan OK (xlsx-test overgeslagen)"); return; }
  const blob = X.schrijf([{naam: "Test", rijen: [["a", "b"], ["x & y", 3]]}]);
  const buf = await blob.arrayBuffer();
  const f = await X.unzip(buf, /sheet1\.xml$/);
  assert.ok(f["xl/worksheets/sheet1.xml"].includes("x &amp; y"));
  console.log("plan OK");
})();
// optimiser-export in de planning
{
  const P = require("../site/plan-kern.js");
  const kop = ["Kenmerk 1","SRit","Laad-losplaats naam","Laad-losplaats straat","Laad-losplaats postcode","Laad-losplaats plaats","Vroegste laden"];
  const g = P.leesGeogroepen([kop, ["a","101","X","Kerkstraat","5611 AB","Eindhoven","46337.25"], ["b","101","Y","Markt","5611 CD","Eindhoven","46337.3"], ["c","102","Z","Dorp","5701 AA","Helmond","12-11-2026"], ["d","442","Q","Weg","6211 AA","Maastricht","46337"]], {skip:["442","443"]});
  const fout = m => { console.error("optimiser-plan FOUT", m, JSON.stringify(g)); process.exit(1); };
  if (g.bron !== "optimiser" || g.gebieden.length !== 2 || g.groepen.join() !== "Rit 101,Rit 102" || g.overgeslagen.join() !== "442") fout("gebieden");
  if (g.datums.join() !== "2026-11-11,2026-11-12" || !g.gebieden[0].dagen[2] || g.gebieden[0].dagen[3] || !g.gebieden[1].dagen[3]) fout("dagen");
  console.log("optimiser-plan OK");
}
// klantcodes: straat genoemd = straat, alleen zelfde PC4 = gebied (optioneel)
{
  const P = require("../site/plan-kern.js");
  const kop = ["Kenmerk 1","Type","Depot","SRit","Laad-losplaats kenmerk","Laad-losplaats straat","Laad-losplaats huisnr.","Laad-losplaats postcode","Laad-losplaats plaats","Vroegste laden"];
  const g = P.leesGeogroepen([kop, ["a","L","E","101","K1","Hoofdstr.","1","5611 AB","Eindhoven","2026-11-12"], ["b","L","E","101","K2","Kerkstraat","2","5611 AC","Eindhoven","2026-11-12"]], {});
  const items = [{id:"m1", plaats:"Eindhoven", cat:"weg", hinder:"hoog", titel:"Hoofdstraat dicht", pc4:["5611"], start:"2026-11-01", eind:"2026-11-30"}];
  const fout = m => { console.error("klantcodes FOUT", m); process.exit(1); };
  if (g.klantKolom !== 4 || g.stops.length !== 2) fout("kolom");
  const a = P.klantHinder(g.stops, items, {datum:"2026-11-12"}), b = P.klantHinder(g.stops, items, {datum:"2026-11-12", gebied:true});
  if (a.length !== 1 || a[0].klant !== "K1" || a[0].niveau !== "straat") fout("straat " + JSON.stringify(a));
  if (b.length !== 2 || b[1].niveau !== "gebied") fout("gebied");
  if (P.klantHinder(g.stops, items, {datum:"2026-11-13"}).length) fout("andere dag");
  console.log("klantcodes OK");
}
// volgorde klantcodes: hinder, dan postcode
{
  const P = require("../site/plan-kern.js");
  const st = (k, pc) => ({rit:"Rit 1", klant:k, straat:"Hoofdstraat", nr:"1", postcode:pc, pc4:pc.slice(0,4), plaats:"X", datum:"", wd:-1});
  const it = (id, h, pc) => ({id, plaats:"X", cat:"weg", hinder:h, titel:"Hoofdstraat dicht", pc4:[pc], start:"2026-11-01", eind:"2026-11-30"});
  const r = P.klantHinder([st("A","5700 AA"), st("B","5611 AA"), st("C","5612 AA")], [it("1","middel","5611"), it("2","hoog","5700"), it("3","hoog","5612")], {datum:"2026-11-12"});
  if (r.map(x => x.klant).join() !== "C,A,B") { console.error("volgorde FOUT", r.map(x => x.klant)); process.exit(1); }
  console.log("volgorde OK");
}
// optimiser met geplande route én stamroute: gepland gaat voor; onbekende koppen → zelf kiezen
{
  const P = require("../site/plan-kern.js"), fout = m => { console.error("geplande route FOUT", m); process.exit(1); };
  const kop = ["Kenmerk 1","SRit","Geplande route","Laad-losplaats kenmerk","Laad-losplaats straat","Laad-losplaats postcode","Laad-losplaats plaats","Vroegste laden"];
  const g = P.leesGeogroepen([kop, ["a","100","6634","K1","Kerkstraat","5611 AB","Eindhoven","2026-11-23"], ["b","100","6635","K2","Markt","5612 AB","Eindhoven","2026-11-23"]], {});
  if (g.groepen.join() !== "Rit 6634,Rit 6635" || g.ritKop !== "Geplande route" || g.ritOpties.length !== 2 || g.stops[0].klant !== "K1") fout("gepland " + JSON.stringify(g.groepen) + g.ritKop);
  const s = P.leesOptimiserPlan([kop, ["a","100","6634","K1","Kerkstraat","5611 AB","Eindhoven","2026-11-23"]], {kaart:{...g.kaart, rit:1}});
  if (s.groepen.join() !== "Rit 100") fout("stam kiezen");
  let e = null; try { P.leesGeogroepen([["Nummer","Code postaal","Adres"], ["1","5611AB","X"]], {}); } catch (x) { e = x; }
  if (!e || !e.kiezen) fout("onbekend moet kiezen geven");
  const z = P.leesOptimiserPlan([["Nummer","Code postaal","Adres"], ["7","5611AB","Kerkstraat 1"]], {kaart:{kop:0, rit:0, pc:1, straat:2}});
  if (z.groepen.join() !== "Rit 7" || z.stops[0].pc4 !== "5611") fout("handmatig " + JSON.stringify(z.groepen));
  if (P.waarschijnlijkeKop([["", ""], ["Rit","Postcode","Plaats"], ["1","5611AB","X"]]) !== 1) fout("koprij");
  console.log("geplande route OK");
}
// ochtendexport: routekolommen leeg → 'Zonder rit', niets overgeslagen; per regel valt gepland terug op stam
{
  const P = require("../site/plan-kern.js"), fout = m => { console.error("ochtend FOUT", m); process.exit(1); };
  const kop = ["SRit","Geplande route","Laad-losplaats kenmerk","Laad-losplaats straat","Laad-losplaats postcode","Laad-losplaats plaats"];
  const g = P.leesGeogroepen([kop, ["","","N1","Kerkstraat","5611 AB","Eindhoven"], ["100","","N2","Markt","5612 AB","Eindhoven"], ["100","6634","N3","Dorp","5701 AA","Helmond"]], {});
  if (g.stops.length !== 3 || g.groepen.join() !== "Rit 100,Rit 6634,Zonder rit" || g.zonderRit !== 1) fout(JSON.stringify(g.groepen) + g.zonderRit);
  const z = P.leesGeogroepen([["Laad-losplaats kenmerk","Laad-losplaats straat","Laad-losplaats postcode"], ["N1","Kerkstraat","5611 AB"]], {});
  if (z.groepen.join() !== "Zonder rit" || z.stops[0].klant !== "N1") fout("zonder routekolom");
  console.log("ochtend OK");
}
// export 'met werkelijk routenummer': andere kopnaam, of geen kop → op inhoud raden; plaats ook herkend
{
  const P = require("../site/plan-kern.js"), fout = m => { console.error("werkelijk routenummer FOUT", m); process.exit(1); };
  const rij = (r, kc, pc) => ["X", r, kc, "Kerkstraat", "1", pc, "Tilburg"];
  const a = P.leesGeogroepen([["Kenmerk 1","Werkelijk routenummer","Laad-losplaats kenmerk","Laad-losplaats straat","Laad-losplaats huisnr.","Laad-losplaats postcode","Laad-losplaats woonplaats"], rij("6634","N1","5014 HG"), rij("6634","N2","5014 HK"), rij("5250","N3","5061 EJ")], {});
  if (a.groepen.join() !== "Rit 5250,Rit 6634" || a.ritKop !== "Werkelijk routenummer" || a.stops[0].plaats !== "Tilburg") fout(JSON.stringify(a.groepen) + a.ritKop + a.stops[0].plaats);
  const data = []; for (let i = 0; i < 12; i++) data.push(["K" + i, i < 6 ? "6634" : "6635", "N" + i, "Kerkstraat", String(i), "5014 HG", "Tilburg"]);
  const b = P.leesGeogroepen([["Kenmerk 1","Kolom X","Laad-losplaats kenmerk","Laad-losplaats straat","Laad-losplaats huisnr.","Laad-losplaats postcode","Laad-losplaats plaats"], ...data], {});
  if (b.groepen.join() !== "Rit 6634,Rit 6635" || !b.ritOpties[0].geraden) fout("raden " + JSON.stringify(b.groepen));
  const c = P.leesOptimiserPlan([["Kenmerk 1","Kolom X","Laad-losplaats kenmerk","Laad-losplaats straat","Laad-losplaats huisnr.","Laad-losplaats postcode","Laad-losplaats plaats"], ...data], {kaart:{...b.kaart, rit:-1}});
  if (c.groepen.join() !== "Zonder rit") fout("geen rit kiezen");
  console.log("werkelijk routenummer OK");
}
// echte koppen van de export 'met werkelijk routenummer' (Plan-SRit, Postcode, Plaatsnaam, Aankomst ritstop lossen); gegevens verzonnen
{
  const P = require("../site/plan-kern.js"), R = require("../site/route-kern.js"), fout = m => { console.error("Plan-SRit FOUT", m); process.exit(1); };
  const kop = ["Ritkenmerk 2","Volgordenr","Plan-SRit","Laad-losplaats kenmerk","Losplaats servicetijdtoeslag","Klantnaam","Laad-losplaats straat","Laad-losplaats huisnr.","Postcode","Plaatsnaam","Aankomst ritstop lossen","Van Tijd","Tot Tijd","Status"];
  const rij = (rid, nr, rit, kc, pc) => [rid, nr, rit, kc, "", "Test", "Kerkstraat", "1", pc, "TILBURG", "10-11-2026 09:30", "08:00", "17:00", "Gepland"];
  const rows = [kop, rij("100001","1","6634","N1","5014 HG"), rij("100001","2","6634","N2","5014 HK"), rij("100002","1","5250","N3","5061 EJ")];
  const g = P.leesGeogroepen(rows, {});
  if (g.ritKop !== "Plan-SRit" || g.groepen.join() !== "Rit 5250,Rit 6634" || g.stops[0].plaats !== "TILBURG" || g.datums.join() !== "2026-11-10") fout(g.ritKop + JSON.stringify(g.groepen) + g.datums);
  const o = R.leesOptimiser(rows);
  if (!o || o.ritKop !== "Plan-SRit" || o.stops.length !== 3 || o.stops[0].plaats !== "TILBURG") fout("routecheck " + JSON.stringify(o && o.stops[0]));
  console.log("Plan-SRit OK");
}

// aankomsttijd, tijdvenster en eigen openingstijden (gegevens verzonnen)
{
  const P = require("../site/plan-kern.js"), fout = m => { console.error("tijd FOUT", m); process.exit(1); };
  if (P.tijdVan("46336.395833333336") !== "09:30" || P.tijdVan("10-11-2026 09:30") !== "09:30" || P.tijdVan("46336") !== "" || P.tijdVan("0.5") !== "12:00") fout("tijdVan");
  // "Aankomst ritstop lossen" = eind van de rit: geen aankomsttijd bij de stop
  {
    const k0 = ["Plan-SRit","Laad-losplaats kenmerk","Postcode","Aankomst ritstop lossen","Van Tijd","Tot Tijd"];
    const g0 = P.leesGeogroepen([k0, ["6634","N1","5014 HG","46340.65","46340.375","46340.5625"]], {});
    if (g0.stops[0].tijd !== "" || g0.stops[0].van !== "09:00" || P.tijdControle(g0.stops[0], null).length) fout("lossen is geen aankomst");
  }
  const kop = ["Ritkenmerk 2","Volgordenr","Plan-SRit","Laad-losplaats kenmerk","Losplaats servicetijdtoeslag","Klantnaam","Laad-losplaats straat","Laad-losplaats huisnr.","Postcode","Plaatsnaam","Aankomst ritstop laden","Van Tijd","Tot Tijd","Status"];
  // za 14-11-2026 = 46340
  const g = P.leesGeogroepen([kop, ["1","1","6634","N1","","x","Kerkstraat","1","5014 HG","TILBURG","46340.3125","46340.333333333336","46340.708333333336","Gepland"],
                                   ["1","2","6634","N2","","x","Kerkstraat","2","5014 HK","TILBURG","46340.5416666667","46340.333333333336","46340.708333333336","Gepland"]], {});
  const a = g.stops[0], b = g.stops[1];
  if (a.tijd !== "07:30" || a.van !== "08:00" || a.tot !== "17:00" || a.wd !== 5) fout(JSON.stringify(a));
  if (P.tijdControle(a, null).map(x => x.soort).join() !== "venster") fout("venster");
  const o = P.leesOpeningstijden("N2 ma-vr 08:00-17:00; za 09:00-12:00; zo dicht\nN1 za dicht\nfout");
  if (o.fout.length !== 1 || o.lijst.get("N2")[5].join() !== "09:00,12:00" || o.lijst.get("N2")[6] !== null || o.lijst.get("N2")[2].join() !== "08:00,17:00") fout(JSON.stringify(o.fout));
  if (P.tijdControle(b, o.lijst).map(x => x.soort).join() !== "open,afwijkend") fout(JSON.stringify(P.tijdControle(b, o.lijst)));
  if (P.tijdControle(a, o.lijst).map(x => x.soort).join() !== "venster,dicht") fout("dicht");
  if (P.tijdControle({klant:"N2", wd:5, tijd:"", van:"", tot:""}, o.lijst).map(x => x.soort).join() !== "info") fout("info zonder tijd");
  if (P.tijdControle({klant:"N1", wd:5, tijd:"", van:"", tot:""}, o.lijst).map(x => x.soort).join() !== "dicht") fout("dicht zonder tijd");
  // 15 min speling, 00:01–00:00 = hele dag
  const c = (tijd, van, tot) => P.tijdControle({tijd, van, tot, wd:-1}, null).length;
  if (c("08:40", "00:01", "00:00") || c("09:59", "10:00", "17:00") || c("11:59", "12:00", "18:00") || c("17:15", "10:00", "17:00")) fout("speling/hele dag");
  if (!c("09:44", "10:00", "17:00") || !c("17:16", "10:00", "17:00") || !c("23:30", "10:00", "00:00") === false) fout("buiten");
  // Google-openingstijden: za 09-12, zo dicht, ma-vr 08-18 (dag 0 = zondag)
  const per = [1,2,3,4,5].map(d => ({open:{day:d, hour:8, minute:0}, close:{day:d, hour:18, minute:0}})).concat([{open:{day:6, hour:9, minute:0}, close:{day:6, hour:12, minute:0}}]);
  const gd = P.googleDagen({periods:per});
  if (gd[5].join() !== "09:00,12:00" || gd[6] !== null || gd[0].join() !== "08:00,18:00") fout("googleDagen " + JSON.stringify(gd));
  if (P.googleDagen({periods:[{open:{day:0, hour:0, minute:0}}]})[3].join() !== "00:00,23:59") fout("24/7");
  const G = new Map([["N9", {dagen:gd, naam:"Testwinkel"}]]);
  const ga = P.tijdControle({klant:"N9", wd:5, tijd:"", van:"08:00", tot:"17:00"}, null, G);
  if (ga.map(x => x.soort).join() !== "g-afwijkend") fout(JSON.stringify(ga));
  if (P.tijdControle({klant:"N9", wd:6, tijd:"", van:"", tot:""}, null, G).map(x => x.soort).join() !== "g-dicht") fout("g-dicht");
  if (P.tijdControle({klant:"N9", wd:5, tijd:"", van:"09:00", tot:"12:00"}, null, G).length) fout("binnen google");
  if (P.tijdControle({klant:"N9", wd:5, tijd:"", van:"08:00", tot:"17:00"}, new Map([["N9", {5:["08:00","17:00"]}]]), G).some(x => x.soort.startsWith("g-"))) fout("eigen lijst gaat voor");
  console.log("tijd + openingstijden OK");
}

// Controleer de briefing met fictieve stops, ook zonder netwerk of browser.
{
 const html=require("fs").readFileSync(path.join(__dirname,"../site/planning.html"),"utf8");
 const code=html.slice(html.indexOf("function briefing()"),html.indexOf('$("#buffer").onchange'));
 const velden={"#marktZoek":{value:""},"#marktInfo":{},"#marktProv":{value:""},"#brief":{},"#buffer":{value:"5"},"#datum":{value:"2026-12-23"}};
 const markt={id:"test",cat:"markt",bron_type:"Marktrooster",pc4:["1234"],straten:["Pleintje"],start:"2026-12-23T09:00",hinder:"hoog",titel:"Weekmarkt Pleintje"};
 const stop={pc4:"1234",rit:"Rit A",straat:"Pleintje",klant:"TEST1"};
 const G={stops:[stop,{...stop,straat:"Zijstraat",klant:"TEST2"},{...stop,datum:"2026-12-24",klant:"TEST3"}]};
 const ctx={K,H:require("../site/hulp.js"),D:{items:[markt],gegenereerd:"2026-12-23T08:00+01:00"},G,$:s=>velden[s],esc:String,iso:()=>"2026-12-29"};
 require("vm").runInNewContext(code+";briefing()",ctx);
 const resultaat=velden["#brief"].innerHTML;
 assert(/Niet inplannen[^]*TEST1[^]*<\/td>[^]*TEST2/.test(resultaat));
 assert(!resultaat.includes("TEST3") && resultaat.includes("reserve 5 min"));
 assert(K.klantHinder([stop],[markt],{datum:"2026-12-23"}).length===1);
 ctx.D.plaatsen=[{naam:"Teststad",provincie:"Limburg"}];markt.plaats="Teststad";ctx.D.postcodeboek={"1234":{Teststad:"ABCD"}};
 for(const [q,ok] of [["1234 AB",true],["1234BC",false],["1234",true],["Teststad",true]]){velden["#marktZoek"].value=q;require("vm").runInNewContext(code+";briefing()",ctx);assert.strictEqual(velden["#brief"].innerHTML.includes("TEST1"),ok);}
}
{
 const dag="2026-12-25", nu=Date.parse("2026-12-23T09:00:00Z");
 const st={klant:"TEST",pc4:"1234",postcode:"1234 AB",straat:"Voorstraat",nr:"1",tijd:"22:00"};
 const x={start:dag+"T10:00",eind:dag+"T12:00",bron_type:"Marktrooster",pc4:["1234"],wegvak:["Voorstraat"],titel:"Markt"};
 const d={gegenereerd:new Date(nu).toISOString(),horizon_dagen:30,postcodeboek:{"1234":{Test:"AB"}},status:{ndw:{ok:true},postcodes:{ok:true},markten:{ok:true},gemeenteblad:{Test:{ok:true}}},items:[x]};
 const advies=(s=st,t=nu)=>K.dagControle({stops:[s]},d,dag,t)[1]?.[0];
 assert.equal(advies(),"NIET PLANNEN");
 assert.equal(advies({...st,straat:"Zijstraat"}),"VASTHOUDEN");
 assert.equal(advies({...st,datum:"2026-12-26"}),undefined);
 x.open_weg=true;assert.equal(advies(),"VASTHOUDEN");
 d.items=[{start:dag,pc4:["1234"],titel:"Voorstraat afgesloten"}];
 assert.equal(advies(),"NIET PLANNEN");
 d.items=[];assert.equal(advies(),undefined);
 assert.equal(advies(st,nu+3600001),"VASTHOUDEN");
 assert.equal(advies({...st,straat:""}),"VASTHOUDEN");
}
{
 const dag="2026-12-23",nu=Date.parse(dag+"T11:00Z");
 const s={klant:"A",straat:"Plein",nr:"1",pc4:"1234",postcode:"1234 AB",datum:dag};
 const b={...s,klant:"B",pc4:"3333",postcode:"3333 AA",straat:"Kerkstraat"};
 const g={stops:[s,b,{...b,klant:"A"}]};
 const d={plaatsen:[{naam:"Test"}],items:[{start:dag,pc4:["1234"],titel:"Plein afgesloten"}],gegenereerd:new Date(nu).toISOString(),horizon_dagen:30,postcodeboek:{"1234":{Test:"AB"},"3333":{Test:"AA"}},status:{marktarchief:{ok:true},ndw:{ok:true},postcodes:{ok:true},markten:{ok:true},gemeenteblad:{Test:{ok:true}}}};
 assert.deepStrictEqual(K.werkLijst(g,d,dag,nu),[b]);
 assert.deepStrictEqual(K.werkLijst(g,d,dag,nu,new Map([["B",{2:null}]])),[]);
 assert.deepStrictEqual(K.werkLijst(g,d,dag,nu+3600001),[]);
 assert.deepStrictEqual(K.werkLijst({...g,fout:["onbekend"]},d,dag,nu),[]);
 d.items.push({start:dag,plaats:"Test",titel:"Kerkstraat afgesloten"});
 assert.deepStrictEqual(K.werkLijst(g,d,dag,nu),[]);
}

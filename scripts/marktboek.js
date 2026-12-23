// Alleen openbare marktdagen. De lokale import blijft buiten dit bestand.
const fs=require("fs"), X=require("../site/xlsx.js"), K=require("../site/plan-kern.js");
const d=JSON.parse(fs.readFileSync("site/data.json","utf8"));
const provincie=new Map(d.plaatsen.map(p=>[p.naam,p.provincie]));
const regels=d.items.filter(x=>x.bron_type==="Marktrooster").sort((a,b)=>a.start.slice(0,10).localeCompare(b.start.slice(0,10))||String(a.pc4).localeCompare(String(b.pc4)));
if(!regels.length)throw Error("Geen openbare markten");
const rijen=[["Datum","Weekdag","PC4","Gemeente","Provincie","Marktlocatie","Markturen","Marktstraat","Wegvak","Afsluituren volgens bron","Voorzorg bij straatmatch","Toelichting","Bron","Verkeersbron"]];
for(const x of regels){
 const dag=x.start.slice(0,10);
 for(const pc of x.pc4)rijen.push([dag,K.DAGEN[K.weekdag(dag)],pc,x.plaats,provincie.get(x.plaats),x.locatie,x.tijd,x.straten.join(" / "),(x.wegvak||[]).join(" / "),x.afsluituren||"",x.open_weg?"VASTHOUDEN":"NIET PLANNEN",x.toegang||"Markt volgens rooster, toegang verifiëren",x.url||x.bron,x.besluit||""]);
}
const uitleg=[["Gebruik","Geogrouping"],["Peildatum",d.gegenereerd],["Straat of wegvak","Hele dag niet inplannen bij overeenkomst. Controleer het precieze wegvak."],["Alleen PC4","Vasthouden totdat toegang is gecontroleerd. Nooit het hele gebied afkeuren op basis van PC4."],["Onzekerheid","Geen melding is geen vrijgave. Controleer ook feestdagen, aanrijroutes en latere besluiten."],["Reikwijdte","Deze lijst bevat openbare markten, geen klanten of actuele wegwerkzaamheden. Gebruik Planning voor de klantcontrole."]];
const archief=d.status.marktarchief;
const signalen=[["Gemeente","Publicatie","Historisch signaal · geldigheid controleren","Bron"],...(archief?.selectie||[]).map(([g,datum,titel,id])=>[g,datum,titel,"https://zoek.officielebekendmakingen.nl/"+id+".html"])];
uitleg.push(["Archief",archief?.ok?"Titelcontrole weekmarkt en weekmarkten sinds 2015. Ook verlopen besluiten. Niet elk signaal is een blokkade.":"Archiefcontrole onvolledig. Controleer besluiten bij de gemeente."]);
X.schrijf([{naam:"Marktdagen",rijen},{naam:"Gebruik",rijen:uitleg},{naam:"Archiefsignalen",rijen:signalen}]).arrayBuffer().then(buf=>fs.writeFileSync("site/Marktdagen.xlsx",Buffer.from(buf)));

import { BUILD } from "./extras";
import { usePoll } from "./refresh";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, fmtT, delay } from "./lib";
import { AirlineTile, BRAND } from "./brand";
import { withKtw, saveImage } from "./fids";
import { divOf, divLabel } from "./divert";

// Original CSS recreations inspired by reference photos of each airport's screens (see refs/). Not official designs.
type Col = "time" | "dest" | "fl" | "logo" | "tag" | "gate" | "term" | "st" | "icon" | "est" | "tile" | "via";
type Th = { headsShort?: Partial<Record<Col, string>>; headsArr?: Partial<Record<Col, string>>; name: string; cls: string; caps?: boolean; iata?: boolean; local?: boolean; tr?: Record<string, string>; cols: Col[]; title: (dir: string) => [string, string]; panels?: number; clock: "top" | "bottom" | "box"; heads?: Partial<Record<Col, string>>; logoMark?: boolean; gbox?: boolean; w?: Partial<Record<Col, string>>; nogs?: boolean; secs?: boolean; spc?: boolean; foot?: string; /** Second language the board alternates to every 8 s (title + column heads). */ alt?: { title: (dir: string) => [string, string]; heads: Partial<Record<Col, string>>; headsArr?: Partial<Record<Col, string>> } };
export const THEMES: Record<string, Th> = {
  mag: { name: "MAG (MAN/STN/EMA)", cls: "tb-mag", cols: ["tile", "time", "dest", "fl", "st", "gate"], clock: "bottom", title: d => [d === "dep" ? "Departures" : "Arrivals", ""], heads: { tile: "", time: "Time", dest: "Destination", fl: "Flight", st: "Remark", gate: "Gate" } },
  ktw: { name: "Katowice", cls: "tb-ktw", logoMark: true, cols: ["time", "fl", "dest", "st", "gate"], clock: "top", title: d => [d === "dep" ? "DEPARTURES" : "ARRIVALS", ""], heads: { time: "TIME", fl: "FLIGHT", dest: "TO / VIA", st: "REMARKS", gate: "GATE" }, headsArr: { dest: "FROM / VIA", gate: "BELT" },
    alt: { title: d => [d === "dep" ? "ODLOTY" : "PRZYLOTY", ""], heads: { time: "CZAS", fl: "LOT", dest: "DO / PRZEZ", st: "UWAGI", gate: "WYJŚCIE" }, headsArr: { dest: "Z / PRZEZ", gate: "TAŚMA" } }, w: { time: "4.4em", fl: "10.5em", gate: "4em" } },
  lhr: { name: "Heathrow", cls: "tb-lhr", cols: ["time", "dest", "fl", "st"], panels: 2, clock: "box", title: d => [d === "dep" ? "Departures" : "Arrivals", ""] },
  fra: { name: "Frankfurt", cls: "tb-fra", caps: true, cols: ["fl", "dest", "time", "term", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Abflug", "Departures"] : ["Ankunft", "Arrivals"], heads: { fl: "Flug", dest: "Nach", time: "Zeit", term: "Halle", gate: "Gate", st: "Bemerkung" } },
  avinor: { name: "Avinor (OSL)", cls: "tb-avinor", cols: ["time", "tag", "dest", "gate", "st"], panels: 2, clock: "top", title: d => d === "dep" ? ["Avgang", "Departure"] : ["Ankomst", "Arrival"], heads: { time: "Tid", tag: "Fly", dest: "Til / To", gate: "Gate", st: "Merknad" } },
  syd: { name: "Sydney", cls: "tb-syd", cols: ["logo", "fl", "dest", "time", "est", "gate", "st"], panels: 2, clock: "top", title: d => [d === "dep" ? "Departures" : "Arrivals", ""], heads: { logo: "", fl: "Flight", dest: "Destination", time: "Sched", est: "Est", gate: "Gate", st: "Status" } },
  ams: { name: "Schiphol", cls: "tb-ams", cols: ["time", "dest", "fl", "gate", "st"], panels: 2, clock: "top", title: d => d === "dep" ? ["Flight departures", "Vertrekken"] : ["Flight arrivals", "Aankomsten"] },
  cdg: { name: "Paris CDG", cls: "tb-cdg", cols: ["dest", "fl", "time", "term", "st"], clock: "top", title: d => d === "dep" ? ["Départs", "Departures"] : ["Arrivées", "Arrivals"], heads: { dest: "Destination", fl: "Vol Flight", time: "Heure Time", term: "Term.", st: "Remarques" } },
  solari: { name: "Split-flap", cls: "tb-solari", cols: ["fl", "dest", "time", "gate", "st"], clock: "top", title: d => [d === "dep" ? "Departures" : "Arrivals", ""] },
  lgw: { name: "Gatwick", cls: "tb-lgw", cols: ["time", "dest", "fl", "st", "gate"], clock: "top", title: d => [d === "dep" ? "Departures" : "Arrivals", ""], heads: { time: "Time", dest: "Destination", fl: "Flight", st: "Status", gate: "Gate" } },
  edi: { name: "Edinburgh", cls: "tb-edi", cols: ["tile", "time", "dest", "fl", "gate", "st"], clock: "top", title: d => [d === "dep" ? "Departures" : "Arrivals", ""] },
  ags: { name: "AGS (GLA/ABZ/SOU)", cls: "tb-ags", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => [d === "dep" ? "Departures" : "Arrivals", ""] },
  bhx: { name: "Birmingham", cls: "tb-bhx", cols: ["logo", "time", "dest", "fl", "gate", "st"], clock: "top", title: d => [d === "dep" ? "Departures" : "Arrivals", ""] },
  daa: { name: "daa (DUB/ORK)", cls: "tb-daa", cols: ["time", "dest", "fl", "term", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Imeachtaí", "Departures"] : ["Teachtaí", "Arrivals"], heads: { time: "Time", dest: "Destination", fl: "Flight", term: "Term", gate: "Gate", st: "Remarks" } },
  bel: { name: "Belfast", cls: "tb-bel", cols: ["logo", "time", "dest", "fl", "st"], clock: "top", title: d => [d === "dep" ? "Departures" : "Arrivals", ""] },
  isl: { name: "Islands (JER/GCI/IOM)", cls: "tb-isl", cols: ["time", "dest", "fl", "st"], clock: "top", title: d => [d === "dep" ? "Departures" : "Arrivals", ""] },
  regional: { name: "UK regional", cls: "tb-reg", cols: ["tile", "time", "dest", "fl", "gate", "st"], clock: "top", title: d => [d === "dep" ? "Departures" : "Arrivals", ""] },
  // v18: more airport/operator recreations (CSS only, from public photos/descriptions; not official designs).
  krk: { name: "Kraków", cls: "tb-krk", caps: true, iata: true, local: true, cols: ["time", "est", "logo", "fl", "dest", "gate", "st"], clock: "top", title: d => [d === "dep" ? "✈ ODLOTY" : "✈ PRZYLOTY", ""], heads: { time: "PLANOWO", est: "OCZEKIWANY", logo: "LINIA", fl: "LOT", dest: "KIERUNEK", gate: "WYJŚCIE", st: "UWAGI" }, headsArr: { dest: "KIERUNEK", gate: "TAŚMA" }, headsShort: { time: "PLAN.", est: "OCZEK.", gate: "WYJŚ." } },
  muc: { name: "Munich", cls: "tb-muc", cols: ["time", "dest", "fl", "term", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Abflug", "Departures"] : ["Ankunft", "Arrivals"], heads: { time: "Zeit Time", dest: "Ziel Destination", fl: "Flug Flight", term: "Terminal", gate: "Gate", st: "Bemerkung Remarks" } },
  ber: { name: "Berlin BER", cls: "tb-ber", cols: ["time", "dest", "fl", "term", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Abflug", "Departures"] : ["Ankunft", "Arrivals"], heads: { time: "Zeit", dest: "Ziel / Destination", fl: "Flug", term: "Terminal", gate: "Gate", st: "Status" } },
  ger: { name: "German airports (ADV)", cls: "tb-ger", cols: ["time", "fl", "dest", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Abflug", "Departures"] : ["Ankunft", "Arrivals"], heads: { time: "Zeit", fl: "Flug", dest: "Ziel", gate: "Gate", st: "Bemerkung" } },
  zrh: { name: "Zurich", cls: "tb-zrh", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Abflug", "Departure"] : ["Ankunft", "Arrival"], heads: { time: "Zeit", dest: "Nach / To", fl: "Flug", gate: "Gate", st: "Bemerkung" } },
  vie: { name: "Vienna", cls: "tb-vie", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Abflug", "Departure"] : ["Ankunft", "Arrival"], heads: { time: "Zeit Time", dest: "Nach Destination", fl: "Flug Flight", gate: "Gate", st: "Info" } },
  prg: { name: "Prague", cls: "tb-prg", cols: ["time", "dest", "fl", "term", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Odlety", "Departures"] : ["Přílety", "Arrivals"], heads: { time: "Čas Time", dest: "Destinace", fl: "Let Flight", term: "Term.", gate: "Gate", st: "Poznámka" } },
  waw: { name: "Warsaw Chopin", cls: "tb-waw", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Odloty", "Departures"] : ["Przyloty", "Arrivals"], heads: { time: "Czas", dest: "Kierunek", fl: "Lot", gate: "Wyjście", st: "Uwagi" } },
  bud: { name: "Budapest", cls: "tb-bud", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Indulás", "Departures"] : ["Érkezés", "Arrivals"] },
  aena: { name: "Aena (Spain)", cls: "tb-aena", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Salidas", "Departures"] : ["Llegadas", "Arrivals"], heads: { time: "Hora", dest: "Destino", fl: "Vuelo", gate: "Puerta", st: "Observaciones" },
    tr: { "Boarding": "Embarcando", "Go to gate": "Puerta", "Gate open": "Puerta abierta", "Final call": "Último aviso", "Gate closed": "Cerrado", "Departed": "Despegado", "Landed": "Aterrizado", "Delayed": "Retrasado", "Cancelled": "Cancelado", "Expected": "Estimado", "Scheduled": "Programado", "On time": "En hora" } },
  swedavia: { name: "Swedavia (ARN/GOT)", cls: "tb-swe", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Avgångar", "Departures"] : ["Ankomster", "Arrivals"], heads: { time: "Tid", dest: "Till", fl: "Flyg", gate: "Gate", st: "Info" } },
  finavia: { name: "Finavia (HEL)", cls: "tb-fin", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Lähtevät", "Departures"] : ["Saapuvat", "Arrivals"], heads: { time: "Aika Tid Time", dest: "Mihin Till To", fl: "Lento Flyg Flight", gate: "Portti Gate", st: "Huom. Remarks" } },
  cph: { name: "Copenhagen (light LCD)", cls: "tb-cph", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Afgange", "Departures"] : ["Ankomster", "Arrivals"] },
  bru: { name: "Brussels", cls: "tb-bru", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Departures", "Vertrek · Départs"] : ["Arrivals", "Aankomst · Arrivées"] },
  ana: { name: "Portugal (ANA)", cls: "tb-ana", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Partidas", "Departures"] : ["Chegadas", "Arrivals"] },
  ita: { name: "Italy (split-flap)", cls: "tb-solari tb-ita", cols: ["fl", "dest", "time", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Partenze", "Departures"] : ["Arrivi", "Arrivals"] },
  adria: { name: "Adriatic (HR/SI)", cls: "tb-adria", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Odlasci", "Departures"] : ["Dolasci", "Arrivals"] },
  kef: { name: "Keflavik", cls: "tb-kef", cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Brottfarir", "Departures"] : ["Komur", "Arrivals"] },
  // v26 photo-matched (Wikimedia Commons reference photos, see refs/v26-sources.md): CSS recreations, not official designs.
  mad: { name: "Madrid-Barajas T4 (photo-matched)", cls: "tb-mad", gbox: true, caps: true, cols: ["time", "dest", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Salidas", "Departures"] : ["Llegadas", "Arrivals"], heads: { time: "Hora", dest: "Destino", fl: "Vuelo", gate: "Pta.", st: "Observaciones" } } as Th,
  pmi: { name: "Palma de Mallorca (photo-matched)", cls: "tb-pmi", caps: true, cols: ["time", "logo", "fl", "dest", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Salidas", "Departures"] : ["Llegadas", "Arrivals"], heads: { time: "Hora Time", logo: "", fl: "Vuelo Flight", dest: "Destino To", gate: "Pta. Gate", st: "Observación Remarks" } } as Th,
  lis: { name: "Lisbon Humberto Delgado (photo-matched)", cls: "tb-lis", cols: ["time", "dest", "logo", "fl", "gate", "st"], clock: "top", title: d => d === "dep" ? ["partidas", "departures"] : ["chegadas", "arrivals"], heads: { time: "hora", dest: "destino", logo: "", fl: "voo", gate: "porta", st: "observações" } } as Th,
  otp: { name: "Bucharest Otopeni (photo-matched)", cls: "tb-otp", caps: true, cols: ["tag", "dest", "time", "est", "st"], clock: "top", title: d => d === "dep" ? ["International Departures", "Plecări internaționale"] : ["International Arrivals", "Sosiri internaționale"], heads: { tag: "Flight", dest: "From / To", time: "Sched", est: "Expected", st: "Remarks" } } as Th,
  // v23: Fraport Greece — recreated from the user's photo of a Fraport Greece LCD (dark blue, yellow title, Greek/English heads, red "Gate Closed", green "Gate Open").
  // v64: re-matched to the user's 2026 photo of a Fraport Greece blue FIDS (lime title + seconds clock, Greek|English stacked heads, Via column, lime "Gate Open" bar).
  fgr: { name: "Fraport Greece (photo-matched)", cls: "tb-fgr", logoMark: true, secs: true, nogs: true, cols: ["time", "fl", "logo", "dest", "via", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Αναχωρήσεις", "Departures"] : ["Αφίξεις", "Arrivals"], heads: { time: "Ώρα|Time", fl: "Πτήση|Flight", logo: "", dest: "Προς|To", via: "Μέσω|Via", gate: "Πύλη|Gate", st: "Κατάσταση|Status" }, w: { time: "3.6em", fl: "5.6em", logo: "84px", via: "minmax(3em,.6fr)", gate: "3em" }, tr: { "Scheduled": "", "Wait in lounge": "", "On time": "" } } as Th,
  // v64: Gran Canaria (LPA) portrait blue FIDS, recreated from the user's photo (no operator logo): yellow plane tile + white clock, colour-coded gate boxes, German footer.
  lpa: { name: "Gran Canaria (photo-matched)", cls: "tb-lpa", logoMark: true, gbox: true, caps: true, spc: true, nogs: true, cols: ["time", "logo", "fl", "dest", "gate", "st"], clock: "top", title: () => ["", ""], heads: { time: "TIME", logo: "", fl: "FLIGHT", dest: "TO", gate: "GATE", st: "REMARKS" }, headsArr: { dest: "FROM", gate: "BELT" },
    w: { time: "3.1em", logo: "40px", fl: "4.6em", dest: "minmax(4em,1.25fr)", gate: "2.8em", st: "minmax(6.5em,1.15fr)" }, foot: "keine Flugsteige per Lautsprecher Ansage",
    tr: { "Final call": "LAST CALL", "Flight closing": "LAST CALL", "Go to gate": "Go to Gate", "Gate open": "Go to Gate", "Boarding": "BOARDING", "Gate closed": "GATE CLOSED", "New gate": "NEW GATE", "Scheduled": "", "Wait in lounge": "", "Departed": "DEPARTED", "Cancelled": "CANCELLED", "Delayed": "DELAYED", "On time": "" } } as Th,
  // v23 regional fallbacks (NOT photo-matched): local-language titles on a neutral dark LCD.
  tr: { name: "Turkey (fallback)", cls: "tb-ee tb-tr", cols: ["time", "fl", "logo", "dest", "gate", "st"], clock: "top", title: d => d === "dep" ? ["Giden Uçuşlar", "Departures"] : ["Gelen Uçuşlar", "Arrivals"], heads: { time: "Saat Time", fl: "Uçuş Flight", logo: "", dest: "Gidilecek Yer To", gate: "Kapı Gate", st: "Durum Remarks" } },
  cy: { name: "Cyprus (fallback)", cls: "tb-ee tb-cy", cols: ["time", "fl", "logo", "dest", "st"], clock: "top", title: d => d === "dep" ? ["Αναχωρήσεις", "Departures"] : ["Αφίξεις", "Arrivals"], heads: { time: "Ώρα Time", fl: "Πτήση Flight", logo: "", dest: "Προς To", st: "Κατάσταση Status" } },
  mla: { name: "Malta (fallback)", cls: "tb-ee tb-mla", cols: ["time", "logo", "fl", "dest", "st"], clock: "top", title: d => d === "dep" ? ["Tluq", "Departures"] : ["Wasliet", "Arrivals"] },
  ee: { name: "Eastern Europe (fallback)", cls: "tb-ee", cols: ["time", "fl", "logo", "dest", "gate", "st"], clock: "top", title: d => [d === "dep" ? "Departures" : "Arrivals", ""] },
  led: { name: "Classic amber LED", cls: "tb-led", cols: ["time", "fl", "dest", "gate", "st"], panels: 2, clock: "bottom", title: d => d === "dep" ? ["Départs", "Departures"] : ["Arrivées", "Arrivals"] },
};
const NORDIC = /^(OSL|BGO|TRD|SVG|TOS|BOO|AES|KRS|HAU|EVE|ALF|BDU|MOL|KSU|LKL|HFT|VDS|KKN|ANX|SSJ|MQN|FRO|SOG|HOV|ORW|SDN|FDE|RRS|BNN|MJF|RVK|VAW|BVG|SKN|SVJ|LKN|VRY|RET|NVK|HAA|BJF|MEH|OSY|NTB|SOJ)$/;
const UKREG = /^(LTN|LCY|SEN|BRS|NCL|LBA|LPL|BOH|EXT|NQY|NWI|MME|HUY|DSA|BLK|CAX|ISC|LEQ|BZZ|OXF|BQH|FAB|ESH|LYX|QUG|CWL|VLY|INV|PIK|DND|SYY|KOI|LSI|BRR|BEB|TRE|ILY|CAL|WIC|LWK|NRL|PPW|SOY|WRY|EOI|FIE|FOA|COL|CSA|OUK|SNN|NOC|KIR|WAT|SXL|IOR|CFN|LDY)$/;
const BYC: Record<string, string> = { Germany: "ger", Austria: "vie", Switzerland: "zrh", Liechtenstein: "zrh", Poland: "waw", Czechia: "prg", "Czech Republic": "prg", Slovakia: "prg", Hungary: "bud", Slovenia: "adria", Croatia: "adria", Spain: "aena", Sweden: "swedavia", Finland: "finavia", Norway: "avinor", Denmark: "cph", Belgium: "bru", Portugal: "ana", Italy: "ita", Iceland: "kef", France: "cdg", Netherlands: "ams", Ireland: "daa", "United Kingdom": "regional", Australia: "syd" };
const FGR = /^(SKG|CFU|CHQ|EFL|KVA|JMK|JSI|JTR|KGS|MJT|PVK|RHO|SMI|ZTH)$/;
const EE_TITLE: Record<string, [string, string]> = { Romania: ["Plecări", "Sosiri"], Bulgaria: ["Заминаващи", "Пристигащи"], Serbia: ["Polasci", "Dolasci"], Montenegro: ["Polasci", "Dolasci"], "Bosnia and Herzegovina": ["Odlasci", "Dolasci"], Albania: ["Nisjet", "Mbërritjet"], "North Macedonia": ["Заминувања", "Пристигнувања"], Macedonia: ["Заминувања", "Пристигнувања"], Kosovo: ["Nisjet", "Mbërritjet"], Lithuania: ["Išvykimas", "Atvykimas"], Latvia: ["Izlidošana", "Ielidošana"], Estonia: ["Väljuvad", "Saabuvad"], Moldova: ["Plecări", "Sosiri"], Ukraine: ["Виліт", "Приліт"], Georgia: ["გაფრენა", "ჩამოფრენა"], Armenia: ["Մեկնում", "Ժամանում"] };
const EE_T = (c?: string) => c === "Greece" ? "fgr" : c === "Turkey" ? "tr" : c === "Cyprus" ? "cy" : c === "Malta" ? "mla" : c && EE_TITLE[c] ? "ee" : "";
export const eeTitle = (country: string | undefined, dir: string): [string, string] | null => { const t = country && EE_TITLE[country]; return t ? [dir === "dep" ? t[0] : t[1], dir === "dep" ? "Departures" : "Arrivals"] : null; };
export const autoTheme = (iata: string, country?: string) => FGR.test(iata) ? "fgr" : iata === "LPA" ? "lpa" : iata === "MAD" ? "mad" : iata === "PMI" ? "pmi" : iata === "LIS" ? "lis" : iata === "OTP" ? "otp" : iata === "KRK" ? "krk" : iata === "KTW" ? "ktw" : iata === "MUC" ? "muc" : iata === "BER" ? "ber" : iata === "ZRH" || iata === "GVA" || iata === "BSL" ? "zrh" : iata === "VIE" ? "vie" : iata === "PRG" ? "prg" : iata === "WAW" ? "waw" : iata === "BUD" ? "bud" : iata === "CPH" ? "cph" : iata === "BRU" ? "bru" : iata === "KEF" ? "kef" : /^(ARN|GOT)$/.test(iata) ? "swedavia" : iata === "HEL" ? "finavia" :
  iata === "LGW" ? "lgw" : iata === "EDI" ? "edi" : /^(GLA|ABZ|SOU)$/.test(iata) ? "ags" : iata === "BHX" ? "bhx" : /^(DUB|ORK)$/.test(iata) ? "daa" : /^(BFS|BHD)$/.test(iata) ? "bel" : /^(JER|GCI|IOM|ACI)$/.test(iata) ? "isl" : UKREG.test(iata) ? "regional" : /^(MAN|STN|EMA)$/.test(iata) ? "mag" : iata === "LHR" ? "lhr" : iata === "FRA" ? "fra" : NORDIC.test(iata) ? "avinor" : /^(SYD|MEL|BNE)$/.test(iata) ? "syd" : iata === "AMS" ? "ams" : /^(CDG|ORY)$/.test(iata) ? "cdg" : BYC[country || ""] || EE_T(country) || "led";
// v48: Manchester board - smooth horizontal scroll for text that is too long for its column.
function Mq({ t, on }: { t: any; on: boolean }) {
  const o = useRef<HTMLSpanElement>(null); const i = useRef<HTMLSpanElement>(null); const [d, setD] = useState(0);
  useEffect(() => { if (!on) return; const m = () => { const a = o.current, b = i.current; setD(a && b ? Math.max(0, b.scrollWidth - a.clientWidth) : 0); }; m(); const ro = new ResizeObserver(m); if (o.current) ro.observe(o.current); return () => ro.disconnect(); }, [on, t]);
  if (!on) return <>{t}</>;
  return <span ref={o} className="tb-mq"><span ref={i} className={"tb-mq-i" + (d > 0 ? " run" : "")} style={{ ["--d" as any]: d + "px" }}>{t}</span></span>;
}
// v48: Manchester remark wording as on the airport's own board: "Go to Gate", "Final Call", "Estimating HH:MM" (gate lives in its own column).
function magTxt(f: any, dir: string, st: any, tz0: string) {
  let x = String(st.txt || "").replace(/\s*[·-]\s*(Gate|Zone)\s+\S+.*$/i, "").trim();
  const t = dir === "dep" ? f.dep : f.arr; const tz = (dir === "dep" ? f.origin?.tz : f.destination?.tz) || tz0;
  const m = x.match(/^(Delayed|Expected|New time|Departing at|Estimating)\s*(\d{1,2}:\d{2})?$/i);
  if (m && !/divert/i.test(x)) { const tm = m[2] || (t?.estimated && t.estimated !== t.scheduled ? fmtT(t.estimated, tz) : ""); x = tm ? "Estimating " + tm : "Delayed"; }
  x = x.replace(/^Go to gate/i, "Go to Gate").replace(/^Final call/i, "Final Call").replace(/^Wait in lounge/i, "Wait in Lounge");
  return x;
}
const Tile = ({ a }: { a: any }) => <AirlineTile a={a} className="tb-tile" mode={BRAND[a?.iata] ? "white" : "colour"} />;
const HEAD: Record<Col, string> = { tile: "", time: "Time", dest: "Destination", fl: "Flight", logo: "", tag: "Flight", gate: "Gate", term: "Term", st: "Remarks", icon: "", est: "Est", via: "Via" };
const tagColor = (c = "") => { if (BRAND[c]) return BRAND[c]; let h = 0; for (const x of c) h = (h * 31 + x.charCodeAt(0)) % 360; return `hsl(${h} 45% 32%)`; };

// Board remark from the feed's own status text only. Supported vocabularies (checked live):
// MAN/STN/EMA: Wait in Lounge, Go to Gate N, Boarding - Gate N, Final Call - Gate N, Departed, Cancelled; arr: Expected hh:mm, On Approach, Arrived hh:mm, Cancelled.
// FRA: Scheduled, Gate open, Boarding, Closed, Off Block, Departed, Cancelled; arr: Approaching, Delayed departure, Landed, On position, Baggage delivery (finished).
// Avinor: New time (E), Departed (D), Arrived (A), Cancelled (C). Sydney: On Time, Delayed, Departed, Arrived, Cancelled, Diverted.
export function status(f: any, dir: string) {
  if (f.remark && typeof f.remark.txt === "string") { if (/^divert/i.test(f.remark.txt)) { const v = divOf(f, dir); if (v?.kind === "diverted") return { txt: divLabel(f, dir)!, k: "div dvx" }; } return f.remark; } // Games → Board studio custom remark (e.g. "Gate displayed at 11:35")
  if (f.liveOnly) { const alt = f.live?.alt; const a = typeof alt === "number" ? ` · ${Math.round(alt / 100) * 100} ft` : "";
    if (f.status === "approaching") return { txt: (f.statusText || "Approaching").replace(/ — /, " · ") + a, k: "blink ok" };
    if (f.status === "landed") return { txt: "Landed · on ground", k: "ok" };
    if (f.status === "departed") return { txt: "Departed · climbing" + a, k: "dim" };
    return { txt: "On ground", k: "" }; }
  const t = dir === "dep" ? f.dep : f.arr; const d = delay(t); const s = (f.statusText || "").toLowerCase(); const tz = dir === "dep" ? f.origin?.tz : f.destination?.tz;
  const at = (x?: string | null) => x ? " " + fmtT(x, tz) : ""; const g = (f.statusText || "").match(/gate\s+([A-Z]?\d+[A-Z]?)/i)?.[1] || t.gate; const gs = g ? " · Gate " + g : "";
  if (f.status === "cancelled" || /cancel/.test(s)) return { txt: "Cancelled", k: "bad" };
  { const v = divOf(f, dir); // from the official feed's remark / status text only; no place is ever guessed
    if (v) return { txt: divLabel(f, dir)!, k: v.kind === "diverted" ? "div dvx" : "div" }; }
  if (dir === "dep") {
    { const D: any = t; if (D.actualKind === "offblock" && !D.takeoff && !D.airborneText && !(f.live && typeof f.live.alt === "number" && (f.live.gs || 0) > 80)) { const m = (Date.now() - Date.parse(D.actual)) / 6e4;
        if (m <= 40) return { txt: (m < 4 ? "Pushback" : "Taxiing") + " · left gate" + at(D.actual), k: "blink ok" }; return { txt: "Departed (est.)", k: "ok" }; }
      if (D.takeoff) return { txt: "Departed" + at(D.takeoff), k: "ok" }; }
    { const bt = Date.parse(t.estimated || t.scheduled || ""); if (f.status === "departed" || f.status === "enroute" || t.actual || (bt && Date.now() - bt > 40 * 60e3)) return { txt: (t.actual || f.status === "departed" && !f.staleInferred ? "Departed" : "Departed (est.)") + (t.actual ? at(t.actual) : ""), k: "ok" }; }
    if (/deallocat/i.test(t.gateAction || f.gateAction || "")) return (d ?? 0) >= 30 ? { txt: "Delayed" + at(t.estimated), k: "warn" } : { txt: "Gate closed", k: "bad" };
    if (/final call/.test(s) || /final call/i.test(t.gateAction || f.gateAction || "")) return { txt: "Final call" + gs, k: "blink bad" };
    if (/flight closing/.test(s)) return { txt: "Flight closing" + gs, k: "blink bad" };
    if (/taxied/.test(s)) return { txt: "Taxied", k: "dim" };
    if (/check-in zone/.test(s) && !/delay/.test(s)) return { txt: "On time · Zone " + (s.match(/zone\s+([a-z0-9]+)/)?.[1] || "").toUpperCase(), k: "" };
    if (/boarding/.test(s)) return { txt: "Boarding" + gs, k: "blink ok" };
    if (/go to gate|gate open/.test(s)) return { txt: (/gate open/.test(s) ? "Gate open" : "Go to gate") + gs, k: "blink ok" };
    if (/closed/.test(s)) return { txt: "Gate closed", k: "bad" };
    if (/off block/.test(s)) return { txt: "Off blocks" + at(t.actual), k: "dim" };
    if (f.status === "departed") return { txt: "Departed" + at(t.actual), k: "dim" };
    if (/lounge/.test(s)) return { txt: (d ?? 0) >= 5 ? "Delayed" + at(t.estimated) : "Wait in lounge", k: (d ?? 0) >= 5 ? "warn" : "" };
  } else {
    if (/baggage delivery finish/.test(s)) return { txt: "Bags delivered", k: "dim" };
    if (/baggage/.test(s)) return { txt: "Baggage" + (f.arr?.baggage ? " belt " + f.arr.baggage : " in hall"), k: "blink ok" };
    if (/on position/.test(s)) return { txt: "At stand" + at(t.actual), k: "ok" };
    if (/bags delivered/.test(s)) return { txt: "Landed" + at(t.actual) + " · bags delivered", k: "dim" };
    if (/on belt|arriving on belt/.test(s)) return { txt: "Landed" + at(t.actual) + " · belt " + (s.match(/belt\s+(\w+)/)?.[1] || ""), k: "ok" };
    if (f.status === "landed") return { txt: "Landed" + at(t.actual), k: "ok" };
    if (/approach/.test(s)) return { txt: "On approach" + at(t.estimated), k: "blink ok" };
    if (/delayed departure/.test(s)) return { txt: "Delayed departure", k: "warn" };
  }
  if (d != null && d >= 5) return { txt: (/new time/.test(s) ? "New time" : dir === "dep" ? "Delayed" : "Expected") + at(t.estimated || t.actual), k: "warn" };
  if (f.status === "delayed" || /delay/.test(s)) return { txt: "Delayed", k: "warn" };
  if (dir === "arr" && t.estimated) return { txt: "Expected" + at(t.estimated), k: "" };
  if (/on time/.test(s)) return { txt: "On time", k: "" };
  return { txt: "Scheduled", k: "" };
}

/** "Ώρα|Time" → Greek over English (stacked bilingual column heads). */
const splitHead = (h: any) => typeof h === "string" && h.includes("|") ? <span className="tb-h2"><b>{h.split("|")[0]}</b><i>{h.split("|")[1]}</i></span> : h;
// colour: full-colour logo on a white chip (most boards). Gran Canaria passes "brand": white logo on the airline-coloured chip, like the photo's small coloured rectangles.
function Logo({ a, m = "colour" }: { a: any; m?: "colour" | "brand" }) { return a?.iata ? <AirlineTile a={a} className="tb-logo" mode={m === "brand" ? undefined : "colour"} /> : null; }

function Flap({ text, w }: { text: string; w: number }) {
  const s = (text || "").toUpperCase().slice(0, w).padEnd(w, " ");
  return <span className="flap">{[...s].map((c, i) => <i key={i + c} style={{ animationDelay: i * 18 + "ms" }}>{c === " " ? "\u00a0" : c}</i>)}</span>;
}

export function TerminalBoard({ iata, dir: dir0, date, onClose, onDir, onOpen, custom, theme0, inline, dw }: { iata: string; dir: string; date: string; onClose: () => void; onDir?: (d: string) => void; onOpen?: (f: any) => void; custom?: any; theme0?: string; inline?: boolean; dw?: number }) {
  // custom: a user-built board ({ airport, flights }) from Games → Board studio; inline: render inside the page (live preview) instead of fullscreen.
  const [dir, setDir0] = useState(dir0); const setDir = (v: string) => { setDir0(v); onDir?.(v); }; useEffect(() => setDir0(dir0), [dir0]);
  // Exit paths: X button, Esc, browser back / iOS back swipe (history entry), swipe down.
  const closed = useRef(false); const exit = useRef(onClose); exit.current = onClose;
  const close = () => { if (closed.current) return; closed.current = true; if (history.state?.tb) history.back(); else exit.current(); };
  useEffect(() => { if (inline) return; history.pushState({ ...(history.state || {}), tb: 1 }, ""); const pop = () => { closed.current = true; exit.current(); }; const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("popstate", pop); addEventListener("keydown", key); return () => { removeEventListener("popstate", pop); removeEventListener("keydown", key); }; }, []);
  const ty = useRef<number | null>(null); const [d, setD] = useState<any>(null); const [theme, setTheme] = useState(() => theme0 || localStorage.getItem("sk.tb." + iata) || "auto"); useEffect(() => { if (theme0) setTheme(theme0); }, [theme0]);
  const [earlier, setEarlier] = useState(false); const [page, setPage] = useState(0); const [paused, setPaused] = useState(false); const [now, setNow] = useState(Date.now()); const [upd, setUpd] = useState<number>(0); const [side, setSide] = useState(() => localStorage.getItem("sk.tb.side") || "Airside"); const [sec, setSec] = useState<any>(null);
  const [zoom, setZoom] = useState(() => +(localStorage.getItem("sk.tb.zoom") || 1) || 1); const [vp, setVp] = useState({ w: innerWidth, h: innerHeight });
  useEffect(() => { if (inline) { const el = ref.current; if (!el) return; const ro = new ResizeObserver(() => setVp({ w: el.clientWidth || 360, h: el.clientHeight || 220 })); ro.observe(el); return () => ro.disconnect(); } const f = () => setVp({ w: innerWidth, h: innerHeight }); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  const setZ = (z: number) => { z = Math.round(Math.max(0.6, Math.min(1.8, z)) * 100) / 100; setZoom(z); localStorage.setItem("sk.tb.zoom", String(z)); };
  useEffect(() => { if (custom) return; api(`/security/${iata}`).then(setSec).catch(() => setSec(null)); }, [iata]);
  useEffect(() => { if (custom) { setD(custom); setUpd(Date.now()); } }, [custom]);
  const ref = useRef<HTMLDivElement>(null); const th = theme === "auto" || !THEMES[theme] ? autoTheme(iata, d?.airport?.country) : theme;
  const poll = usePoll(() => custom ? Promise.resolve() : api(`/board/${iata}?dir=${dir}&date=${date}`).then(r => withKtw(iata, dir, date, r)).then(r => { setD(r); setUpd(Date.now()); }).catch(e => setD((p: any) => p || { error: e.message })), [iata, dir, date]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (!custom) localStorage.setItem("sk.tb." + iata, theme); }, [theme]);
  useEffect(() => { if (inline) return; const el = ref.current; el?.requestFullscreen?.().then(() => (screen.orientation as any)?.lock?.("landscape").catch(() => {})).catch(() => {}); return () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }; }, []);
  const tz = d?.airport?.tz || "Europe/London";
  const rows = useMemo(() => d?.liveOnly ? (d?.flights || []).filter((f: any) => f.liveOnly).sort((a: any, b: any) => (a.live?.dist ?? 0) - (b.live?.dist ?? 0)) : (d?.flights || []).filter((f: any) => !f.liveOnly).filter((f: any) => { if (earlier) return true; const t = dir === "dep" ? f.dep : f.arr; const b = +new Date(t.actual || t.estimated || t.scheduled); if (b < Date.now() - 90 * 60e3 && f.status !== "landed") return false; return f.status === "cancelled" ? +new Date(t.scheduled) > Date.now() - 30 * 60e3 : (f.status !== "departed" && f.status !== "landed") || b > Date.now() - 15 * 60e3; })
    .sort((a: any, b: any) => ((dir === "dep" ? a.dep : a.arr).scheduled < (dir === "dep" ? b.dep : b.arr).scheduled ? -1 : 1)), [d, dir, earlier]);
  const hiddenN = earlier ? 0 : (d?.flights || []).filter((f: any) => !f.liveOnly).length - rows.length;
  const live = d?.liveOnly; const portrait = vp.h > vp.w; const panels = (THEMES[th].panels || 1) > 1 && !portrait ? THEMES[th].panels! : 1;
  // "Fit width": lay the board out at a fixed design width that always has room for every column (status included), then scale it to the screen.
  const designW = dw || (panels > 1 ? 1500 : portrait ? 720 : 1100); const s = Math.min(1, vp.w / designW) * zoom; const BAR = inline ? 0 : 66; const [ins, setIns] = useState({ t: 0, b: 0 }); useEffect(() => { const el = ref.current; if (!el) return; const cs = getComputedStyle(el); const v = { t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0 }; if (v.t !== ins.t || v.b !== ins.b) setIns(v); }); const stageH = (vp.h - BAR - ins.t - ins.b) / s; // iPhone PWA: subtract safe-area insets so the header row is never pushed under the bar
  const rowH = th === "mag" ? 50 : 40; const per = Math.max(6, Math.min(30, Math.floor((stageH - (th === "mag" ? 150 : 110)) / rowH))); const pages = Math.max(1, Math.ceil(rows.length / (per * panels)));
  useEffect(() => { if (paused) return; const t = setInterval(() => setPage(p => (p + 1) % pages), 9000); return () => clearInterval(t); }, [paused, pages]);
  const pg = Math.min(page, pages - 1); void 0; const vis = rows.slice(pg * per, pg * per + per); const solari = th === "solari" || th === "ita";
  const clock = th === "mag" ? new Date(now).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: tz }) + ", " + new Date(now).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz }) : new Date(now).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: th === "led" || THEMES[th]?.secs ? "2-digit" : undefined, timeZone: tz });
  const [kiosk, setKiosk] = useState(false); const [shotMsg, setShotMsg] = useState("");
  useEffect(() => { if (!kiosk) return; const t = setInterval(() => { setDir0(v => { const n = v === "dep" ? "arr" : "dep"; onDir?.(n); return n; }); setPage(0); }, 30e3); return () => clearInterval(t); }, [kiosk]);
  const tt00x = THEMES[th]; const altOn = !!tt00x.alt && Math.floor(now / 8000) % 2 === 1;
  const tt00: Th = altOn ? { ...tt00x, title: tt00x.alt!.title, heads: { ...tt00x.heads, ...tt00x.alt!.heads }, headsArr: { ...tt00x.headsArr, ...tt00x.alt!.headsArr } } : tt00x; const eT = th === "ee" ? eeTitle(d?.airport?.country, dir) : null; const tt0: Th = eT ? { ...tt00, title: () => eT } : tt00; const tt: Th = th === "mag" ? { ...tt0, title: d => [`${d === "dep" ? "Departures" : "Arrivals"} Page ${pg + 1}`, ""], heads: { ...tt0.heads, gate: dir === "arr" ? "Belt" : "Gate", dest: dir === "arr" ? "From" : "Destination" } } : th === "fgr" && dir === "arr" ? { ...tt0, heads: { ...tt0.heads, dest: "Από|From", gate: "Ιμάντας|Belt" } } : (th === "tr" || th === "cy" || th === "ee") && dir === "arr" ? { ...tt0, heads: { ...tt0.heads, dest: th === "tr" ? "Nereden From" : th === "cy" ? "Από From" : "From", gate: "Belt" } } : tt0;
  const show = vis.length ? rows.slice(pg * per * panels, pg * per * panels + per * panels) : [];
  const trS = (x: string) => { const m = tt.tr; if (!m) return x; for (const k of Object.keys(m).sort((a, b) => b.length - a.length)) if (x.startsWith(k)) return m[k] + x.slice(k.length); return x; };
  const cellOf = (f: any, c: Col, st0: any) => { const st = { ...st0, txt: trS(tt.nogs ? st0.txt.replace(/ · Gate \S+$/, "") : st0.txt) }; const t = dir === "dep" ? f.dep : f.arr; const ap = dir === "dep" ? f.destination : f.origin; const ltz = (dir === "dep" ? f.origin?.tz : f.destination?.tz) || tz;
    const txt = (v: string, w: number) => solari ? <Flap text={v} w={w} /> : v;
    switch (c) {
      case "time": return f.liveOnly ? txt(f.observedAt ? fmtT(f.observedAt, ltz) : "LIVE", 5) : txt(fmtT(t.scheduled, ltz), 5);
      case "est": { const e = t.actual || t.estimated; return e && e !== t.scheduled ? fmtT(e, ltz) : ""; }
      case "dest": { if (th === "mag") { const n0 = ap?.city || ap?.name || ap?.iata || ""; return <Mq t={n0} on />; } let n = (tt.local && f.localName) || ap?.city || ap?.name || ap?.iata || ""; if (tt.caps) n = n.toUpperCase(); if (tt.iata && ap?.iata && !n.includes(ap.iata)) n += ` (${ap.iata})`; return tt.iata ? <b>{n}</b> : txt(n, 15); }
      case "fl": return <span className="tb-fl">{!solari && !tt.cols.includes("tile") && !tt.cols.includes("logo") && <Logo a={f.airline} />}{txt(th === "fra" ? f.number.replace(/^([A-Z0-9]{2})/, "$1 ") : tt.spc ? f.number.replace(/^([A-Z]{3}(?=\d)|[A-Z0-9]{2})(\d)/, "$1 $2") : f.number, 7)}</span>;
      case "via": return f.via || "";
      case "tile": return <Tile a={f.airline} />;
      case "logo": return <span className="tb-fl"><Logo a={f.airline} m={th === "lpa" ? "brand" : "colour"} /></span>;
      case "tag": return <span className="tb-tag" style={{ background: tagColor(f.airline?.iata) }}>{f.number}</span>;
      case "gate": { const g = (dir === "dep" ? t.gate : f.arr?.baggage) || ""; return (tt as any).gbox && g ? <i className="tb-g" data-z={g[0]}>{g}</i> : txt(g, 4); }
      case "term": return t.terminal ? (th === "fra" && !/^T/.test(t.terminal) ? "T" + t.terminal : t.terminal) : "";
      case "icon": return st.k ? <i className={"tb-ico " + st.k} /> : null;
      case "st": { const dvS = solari && /\bdvx\b/.test(st.k) ? divLabel(f, dir, true) : null; if (th === "mag") { const mt = magTxt(f, dir, st, tz); const mk = /divert/i.test(mt) || /cancel|final call|flight closing|gate closed/i.test(mt) ? " mag-red" : /^boarding/i.test(mt) ? " mag-green" : ""; return <span className={"tb-st " + st.k + mk}><Mq t={mt} on /></span>; }
      return <span className={"tb-st " + st.k}>{solari ? <Flap text={dvS || st.txt} w={18} /> : st.txt}</span>; }
    } };
  const fraSt = (st: any) => th === "fra" ? <span className={"tb-st " + st.k}>{st.txt}</span> : null;
  const panel = (list: any[], k: number) => <div className="tb-panel" key={k}>
    {["avinor", "ams", "led"].includes(th) && panels > 1 && <div className="tb-ptitle"><b>{tt.title(dir)[0]}</b> <span>{tt.title(dir)[1]}</span>{th === "avinor" && <em>{clock}</em>}</div>}
    <div className="tb-head" style={{ gridTemplateColumns: grid }}>{tt.cols.map(c => <span key={c} title={(dir === "arr" && tt.headsArr?.[c]) || (tt.heads || {})[c] || undefined}>{splitHead((dir === "arr" && tt.headsArr?.[c]) || (portrait && tt.headsShort?.[c]) || ((dir === "arr" && c === "dest" && (tt.heads || {})[c] ? (tt.heads || {})[c]!.replace("Ziel", "Von").replace("Destination", "From") : dir === "arr" && c === "gate" && (tt.heads || {})[c] ? "Belt" : (tt.heads || {})[c]) ?? (c === "gate" && dir === "arr" ? "Belt" : c === "dest" && dir === "arr" ? "From" : HEAD[c])))}</span>)}</div>
    <div className="tb-rows">{list.map((f: any, i: number) => { const st = status(f, dir);
      return <div key={f.id + pg + i + (solari ? st.txt : "")} className={"tb-row " + (i % 2 ? "alt" : "")} style={{ gridTemplateColumns: grid, ["--i" as any]: i }} onClick={e => { if (!onOpen) return; e.stopPropagation(); closed.current = true; onOpen(f); }}>{tt.cols.map(c => <span key={c} className={"c-" + c}>{cellOf(f, c, st)}</span>)}{fraSt(st)}</div>; })}</div></div>;
  const W: Record<Col, string> = { via: "5em", tile: "minmax(100px,.8fr)", time: th === "mag" ? "84px" : "4.2em", est: "4em", dest: "minmax(5em,1.4fr)", fl: th === "mag" || th === "syd" || solari ? "6.5em" : "11em", logo: "100px", tag: "6em", gate: "3.4em", term: "3.2em", st: solari ? "minmax(19em,1.4fr)" : "minmax(11.5em,1.3fr)", icon: "22px" };
  const grid = (th === "krk" ? (portrait ? "60px 60px 96px 72px minmax(0,2fr) 60px minmax(0,1.6fr)" : "80px 104px 112px 90px minmax(0,2.6fr) 76px minmax(0,1.6fr)") : tt.cols.map(c => tt.w?.[c] || W[c]).join(" ")) + (th === "fra" ? " minmax(0,1fr)" : "");
  const msg = !d ? "Loading live board…" : d.error ? d.error : live && !rows.length ? `Quiet right now — no ${dir === "dep" ? "departures" : "arrivals"} observed near ${iata} in the last 3h. This airport has no free timetable feed, so this board lists only aircraft our ADS-B receivers have observed. Nothing is shown until something is seen.` : rows.length === 0 ? `No more ${dir === "dep" ? "departures" : "arrivals"} listed for this date.` : "";
  const node = (<div ref={ref} className={"tboard " + tt.cls + (paused ? " paused" : "") + (inline ? " tb-inline" : "")} onClick={() => setPaused(p => !p)} onTouchStart={e => { ty.current = e.touches[0].clientY; }} onTouchEnd={e => { const y0 = ty.current; ty.current = null; if (y0 != null && y0 < innerHeight * 0.5 && e.changedTouches[0].clientY - y0 > 110) close(); }}>
    <div className="tb-fab" onClick={e => e.stopPropagation()}><div className="tb-seg" role="tablist"><button className={dir === "dep" ? "on" : ""} onClick={() => { setDir("dep"); setPage(0); }}>Departures</button><button className={dir === "arr" ? "on" : ""} onClick={() => { setDir("arr"); setPage(0); }}>Arrivals</button></div>
      <button className="tb-x" aria-label="Close board" onClick={close}><svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg></button></div><div className="tb-stage" style={{ ["--per" as any]: per, ["--rh" as any]: rowH + "px", width: vp.w / s, height: stageH, transform: `scale(${s})` }}>
    {(panels === 1 || !["avinor", "ams", "led"].includes(th)) && <div className="tb-top"><div className="tb-title">{tt.logoMark && <i className="tb-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="100%" height="100%"><path fill="#fff" d="M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V8.5l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z" transform="rotate(45 12 12)"/></svg></i>}<b>{tt.title(dir)[0]}</b>{tt.title(dir)[1] && <span>{tt.title(dir)[1]}</span>}</div>
      <div className="tb-ap">{d?.airport?.name || iata}{sec && <span className="tb-sec">{sec.available ? "Security " + sec.queues.filter((q: any) => q.kind === "Departures").map((q: any) => `${q.terminal} ${q.text}`).join(" · ") : "Security: no live queue data"}</span>}</div>{tt.clock === "top" && <div className="tb-clock">{clock}</div>}</div>}
    {msg ? <div className="tb-msg">{msg}{d?.officialUrl && <a className="tb-site" onClick={e => e.stopPropagation()} href={d.officialUrl} target="_blank" rel="noopener">Full timetable on the airport's website ↗</a>}</div> : <div className="tb-panels">{Array.from({ length: panels }, (_, k) => panel(show.slice(k * per, k * per + per), k))}</div>}
    {tt.foot && <div className="tb-xfoot">{d?.footer ?? tt.foot}</div>}
    {tt.clock !== "top" && <div className={"tb-bclock " + tt.clock}>{clock}</div>}
    <div className="tb-foot"><span>{paused ? "Paused - tap to resume" : `Page ${pg + 1} of ${Math.max(1, Math.ceil(rows.length / (per * panels)))}`}</span>
      {live && <span className="tb-livetag">OBSERVED · live ADS-B traffic · no official schedule feed · times are observed, not scheduled</span>}<span>{upd ? "Updated " + new Date(upd).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz }) : ""}{d?.source ? " · " + d.source : ""}{" · next in " + (s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`)(Math.max(0, Math.round((poll.next - now) / 1000)))}{d?.attribution ? " · " + d.attribution + " (schedule every 20 min, free data plan)" : ""}{d?.note ? " · " + d.note : ""}{" · build " + BUILD}</span>
      <span className="tb-ctl" onClick={e => e.stopPropagation()}>{!live && (hiddenN > 0 || earlier) && <button className="tb-earlier" onClick={() => { setEarlier(v => !v); setPage(0); }}>{earlier ? "Hide earlier" : `Show earlier (${hiddenN})`}</button>}
        <select value={dir} onChange={e => { setDir(e.target.value); setPage(0); }}><option value="dep">Departures</option><option value="arr">Arrivals</option></select>
        {th === "mag" && dir === "dep" && <select value={side} onChange={e => { setSide(e.target.value); localStorage.setItem("sk.tb.side", e.target.value); }}><option>Airside</option><option>Landside</option></select>}
        <select value={theme} onChange={e => setTheme(e.target.value)}><option value="auto">Authentic ({THEMES[autoTheme(iata, d?.airport?.country)].name})</option><option value="led">Classic</option>{Object.entries(THEMES).filter(([k]) => k !== "led").map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select>
        <button className={kiosk ? "on" : ""} aria-pressed={kiosk} title="Kiosk: switch Departures ⇄ Arrivals every 30 s" onClick={() => setKiosk(k => !k)}>{kiosk ? "Kiosk on" : "Kiosk"}</button>
        <button onClick={async () => { setShotMsg("…"); setShotMsg(await saveImage(ref.current?.querySelector(".tb-stage") as HTMLElement, `${d?.airport?.name || iata} ${dir === "dep" ? "departures" : "arrivals"}`)); setTimeout(() => setShotMsg(""), 3000); }}>{shotMsg || "📷 Image"}</button>
        <span className="tb-zoom"><button onClick={() => setZ(zoom - 0.1)} aria-label="Zoom out">A-</button><button className={zoom === 1 ? "on" : ""} onClick={() => setZ(1)}>Fit</button><button onClick={() => setZ(zoom + 0.1)} aria-label="Zoom in">A+</button></span>
        <button onClick={close}>Close</button></span></div>
  </div></div>);
  return inline ? node : createPortal(node, document.body);
}

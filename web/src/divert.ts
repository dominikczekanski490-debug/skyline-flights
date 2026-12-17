// v47: diversion status shared by every mode and board theme (Clearway, classic board, Radar page, terminal board
// themes, gate screens, tracked flights, search…). Uses only what the feed itself reported: the structured
// `divert` / `diverted` fields from the server, or the feed's own status / remark text. Never guesses a destination.
export type Div = { kind: "diverted" | "alt_departure" | "alt_arrival"; tense: "ing" | "ed"; city?: string; iata?: string; text?: string };

const CITY: Record<string, string> = { KATOWICE: "KTW", KATOWIC: "KTW", PYRZOWICE: "KTW", OSTRAVA: "OSR", OSTRAWY: "OSR", RZESZOW: "RZE", WARSAW: "WAW", WARSZAWA: "WAW", WROCLAW: "WRO", POZNAN: "POZ", GDANSK: "GDN",
  KRAKOW: "KRK", CRACOW: "KRK", BERLIN: "BER", MUNICH: "MUC", FRANKFURT: "FRA", HAMBURG: "HAM", VIENNA: "VIE", PRAGUE: "PRG", BUDAPEST: "BUD", MANCHESTER: "MAN", LIVERPOOL: "LPL", BIRMINGHAM: "BHX", "EAST MIDLANDS": "EMA",
  STANSTED: "STN", GATWICK: "LGW", HEATHROW: "LHR", LUTON: "LTN", LEEDS: "LBA", NEWCASTLE: "NCL", GLASGOW: "GLA", EDINBURGH: "EDI", BRISTOL: "BRS", DUBLIN: "DUB", SHANNON: "SNN", CORK: "ORK" };
const CODE_CITY: Record<string, string> = { KTW: "KATOWICE", OSR: "OSTRAVA", RZE: "RZESZOW", WAW: "WARSAW", WRO: "WROCLAW", POZ: "POZNAN", GDN: "GDANSK", KRK: "KRAKOW", BER: "BERLIN", MUC: "MUNICH", FRA: "FRANKFURT", HAM: "HAMBURG",
  VIE: "VIENNA", PRG: "PRAGUE", BUD: "BUDAPEST", MAN: "MANCHESTER", LPL: "LIVERPOOL", BHX: "BIRMINGHAM", EMA: "EAST MIDLANDS", STN: "STANSTED", LGW: "GATWICK", LHR: "HEATHROW", LTN: "LUTON", LBA: "LEEDS", NCL: "NEWCASTLE", GLA: "GLASGOW", EDI: "EDINBURGH", BRS: "BRISTOL", DUB: "DUBLIN", SNN: "SHANNON", ORK: "CORK" };
const norm = (x: string) => (x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[łŁ]/g, "l").toUpperCase().replace(/[^A-Z ]/g, " ").replace(/\s+/g, " ").trim();
const title = (s: string) => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
const NOT_PLACE = /^(?:TO|DUE|BECAUSE|PLEASE|CONTACT|OWING|AFTER)\b/;

/** Parse a diversion out of one piece of feed text. Returns null when the text says nothing about a diversion. */
export function parseDivText(raw?: string | null, dir = "dep"): Div | null {
  const t = norm(String(raw || "")); if (!t) return null;
  const tense: Div["tense"] = /\bDIVERTING\b/.test(t) ? "ing" : "ed";
  let m: RegExpMatchArray | null, kind: Div["kind"] | null = null;
  if ((m = t.match(/\b(?:DIVERTED|DIVERTING|DIVERSION)\s+(?:TO\s+)?(.+)$/)) || (m = t.match(/\bPRZEKIEROWAN\w*\s+(?:DO|NA)\s+(.+)$/)) || (m = t.match(/\bUMGELEITET\s+NACH\s+(.+)$/)) || (m = t.match(/\bDESVIADO\s+A\s+(.+)$/))) kind = "diverted";
  else if (dir === "dep" && ((m = t.match(/\bDEPART(?:URE|S|ING)?\s+FROM\s+(.+)$/)) || (m = t.match(/\bODLOT\s+Z\s+(.+)$/)))) kind = "alt_departure";
  else if (dir === "arr" && ((m = t.match(/\bARRIV(?:AL|ES|ING)\s+(?:AT|TO|IN)\s+(.+)$/)) || (m = t.match(/\bPRZYLOT\s+(?:DO|NA)\s+(.+)$/)))) kind = "alt_arrival";
  const bare = (): Div | null => /\b(?:DIVERTED|DIVERTING|DIVERSION|PRZEKIEROWAN\w*|UMGELEITET|DESVIADO)\b/.test(t) ? { kind: "diverted", tense, text: String(raw) } : null;
  if (!kind || !m) return bare();
  const place = m[1].trim().replace(/\s+(?:AT|DUE|BECAUSE|OWING|AFTER|AND|PLEASE|CONTACT|\d)\b.*$/, "").replace(/\s+(?:AIRPORT|LOTNISKO|FLUGHAFEN)$/, "").trim();
  if (!place || NOT_PLACE.test(place)) return kind === "diverted" ? bare() : null;
  let iata: string | undefined, city = title(place);
  if (/^[A-Z]{3}$/.test(place)) { iata = place; const k = CODE_CITY[place]; city = k ? title(k) : ""; }
  else { const k = CITY[place] || CITY[place.split(" ")[0]]; if (k) { iata = k; if (!CITY[place]) city = title(place.split(" ")[0]); } }
  return { kind, tense, city: city || undefined, iata, text: String(raw) };
}

/** Diversion (or alternate-airport remark) of a flight, from structured fields first, then the feed text. */
export function divOf(f: any, dir = "dep"): Div | null {
  if (!f) return null;
  const v = f.divert;
  if (v && v.kind) return { kind: v.kind, tense: v.tense || (/\bdiverting\b/i.test(v.text || f.statusText || "") ? "ing" : "ed"), city: v.city || undefined, iata: v.iata || undefined, text: v.text };
  if (f.diverted && (f.diverted.iata || f.diverted.city)) return { kind: "diverted", tense: /\bdiverting\b/i.test(f.statusText || "") ? "ing" : "ed", city: f.diverted.city || f.diverted.name, iata: f.diverted.iata };
  if (f.remark && typeof f.remark.txt === "string") { const d = parseDivText(f.remark.txt, dir); if (d) return d; } // Board studio custom remark
  for (const s of [f.remarksRaw, f.statusText, f.remarksLocal]) { const d = parseDivText(s, dir); if (d) return d; }
  if (f.status === "diverted") return { kind: "diverted", tense: "ed" };
  return null;
}
export const isDiverted = (f: any, dir = "dep") => divOf(f, dir)?.kind === "diverted";

const where = (d: Div) => d.city ? d.city + (d.iata && d.iata !== d.city ? ` (${d.iata})` : "") : d.iata || "";
/** "Diverting to Liverpool (LPL)" / "Diverted to Liverpool (LPL)" / "Diverted" (no place known) / "Departing from …" / "Arriving at …". */
export function divLabel(f: any, dir = "dep", short = false): string | null {
  const d = divOf(f, dir); if (!d) return null; const w = where(d);
  const ws = short && d.iata ? d.iata : w;
  if (d.kind === "alt_departure") return "Departing from " + w;
  if (d.kind === "alt_arrival") return "Arriving at " + w;
  const verb = d.tense === "ing" ? "Diverting" : "Diverted";
  return ws ? `${verb} to ${ws}` : verb;
}

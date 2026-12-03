import {GLO_DATE_API,GLO_LATEST_API,normalizeDrawDate} from "./providers";

export const GLO_TICKET_CHECK_API="https://www.glo.or.th/api/checking/getcheckLotteryResult";
export type PrizeCategory="FIRST_PRIZE"|"NEAR_FIRST_PRIZE"|"FRONT_3"|"LAST_3"|"LAST_2"|"SECOND_PRIZE"|"THIRD_PRIZE"|"FOURTH_PRIZE"|"FIFTH_PRIZE";
export type Completeness="FULL_PRIZE_SET_VERIFIED"|"SUMMARY_VERIFIED";
export type FullPrizeDraw={drawDate:string;firstPrize:string;nearFirst:string[];front3:string[];last3:string[];last2:string;secondPrize:string[];thirdPrize:string[];fourthPrize:string[];fifthPrize:string[];source:string;sourceUrl:string;sourceHash:string;verifiedAt:string;completeness:Completeness};
export type TicketMatch={category:PrizeCategory;matchedNumber:string;verificationSource:string};
export type TicketCheckResult={ticket:string;drawDate:string;isWinner:boolean|null;matchedPrizes:TicketMatch[];highestPrizeCategory:PrizeCategory|null;officialSource:string;verificationStatus:Completeness|"UNVERIFIED";isOfficial:boolean;sourceHash:string};

const THAI_DIGITS="๐๑๒๓๔๕๖๗๘๙";
const thaiDigits=(s:string)=>s.replace(/[๐-๙]/g,c=>String(THAI_DIGITS.indexOf(c)));
const isObject=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object";
function deepFind(root:unknown,key:string):unknown{const seen=new Set<unknown>();const walk=(x:unknown):unknown=>{if(!isObject(x)||seen.has(x))return undefined;seen.add(x);if(Object.prototype.hasOwnProperty.call(x,key))return x[key];for(const v of Array.isArray(x)?x:Object.values(x)){const hit=walk(v);if(hit!==undefined)return hit}return undefined};return walk(root)}
function values(v:unknown):string[]{const source=isObject(v)&&"number" in v?v.number:v;const list=Array.isArray(source)?source:typeof source==="string"?source.split(/[,\s]+/):source==null?[]:[source];return list.flatMap(x=>{const y=isObject(x)?(x.value??x.number??x.lottery_num):x;return y==null?[]:[thaiDigits(String(y).trim())]}).filter(Boolean)}
function exactList(v:unknown,length:number,label:string,preserveRepeats=false):string[]{const out=values(v);for(const n of out)if(!new RegExp(`^\\d{${length}}$`).test(n))throw new Error(`${label} contains invalid ${length}-digit value`);return preserveRepeats ? out : [...new Set(out)]}
function one(v:unknown,length:number,label:string):string{const out=exactList(v,length,label);if(out.length!==1)throw new Error(`${label} must contain exactly one value`);return out[0]}
function officialPayload(raw:unknown):unknown{if(!isObject(raw)||!isObject(raw.response))return raw;return isObject(raw.response.result)?raw.response.result:raw.response}
function payloadDate(payload:unknown):unknown{if(!isObject(payload))return undefined;const direct=payload.date??payload.period_date;if(typeof direct==="string"||typeof direct==="number")return direct;const display=payload.displayDate;if(typeof display==="string"||typeof display==="number")return display;if(isObject(display)&&display.year!==undefined&&display.month!==undefined&&display.date!==undefined)return `${display.year}-${display.month}-${display.date}`;return undefined}
async function digest(raw:unknown){const bytes=new TextEncoder().encode(JSON.stringify(raw));return [...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))].map(x=>x.toString(16).padStart(2,"0")).join("")}

export function normalizeTicket(value:unknown):string{const ticket=thaiDigits(String(value??"").trim());if(!/^\d{6}$/.test(ticket))throw new Error("Ticket number must be exactly 6 digits");return ticket}

export async function normalizeFullGloResponse(raw:unknown,sourceUrl:string,requestedDate?:string):Promise<FullPrizeDraw>{
  const payload=officialPayload(raw);
  const reported=payloadDate(payload);
  const drawDate=reported?normalizeDrawDate(reported):requestedDate?normalizeDrawDate(requestedDate):(()=>{throw new Error("Response has no draw date")})();
  if(requestedDate&&drawDate!==normalizeDrawDate(requestedDate))throw new Error(`Requested ${requestedDate} but GLO reported ${drawDate}`);
  const firstPrize=one(deepFind(payload,"first"),6,"first");
  const nearFirst=exactList(deepFind(payload,"near1"),6,"near1");
  const front3=exactList(deepFind(payload,"last3f"),3,"last3f");
  const last3=exactList(deepFind(payload,"last3b"),3,"last3b");
  const last2=one(deepFind(payload,"last2"),2,"last2");
  const secondPrize=exactList(deepFind(payload,"second"),6,"second");
  const thirdPrize=exactList(deepFind(payload,"third"),6,"third");
  const fourthPrize=exactList(deepFind(payload,"fourth"),6,"fourth");
  const fifthPrize=exactList(deepFind(payload,"fifth"),6,"fifth",drawDate==="2019-08-01");
  const draw = {drawDate,firstPrize,nearFirst,front3,last3,last2,secondPrize,thirdPrize,fourthPrize,fifthPrize,source:"Government Lottery Office (GLO)",sourceUrl,sourceHash:await digest(raw),verifiedAt:new Date().toISOString()};
  return {...draw,completeness:prizeCompleteness(draw)};
}

// GLO L6 prize structure: https://api.glo.or.th/url/oLWb6KhXklY2
export function prizeCompleteness(draw: Omit<FullPrizeDraw, "completeness">): Completeness {
  // The GLO prize sheet prints 354809 twice as two fifth-prize slots.
  // https://myhora.com/lottery/files/load.aspx?id=25620801
  const repeatedFifthPrize = draw.drawDate==="2019-08-01" && draw.fifthPrize.filter(number=>number==="354809").length===2;
  const counts = [
    [draw.nearFirst, 2, 6], [draw.front3, 2, 3], [draw.last3, 2, 3],
    [draw.secondPrize, 5, 6], [draw.thirdPrize, 10, 6],
    [draw.fourthPrize, 50, 6], [draw.fifthPrize, 100, 6, repeatedFifthPrize ? 99 : 100],
  ] as const;
  return /^\d{6}$/.test(draw.firstPrize) && /^\d{2}$/.test(draw.last2) &&
    counts.every(([numbers, expected, digits, distinct=expected]) => numbers.length === expected && new Set(numbers).size === distinct &&
      numbers.every(number => number.length === digits && /^\d+$/.test(number)))
    ? "FULL_PRIZE_SET_VERIFIED" : "SUMMARY_VERIFIED";
}

const hierarchy:PrizeCategory[]=["FIRST_PRIZE","NEAR_FIRST_PRIZE","SECOND_PRIZE","THIRD_PRIZE","FOURTH_PRIZE","FIFTH_PRIZE","FRONT_3","LAST_3","LAST_2"];
export function isOfficialDraw(draw: Pick<FullPrizeDraw, "source">) {
  return draw.source === "Government Lottery Office (GLO)" || draw.source === "GLO";
}

export function checkTicket(ticketValue:unknown,draw:FullPrizeDraw):TicketCheckResult{
  const ticket=normalizeTicket(ticketValue),matches:TicketMatch[]=[];
  const add=(category:PrizeCategory,matchedNumber:string)=>matches.push({category,matchedNumber,verificationSource:draw.source});
  if(ticket===draw.firstPrize)add("FIRST_PRIZE",draw.firstPrize);
  for(const n of draw.nearFirst)if(ticket===n)add("NEAR_FIRST_PRIZE",n);
  for(const n of draw.secondPrize)if(ticket===n)add("SECOND_PRIZE",n);
  for(const n of draw.thirdPrize)if(ticket===n)add("THIRD_PRIZE",n);
  for(const n of draw.fourthPrize)if(ticket===n)add("FOURTH_PRIZE",n);
  if(draw.fifthPrize.includes(ticket))add("FIFTH_PRIZE",ticket);
  for(const n of draw.front3)if(ticket.slice(0,3)===n)add("FRONT_3",n);
  for(const n of draw.last3)if(ticket.slice(-3)===n)add("LAST_3",n);
  if(ticket.slice(-2)===draw.last2)add("LAST_2",draw.last2);
  matches.sort((a,b)=>hierarchy.indexOf(a.category)-hierarchy.indexOf(b.category));
  const completeness = prizeCompleteness(draw);
  const officialSource = isOfficialDraw(draw);
  const isWinner = officialSource && matches.length > 0 ? true : officialSource && completeness === "FULL_PRIZE_SET_VERIFIED" ? false : null;
  return{ticket,drawDate:draw.drawDate,isWinner,matchedPrizes:matches,highestPrizeCategory:matches[0]?.category??null,officialSource:draw.source,verificationStatus:officialSource?completeness:"UNVERIFIED",isOfficial:officialSource,sourceHash:draw.sourceHash};
}

async function post(url:string,body?:unknown){const response=await fetch(url,{method:"POST",headers:{"content-type":"application/json","accept":"application/json","user-agent":"ThaiLottoInsight/3.2 (+full-ticket-checker)"},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(15000)});const text=await response.text();if(!response.ok)throw new Error(`GLO HTTP ${response.status}`);try{return JSON.parse(text)}catch{throw new Error("GLO returned non-JSON data")}}

export async function fetchOfficialFullDraw(date?:string):Promise<FullPrizeDraw>{
  if(date){
    const normalized=normalizeDrawDate(date),[year,month,day]=normalized.split("-");
    const raw=await post(GLO_DATE_API,{date:day,month,year});
    return normalizeFullGloResponse(raw,GLO_DATE_API,normalized);
  }
  const raw=await post(GLO_LATEST_API);
  return normalizeFullGloResponse(raw,GLO_LATEST_API);
}

export class VerifiedDrawUnavailableError extends Error {
  readonly code = "VERIFIED_DRAW_UNAVAILABLE";
  constructor(date?: string) {
    super(date ? "This draw is not in the verified result archive yet." : "No verified result has been stored yet.");
    this.name = "VerifiedDrawUnavailableError";
  }
}

/** Prefer a matching full snapshot; safely fall back to the verified summary. */
export function selectStoredDraw(snapshot: FullPrizeDraw | null, summary: FullPrizeDraw | null): FullPrizeDraw | null {
  if (!snapshot) return summary;
  if (!summary) return snapshot;
  if (snapshot.drawDate > summary.drawDate) return snapshot;
  if (snapshot.drawDate < summary.drawDate) return summary;
  if (!isOfficialDraw(snapshot) && isOfficialDraw(summary)) return summary;
  const sameNumbers = (a: string[], b: string[]) => {
    const sorted = b.toSorted();
    return a.length === sorted.length && a.toSorted().every((number, index) => number === sorted[index]);
  };
  const matchesSummary = snapshot.firstPrize === summary.firstPrize && snapshot.last2 === summary.last2 &&
    sameNumbers(snapshot.front3, summary.front3) && sameNumbers(snapshot.last3, summary.last3);
  return matchesSummary ? snapshot : summary;
}

/** Public reads are database-only. Official network access belongs to sync. */
export async function getStoredFullDraw(date?: string): Promise<FullPrizeDraw> {
  const store = await import("./full-prize-store");
  const normalized = date ? normalizeDrawDate(date) : undefined;
  const summary = await store.getStoredDrawSummary(normalized);
  let snapshot: FullPrizeDraw | null = null;
  try {
    snapshot = normalized
      ? await store.getPersistedFullDraw(normalized)
      : await store.getLatestPersistedFullDraw();
  } catch (error) {
    // A broken/missing extended-prize snapshot must not block safe summary checks.
    console.error("[ticket-checker] Full-prize snapshot read failed; using verified summary when available.", {
      drawDate: normalized ?? summary?.drawDate ?? null,
      error: error instanceof Error ? error.message : String(error),
    });
  }
  const draw = selectStoredDraw(snapshot, summary);
  if (!draw) throw new VerifiedDrawUnavailableError(normalized);
  return draw;
}

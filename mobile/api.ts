export type Draw = {
  drawDate: string;
  firstPrize: string;
  front31: string;
  front32: string;
  last31: string;
  last32: string;
  last2: string;
};
export type Results = {
  status: 'ready' | 'stale_data' | 'sync_pending';
  results: Draw[];
  liveDraw?: {
    drawDate: string; firstPrize: string; front3: string[]; last3: string[];
    last2: string; source: string;
  } | null;
};
export type TicketResult = {
  verificationStatus?: string;
  isOfficial?: boolean;
  officialSource?: string;
  drawDate: string;
  isWinner: boolean | null;
  matchedPrizes: { category: string; matchedNumber: string }[];
};

const origin = process.env.EXPO_PUBLIC_API_ORIGIN?.replace(/\/+$/, '');

export function analysisUrl() {
  return origin ? `${origin}/2-digit` : null;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!origin || !/^https:\/\/[^/]+$/.test(origin)) {
    throw new Error('The HTTPS results server has not been configured.');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(origin + path, { ...init, signal: controller.signal });
    if (!response.ok) {
      if (response.status === 404) throw new Error('Verified prize data is not available for this draw.');
      if (response.status === 429) throw new Error('Too many checks. Try again shortly.');
      throw new Error('Results are temporarily unavailable.');
    }
    return await response.json() as T;
  } finally {
    clearTimeout(timeout);
  }
}

export const loadResults = () => request<Results>('/api/results');
export async function checkTicket(ticket: string, date?: string) {
  const payload = await request<{ result: TicketResult }>('/api/check', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ticket, ...(date ? { date } : {}) }),
  });
  const result = payload.result;
  return normalizeTicketResult(result);
}

function normalizeTicketResult(result: TicketResult): TicketResult {
  if (result.isOfficial === false || result.officialSource?.startsWith("Sanook") ||
      (result.isWinner === false && result.verificationStatus !== "FULL_PRIZE_SET_VERIFIED")) {
    return {...result, isWinner: null};
  }
  return result;
}

export async function checkSavedTickets(tickets:{id:string;ticket:string;date?:string}[]){const results:{id:string;status:string;result?:TicketResult}[]=[];let failedBatches=0;for(let i=0;i<tickets.length;i+=50){try{const payload=await request<{results:{id:string;status:string;result?:TicketResult}[]}>('/api/check/batch',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tickets:tickets.slice(i,i+50)})});results.push(...payload.results.map(item=>item.result?{...item,result:normalizeTicketResult(item.result)}:item))}catch{failedBatches++}}if(tickets.length&&results.length===0)throw new Error('All ticket-check batches failed.');return{results,failedBatches}}

export async function registerPushDevice(token:string,deviceId:string){
  return request<{ok:boolean}>('/api/push/register',{
    method:'POST',
    headers:{'content-type':'application/json'},
    body:JSON.stringify({token,platform:'android',deviceId}),
  });
}


export function loadMobileAds(){
  return request<{ads:{enabled:number;test_mode:number;app_id?:string;banner_unit_id?:string}}>('/api/mobile/config');
}

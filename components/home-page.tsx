"use client";
import Link from "next/link";
import {FormEvent,useCallback,useState} from "react";
import {ArrowRight,ChevronDown,ShieldCheck,Ticket} from "lucide-react";
import {beginWinnerSound} from "../lib/winner-sound";
import {PublicHeader,PublicFooter} from "./public-shell";
import {AdSlot} from "./ad-slot";
import {prizeAmount} from "../lib/prize-amount";
import type {PrizeCategory} from "../lib/full-ticket-checker";
import {HomeTicketScanner} from "./home-ticket-scanner";
import {phase6dCopy as sharedCopy} from "../lib/phase6d-copy";
import {useLanguage} from "./language-provider";
import type {readPublicHome} from "../lib/public-draws";

// Preserve the prediction payload contract; homepage results UI does not render predictions. data.lockedPrediction?.picks remains separate.
type Data = Awaited<ReturnType<typeof readPublicHome>> | {status:"source_error";latest?:never;latestFullDraw?:never;drawCount?:never;lockedPrediction?:never;dataMeta?:never};

const phase6dCopy={
  en:{morePrizes:"Other prize categories",found:"Matching number found",title:"Thai lottery results",drawTitle:"Latest draw",full:"FULL PRIZE RESULTS",fullVerified:"Verified by GLO",partial:"Partial results",first:"First prize",near:"Near first prize",second:"Second prize",third:"Third prize",fourth:"Fourth prize",fifth:"Fifth prize",front:"Front 3 digits",last3:"Last 3 digits",last2:"Last 2 digits",unavailable:"Waiting for result",details:"Full draw details",missing:"Full prize list is not available yet",missingInfo:"We will not invent missing numbers. Open the results archive for verified data.",archive:"Open results archive",checkTitle:"Check your ticket",ticket:"Ticket number",check:"Check ticket",checking:"Checking…",scan:"Scan QR / barcode / ticket photo",win:"WINNING TICKET",lose:"NO PRIZE MATCH",incomplete:"INCOMPLETE PRIZE DATA",fullData:"Full prize set verified",summary:"Summary data only",invalid:"Enter exactly 6 digits.",failed:"Could not check right now. Please try again.",unknown:"Unable to check this ticket."},
  my:{morePrizes:"အခြားဆုများ",found:"နံပါတ်ကိုက်ညီမှုတွေ့ရှိ",title:"ထိုင်းထီရလဒ်များ",drawTitle:"နောက်ဆုံးထီရလဒ်",full:"ဆုစာရင်းအပြည့်အစုံ",fullVerified:"GLO အတည်ပြုပြီး",partial:"အချက်အလက်တစ်စိတ်တစ်ပိုင်း",first:"ပထမဆု",near:"ပထမဆုဘေးကပ်",second:"ဒုတိယဆု",third:"တတိယဆု",fourth:"စတုတ္ထဆု",fifth:"ပဉ္စမဆု",front:"ရှေ့ ၃ လုံး",last3:"နောက် ၃ လုံး",last2:"နောက်ဆုံး ၂ လုံး",unavailable:"ရလဒ်မရသေးပါ",details:"ရလဒ်အသေးစိတ်",missing:"ဆုစာရင်းအပြည့်အစုံ မရရှိသေးပါ",missingInfo:"မရှိသေးသော နံပါတ်များကို ခန့်မှန်းမပြပါ။ အတည်ပြုထားသော ရလဒ်မှတ်တမ်းကို ကြည့်ပါ။",archive:"ရလဒ်မှတ်တမ်းကြည့်ရန်",checkTitle:"သင့်ထီလက်မှတ်ကို တိုက်ပါ",ticket:"ထီနံပါတ်",check:"ထီတိုက်မယ်",checking:"စစ်ဆေးနေသည်…",scan:"QR / Barcode / လက်မှတ်ပုံ Scan",win:"ဆုရလက်မှတ်",lose:"ဆုမပေါက်ပါ",incomplete:"ဆုဒေတာ မပြည့်စုံသေးပါ",fullData:"ဆုစာရင်းအပြည့်အစုံ အတည်ပြုပြီး",summary:"အကျဉ်းချုပ်ဒေတာသာ ရှိသည်",invalid:"ဂဏန်း ၆ လုံး အတိအကျ ထည့်ပါ။",failed:"ယခုအချိန်တွင် စစ်ဆေးမရပါ။ ထပ်မံကြိုးစားပါ။",unknown:"ထီလက်မှတ်ကို စစ်ဆေးမရပါ။"},
  th:{morePrizes:"รางวัลอื่น ๆ",found:"พบหมายเลขตรงกัน",title:"ผลสลากกินแบ่งรัฐบาล",drawTitle:"ผลรางวัลงวดล่าสุด",full:"ผลรางวัลทั้งหมด",fullVerified:"ยืนยันครบถ้วน",partial:"ข้อมูลบางส่วน",first:"รางวัลที่ 1",near:"เลขข้างเคียงรางวัลที่ 1",second:"รางวัลที่ 2",third:"รางวัลที่ 3",fourth:"รางวัลที่ 4",fifth:"รางวัลที่ 5",front:"เลขหน้า 3 ตัว",last3:"เลขท้าย 3 ตัว",last2:"เลขท้าย 2 ตัว",unavailable:"ยังไม่มีผล",details:"รายละเอียดผลรางวัล",missing:"ยังไม่มีข้อมูลรางวัลครบชุด",missingInfo:"เราจะไม่คาดเดาเลขที่ขาดหาย กรุณาดูคลังผลรางวัลที่ตรวจสอบแล้ว",archive:"เปิดคลังผลรางวัล",checkTitle:"ตรวจสลากของคุณ",ticket:"หมายเลขสลาก",check:"ตรวจสลาก",checking:"กำลังตรวจ…",scan:"สแกน QR / บาร์โค้ด / รูปสลาก",win:"ถูกรางวัล",lose:"ไม่ถูกรางวัล",incomplete:"ข้อมูลรางวัลไม่ครบ",fullData:"ยืนยันข้อมูลรางวัลครบชุดแล้ว",summary:"มีเฉพาะข้อมูลสรุป",invalid:"กรุณากรอกตัวเลขให้ครบ 6 หลัก",failed:"ไม่สามารถตรวจได้ในขณะนี้ กรุณาลองอีกครั้ง",unknown:"ไม่สามารถตรวจสลากนี้ได้"}
};

export default function Home({data,initialDate,initialTicket}:{data:Data;initialDate:string;initialTicket:string}){
 const {language}=useLanguage();const t=phase6dCopy[language];
 const full=data.latestFullDraw;
 const official = full?.source === "Government Lottery Office (GLO)" || full?.source === "GLO";
 return <main id="main-content" className="premium-home home-results-app" tabIndex={-1}>
  <PublicHeader/>
  <section className="home-instant" aria-labelledby="instant-results-title">
   <header className="home-instant-head">
    <h1 id="instant-results-title">{t.title}</h1>
   </header>
   <div className="home-workspace">
   <div className="home-ticket-first" id="ticket-checker"><QuickTicketCheck key={`${initialDate}:${initialTicket}`} initialDate={initialDate} initialTicket={initialTicket} latestDate={full?.drawDate??data.latest?.drawDate??""} t={t}/></div>
   <div className="home-instant-grid">
    <section className="home-full-prizes" aria-label={t.full}>
     {full?<><header>
      <h2>{t.drawTitle}</h2>
      <div className="home-draw-meta">
       <time dateTime={full.drawDate}>{full.drawDate}</time>
       {official&&<span className="home-completeness"><ShieldCheck size={16} aria-hidden="true"/>{full.completeness==="FULL_PRIZE_SET_VERIFIED"?t.fullVerified:t.partial}</span>}
      </div>
     </header>
      <div className="home-jackpot">
       <div><small>{t.first}</small><span className="home-jackpot-amount">6,000,000 THB</span></div>
       <strong>{full.firstPrize||"—"}</strong>
      </div>
      <div className="home-prize-grid home-main-prizes">
       <PrizeGroup title={t.front} values={full.front3} unavailable={t.unavailable} amount="4,000 THB"/>
       <PrizeGroup title={t.last3} values={full.last3} unavailable={t.unavailable} amount="4,000 THB"/>
       <PrizeGroup title={t.last2} values={full.last2?[full.last2]:[]} unavailable={t.unavailable} amount="2,000 THB"/>
      </div>
      <details className="home-more-prizes">
       <summary>{t.morePrizes}<ChevronDown size={17} aria-hidden="true"/></summary>
       <div className="home-prize-tiers">
        <PrizeGroup collapsible title={t.near} values={full.nearFirst} unavailable={t.unavailable} amount="100,000 THB"/>
        <PrizeGroup collapsible title={t.second} values={full.secondPrize} unavailable={t.unavailable} amount="200,000 THB"/>
        <PrizeGroup collapsible title={t.third} values={full.thirdPrize} unavailable={t.unavailable} amount="80,000 THB"/>
        <PrizeGroup collapsible title={t.fourth} values={full.fourthPrize} unavailable={t.unavailable} amount="40,000 THB"/>
        <PrizeGroup collapsible title={t.fifth} values={full.fifthPrize} unavailable={t.unavailable} amount="20,000 THB"/>
       </div>
      </details>
      <footer><span>{full.source.split(" (preliminary)")[0]}</span><Link href={`/results/${full.drawDate}`}>{t.details}<ArrowRight size={15}/></Link></footer>
     </>:<div className="home-full-empty"><ShieldCheck size={22}/><b>{t.missing}</b><p>{t.missingInfo}</p><Link href="/results">{t.archive}<ArrowRight size={15}/></Link></div>}
    </section>
   </div>
   </div>
   <AdSlot placement="home_inline"/>
  </section>
  <PublicFooter/>
 </main>
}

function PrizeGroup({title,values,unavailable,amount,collapsible=false}:{
 title:string;
 values:string[];
 unavailable:string;
 amount:string;
 collapsible?:boolean;
}){
 const numbers = <div className="home-prize-numbers">
  {values.length?values.map((number,index)=><b key={index}>{number}</b>):<span className="home-prize-unavailable">{unavailable}</span>}
 </div>;
 if(collapsible){
  return <details className="home-prize-tier" name="home-other-prize-tier">
   <summary>
    <span>{title}</span>
    <span className="home-prize-tier-amount">{amount}</span>
    <ChevronDown size={15} aria-hidden="true"/>
   </summary>
   {numbers}
  </details>;
 }
 return <section className="home-prize-group">
  <header>
   <h3>{title}</h3>
   <span className="home-prize-amount">{amount}</span>
  </header>
  {numbers}
 </section>;
}
function QuickTicketCheck({latestDate,initialDate,initialTicket,t}:{latestDate:string;initialDate:string;initialTicket:string;t:typeof phase6dCopy.en}){
 const {language}=useLanguage();
 const pc=sharedCopy[language];
 const dates={
  en:{choose:"Draw date",latest:"Leave blank to check the latest draw"},
  th:{choose:"วันที่ออกรางวัล",latest:"เว้นว่างเพื่อตรวจงวดล่าสุด"},
  my:{choose:"ထီထွက်ရက်",latest:"မရွေးထားရင် နောက်ဆုံးထွက်ရလဒ်နဲ့ တိုက်ပေးပါမယ်။"},
 }[language];
 const [date,setDate]=useState(initialDate);
 const [ticket,setTicket]=useState(initialTicket),[busy,setBusy]=useState(false),[result,setResult]=useState<{status:string;message?:string;result?:{ticket:string;drawDate:string;isWinner:boolean|null;matchedPrizes:{category:PrizeCategory;matchedNumber:string}[];verificationStatus:string;isOfficial:boolean}}|null>(null);
 const onTicket=useCallback((value:string)=>{setTicket(value);setResult(null)},[]);
 const categoryNames: Record<PrizeCategory,string> = {
  FIRST_PRIZE:t.first,NEAR_FIRST_PRIZE:t.near,SECOND_PRIZE:t.second,THIRD_PRIZE:t.third,
  FOURTH_PRIZE:t.fourth,FIFTH_PRIZE:t.fifth,FRONT_3:t.front,LAST_3:t.last3,LAST_2:t.last2,
 };
 const normalized=ticket.replace(/[๐-๙]/g,d=>String("๐๑๒๓๔๕๖๗๘๙".indexOf(d))).replace(/[၀-၉]/g,d=>String("၀၁၂၃၄၅၆၇၈၉".indexOf(d)));
 async function check(e:FormEvent){e.preventDefault();if(!/^\d{6}$/.test(normalized)){setResult({status:"error",message:t.invalid});return}const playWinner=beginWinnerSound();setBusy(true);setResult(null);try{const response=await fetch("/api/check",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({ticket:normalized,date:date||latestDate||undefined})});const payload=await response.json();setResult(payload);if(payload?.status==="ok"&&payload.result?.isWinner===true)playWinner(payload.result.highestPrizeCategory==="FIRST_PRIZE")}catch{setResult({status:"error",message:pc.networkError})}finally{setBusy(false)}}
 return <aside className="home-quick-check" aria-labelledby="home-quick-check-title">
 <h2 id="home-quick-check-title"><Ticket size={20} aria-hidden="true"/>{t.checkTitle}</h2>
 <form onSubmit={check}>
  <label className="sr-only" htmlFor="home-ticket">{t.ticket}</label>
  <input id="home-ticket" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="000000" value={ticket} disabled={busy} onChange={e=>onTicket(e.target.value.replace(/[^0-9๐-๙၀-၉]/g,""))}/>
  <button disabled={busy||normalized.length!==6}>{busy?t.checking:t.check}<ArrowRight size={16} aria-hidden="true"/></button>
 </form>
 <div className="home-checker-tools">
 <details className="home-checker-date" open={initialDate?true:undefined}>
  <summary>{dates.choose}{date&&` · ${date}`}</summary>
  <label className="sr-only" htmlFor="home-ticket-date">{dates.choose}</label>
  <input id="home-ticket-date" type="date" value={date} disabled={busy} onChange={e=>{setDate(e.target.value);setResult(null)}}/>
  <small>{dates.latest}</small>
 </details>
 <HomeTicketScanner onTicket={onTicket} disabled={busy}/>
 </div>
 {result&&<div className={result.status==="ok"?"home-quick-result":"home-quick-error"} role="status">{result.status==="ok"&&result.result?<><b>{result.result.isWinner===true?t.win:result.result.isWinner===false?t.lose:result.result.matchedPrizes.length?t.found:t.incomplete}</b><small>{result.result.drawDate}{result.result.isOfficial&&` · ${result.result.verificationStatus==="FULL_PRIZE_SET_VERIFIED"?t.fullData:t.summary}`}</small>{result.result.matchedPrizes.map((m,i)=><span key={m.category+i}>{categoryNames[m.category]} · {m.matchedNumber} · {prizeAmount(m.category)}</span>)}</>:<span>{result.message??t.unknown}</span>}</div>}</aside>
}

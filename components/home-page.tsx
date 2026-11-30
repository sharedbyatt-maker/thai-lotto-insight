"use client";

import Link from "next/link";
import {type ComponentType,type ReactNode,type FormEvent,useState} from "react";
import {ArrowRight,BarChart3,BrainCircuit,CheckCircle2,Clock3,Newspaper,ShieldCheck,Sparkles,TicketCheck} from "lucide-react";
import {PublicHeader,PublicFooter} from "./public-shell";
import {useLanguage} from "./language-provider";
import {formatCopy,phase6dCopy} from "../lib/phase6d-copy";
import type {readPublicHome} from "../lib/public-draws";

type Data = Awaited<ReturnType<typeof readPublicHome>> | {status: "source_error"; latest?: never; recentDraws?: never; latestFullDraw?: never; recentFullDraws?: never; drawCount?: never; lockedPrediction?: never; dataMeta?: never};

export default function Home({data}: {data: Data}) {
  const {t, language} = useLanguage(), c = phase6dCopy[language];
  // Keep prediction data separate from the results-first official draw display; data.lockedPrediction?.picks remains available for the prediction module.
  const status=data.status==="ready"?t("ready"):data?.status==="stale_data"?t("stale"):data?.status==="source_error"?t("sourceError"):t("syncPending"),latest=data?.latest;
  return <main id="main-content" className="premium-home" tabIndex={-1}><PublicHeader/>
    <section className="home-instant" aria-labelledby="instant-results-title">
      <div className="home-instant-head"><div><span className="section-eyebrow">OFFICIAL GLO RESULTS</span><h1 id="instant-results-title">Results first. Check in seconds.</h1><p>All verified prize categories for the latest available draw, with ticket checking right here.</p></div><span className="home-verified-pill"><ShieldCheck size={15}/> Verified source</span></div>
      <div className="home-instant-grid">
        <section className="home-full-prizes" aria-label="Latest full prize results">
          {data.latestFullDraw ? <><header><div><small>FULL PRIZE RESULTS</small><h2>{data.latestFullDraw.drawDate}</h2></div><span className="home-completeness">{data.latestFullDraw.completeness==="FULL_PRIZE_SET_VERIFIED"?"FULLY VERIFIED":"PARTIAL DATA"}</span></header>
          <div className="home-jackpot"><small>FIRST PRIZE</small><strong>{data.latestFullDraw.firstPrize}</strong></div>
          <div className="home-prize-grid">
            <PrizeGroup title="Near first prize" values={data.latestFullDraw.nearFirst}/>
            <PrizeGroup title="Second prize · 5" values={data.latestFullDraw.secondPrize}/>
            <PrizeGroup title="Third prize · 10" values={data.latestFullDraw.thirdPrize}/>
            <PrizeGroup title="Fourth prize · 50" values={data.latestFullDraw.fourthPrize}/>
            <PrizeGroup title="Fifth prize · 100" values={data.latestFullDraw.fifthPrize}/>
            <PrizeGroup title="Front 3 digits" values={data.latestFullDraw.front3}/>
            <PrizeGroup title="Last 3 digits" values={data.latestFullDraw.last3}/>
            <PrizeGroup title="Last 2 digits" values={[data.latestFullDraw.last2]}/>
          </div><footer><span><ShieldCheck size={14}/> {data.latestFullDraw.source}</span><Link href={`/results/${data.latestFullDraw.drawDate}`}>Full draw details <ArrowRight size={15}/></Link></footer>
          </> : <div className="home-full-empty"><ShieldCheck size={22}/><b>Full prize list is not available yet</b><p>We will not invent missing prize numbers. Check the verified summary or open the archive.</p><Link href="/results">Open results archive <ArrowRight size={15}/></Link></div>}
        </section>
        <QuickTicketCheck latestDate={data.latestFullDraw?.drawDate ?? data.latest?.drawDate ?? ""}/>
      </div>
      <div className="home-recent-heading"><div><span className="section-eyebrow">RECENT DRAWS</span><h2>Previous verified results</h2></div><Link href="/results">All draw history <ArrowRight size={15}/></Link></div>
      <div className="home-recent-grid">{(data.status==="source_error"?[]:(data.recentDraws??[])).map((draw,index)=><article className="home-recent-card" key={draw.drawDate}><header><span>{index===0?"LATEST":"DRAW"}</span><time>{draw.drawDate}</time></header><b>{draw.firstPrize}</b><div><span>Front 3 <strong>{draw.front31} · {draw.front32}</strong></span><span>Last 3 <strong>{draw.last31} · {draw.last32}</strong></span><span>Last 2 <strong>{draw.last2}</strong></span></div><footer><Link href={`/results/${draw.drawDate}`}>View <ArrowRight size={13}/></Link><Link href={`/check?date=${draw.drawDate}`}>Check ticket <TicketCheck size={13}/></Link></footer></article>)}</div>
    </section>
    <section className="premium-home-hero"><div className="home-orb home-orb-a"/><div className="home-orb home-orb-b"/><div className="home-orb home-orb-c"/><div className="home-grid"/><div className="premium-home-inner">
      <div className="home-hero-copy"><span className="home-live-pill"><i/>{status}<b>{c.officialData}</b></span><h1>{c.heroTitle}<br/><em>{c.heroAccent}</em></h1><p>{c.heroIntro}</p><div className="home-hero-actions"><Link className="home-primary" href="/check"><TicketCheck size={18}/>{c.checkTicket}<ArrowRight size={16}/></Link><Link className="home-secondary" href="/2-digit"><BrainCircuit size={17}/>{c.twoDigit}</Link></div><div className="home-trust"><span><ShieldCheck size={15}/> {c.glo}</span><span><CheckCircle2 size={15}/> {c.zeros}</span><span><Sparkles size={15}/> {c.explainable}</span></div></div>
      <div className="latest-draw-stage"><div className="stage-label"><span>01</span> {c.latestDraw}</div><article className="latest-draw-glass">{latest?<><header><div><small>{c.verifiedDraw}</small><time>{latest.drawDate}</time></div><span><ShieldCheck size={14}/>{t("verified")}</span></header><div className="first-prize"><small>{t("firstPrize")}</small><strong>{latest.firstPrize}</strong></div><div className="draw-prize-row"><MiniPrize label={t("front3")} value={`${latest.front31} · ${latest.front32}`}/><MiniPrize label={t("last3")} value={`${latest.last31} · ${latest.last32}`}/><MiniPrize label={t("last2")} value={latest.last2} accent/></div><footer><span>GLO · {data.dataMeta?.dataCutoff??latest.drawDate}</span><Link href={`/results/${latest.drawDate}`}>{c.viewResult} <ArrowRight size={15}/></Link></footer></>:<div className="home-empty">{status}</div>}</article><div className="floating-proof"><ShieldCheck size={17}/><span><b>{c.verifiedFirst}</b><small>{c.analysisSeparate}</small></span></div></div>
    </div><div className="home-scroll-cue"><span>{c.explore}</span><i/></div></section>

    <section className="home-explore-head"><span>{c.toolsEyebrow}</span><h2>{c.toolsTitle}</h2><p>{c.toolsIntro}</p></section>

    <section className="home-command-grid home-core-tools" aria-label="Explore ThaiLotto Insight">
      <HomeCard href="/check" icon={TicketCheck} eyebrow={c.checkNow} title={c.checkTicket} text={c.checkBody} tone="emerald"><span className="ticket-digits">0 0 4 6 1 5</span></HomeCard>
      <HomeCard href="/results" icon={Newspaper} eyebrow={c.officialUpdates} title={c.news} text={latest?formatCopy(c.newsReady,{date:latest.drawDate}):c.newsWaiting}><span className="home-update-time"><Clock3 size={14}/> {c.officialUpdates}</span></HomeCard>
      <HomeCard href="/statistics" icon={BarChart3} eyebrow={t("verifiedCoverage")} title={c.statistics} text={`${data?.drawCount??"—"} ${c.statisticsBody}`}/>
    </section>
    <section className="home-secondary-tools" aria-label="Advanced tools">
      <Link href="/2-digit">{c.twoDigit} <ArrowRight size={15}/></Link>
      <Link href="/backtest">{c.method} · Backtesting <ArrowRight size={15}/></Link>
    </section>

    <section className="home-bottom-cta"><div><ShieldCheck size={26}/><span><small>{c.trust}</small><b>{c.trustLine}</b></span></div><Link href="/methodology">{c.method} <ArrowRight size={16}/></Link></section>
    <div className="home-sticky-cta"><span><b>{c.haveTicket}</b><small>{c.ticketHint}</small></span><Link href="/check"><TicketCheck size={17}/>{c.checkNow}</Link></div>
    <PublicFooter/>
  </main>
}

function PrizeGroup({title,values}:{title:string;values:string[]}){return <section className="home-prize-group"><small>{title}</small><div>{values.length?values.map((n,i)=><b key={title+"-"+i}>{n}</b>):<span className="home-prize-unavailable">Not available in verified data</span>}</div></section>}
function QuickTicketCheck({latestDate}:{latestDate:string}){const [ticket,setTicket]=useState(""),[busy,setBusy]=useState(false),[result,setResult]=useState<{status:string;message?:string;result?:{ticket:string;drawDate:string;isWinner:boolean|null;matchedPrizes:{category:string;matchedNumber:string}[];verificationStatus:string}}|null>(null);const normalized=ticket.replace(/[๐-๙]/g,d=>String("๐๑๒๓๔๕๖๗๘๙".indexOf(d))).replace(/[၀-၉]/g,d=>String("၀၁၂၃၄၅၆၇၈၉".indexOf(d)));async function check(e:FormEvent){e.preventDefault();if(!/^\d{6}$/.test(normalized)){setResult({status:"error",message:"Enter exactly 6 digits."});return}setBusy(true);setResult(null);try{const response=await fetch("/api/check",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({ticket:normalized,date:latestDate||undefined})});setResult(await response.json())}catch{setResult({status:"error",message:"Could not check right now. Please try again."})}finally{setBusy(false)}}return <aside className="home-quick-check"><span className="section-eyebrow">INSTANT TICKET CHECK</span><h2>Check your ticket</h2><p>Enter the 6-digit number. All available prize categories are checked together.</p><form onSubmit={check}><label htmlFor="home-ticket">Ticket number</label><input id="home-ticket" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="000000" value={ticket} onChange={e=>{setTicket(e.target.value.replace(/[^0-9๐-๙၀-၉]/g,"").slice(0,6));setResult(null)}}/><small>{normalized.length}/6 digits · Leading zeros are kept</small><button disabled={busy||normalized.length!==6}>{busy?"Checking…":"Check ticket now"} <ArrowRight size={16}/></button></form><Link className="home-scan-link" href="/check"><TicketCheck size={16}/> Scan QR / barcode / ticket photo</Link>{result&&<div className={result.status==="ok"?"home-quick-result":"home-quick-error"} role="status">{result.status==="ok"&&result.result?<><b>{result.result.isWinner===true?"WINNING TICKET":result.result.isWinner===false?"NO PRIZE MATCH":"INCOMPLETE PRIZE DATA"}</b><small>Draw {result.result.drawDate} · {result.result.verificationStatus==="FULL_PRIZE_SET_VERIFIED"?"Full prize set verified":"Summary only"}</small>{result.result.matchedPrizes.map((m,i)=><span key={m.category+i}>{m.category.replaceAll("_"," ")} · {m.matchedNumber}</span>)}</>:<span>{result.message??"Unable to check this ticket."}</span>}</div>}</aside>}
function HomeCard({href,icon:Icon,eyebrow,title,text,tone="light",children}:{href:string;icon:ComponentType<{size?:number}>;eyebrow:string;title:string;text:string;tone?:"light"|"emerald"|"midnight"|"gold";children?:ReactNode}){return <Link href={href} className={`home-glass-card ${tone}`}><header><span><Icon size={19}/></span><ArrowRight size={18}/></header><small>{eyebrow}</small><h2>{title}</h2><p>{text}</p>{children&&<div className="home-card-extra">{children}</div>}</Link>}
function MiniPrize({label,value,accent=false}:{label:string;value:string;accent?:boolean}){return <div className={accent?"accent":""}><small>{label}</small><b>{value}</b></div>}

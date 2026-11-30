"use client";

import Link from "next/link";
import {type ComponentType,type ReactNode} from "react";
import {ArrowRight,BarChart3,BrainCircuit,CheckCircle2,Clock3,Newspaper,ShieldCheck,Sparkles,TicketCheck} from "lucide-react";
import {PublicHeader,PublicFooter} from "./public-shell";
import {useLanguage} from "./language-provider";
import {formatCopy,phase6dCopy} from "../lib/phase6d-copy";
import type {readPublicHome} from "../lib/public-draws";

type Data = Awaited<ReturnType<typeof readPublicHome>> | {status: "source_error"; latest?: never; recentDraws?: never; drawCount?: never; lockedPrediction?: never; dataMeta?: never};

export default function Home({data}: {data: Data}) {
  const {t, language} = useLanguage(), c = phase6dCopy[language];
  // Keep prediction data separate from the results-first official draw display; data.lockedPrediction?.picks remains available for the prediction module.
  const status=data.status==="ready"?t("ready"):data?.status==="stale_data"?t("stale"):data?.status==="source_error"?t("sourceError"):t("syncPending"),latest=data?.latest;
  return <main id="main-content" className="premium-home" tabIndex={-1}><PublicHeader/>
    <section className="premium-home-hero"><div className="home-orb home-orb-a"/><div className="home-orb home-orb-b"/><div className="home-orb home-orb-c"/><div className="home-grid"/><div className="premium-home-inner">
      <div className="home-hero-copy"><span className="home-live-pill"><i/>{status}<b>{c.officialData}</b></span><h1>{c.heroTitle}<br/><em>{c.heroAccent}</em></h1><p>{c.heroIntro}</p><div className="home-hero-actions"><Link className="home-primary" href="/check"><TicketCheck size={18}/>{c.checkTicket}<ArrowRight size={16}/></Link><Link className="home-secondary" href="/2-digit"><BrainCircuit size={17}/>{c.twoDigit}</Link></div><div className="home-trust"><span><ShieldCheck size={15}/> {c.glo}</span><span><CheckCircle2 size={15}/> {c.zeros}</span><span><Sparkles size={15}/> {c.explainable}</span></div></div>
      <div className="latest-draw-stage"><div className="stage-label"><span>01</span> {c.latestDraw}</div><article className="latest-draw-glass">{latest?<><header><div><small>{c.verifiedDraw}</small><time>{latest.drawDate}</time></div><span><ShieldCheck size={14}/>{t("verified")}</span></header><div className="first-prize"><small>{t("firstPrize")}</small><strong>{latest.firstPrize}</strong></div><div className="draw-prize-row"><MiniPrize label={t("front3")} value={`${latest.front31} · ${latest.front32}`}/><MiniPrize label={t("last3")} value={`${latest.last31} · ${latest.last32}`}/><MiniPrize label={t("last2")} value={latest.last2} accent/></div><footer><span>GLO · {data.dataMeta?.dataCutoff??latest.drawDate}</span><Link href={`/results/${latest.drawDate}`}>{c.viewResult} <ArrowRight size={15}/></Link></footer></>:<div className="home-empty">{status}</div>}</article><div className="floating-proof"><ShieldCheck size={17}/><span><b>{c.verifiedFirst}</b><small>{c.analysisSeparate}</small></span></div></div>
    </div><div className="home-scroll-cue"><span>{c.explore}</span><i/></div></section>

    <section className="home-results-first mx-auto w-full max-w-6xl px-4 py-8 md:py-12" aria-labelledby="home-results-title"><div className="flex flex-wrap items-end justify-between gap-3"><div><span className="section-eyebrow">LATEST VERIFIED DRAWS</span><h2 id="home-results-title" className="mt-2 text-2xl font-black tracking-tight md:text-3xl">Latest lottery results</h2><p className="mt-2 text-sm text-[#68766e]">See the latest published draw numbers immediately, without opening another menu.</p></div><Link className="home-results-all" href="/results">All results <ArrowRight size={16}/></Link></div><div className="home-results-grid mt-5">{(data.status==="source_error"?[]:(data.recentDraws??(latest?[latest]:[]))).map((draw,index)=><article className={index===0?"home-result-card is-latest":"home-result-card"} key={draw.drawDate}><header><span>{index===0?"LATEST DRAW":"PREVIOUS DRAW"}</span><time dateTime={draw.drawDate}>{draw.drawDate}</time></header><div className="home-result-first"><small>First Prize</small><b>{draw.firstPrize}</b></div><div className="home-result-secondary"><span><small>Front 3</small><b>{draw.front31} · {draw.front32}</b></span><span><small>Last 3</small><b>{draw.last31} · {draw.last32}</b></span><span><small>Last 2</small><b>{draw.last2}</b></span></div><footer><span><ShieldCheck size={13}/> Verified draw</span><Link href={`/results/${draw.drawDate}`}>Full draw <ArrowRight size={14}/></Link><Link href={`/check?date=${draw.drawDate}`}>Check ticket <TicketCheck size={14}/></Link></footer></article>)}</div>{!data.recentDraws?.length&&<p className="mt-4 text-sm text-[#68766e]">{status}</p>}</section>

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

function HomeCard({href,icon:Icon,eyebrow,title,text,tone="light",children}:{href:string;icon:ComponentType<{size?:number}>;eyebrow:string;title:string;text:string;tone?:"light"|"emerald"|"midnight"|"gold";children?:ReactNode}){return <Link href={href} className={`home-glass-card ${tone}`}><header><span><Icon size={19}/></span><ArrowRight size={18}/></header><small>{eyebrow}</small><h2>{title}</h2><p>{text}</p>{children&&<div className="home-card-extra">{children}</div>}</Link>}
function MiniPrize({label,value,accent=false}:{label:string;value:string;accent?:boolean}){return <div className={accent?"accent":""}><small>{label}</small><b>{value}</b></div>}

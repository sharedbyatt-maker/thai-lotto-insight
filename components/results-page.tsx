"use client";
import {BadgeCheck, TicketCheck} from "lucide-react";
import {ticketCheckerHref} from "../lib/ticket-check-link";
import Link from"next/link";import{useMemo,useState}from"react";import{PublicPage,DataMeta}from"./public-shell";import{AdSlot}from"./ad-slot";import{useLanguage}from"./language-provider";import{p2}from"../lib/phase2-i18n";
import type {readPublicResults} from "../lib/public-draws";
type Data = Awaited<ReturnType<typeof readPublicResults>> | {status: "source_error"; results: readonly []; dataMeta?: never; liveDraw?: never};
export default function ResultsPage({data:d}:{data:Data}){const{language,t}=useLanguage(),[year,setYear]=useState("all"),[month,setMonth]=useState("all");const years=useMemo(()=>[...new Set<string>((d.results).map((x)=>x.drawDate.slice(0,4)))],[d]),rows=(d.results).filter((x)=>(year==="all"||x.drawDate.startsWith(year))&&(month==="all"||x.drawDate.slice(5,7)===month)),latest=rows[0];return <PublicPage><section className="results-archive mx-auto max-w-6xl px-4">
  <header className="archive-heading">
    <div>
      <h1>{p2(language,"archive")}</h1>
      <p><BadgeCheck size={15} aria-hidden="true"/>{p2(language,"verifiedOnly")}</p>
    </div>
    <Link className="archive-check-link" href={ticketCheckerHref()}>
      <TicketCheck size={17} aria-hidden="true"/>{t("navChecker")}
    </Link>
  </header>
  <AdSlot placement="results_inline"/>{d.liveDraw&&<article className="panel-premium mb-6">
  <time className="font-bold" dateTime={d.liveDraw.drawDate}>{d.liveDraw.drawDate}</time>
  <p className="mt-2 text-sm">{d.liveDraw.source.split(" ")[0]}</p>
  <div className="my-4 flex flex-wrap gap-4 font-bold">
    {d.liveDraw.firstPrize&&<span>{t("firstPrize")} {d.liveDraw.firstPrize}</span>}
    {d.liveDraw.front3.length>0&&<span>{t("front3")} {d.liveDraw.front3.join(" · ")}</span>}
    {d.liveDraw.last3.length>0&&<span>{t("last3")} {d.liveDraw.last3.join(" · ")}</span>}
    {d.liveDraw.last2&&<span>{t("last2")} {d.liveDraw.last2}</span>}
  </div>
  <Link href={`/results/${d.liveDraw.drawDate}`} className="badge">{p2(language,"viewDraw")}</Link>
  <Link href={ticketCheckerHref(d.liveDraw.drawDate)} className="ml-4 font-bold">{t("navChecker")}</Link>
</article>}<div className="panel-premium archive-overview"><div className="archive-filters flex flex-wrap gap-3"><label className="text-sm font-bold text-[#56645c]">{p2(language,"year")}<select className="ml-2 rounded-xl border border-[#d1dbd4] bg-white px-3 py-2.5" value={year} onChange={e=>setYear(e.target.value)}><option value="all">{p2(language,"all")}</option>{years.map(x=><option key={x}>{x}</option>)}</select></label><label className="text-sm font-bold text-[#56645c]">{p2(language,"month")}<select className="ml-2 rounded-xl border border-[#d1dbd4] bg-white px-3 py-2.5" value={month} onChange={e=>setMonth(e.target.value)}><option value="all">{p2(language,"all")}</option>{Array.from({length:12},(_,i)=>String(i+1).padStart(2,"0")).map(x=><option key={x}>{x}</option>)}</select></label></div>{latest&&<div className="mt-6 grid gap-4 rounded-2xl bg-[#123b2e] p-5 text-white md:grid-cols-[1fr_auto] md:items-center"><div><small className="font-black tracking-[.12em] text-[#aed0c0]">{p2(language,"latestInView")}</small><div className="mt-2 flex flex-wrap items-baseline gap-4"><time className="font-bold" dateTime={latest.drawDate}>{latest.drawDate}</time><span className="font-mono text-3xl font-black tracking-[.08em]">{latest.firstPrize}</span><span className="rounded-full bg-white/10 px-3 py-1 font-mono text-lg font-black">{t("last2")}: {latest.last2}</span></div></div><Link className="rounded-xl bg-white px-4 py-2.5 text-center font-black text-[#123b2e]" href={`/results/${latest.drawDate}`}>{p2(language,"viewDraw")} →</Link></div>}
  <details className="archive-source">
    <summary>{t("source")}</summary>
    <DataMeta data={d}/>
  </details>
</div>{rows.length?<div className="mt-6 space-y-3">{rows.map((x)=><article className="archive-row lg:grid-cols-[1.05fr_1fr_1fr_1.15fr_auto] lg:items-center" key={x.drawDate}><div><time className="text-base font-black" dateTime={x.drawDate}>{x.drawDate}</time><small className="mt-1 block font-bold text-[#159665]">✓ {p2(language,"verifiedOnly")}</small></div><span className="text-sm text-[#68766e]">{t("firstPrize")}<b className="mt-1 block font-mono text-xl text-[#17231e]">{x.firstPrize}</b></span><span className="text-sm text-[#68766e]">{t("front3")}<b className="mt-1 block font-mono text-[#17231e]">{x.front31} · {x.front32}</b></span><span className="text-sm text-[#68766e]">{t("last3")}<b className="mt-1 block font-mono text-[#17231e]">{x.last31} · {x.last32}</b><b className="mt-1 block font-mono text-xl text-[#0b6b46]">{t("last2")}: {x.last2}</b></span><div className="flex gap-2 lg:block"><Link className="badge text-center" href={`/results/${x.drawDate}`}>{p2(language,"viewDraw")}</Link><Link className="ml-2 text-sm font-black text-[#0b6b46] lg:ml-0 lg:mt-2 lg:block lg:text-center" href={ticketCheckerHref(x.drawDate)}>{t("navChecker")}</Link></div></article>)}</div>:<div className="empty mt-8">{d?.status==="source_error"?t("sourceError"):t("noData")}</div>}</section></PublicPage>}

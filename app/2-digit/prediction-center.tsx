"use client";
import Link from"next/link";
import type{readPredictionCenter}from"../../lib/public-analysis";
import{BadgeCheck,CalendarClock,LockKeyhole,ShieldAlert}from"lucide-react";
import{PublicPage,DataMeta}from"../../components/public-shell";
import{useLanguage}from"../../components/language-provider";
import type{TranslationKey}from"../../lib/i18n";
import{normalizeModelScore}from"../../lib/score-semantics";
import{phase6dCopy}from"../../lib/phase6d-copy";
const componentKeys:Record<string,TranslationKey>={digitBase:"digitBase",exactPair:"exactPair",recentPair:"recentPair",reverse:"reverseSignal",repeat:"repeatSignal",double:"doubleSignal",recentFrequency:"recentFrequency",longTermFrequency:"longTermFrequency",gap:"gap",pair:"pair",position:"position",momentum:"momentum"};
type Analysis = Awaited<ReturnType<typeof readPredictionCenter>>;

export default function PredictionCenter({data: d}: {data: Analysis | null}) {
  const {t, language} = useLanguage();
  const c = phase6dCopy[language];
  const usable = d?.status === "ready" || d?.status === "stale_data";
  const outlook = d?.digitFirst;
  const canonical = d?.lockedPrediction;
  const canonicalPicks = canonical?.picks ?? [];
  return <PublicPage><main className="mx-auto max-w-6xl px-4 py-8 md:px-5 md:py-12">
    {!d || (!usable && !canonical) ? <section className="panel"><h1>{t("twoDigitTitle")}</h1><p role="status">{!d ? t("sourceError") : d.status === "sync_pending" ? t("syncPending") : t("insufficientData")}</p></section> : <>
<section className="prediction-center-hero"><div><span className="section-eyebrow">{c.twoDigit}</span><h1>{t("twoDigitTitle")}</h1><p>{t("nextOutlook")}</p><div className="prediction-trust"><span><BadgeCheck size={15}/> {c.glo}</span><span><LockKeyhole size={15}/> {c.officialLocked}</span><span><ShieldAlert size={15}/> {t("disclaimer")}</span></div></div><div className="prediction-draw-card"><small>{t("nextDraw")}</small><strong>{d.nextDraw??"—"}</strong><span className={d.latestRun?.lockedAt?"locked":"pending"}>{d.latestRun?.lockedAt?<LockKeyhole size={14}/>:<CalendarClock size={14}/>} {d.latestRun?.lockedAt?t("locked"):t("syncPending")}</span><dl><div><dt>{t("dataCutoff")}</dt><dd>{d.dataMeta.dataCutoff??"—"}</dd></div><div><dt>{t("historicalSample")}</dt><dd>{d.drawCount}</dd></div></dl></div></section>
<nav className="prediction-section-nav" aria-label={c.twoDigit}><a href="#rankings">{c.rankings}</a>{canonicalPicks.length>0&&<a href="#why">{c.explainWhy}</a>}<a href="#evidence">{c.evidence}</a></nav>
<section className="evidence-disclosure" id="evidence"><ShieldAlert size={22}/><div><b>{c.evidenceStatus}</b><p>{c.evidenceBody}</p></div><Link href="/backtest">{c.openBacktest}</Link></section>
<section className="panel-premium mt-5" id="rankings"><div className="prediction-heading"><div><span className="section-eyebrow">{c.officialLocked}</span><h2>{t("top5")}</h2></div><span className="badge"><LockKeyhole size={13}/>{t("locked")}</span></div>{canonicalPicks.length?<div className="prediction-card-grid" id="why">{canonicalPicks.slice(0,5).map((x:any)=><PredictionCard c={c} key={x.number} x={x} maximum={canonicalPicks[0].score} t={t}/>)}</div>:<div className="empty mt-5">{t("noPicks")}</div>}<p className="prediction-lock-note">{t("predictionLockedText")}</p></section>
{outlook ? <>
<section className="prediction-digit-summaries mt-5 grid gap-5 md:grid-cols-2"><DigitPanel title={t("strongTens")} rows={outlook.tens.slice(0,3)} t={t}/><DigitPanel title={t("strongUnits")} rows={outlook.units.slice(0,3)} t={t}/></section>
<section className="panel mt-5"><h2 className="text-2xl font-black">{t("longAbsentDigits")}</h2><p className="mt-2 text-sm text-[#79501d]">{t("longAbsentNote")}</p><div className="mt-5 grid gap-5 md:grid-cols-2"><GapList title={t("tensDigits")} rows={outlook.tens} t={t}/><GapList title={t("unitsDigits")} rows={outlook.units} t={t}/></div></section>
</> : <p className="empty mt-5" role="status">{t("syncPending")}</p>}
<nav className="mt-5 flex flex-wrap gap-3"><Link className="pill" href="/statistics">{t("navStatistics")}</Link><Link className="pill" href="/backtest">{t("performance")}</Link><Link className="pill" href="/methodology">{t("navMethodology")}</Link></nav><DataMeta data={d}/></>}</main></PublicPage>}
function PredictionCard({x,maximum,t,c}:{x:any;maximum:number;t:any;c:typeof phase6dCopy.en}){const score=displayScore(x.score,maximum),parts=Object.entries(x.components).map(([key,value])=>({label:t(componentKeys[key]??"digitBase"),value:Number(value)})),partMax=Math.max(...parts.map(p=>p.value),.0001);return <article className="prediction-pick-card"><header><span>#{x.rank}</span><Link href={`/number/${x.number}`}>{x.number}</Link><strong>{score}<small>/100</small></strong></header><div className="prediction-score-track"><i style={{width:`${score}%`}}/></div><h3>{c.whyNumber}</h3><div className="prediction-reasons">{parts.map(part=><div key={part.label}><span>{part.label}</span><i><b style={{width:`${Math.max(4,part.value/partMax*100)}%`}}/></i><strong>{part.value.toFixed(3)}</strong></div>)}</div><Link className="prediction-detail-link" href={`/number/${x.number}`}>{c.openEvidence}</Link></article>}
function DigitPanel({title,rows,t}:{title:string;rows:any[];t:any}){const maximum=Math.max(...rows.map(x=>x.score));return <div className="panel"><h2 className="text-xl font-bold">{title}</h2><div className="mt-4 space-y-3">{rows.map(x=><div className="prediction-digit-row flex items-center justify-between gap-3 rounded-xl bg-[#f1f5f1] p-4" key={x.digit}><span><b className="font-mono text-3xl">{x.digit}</b><small className="ml-3 text-[#637169]">{t(x.strength)} · {t(x.classification)}</small><small className="mt-1 block text-[#637169]">{t("recentFrequency")}: {(x.frequency.windows[30].frequency*100).toFixed(1)}%</small></span><b className="whitespace-nowrap">{t("scoreOutOf",{score:displayScore(x.score,maximum)})}</b></div>)}</div></div>}
function GapList({title,rows,t}:{title:string;rows:any[];t:any}){const ordered=[...rows].sort((a,b)=>b.gap.gapPercentile-a.gap.gapPercentile).slice(0,5);return <div><h3 className="font-bold">{title}</h3><div className="mt-3 space-y-2">{ordered.map(x=><div className="rounded-xl bg-[#f1f5f1] p-3" key={x.digit}><b className="font-mono text-xl">{x.digit}</b><small className="ml-3 text-[#637169]">{t("currentGap")}: {x.gap.currentGap} · {t("medianGap")}: {x.gap.medianGap?.toFixed(1)??"—"} · {x.gap.gapPercentile.toFixed(1)}%</small></div>)}</div></div>}
function displayScore(value:number,maximum:number){return Number(normalizeModelScore(value,maximum).value.toFixed(1))}

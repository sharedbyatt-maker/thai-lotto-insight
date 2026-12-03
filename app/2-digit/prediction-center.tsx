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
  const isLocked = Boolean(d?.latestRun?.lockedAt);
  return <PublicPage><section className="prediction-page mx-auto max-w-6xl px-4 md:px-5">
    {!d || (!usable && !canonical) ? <section className="panel"><h1>{t("twoDigitTitle")}</h1><p role="status">{!d ? t("sourceError") : d.status === "sync_pending" ? t("syncPending") : t("insufficientData")}</p></section> : <>
<header className="prediction-center-hero prediction-overview">
  <div className="prediction-title">
    <h1>{t("twoDigitTitle")}</h1>
    <p><BadgeCheck size={15} aria-hidden="true"/>{c.glo}</p>
  </div>
  <div className="prediction-draw-card">
    <div className="prediction-draw-date">
      <small>{t("nextDraw")}</small>
      {d.nextDraw ? <time dateTime={d.nextDraw}>{d.nextDraw}</time> : <strong>—</strong>}
    </div>
    <span className={isLocked?"locked":"pending"}>
      {isLocked?<LockKeyhole size={14} aria-hidden="true"/>:<CalendarClock size={14} aria-hidden="true"/>}
      {isLocked?t("locked"):t("syncPending")}
    </span>
    <dl>
      <div><dt>{t("dataCutoff")}</dt><dd>{d.dataMeta.dataCutoff??"—"}</dd></div>
      <div><dt>{t("historicalSample")}</dt><dd>{d.drawCount}</dd></div>
    </dl>
  </div>
</header>
<nav className="prediction-section-nav" aria-label={c.twoDigit}><a href="#rankings">{c.rankings}</a>{canonicalPicks.length>0&&<a href="#why">{c.explainWhy}</a>}<a href="#evidence">{c.evidence}</a></nav>
<section className="panel-premium prediction-rankings" id="rankings"><div className="prediction-heading"><h2>{t("top5")}</h2><span className="badge"><LockKeyhole size={13}/>{t("locked")}</span></div><p className="prediction-ranking-note">{c.rankingNote}</p>{canonicalPicks.length?<div className="prediction-card-grid">{canonicalPicks.slice(0,5).map((x:any,index:number)=><PredictionCard reasonId={index===0?"why":undefined} c={c} key={x.number} x={x} maximum={canonicalPicks[0].score} t={t}/>)}</div>:<div className="empty mt-5">{t("noPicks")}</div>}<p className="prediction-lock-note">{t("predictionLockedText")}</p></section>
<section className="evidence-disclosure" id="evidence">
  <ShieldAlert size={22} aria-hidden="true"/>
  <div>
    <b>{c.evidenceStatus}</b>
    <p>{t("disclaimer")}</p>
    <p>{c.evidenceBody}</p>
  </div>
  <Link href="/backtest">{c.openBacktest}</Link>
</section>
{outlook ? <>
<section className="prediction-digit-summaries mt-5 grid gap-5 md:grid-cols-2"><DigitPanel title={t("strongTens")} rows={outlook.tens.slice(0,3)} t={t}/><DigitPanel title={t("strongUnits")} rows={outlook.units.slice(0,3)} t={t}/></section>
<section className="panel mt-5"><h2 className="text-2xl font-black">{t("longAbsentDigits")}</h2><p className="mt-2 text-sm text-[#79501d]">{t("longAbsentNote")}</p><div className="mt-5 grid gap-5 md:grid-cols-2"><GapList title={t("tensDigits")} rows={outlook.tens} t={t}/><GapList title={t("unitsDigits")} rows={outlook.units} t={t}/></div></section>
</> : <p className="empty mt-5" role="status">{t("syncPending")}</p>}
<nav className="mt-5 flex flex-wrap gap-3"><Link className="pill" href="/statistics">{t("navStatistics")}</Link><Link className="pill" href="/backtest">{t("performance")}</Link><Link className="pill" href="/methodology">{t("navMethodology")}</Link></nav><DataMeta data={d}/></>}</section></PublicPage>}
function PredictionCard({x,maximum,t,c,reasonId}:{x:any;maximum:number;t:any;c:typeof phase6dCopy.en;reasonId?:string}){const score=displayScore(x.score,maximum),parts=Object.entries(x.components).map(([key,value])=>({label:t(componentKeys[key]??"digitBase"),value:Number(value)})),partMax=Math.max(...parts.map(p=>p.value),.0001);return <article className="prediction-pick-card"><header><span>#{x.rank}</span><Link href={`/number/${x.number}`}>{x.number}</Link><strong>{score}<small>/100</small></strong></header><div className="prediction-score-track"><i style={{width:`${score}%`}}/></div><details className="prediction-explanation"><summary id={reasonId}>{c.whyNumber}</summary><div className="prediction-reasons">{parts.map(part=><div key={part.label}><span>{part.label}</span><i><b style={{width:`${Math.max(4,part.value/partMax*100)}%`}}/></i><strong>{part.value.toFixed(3)}</strong></div>)}</div><Link className="prediction-detail-link" href={`/number/${x.number}`}>{c.openEvidence}</Link></details></article>}
function DigitPanel({title,rows,t}:{title:string;rows:any[];t:any}){const maximum=Math.max(...rows.map(x=>x.score));return <div className="panel"><h2 className="text-xl font-bold">{title}</h2><div className="mt-4 space-y-3">{rows.map(x=><div className="prediction-digit-row flex items-center justify-between gap-3 rounded-xl bg-[#f1f5f1] p-4" key={x.digit}><span><b className="font-mono text-3xl">{x.digit}</b><small className="ml-3 text-[#637169]">{t(x.strength)} · {t(x.classification)}</small><small className="mt-1 block text-[#637169]">{t("recentFrequency")}: {(x.frequency.windows[30].frequency*100).toFixed(1)}%</small></span><b className="whitespace-nowrap">{t("scoreOutOf",{score:displayScore(x.score,maximum)})}</b></div>)}</div></div>}
function GapList({title,rows,t}:{title:string;rows:any[];t:any}){const ordered=[...rows].sort((a,b)=>b.gap.gapPercentile-a.gap.gapPercentile).slice(0,5);return <div><h3 className="font-bold">{title}</h3><div className="mt-3 space-y-2">{ordered.map(x=><div className="rounded-xl bg-[#f1f5f1] p-3" key={x.digit}><b className="font-mono text-xl">{x.digit}</b><small className="ml-3 text-[#637169]">{t("currentGap")}: {x.gap.currentGap} · {t("medianGap")}: {x.gap.medianGap?.toFixed(1)??"—"} · {x.gap.gapPercentile.toFixed(1)}%</small></div>)}</div></div>}
function displayScore(value:number,maximum:number){return Number(normalizeModelScore(value,maximum).value.toFixed(1))}

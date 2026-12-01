import {desc,eq,gt,sql} from "drizzle-orm";
import Link from "next/link";
import {Activity,ArrowDownToLine,ArrowUpRight,BellRing,ChartNoAxesCombined,CheckCircle2,Database,History,LayoutDashboard,LogOut,MonitorSmartphone,Settings2,ShieldCheck,Smartphone,TriangleAlert} from "lucide-react";
import {getDb} from "../../db";
import {dataAuditRuns,importQueue,lotteryDraws,providerHealthEvents,rejectedDraws,sourceVerifications,syncRuns} from "../../db/schema";
import {DATA_LICENSE_STATUS,MINIMUM_ANALYSIS_DRAWS} from "../../lib/importer";
import {getFullPrizeBackfillStatus} from "../../lib/full-prize-store";
import {requireAdminPage} from "../../lib/admin-page-auth";

export const dynamic="force-dynamic";

const navItems=[
 {label:"Dashboard overview",href:"#overview",icon:LayoutDashboard},
 {label:"Push notifications",href:"/admin/notifications",icon:BellRing},
 {label:"AdMob management",href:"/admin/ads/android",icon:Smartphone},
 {label:"Notification history",href:"/admin/notifications#history",icon:History},
 {label:"System status",href:"#system-status",icon:Activity},
 {label:"Settings",href:"#settings",icon:Settings2}
];

function Metric({label,value,icon:Icon,tone="neutral",detail}:{label:string;value:string|number;icon:typeof Activity;tone?:"neutral"|"good"|"warn";detail?:string}){
 const toneClass=tone==="good"?"border-emerald-400/20 bg-emerald-400/10 text-emerald-300":tone==="warn"?"border-amber-400/20 bg-amber-400/10 text-amber-200":"border-slate-700/80 bg-slate-800/70 text-slate-300";
 return <article className="min-w-0 rounded-2xl border border-[#283a34] bg-[#14221d] p-4 shadow-[0_10px_30px_rgba(0,0,0,.12)] sm:p-5"><div className="flex items-center justify-between gap-3"><p className="text-[13px] font-medium text-slate-400">{label}</p><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${toneClass}`}><Icon size={17}/></span></div><p className="mt-3 truncate text-[clamp(1.25rem,2vw,1.8rem)] font-bold tracking-tight text-[#f3f5ef]">{value}</p>{detail&&<p className="mt-1 text-xs text-slate-500">{detail}</p>}</article>;
}

export default async function Page(){
 const user=await requireAdminPage(),db=getDb();
 const draws=await db.select({drawDate:lotteryDraws.drawDate}).from(lotteryDraws).where(eq(lotteryDraws.validationStatus,"valid")).orderBy(lotteryDraws.drawDate);
 const rejected=(await db.select({count:sql<number>`count(*)`}).from(rejectedDraws))[0]?.count??0,queue=await db.select().from(importQueue);
 const slots=new Map<string,boolean>();for(const q of queue)slots.set(q.slotDate,(slots.get(q.slotDate)??false)||["imported","duplicate","cancelled"].includes(q.status));
 const missing=[...slots.values()].filter(v=>!v).length,duplicates=(await db.select({count:sql<number>`coalesce(sum(${syncRuns.duplicateCount}),0)`}).from(syncRuns))[0]?.count??0;
 const lastImport=(await db.select().from(syncRuns).where(gt(syncRuns.importedCount,0)).orderBy(desc(syncRuns.id)).limit(1))[0]??null;
 const health=await db.select().from(providerHealthEvents).orderBy(desc(providerHealthEvents.id)).limit(100),successes=health.filter(x=>x.success),consecutiveFailures=health.findIndex(x=>x.success)===-1?health.length:health.findIndex(x=>x.success);
 let fullPrizeStatus:Awaited<ReturnType<typeof getFullPrizeBackfillStatus>>|null=null;try{fullPrizeStatus=await getFullPrizeBackfillStatus()}catch{}
 const healthLabel=!health.length?"Unobserved":consecutiveFailures>=3?"Unhealthy":consecutiveFailures?"Degraded":"Healthy";
 const healthTone=healthLabel==="Healthy"?"good":healthLabel==="Unhealthy"||healthLabel==="Degraded"?"warn":"neutral";
 const apiRate=health.length?(100*successes.length/health.length).toFixed(1)+"%":"—";
 const pending=queue.filter(x=>x.status==="pending"||x.status==="retry").length;
 const verifiedSources=(await db.select({count:sql<number>`count(*)`}).from(sourceVerifications).where(eq(sourceVerifications.status,"verified")))[0]?.count??0;
 return <main className="min-h-screen bg-[#0b1511] text-[#f2f5f1]">
  <div className="mx-auto grid min-h-screen max-w-[1680px] lg:grid-cols-[252px_minmax(0,1fr)]">
   <aside className="border-b border-[#26372f] bg-[#101d18] px-4 py-5 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r lg:px-5 lg:py-7">
    <Link href="/admin" className="flex items-center gap-3 px-2">
     <span className="grid h-11 w-11 place-items-center rounded-2xl border border-emerald-300/20 bg-emerald-400/10 text-emerald-300"><ChartNoAxesCombined size={22}/></span>
     <span><b className="block text-sm font-extrabold tracking-wide">THAILOTTO</b><span className="text-[11px] font-medium tracking-[.16em] text-slate-500">INSIGHT · ADMIN</span></span>
    </Link>
    <div className="mt-9 hidden px-3 text-[10px] font-bold uppercase tracking-[.18em] text-slate-600 lg:block">Workspace</div>
    <nav aria-label="Admin navigation" className="mt-3 flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
     {navItems.map((item,index)=>{const Icon=item.icon;return <Link key={item.label} href={item.href} aria-current={index===0?"page":undefined} className={`group flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-colors ${index===0?"border border-emerald-300/15 bg-emerald-400/10 text-emerald-200":"text-slate-400 hover:bg-white/[.045] hover:text-slate-100"}`}><Icon size={17} className={index===0?"text-emerald-300":"text-slate-500 group-hover:text-slate-300"}/><span>{item.label}</span>{index===0&&<span className="ml-auto hidden h-1.5 w-1.5 rounded-full bg-emerald-300 lg:block"/>}</Link>})}
    </nav>
    <div className="mt-8 hidden rounded-2xl border border-[#2a3d34] bg-[#14231c] p-4 lg:block">
     <div className="flex items-center gap-2 text-xs font-bold text-slate-300"><ShieldCheck size={15} className="text-emerald-300"/> Admin session</div>
     <p className="mt-2 break-all text-xs leading-5 text-slate-500">{user.email}</p>
     <form action="/api/admin/logout" method="post" className="mt-4"><button className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#34473d] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[.05]"><LogOut size={14}/> Sign out</button></form>
    </div>
    <p className="mt-6 hidden px-3 text-[11px] text-slate-600 lg:block">ThaiLotto Insight Control Center</p>
   </aside>

   <div className="min-w-0 px-4 py-6 sm:px-7 sm:py-8 xl:px-10">
    <header id="overview" className="flex flex-wrap items-center justify-between gap-4 border-b border-[#26372f] pb-6">
     <div><div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.18em] text-emerald-300">Control center <span className="text-slate-700">/</span> Overview</div><h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-[2.15rem]">Dashboard</h1><p className="mt-1.5 text-sm text-slate-400">A clear view of data quality, platform health and growth tools.</p></div>
     <div className="flex items-center gap-3"><span className="hidden rounded-full border border-emerald-300/15 bg-emerald-400/[.07] px-3 py-2 text-xs font-semibold text-emerald-200 sm:inline-flex sm:items-center sm:gap-2"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300"/> Admin session active</span><form action="/api/admin/logout" method="post" className="lg:hidden"><button aria-label="Sign out" className="rounded-xl border border-[#34473d] p-2.5 text-slate-300"><LogOut size={17}/></button></form></div>
    </header>

    <section className="mt-7" aria-labelledby="overview-title">
     <div className="mb-3 flex items-end justify-between gap-3"><div><h2 id="overview-title" className="text-sm font-bold text-slate-200">Platform overview</h2><p className="mt-1 text-xs text-slate-500">Live figures from the existing data store</p></div><span className="text-[11px] text-slate-600">Last 100 provider checks</span></div>
     <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Metric label="Verified draws" value={draws.length} icon={Database} detail="Validated official results"/>
      <Metric label="Latest verified draw" value={draws.at(-1)?.drawDate??"—"} icon={History} detail="Most recent verified date"/>
      <Metric label="Rejected draws" value={rejected} icon={TriangleAlert} tone={rejected?"warn":"good"} detail="Records rejected by validation"/>
      <Metric label="Missing expected draws" value={missing} icon={Activity} tone={missing?"warn":"good"} detail="Unresolved expected draw dates"/>
      <Metric label="Provider health" value={healthLabel} icon={healthLabel==="Healthy"?CheckCircle2:Activity} tone={healthTone} detail="Based on recent provider checks"/>
      <Metric label="API success rate" value={apiRate} icon={ChartNoAxesCombined} detail={health.length?`${successes.length} successful checks of ${health.length}`:"No provider checks recorded"}/>
     </div>
    </section>

    <section className="mt-9" aria-labelledby="growth-title">
     <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 id="growth-title" className="text-lg font-bold tracking-tight">Growth & monetization</h2><p className="mt-1 text-sm text-slate-400">Your main audience and advertising controls.</p></div><span className="text-xs text-slate-600">2 core modules</span></div>
     <div className="grid gap-3 xl:grid-cols-2">
      <Link href="/admin/notifications" className="group flex min-w-0 items-start gap-4 rounded-2xl border border-[#30463a] bg-gradient-to-br from-[#172a21] to-[#14221d] p-5 transition hover:-translate-y-0.5 hover:border-emerald-300/40 hover:shadow-[0_16px_36px_rgba(0,0,0,.2)]">
       <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-emerald-300/20 bg-emerald-300/10 text-emerald-200"><BellRing size={20}/></span><span className="min-w-0 flex-1"><b className="block text-sm font-bold text-slate-100">Push notifications</b><span className="mt-1 block text-sm leading-6 text-slate-400">Send updates to opted-in website and Android subscribers.</span><span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-emerald-200">Open notification center <ArrowUpRight size={14}/></span></span>
      </Link>
      <Link href="/admin/ads/android" className="group flex min-w-0 items-start gap-4 rounded-2xl border border-[#30463a] bg-gradient-to-br from-[#172a21] to-[#14221d] p-5 transition hover:-translate-y-0.5 hover:border-amber-200/35 hover:shadow-[0_16px_36px_rgba(0,0,0,.2)]">
       <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-amber-200/20 bg-amber-200/[.08] text-amber-200"><MonitorSmartphone size={20}/></span><span className="min-w-0 flex-1"><b className="block text-sm font-bold text-slate-100">Android · AdMob</b><span className="mt-1 block text-sm leading-6 text-slate-400">Manage six Android ad placements and test/live mode.</span><span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-amber-100">Open AdMob management <ArrowUpRight size={14}/></span></span>
      </Link>
     </div>
    </section>

    <section id="system-status" className="mt-9 grid gap-4 xl:grid-cols-[1.2fr_.8fr]" aria-label="System status and data operations">
     <article className="rounded-2xl border border-[#293b33] bg-[#14221d] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-bold">System status</h2><p className="mt-1 text-xs text-slate-500">Operational signals from recent provider activity</p></div><span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${healthTone==="good"?"border-emerald-300/20 bg-emerald-300/10 text-emerald-200":healthTone==="warn"?"border-amber-300/20 bg-amber-300/10 text-amber-100":"border-slate-600 bg-slate-700/40 text-slate-300"}`}><span className="h-1.5 w-1.5 rounded-full bg-current"/>{healthLabel}</span></div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2"><div><p className="text-xs text-slate-500">API success rate</p><b className="mt-1 block text-2xl font-bold">{apiRate}</b><p className="mt-1 text-xs text-slate-500">{health.length?health.length+" recent checks":"No checks yet"}</p></div><div><p className="text-xs text-slate-500">Last successful import</p><b className="mt-1 block break-words text-sm font-semibold text-slate-200">{lastImport?.completedAt??"No successful import recorded"}</b><p className="mt-1 text-xs text-slate-500">GLO date-by-date API</p></div></div>
      {healthLabel==="Unhealthy"&&<p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300/15 bg-amber-300/[.06] p-3 text-xs leading-5 text-amber-100"><TriangleAlert size={15} className="mt-0.5 shrink-0"/>Recent provider checks show consecutive failures. Review source availability before running another import.</p>}
     </article>
     <article className="rounded-2xl border border-[#293b33] bg-[#14221d] p-5">
      <div className="flex items-center gap-2"><Database size={17} className="text-emerald-300"/><h2 className="text-base font-bold">Data operations</h2></div>
      <p className="mt-1 text-xs text-slate-500">Existing maintenance tools and queue status</p>
      <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl border border-[#2a3b33] bg-[#101b16] p-3"><b className="text-xl">{pending}</b><p className="mt-1 text-[11px] text-slate-500">Pending candidates</p></div><div className="rounded-xl border border-[#2a3b33] bg-[#101b16] p-3"><b className="text-xl">{duplicates}</b><p className="mt-1 text-[11px] text-slate-500">Duplicate attempts prevented</p></div></div>
      <p className="mt-3 text-[11px] leading-5 text-slate-500">{DATA_LICENSE_STATUS}</p>
      <form action="/api/admin/sync" method="post" className="mt-4"><input type="hidden" name="limit" value="20"/><button className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#d4b978] px-3.5 py-2 text-xs font-bold text-[#18251e] transition hover:bg-[#e1c98f]"><ArrowDownToLine size={15}/> Import next batch</button></form>
     </article>
    </section>

    <section className="mt-4 rounded-2xl border border-[#293b33] bg-[#14221d] p-5">
     <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-bold">Data freshness & verification</h2><p className="mt-1 text-xs text-slate-500">Source traceability and full-prize processing</p></div><span className="rounded-full border border-emerald-300/15 bg-emerald-300/[.07] px-3 py-1.5 text-[11px] font-semibold text-emerald-200">Verified source workflow</span></div>
     <div className="mt-4 grid gap-4 sm:grid-cols-3"><div><p className="text-xs text-slate-500">Official PDF cross-checks</p><b className="mt-1 block text-xl">{verifiedSources}</b></div><div><p className="text-xs text-slate-500">Analysis threshold</p><b className="mt-1 block text-xl">{MINIMUM_ANALYSIS_DRAWS} draws</b><p className="text-[11px] text-slate-500">Current verified: {draws.length}</p></div><div><p className="text-xs text-slate-500">Full-prize jobs completed</p><b className="mt-1 block text-xl">{fullPrizeStatus?.counts.completed??0}</b></div></div>
     <div className="mt-5 flex flex-wrap gap-2 border-t border-[#293b33] pt-4">
      <form action="/api/admin/analyze" method="post"><button disabled={draws.length<MINIMUM_ANALYSIS_DRAWS} className="rounded-lg border border-[#3a4c42] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[.05] disabled:opacity-40">Run analysis</button></form>
      <form action="/api/admin/audit" method="post"><button className="rounded-lg border border-[#3a4c42] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[.05]">Audit data</button></form>
      <form action="/api/admin/full-prize-backfill" method="post"><input type="hidden" name="limit" value="5"/><button disabled={!fullPrizeStatus} className="rounded-lg border border-[#3a4c42] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[.05] disabled:opacity-40">Backfill prizes</button></form>
     </div>
    </section>

    <section id="settings" className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#293b33] bg-[#101b16] p-4 sm:p-5">
     <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl border border-slate-600/40 bg-slate-700/30 text-slate-300"><Settings2 size={18}/></span><div><h2 className="text-sm font-bold">Workspace & account</h2><p className="mt-1 break-all text-xs text-slate-500">Signed in as {user.email} · Protected admin session</p></div></div>
     <form action="/api/admin/logout" method="post"><button className="inline-flex items-center gap-2 rounded-lg border border-[#3a4c42] px-3.5 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/[.05]"><LogOut size={14}/> Sign out</button></form>
    </section>
    <footer className="mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-[#26372f] pt-4 text-[11px] text-slate-600"><span>ThaiLotto Insight · Admin Control Center</span><span>Existing data services · No dashboard-side data mutation</span></footer>
   </div>
  </div>
 </main>;
}

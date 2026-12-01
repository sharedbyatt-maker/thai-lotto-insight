import Link from "next/link";
import {Activity,BellRing,ChartNoAxesCombined,History,LayoutDashboard,LogOut,MonitorSmartphone,Settings2,ShieldCheck} from "lucide-react";
import type {ReactNode} from "react";

type Section="overview"|"notifications"|"ads"|"website-ads";
const items=[
 {label:"Dashboard overview",href:"/admin",icon:LayoutDashboard,key:"overview"},
 {label:"Push notifications",href:"/admin/notifications",icon:BellRing,key:"notifications"},
 {label:"Android · AdMob",href:"/admin/ads/android",icon:MonitorSmartphone,key:"ads"},
 {label:"Website ads",href:"/admin/ads",icon:ChartNoAxesCombined,key:"website-ads"},
 {label:"Notification history",href:"/admin/notifications#history",icon:History,key:"history"},
 {label:"System status",href:"/admin#system-status",icon:Activity,key:"system"},
 {label:"Settings",href:"/admin#settings",icon:Settings2,key:"settings"}
] as const;

export function AdminPageShell({children,userEmail,title,description,active}:{children:ReactNode;userEmail:string;title:string;description:string;active:Section}){
 return <main className="min-h-screen bg-[#0b1511] text-[#f2f5f1]">
  <div className="mx-auto grid min-h-screen max-w-[1680px] lg:grid-cols-[252px_minmax(0,1fr)]">
   <aside className="border-b border-[#26372f] bg-[#101d18] px-4 py-4 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r lg:px-5 lg:py-7">
    <Link href="/admin" className="flex items-center gap-3 px-2">
     <span className="grid h-11 w-11 place-items-center rounded-2xl border border-emerald-300/20 bg-emerald-400/10 text-emerald-300"><ChartNoAxesCombined size={22}/></span>
     <span><b className="block text-sm font-extrabold tracking-wide">THAILOTTO</b><span className="text-[11px] font-medium tracking-[.16em] text-slate-500">INSIGHT · ADMIN</span></span>
    </Link>
    <div className="mt-8 hidden px-3 text-[10px] font-bold uppercase tracking-[.18em] text-slate-600 lg:block">Workspace</div>
    <nav aria-label="Admin navigation" className="mt-3 flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
     {items.map(item=>{const Icon=item.icon;const selected=item.key===active||(active==="notifications"&&item.key==="history");return <Link key={item.key} href={item.href} aria-current={selected?"page":undefined} className={`group flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-colors ${selected?"border border-emerald-300/15 bg-emerald-400/10 text-emerald-200":"text-slate-400 hover:bg-white/[.045] hover:text-slate-100"}`}><Icon size={17} className={selected?"text-emerald-300":"text-slate-500 group-hover:text-slate-300"}/><span>{item.label}</span>{selected&&<span className="ml-auto hidden h-1.5 w-1.5 rounded-full bg-emerald-300 lg:block"/>}</Link>})}
    </nav>
    <div className="mt-8 hidden rounded-2xl border border-[#2a3d34] bg-[#14231c] p-4 lg:block">
     <div className="flex items-center gap-2 text-xs font-bold text-slate-300"><ShieldCheck size={15} className="text-emerald-300"/> Admin session</div>
     <p className="mt-2 break-all text-xs leading-5 text-slate-500">{userEmail}</p>
     <form action="/api/admin/logout" method="post" className="mt-4"><button className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#34473d] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[.05]"><LogOut size={14}/> Sign out</button></form>
    </div>
    <p className="mt-6 hidden px-3 text-[11px] text-slate-600 lg:block">ThaiLotto Insight Control Center</p>
   </aside>
   <div className="min-w-0 px-4 py-6 sm:px-7 sm:py-8 xl:px-10">
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#26372f] pb-6">
     <div><div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.18em] text-emerald-300">Control center <span className="text-slate-700">/</span> {title}</div><h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-[2.15rem]">{title}</h1><p className="mt-1.5 text-sm text-slate-400">{description}</p></div>
     <span className="hidden rounded-full border border-emerald-300/15 bg-emerald-400/[.07] px-3 py-2 text-xs font-semibold text-emerald-200 sm:inline-flex sm:items-center sm:gap-2"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300"/> Admin session active</span>
    </header>
    {children}
    <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[#26372f] pt-4 text-[11px] text-slate-600"><span>ThaiLotto Insight · Admin Control Center</span><span>Secure administration · Existing data services</span></footer>
   </div>
  </div>
 </main>;
}

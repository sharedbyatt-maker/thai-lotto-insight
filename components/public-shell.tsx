"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect,useRef,useState} from "react";
import {useTheme} from "next-themes";
import {Laptop, Moon, Sun, House, TicketCheck, ChartNoAxesCombined, ReceiptText, Settings} from "lucide-react";
import {useLanguage} from "./language-provider";
import {AdSlot} from "./ad-slot";
import {PushNotificationOptIn} from "./push-notification-optin";
import {LANGUAGES,type Language} from "../lib/i18n";
const labels:Record<Language,string>={my:"မြန်မာ",th:"ไทย",en:"English"};
export function PublicHeader(){const{language,setLanguage,t}=useLanguage(),path=usePathname();
const [settingsOpen,setSettingsOpen]=useState(false);
const settingsButton=useRef<HTMLButtonElement>(null);
const settingsLabel={my:"ဘာသာစကားနှင့် အပြင်အဆင်",th:"ภาษาและธีม",en:"Language and theme"}[language];
const tabs=[{href:"/",label:language==="my"?"ပင်မ":language==="th"?"หน้าหลัก":"Home",mobileLabel:null,Icon:House},{href:"/results",label:t("navResults"),mobileLabel:null,Icon:ReceiptText},{href:"/2-digit",label:language==="my"?"၂ လုံး Analysis":language==="th"?"วิเคราะห์ 2 ตัว":"2-Digit Analysis",mobileLabel:"2D",Icon:ChartNoAxesCombined},{href:"/my-tickets",label:language==="my"?"ကျွန်ုပ်၏လက်မှတ်":language==="th"?"สลากของฉัน":"My Tickets",mobileLabel:language==="my"?"လက်မှတ်များ":null,Icon:TicketCheck}];return <><header className="public-header sticky top-0 z-40 border-b border-[#dfe5df]/90 bg-[#f8faf7]/95 backdrop-blur-xl"><div className="public-header-inner mx-auto max-w-6xl px-4"><div className="public-header-row flex min-h-16 items-center justify-between gap-3"><Link className="public-header-brand flex min-w-0 items-center gap-3" href="/"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#123b2e] to-[#0b6b46] font-black text-white shadow-sm">TL</span><span className="min-w-0"><b className="block truncate text-[15px] leading-5">ThaiLotto Insight</b></span></Link><div className="public-header-preferences" onBlur={event=>{
  if(!event.currentTarget.contains(event.relatedTarget))setSettingsOpen(false);
}} onKeyDown={event=>{
  if(event.key==="Escape"&&settingsOpen){
    setSettingsOpen(false);
    settingsButton.current?.focus();
  }
}}>
  <button ref={settingsButton} type="button" className="home-settings-toggle" aria-label={settingsLabel} aria-expanded={settingsOpen} aria-controls="public-header-settings" onClick={()=>setSettingsOpen(open=>!open)}>
    <Settings size={19} aria-hidden="true"/>
  </button>
  <div className="header-controls" id="public-header-settings"><ThemeControl/><div className="language-control flex shrink-0 rounded-xl border border-[#d5ded8] bg-white p-1 shadow-sm" aria-label={t("languageLabel")}><span className="sr-only">{t("languageLabel")}</span>{LANGUAGES.map(item=><button type="button" key={item} aria-pressed={language===item} onClick={()=>setLanguage(item)} className={`rounded-lg px-2.5 py-1.5 text-xs font-black transition ${language===item?"bg-[#123b2e] text-white":"text-[#5b6961] hover:bg-[#f0f4f1]"}`}>{labels[item]}</button>)}</div></div></div></div><nav className="desktop-primary-nav flex items-center gap-2 border-t border-[#e6ebe7] py-2.5 text-sm font-bold" aria-label={t("primaryNavigation")}>{tabs.map(({href,label,Icon})=><Link key={href} href={href} aria-current={path===href|| (href==="/2-digit"&&path.startsWith("/2-digit"))?"page":undefined} className={`nav-tab ${path===href||(href==="/2-digit"&&path.startsWith("/2-digit"))?"active":""}`}><Icon size={16}/>{label}</Link>)}</nav></div></header><AdSlot placement="site_top"/><nav className="mobile-app-dock" aria-label={t("primaryNavigation")}>{tabs.map(({href,label,mobileLabel,Icon})=><Link key={href} href={href} aria-label={mobileLabel?mobileLabel+" · "+label:undefined} aria-current={path===href||(href==="/2-digit"&&path.startsWith("/2-digit"))?"page":undefined} className={path===href||(href==="/2-digit"&&path.startsWith("/2-digit"))?"active":""}><Icon size={20} aria-hidden="true"/><span>{mobileLabel??label}</span></Link>)}</nav></>}
function ThemeControl(){const{theme,setTheme}=useTheme();const options=[{value:"system",label:"Auto",Icon:Laptop},{value:"light",label:"Light",Icon:Sun},{value:"dark",label:"Dark",Icon:Moon}];return <div className="theme-control" aria-label="Color theme">{options.map(({value,label,Icon})=><button type="button" key={value} title={label} aria-label={`${label} theme`} aria-pressed={theme===value} onClick={()=>setTheme(value)}><Icon size={14}/><span>{label}</span></button>)}</div>}
const footerLinks = {
  en: {explore:"Explore", help:"Support & policies", about:"About", sources:"Data sources", history:"History", methodology:"Methodology", contact:"Contact", privacy:"Privacy", cookies:"Cookies", disclaimer:"Disclaimer"},
  my: {explore:"အချက်အလက်", help:"အကူအညီနှင့် မူဝါဒများ", about:"အကြောင်း", sources:"ရလဒ်ရင်းမြစ်များ", history:"မှတ်တမ်း", methodology:"တွက်ချက်နည်း", contact:"ဆက်သွယ်ရန်", privacy:"ကိုယ်ရေးအချက်အလက်", cookies:"Cookie", disclaimer:"သတိပြုရန်"},
  th: {explore:"ข้อมูล", help:"ความช่วยเหลือและนโยบาย", about:"เกี่ยวกับเรา", sources:"แหล่งข้อมูล", history:"ประวัติ", methodology:"วิธีการ", contact:"ติดต่อ", privacy:"ความเป็นส่วนตัว", cookies:"คุกกี้", disclaimer:"ข้อจำกัด"},
};

export function PublicFooter() {
  const {language,t}=useLanguage();
  const labels=footerLinks[language];
  const [shortSha,setShortSha]=useState<string|null>(null);

  useEffect(()=>{
    fetch("/api/build")
      .then(response=>response.ok?response.json():null)
      .then(build=>setShortSha(build?.shortSha??null))
      .catch(()=>setShortSha(null));
  },[]);

  return <>
    <PushNotificationOptIn/>
    <footer className="public-footer">
      <div className="public-footer-inner">
        <Link href="/" className="public-footer-brand">
          <span aria-hidden="true">TL</span>
          <strong>ThaiLotto Insight</strong>
        </Link>
        <nav className="public-footer-links" aria-label={labels.explore}>
          <h2>{labels.explore}</h2>
          <Link href="/about">{labels.about}</Link>
          <Link href="/data-sources">{labels.sources}</Link>
          <Link href="/history">{labels.history}</Link>
          <Link href="/methodology">{labels.methodology}</Link>
        </nav>
        <nav className="public-footer-links" aria-label={labels.help}>
          <h2>{labels.help}</h2>
          <Link href="/contact">{labels.contact}</Link>
          <Link href="/privacy">{labels.privacy}</Link>
          <Link href="/cookies">{labels.cookies}</Link>
          <Link href="/disclaimer">{labels.disclaimer}</Link>
        </nav>
        {shortSha&&shortSha!=="unknown"&&<div className="public-footer-build">
          <Link href="/api/build">{t("buildLabel")} <code>{shortSha}</code></Link>
        </div>}
      </div>
    </footer>
    <AdSlot placement="site_footer"/>
  </>;
}
export function PublicPage({children}:{children:React.ReactNode}){return <main id="main-content" className="min-h-screen bg-[#f6f8f5] text-[#13231d]" tabIndex={-1}><PublicHeader/>{children}<PublicFooter/></main>}
type PublicData={dataMeta?:{dataCutoff?:string|null;lastSuccessfulSync?:string|null;source?:{name?:string|null};freshness?:{isStale?:boolean}};latest?:{sourceName?:string|null}}|null;
export function DataMeta({data}:{data:PublicData}){const{t}=useLanguage();return <div className="mt-6 grid gap-2 border-t border-[#e2e8e3] pt-4 text-xs text-[#6d7971] sm:grid-cols-3"><span><b className="block text-[#38473f]">{t("dataCutoff")}</b>{data?.dataMeta?.dataCutoff??"—"}</span><span><b className="block text-[#38473f]">{t("lastSync")}</b>{data?.dataMeta?.lastSuccessfulSync??"—"}</span><span><b className="block text-[#38473f]">{t("source")}</b>{data?.dataMeta?.source?.name??data?.latest?.sourceName??"—"} · {data?.dataMeta?.freshness?.isStale?t("stale"):t("fresh")}</span></div>}

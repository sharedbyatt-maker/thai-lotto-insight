"use client";
import{useCallback,useEffect,useRef,useState}from"react";
import{Download,Upload,Trash2,Save,Bell,RefreshCw,Ticket}from"lucide-react";
import{useLanguage}from"../../components/language-provider";
import{getSavedTickets,removeSavedTicket,restoreSavedTickets,saveTicket,updateSavedTicketChecks,type SavedTicket}from"../../lib/ticket-storage";
const copy={my:{addTitle:"လက်မှတ်ထည့်ရန်",listTitle:"သိမ်းထားသော လက်မှတ်များ",toolsTitle:"လက်မှတ် စီမံရန်",latest:"နောက်ဆုံး အတည်ပြုထီဖွင့်ရက်",enabled:"အသိပေးချက် ဖွင့်ထားသည်",backupNote:"စက်ထဲက ဝက်ဘ်ဆိုက်ဒေတာကို ရှင်းလိုက်ရင် လက်မှတ်တွေ ပျက်နိုင်ပါတယ်။ ဆက်သိမ်းထားဖို့ Backup ထုတ်ပါ။",title:"ကျွန်ုပ်၏ထီလက်မှတ်များ",intro:"ဒီစက်ထဲမှာပဲ သီးသန့်သိမ်းထားပါတယ်။ ထီတိုက်ချိန်မှာသာ စစ်ဆေးဖို့ Server ဆီ ယာယီပို့ပြီး Server မှာ လက်မှတ်နံပါတ် မသိမ်းပါ။",number:"ထီနံပါတ် ၆ လုံး",date:"ထီဖွင့်ရက် (မဖြစ်မနေမဟုတ်ပါ)",save:"လက်မှတ်သိမ်းမယ်",empty:"သိမ်းထားတဲ့ လက်မှတ် မရှိသေးပါ။",local:"ဒီစက်ထဲမှာသာ သိမ်းထားသည်",backup:"Backup ထုတ်မယ်",restore:"Backup ပြန်ထည့်မယ်",remove:"ဖျက်မယ်",success:"လက်မှတ် သိမ်းပြီးပါပြီ။",error:"လုပ်ဆောင်လို့မရပါ။ အချက်အလက်ကို စစ်ဆေးပါ။",invalid:"နံပါတ် ၆ လုံး အတိအကျ ထည့်ပါ။",notify:"ဆုရရင် အသိပေးမယ်",check:"သိမ်းထားတဲ့ လက်မှတ်တွေ အခုစစ်မယ်",checking:"စစ်ဆေးနေပါတယ်…",checked:"နောက်ဆုံးစစ်ဆေးမှု ပြီးပါပြီ။",permission:"Notification ခွင့်ပြုချက် မရသေးပါ။ Browser setting မှာ ဖွင့်ပါ။",winner:"သိမ်းထားတဲ့ လက်မှတ် {n} စောင် စစ်ပြီးပါပြီ။ {w} စောင် ဆုကိုက်ပါတယ်။",pending:"အတည်ပြုထားတဲ့ ဆုစာရင်း မပြည့်သေးပါ။",waiting:"ရလဒ်စောင့်နေ",noWin:"ဆုမကိုက်",won:"ဆုကိုက်",incomplete:"စစ်ဆဲ",background:"သတိပြုရန် - Website ကို ပိတ်ထားချိန်မှာ ပုံမှန်စစ်ဆေးမှု မလုပ်နိုင်ပါ။ Website ကို ပြန်ဖွင့်ထားချိန်မှာ အလိုအလျောက် ပြန်စစ်ပါမယ်။"},en:{addTitle:"Add a ticket",listTitle:"Saved tickets",toolsTitle:"Ticket settings",latest:"Latest verified draw",enabled:"Notifications enabled",backupNote:"Clearing site data can erase saved tickets. Export a backup to keep a copy.",title:"My Tickets",intro:"Stored privately on this device. Ticket numbers are sent to the server only when checking and are not stored there.",number:"6-digit ticket number",date:"Draw date (optional)",save:"Save ticket",empty:"No saved tickets yet.",local:"Stored on this device only",backup:"Export backup",restore:"Restore backup",remove:"Delete",success:"Ticket saved.",error:"Could not complete that action. Check the file and try again.",invalid:"Enter exactly six digits.",notify:"Notify me if a ticket wins",check:"Check saved tickets now",checking:"Checking…",checked:"Ticket check completed.",permission:"Notifications are not enabled. Allow them in your browser settings.",winner:"Checked {n} saved tickets. {w} are winners.",pending:"The verified prize list is not complete yet.",waiting:"Waiting for result",noWin:"No win",won:"Winner",incomplete:"Checking",background:"Note: checks cannot run continuously while this website is closed. Tickets are checked again when you reopen it."},th:{addTitle:"เพิ่มสลาก",listTitle:"สลากที่บันทึกไว้",toolsTitle:"ตั้งค่าสลาก",latest:"งวดล่าสุดที่ยืนยันแล้ว",enabled:"เปิดการแจ้งเตือนแล้ว",backupNote:"การล้างข้อมูลเว็บไซต์อาจลบสลากที่บันทึกไว้ ควรส่งออกข้อมูลสำรองไว้",title:"สลากของฉัน",intro:"จัดเก็บไว้ในอุปกรณ์นี้เท่านั้น ส่งเลขไปตรวจบนเซิร์ฟเวอร์เฉพาะตอนตรวจ และไม่บันทึกเลขสลากไว้ที่เซิร์ฟเวอร์",number:"เลขสลาก 6 หลัก",date:"วันที่ออกรางวัล (ไม่บังคับ)",save:"บันทึกสลาก",empty:"ยังไม่มีสลากที่บันทึกไว้",local:"จัดเก็บในอุปกรณ์นี้เท่านั้น",backup:"ส่งออกข้อมูลสำรอง",restore:"นำเข้าข้อมูลสำรอง",remove:"ลบ",success:"บันทึกสลากแล้ว",error:"ดำเนินการไม่สำเร็จ โปรดตรวจสอบไฟล์",invalid:"กรุณากรอกตัวเลขให้ครบ 6 หลัก",notify:"แจ้งเตือนเมื่อถูกรางวัล",check:"ตรวจสลากที่บันทึกไว้",checking:"กำลังตรวจ…",checked:"ตรวจสลากเสร็จแล้ว",permission:"ยังไม่ได้อนุญาตการแจ้งเตือน โปรดเปิดในการตั้งค่าเบราว์เซอร์",winner:"ตรวจสลาก {n} ใบแล้ว ถูกรางวัล {w} ใบ",pending:"ผลรางวัลที่ยืนยันแล้วยังไม่ครบ",waiting:"รอผล",noWin:"ไม่ถูกรางวัล",won:"ถูกรางวัล",incomplete:"กำลังตรวจ",background:"หมายเหตุ: การตรวจไม่สามารถทำงานต่อเนื่องเมื่อปิดเว็บไซต์ ระบบจะตรวจอีกครั้งเมื่อเปิดเว็บไซต์"}};
export default function MyTicketsClient(){const{language}=useLanguage();const t=copy[language]??copy.en;const[tickets,setTickets]=useState<SavedTicket[]>([]),[number,setNumber]=useState(""),[date,setDate]=useState(""),[message,setMessage]=useState(""),[bad,setBad]=useState(false),[checking,setChecking]=useState(false),[notify,setNotify]=useState(false);const fileRef=useRef<HTMLInputElement>(null),checkingRef=useRef(false);
 const refresh=useCallback(async()=>{try{setTickets(await getSavedTickets())}catch{setBad(true);setMessage(t.error)}},[t.error]);
 useEffect(()=>{void Promise.resolve().then(refresh);void Promise.resolve().then(()=>{try{setNotify(localStorage.getItem("tl-ticket-notify")==="true")}catch{}})},[refresh]);
 const checkNow=useCallback(async(forceNotify=false)=>{if(checkingRef.current)return;checkingRef.current=true;setChecking(true);try{const current=await getSavedTickets();if(!current.length){setTickets([]);return}const results:{id:string;status:string;result?:{drawDate:string;isWinner:boolean|null;matchedPrizes:{category:string}[];verificationStatus:string}}[]=[];let failedBatches=0;for(let i=0;i<current.length;i+=50){try{const response=await fetch("/api/check/batch",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({tickets:current.slice(i,i+50).map(x=>({id:x.id,ticket:x.ticketNumber,date:x.drawDate}))}),cache:"no-store"});if(!response.ok)throw new Error("Batch failed");const payload=await response.json() as {results:typeof results};results.push(...payload.results)}catch{failedBatches++}}if(!results.length)throw new Error("No ticket batches could be checked");let winners=0;const updates=results.flatMap(x=>{if(!x.result)return[];const status=x.result.isWinner===true?"winner":x.result.isWinner===false?"no_win":"incomplete";if(status==="winner")winners++;return[{id:x.id,result:{drawDate:x.result.drawDate,status,matchedPrizes:x.result.matchedPrizes.map(p=>p.category),checkedAt:new Date().toISOString()},...(status==="winner"&&(notify||forceNotify)?{notifiedDrawDate:x.result.drawDate}:{})}] as const});const freshWinners=updates.filter(x=>x.result.status==="winner"&&current.find(y=>y.id===x.id)?.notifiedDrawDate!==x.result.drawDate);let notifiedIds:string[]=[],notificationFailed=false;if((notify||forceNotify)&&freshWinners.length&&"serviceWorker"in navigator&&"Notification"in window&&Notification.permission==="granted"){try{const reg=await navigator.serviceWorker.getRegistration();if(!reg)throw new Error("Service worker is not registered");await reg.showNotification("ThaiLotto Insight",{body:t.winner.replace("{n}",String(results.length)).replace("{w}",String(winners)),icon:"/favicon.svg",tag:"thai-lotto-"+freshWinners.map(x=>x.result.drawDate).sort().at(-1)});notifiedIds=freshWinners.map(x=>x.id)}catch{notificationFailed=true}}const resultUpdates=updates.map(x=>({id:x.id,result:x.result}));await updateSavedTicketChecks(resultUpdates as Parameters<typeof updateSavedTicketChecks>[0]);if(notifiedIds.length)await updateSavedTicketChecks(notifiedIds.map(id=>({id,notifiedDrawDate:updates.find(x=>x.id===id)?.result.drawDate})));setTickets(await getSavedTickets());setBad(failedBatches>0||notificationFailed);setMessage(t.winner.replace("{n}",String(results.length)).replace("{w}",String(winners))+(failedBatches?" ("+failedBatches+" batch(es) could not be checked.)":"")+(notificationFailed?" "+t.permission:""))}catch{setBad(true);setMessage(t.error)}finally{checkingRef.current=false;setChecking(false)}},[notify,t]);
 async function enableNotifications(){if(!("Notification"in window)||!("serviceWorker"in navigator)){setBad(true);setMessage(t.permission);return}const permission=await Notification.requestPermission();if(permission!=="granted"){setBad(true);setMessage(t.permission);return}setNotify(true);localStorage.setItem("tl-ticket-notify","true");setBad(false);setMessage(t.checked);await checkNow(true)}
 const checkRef=useRef<()=>Promise<void>>(async()=>{});useEffect(()=>{checkRef.current=checkNow},[checkNow]);useEffect(()=>{const run=()=>{if(document.visibilityState==="visible")void checkRef.current()};run();const id=window.setInterval(run,15*60*1000);document.addEventListener("visibilitychange",run);return()=>{window.clearInterval(id);document.removeEventListener("visibilitychange",run)}},[]);
 async function add(){if(!/^\d{6}$/.test(number)){setBad(true);setMessage(t.invalid);return}try{setTickets(await saveTicket({ticketNumber:number,...(date?{drawDate:date}:{})}));setNumber("");setBad(false);setMessage(t.success)}catch{setBad(true);setMessage(t.error)}}
 async function remove(id:string){try{setTickets(await removeSavedTicket(id))}catch{setBad(true);setMessage(t.error)}}
 function backup(){const payload={format:"thai-lotto-tickets",version:1,exportedAt:new Date().toISOString(),tickets};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='thai-lotto-tickets-backup.json';a.click();URL.revokeObjectURL(url)}
 async function restore(file?:File){if(!file)return;try{setTickets(await restoreSavedTickets(JSON.parse(await file.text())));setBad(false);setMessage(t.success)}catch{setBad(true);setMessage(t.error)}finally{if(fileRef.current)fileRef.current.value=''}}
 return <section className="saved-tickets mx-auto max-w-5xl px-4">
  <header className="saved-ticket-page-heading">
   <h1>{t.title}</h1>
   <p>{t.intro}</p>
  </header>

  <div className="saved-ticket-layout">
   <section className="ticket-shell saved-ticket-add" aria-labelledby="ticket-add-heading">
    <h2 id="ticket-add-heading"><Ticket size={20} aria-hidden="true"/>{t.addTitle}</h2>
    <form className="saved-ticket-entry" onSubmit={event=>{event.preventDefault();void add();}}>
     <div>
      <label htmlFor="saved-number">{t.number}</label>
      <input id="saved-number" className="ticket-input" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="000000" value={number} onChange={event=>setNumber(event.target.value.replace(/\D/g,'').slice(0,6))}/>
     </div>
     <div>
      <label htmlFor="saved-date">{t.date}</label>
      <input id="saved-date" type="date" value={date} onChange={event=>setDate(event.target.value)}/>
     </div>
     <button type="submit" className="primary"><Save size={17} aria-hidden="true"/>{t.save}</button>
    </form>
   </section>

   <section className="ticket-shell saved-ticket-list" aria-labelledby="ticket-list-heading">
    <header className="saved-ticket-list-head">
     <h2 id="ticket-list-heading">{t.listTitle} <span className="saved-ticket-count">{tickets.length}</span></h2>
     <button type="button" disabled={checking||!tickets.length} onClick={()=>void checkNow()} className="secondary">
      <RefreshCw size={16} aria-hidden="true"/>{checking?t.checking:t.check}
     </button>
    </header>
    <p className="saved-ticket-feedback" role="status" data-error={bad?"true":undefined}>{message}</p>
    {tickets.length===0?<div className="saved-ticket-empty">
     <Ticket size={25} aria-hidden="true"/>
     <p>{t.empty}</p>
    </div>:<ul className="saved-ticket-rows">
     {tickets.map(ticket=>{
      const status=ticket.result?.status;
      const drawDate=ticket.drawDate??ticket.result?.drawDate;
      const statusText=status==="winner"?t.won:status==="no_win"?t.noWin:status==="incomplete"?t.incomplete:t.waiting;
      return <li className="saved-ticket-row" key={ticket.id}>
       <div className="saved-ticket-values">
        <strong className="saved-ticket-number">{ticket.ticketNumber}</strong>
        <span>{drawDate?<time dateTime={drawDate}>{drawDate}</time>:t.latest}</span>
        {!!ticket.result?.matchedPrizes.length&&<span className="saved-ticket-matches">{ticket.result.matchedPrizes.join(" · ")}</span>}
       </div>
       <span className="saved-ticket-state" data-winner={status==="winner"?"true":undefined}>{statusText}</span>
       <button type="button" className="saved-ticket-delete" aria-label={`${t.remove} ${ticket.ticketNumber}`} onClick={()=>void remove(ticket.id)}>
        <Trash2 size={17} aria-hidden="true"/>
       </button>
      </li>;
     })}
    </ul>}
   </section>

   <section className="ticket-shell saved-ticket-settings" aria-labelledby="ticket-settings-heading">
    <h2 id="ticket-settings-heading">{t.toolsTitle}</h2>
    <div className="saved-ticket-notification">
     <button type="button" className="secondary" onClick={()=>void enableNotifications()}>
      <Bell size={16} aria-hidden="true"/>{notify?t.enabled:t.notify}
     </button>
     <p>{t.background}</p>
    </div>
    <div className="saved-ticket-backup">
     <button type="button" className="secondary" disabled={!tickets.length} onClick={backup}>
      <Download size={16} aria-hidden="true"/>{t.backup}
     </button>
     <button type="button" className="secondary" onClick={()=>fileRef.current?.click()}>
      <Upload size={16} aria-hidden="true"/>{t.restore}
     </button>
     <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={event=>void restore(event.target.files?.[0])}/>
    </div>
    <p>{t.backupNote}</p>
   </section>
  </div>
 </section>;
}

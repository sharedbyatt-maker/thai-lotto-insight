"use client";

import {useEffect, useRef, useState} from "react";
import {TicketCheck} from "lucide-react";
import {createTicketScanner, loadTicketImage} from "../lib/browser-ticket-scanner";
import {useLanguage} from "./language-provider";

const copy = {
  en: {
    scanImage: "Scan ticket photo",
    scanImageBusy: "Reading image…",
    scanImageHint: "Choose a clear photo of the ticket code.",
    scan: "Scan QR / barcode",
    officialScan: "For full GLO Data Matrix verification, use the official GLO app:",
    stopScan: "Stop camera",
    scanHint: "Point your camera at the ticket QR code or barcode. Scanning happens on this device.",
    scanUnsupported: "Camera scanning is not supported in this browser. Enter the 6-digit number manually.",
    scanUnrecognized: "The code was read, but it does not contain a clearly identifiable 6-digit ticket number. Please enter the number manually.",
    scanPermission: "Camera access is unavailable. Allow camera permission or enter the number manually.",
  },
  th: {
    scanImage: "สแกนรูปสลาก",
    scanImageBusy: "กำลังอ่านรูป…",
    scanImageHint: "เลือกรูปถ่ายรหัสบนสลากที่ชัดเจน",
    scan: "สแกน QR / บาร์โค้ด",
    officialScan: "หากต้องการตรวจ Data Matrix ของ GLO โดยตรง ใช้แอปทางการ:",
    stopScan: "ปิดกล้อง",
    scanHint: "หันกล้องไปที่ QR code หรือบาร์โค้ดบนสลาก การสแกนทำงานบนอุปกรณ์นี้",
    scanUnsupported: "เบราว์เซอร์นี้ไม่รองรับการสแกนด้วยกล้อง กรุณากรอกเลข 6 หลักเอง",
    scanUnrecognized: "อ่านโค้ดได้ แต่ไม่พบเลขสลาก 6 หลักที่ระบุได้ชัดเจน กรุณากรอกเลขเอง",
    scanPermission: "ไม่สามารถใช้กล้องได้ กรุณาอนุญาตการใช้กล้องหรือกรอกเลขเอง",
  },
  my: {
    scanImage: "လက်မှတ်ပုံ Scan မယ်",
    scanImageBusy: "ပုံကို ဖတ်နေပါတယ်…",
    scanImageHint: "ထီလက်မှတ်ပေါ်က Code ကို ကြည်လင်တဲ့ပုံရွေးပါ။",
    scan: "QR / Barcode ဖတ်မယ်",
    officialScan: "GLO Data Matrix ကို တိုက်ရိုက်အတည်ပြုရန် Official App ကို သုံးပါ။",
    stopScan: "ကင်မရာပိတ်မယ်",
    scanHint: "ထီလက်မှတ်ပေါ်က QR သို့မဟုတ် Barcode ကို ကင်မရာနဲ့ချိန်ပါ။ ဖတ်ရှုမှုကို ဒီစက်ထဲမှာပဲ လုပ်ဆောင်ပါတယ်။",
    scanUnsupported: "ဒီ Browser မှာ ကင်မရာ Scan မရသေးပါ။ နံပါတ် ၆ လုံးကို ကိုယ်တိုင်ထည့်ပါ။",
    scanUnrecognized: "Code ကိုဖတ်လို့ရပေမယ့် ထီနံပါတ် ၆ လုံးကို တိတိကျကျ မခွဲနိုင်ပါ။ နံပါတ်ကို ကိုယ်တိုင်ထည့်ပါ။",
    scanPermission: "ကင်မရာအသုံးပြုခွင့် မရပါ။ Permission ပေးပါ သို့မဟုတ် နံပါတ်ကို ကိုယ်တိုင်ထည့်ပါ။",
  },
};

function ticketFromCode(raw:string):string|null{const value=raw.trim().replace(/[๐-๙]/g,d=>String("๐๑๒๓๔๕๖๗๘๙".indexOf(d))).replace(/[၀-၉]/g,d=>String("၀၁၂၃၄၅၆၇၈၉".indexOf(d)));if(/^\d{6}$/.test(value))return value;try{const url=new URL(value);for(const key of ["ticket","ticketNumber","number","lottery","no"]) {const candidate=url.searchParams.get(key)?.replace(/[๐-๙]/g,d=>String("๐๑๒๓๔๕๖๗๘๙".indexOf(d)));if(candidate&&/^\d{6}$/.test(candidate))return candidate}}catch{}return null}

export function HomeTicketScanner({onTicket, disabled}: {onTicket: (number: string) => void; disabled: boolean}) {
 const {language}=useLanguage();
 const c=copy[language];
 const videoRef=useRef<HTMLVideoElement>(null);
 const streamRef=useRef<MediaStream|null>(null);
 const [scanning,setScanning]=useState(false);
 const [scanMessage,setScanMessage]=useState("");
 const [imageBusy,setImageBusy]=useState(false);
 const scanImage=async(file:File)=>{
 setScanMessage("");setImageBusy(true);
 try{
  const [image,detect]=await Promise.all([loadTicketImage(file),createTicketScanner()]);
  const found=(await detect(image)).map(ticketFromCode).find(Boolean);
  if(found){onTicket(found)}else setScanMessage(c.scanUnrecognized);
 }catch{setScanMessage(c.scanUnrecognized)}finally{setImageBusy(false)}
};
useEffect(()=>{
 if(!scanning)return;
 let active=true, nextFrame:ReturnType<typeof setTimeout>|undefined;
 const stop=()=>{streamRef.current?.getTracks().forEach(track=>track.stop());streamRef.current=null};
 const run=async()=>{
  try{
   if(!navigator.mediaDevices?.getUserMedia){setScanMessage(c.scanUnsupported);setScanning(false);return}
   const detect=await createTicketScanner();
   if(!active)return;
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
   if(!active){stream.getTracks().forEach(track=>track.stop());return}
   streamRef.current=stream;
   if(videoRef.current){videoRef.current.srcObject=stream;await videoRef.current.play()}
   const scan=async()=>{
    if(!active||!videoRef.current)return;
    try{
     const codes=await detect(videoRef.current);
     if(!active)return;
     const found=codes.map(ticketFromCode).find(Boolean);
     if(found){onTicket(found);setScanMessage("");setScanning(false);stop();return}
     if(codes.length)setScanMessage(c.scanUnrecognized);
    }catch{/* wait for the next video frame */}
    if(active)nextFrame=setTimeout(scan,250);
   };
   void scan();
  }catch{if(active){setScanMessage(c.scanPermission);setScanning(false);stop()}}
 };
 void run();
 return()=>{active=false;clearTimeout(nextFrame);stop()};
},[scanning,c.scanPermission,c.scanUnrecognized,c.scanUnsupported,onTicket]);
 return <div className="home-checker-scan">
  <div className="home-checker-scan-actions">
   <button type="button" className="home-scan-link" disabled={disabled || imageBusy} onClick={()=>{setScanMessage("");setScanning(value=>!value)}}>
    <TicketCheck size={16}/>{scanning ? c.stopScan : c.scan}
   </button>
   <label className="home-scan-link">
    <input type="file" accept="image/*" className="sr-only" disabled={disabled || scanning || imageBusy} onChange={event=>{
      const file=event.currentTarget.files?.[0];
      if(file)void scanImage(file);
      event.currentTarget.value="";
    }}/>
    {imageBusy ? c.scanImageBusy : c.scanImage}
   </label>
  </div>
  <small>{c.officialScan} <a href="https://play.google.com/store/apps/details?id=th.or.glo.glolotteryapp" target="_blank" rel="noreferrer">Android</a> · <a href="https://apps.apple.com/th/app/glo-lottery-official/id1468862244" target="_blank" rel="noreferrer">iPhone</a></small>
  {scanning&&<><video ref={videoRef} muted playsInline className="home-checker-video"/><p>{c.scanHint}</p></>}
  {scanMessage&&<p role="status">{scanMessage}</p>}
 </div>;
}

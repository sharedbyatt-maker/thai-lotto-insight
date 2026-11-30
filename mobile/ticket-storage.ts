import {File,Paths} from 'expo-file-system';
export type SavedTicket={id:string;ticketNumber:string;drawDate?:string;createdAt:string};
const file=new File(Paths.document,'saved-tickets.json');
let queue:Promise<unknown>=Promise.resolve();
async function readAll():Promise<SavedTicket[]>{if(!file.exists)return[];try{const v:unknown=JSON.parse(await file.text());return Array.isArray(v)?v.filter((x):x is SavedTicket=>!!x&&typeof x.id==='string'&&typeof x.ticketNumber==='string'&&/^\d{6}$/.test(x.ticketNumber)&&(x.drawDate===undefined||typeof x.drawDate==='string')&&typeof x.createdAt==='string'):[]}catch{return[]}}
async function writeAll(items:SavedTicket[]){if(!file.exists)file.create({intermediates:true});await file.write(JSON.stringify(items))}
export const loadSavedTickets=()=>readAll();
export async function addSavedTicket(input:{ticketNumber:string;drawDate?:string}):Promise<SavedTicket[]>{if(!/^\d{6}$/.test(input.ticketNumber))throw new Error('Six digits required');const op=queue.then(async()=>{const old=await readAll();if(old.some(x=>x.ticketNumber===input.ticketNumber&&x.drawDate===input.drawDate))return old;const next=[{id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,ticketNumber:input.ticketNumber,...(input.drawDate?{drawDate:input.drawDate}:{}),createdAt:new Date().toISOString()},...old];await writeAll(next);return next});queue=op.catch(()=>undefined);return op}
export async function deleteSavedTicket(id:string):Promise<SavedTicket[]>{const op=queue.then(async()=>{const next=(await readAll()).filter(x=>x.id!==id);await writeAll(next);return next});queue=op.catch(()=>undefined);return op}

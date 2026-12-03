import type{Metadata}from"next";import{and,eq}from"drizzle-orm";import{notFound}from"next/navigation";import{getDb}from"../../../db";import{lotteryDraws}from"../../../db/schema";import{getStoredFullDraw}from"../../../lib/full-ticket-checker";import{PublicPage}from"../../../components/public-shell";import{FullPrizePanel}from"../../../components/full-prize-panel";import{DrawDetail}from"../../../components/draw-detail";import{drawMetadata}from"../../../lib/seo";
export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{date:string}>}):Promise<Metadata>{const{date}=await params;if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return{title:"Result not found",robots:{index:false,follow:false}};const m=drawMetadata("en",date);return{title:m.title,description:m.description,alternates:{canonical:m.canonical},openGraph:{title:m.title,description:m.description,url:m.canonical,type:"website"},twitter:{card:"summary",title:m.title,description:m.description}}}
export default async function Page({params}: {params: Promise<{date: string}>}) {
  const {date} = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();
  const [verified] = await getDb().select({date: lotteryDraws.drawDate}).from(lotteryDraws)
    .where(and(eq(lotteryDraws.drawDate,date),eq(lotteryDraws.validationStatus,"valid"))).limit(1);
  if (verified) return <DrawDetail date={date}/>;
  const draw = await getStoredFullDraw(date).catch(()=>null);
  if (!draw) notFound();
  return <PublicPage><div className="mx-auto max-w-6xl px-4 py-6">
    <h1 className="text-2xl font-black">{date}</h1>
    <FullPrizePanel date={date}/>
  </div></PublicPage>;
}

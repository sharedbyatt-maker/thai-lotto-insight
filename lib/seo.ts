import type{Language}from"./i18n";
const productionOrigin = "https://thai-lotto-insight.sharedbyatt.workers.dev";
export const SITE_URL = /^(https:\/\/[a-z0-9.-]+(?::[0-9]+)?)$/i.test(process.env.PUBLIC_SITE_ORIGIN ?? "")
  ? process.env.PUBLIC_SITE_ORIGIN!
  : productionOrigin;
export function drawMetadata(language:Language,date:string){const titles={en:`Thai Government Lottery Results — ${date}`,th:`ผลสลากกินแบ่งรัฐบาลไทย — ${date}`,my:`ထိုင်းအစိုးရထီရလဒ် — ${date}`},descriptions={en:`Verified official GLO first prize, 3-digit prizes and last 2-digit prize for ${date}.`,th:`ผล GLO ที่ตรวจสอบแล้ว พร้อมรางวัลที่ 1 เลข 3 ตัว และเลขท้าย 2 ตัว งวด ${date}`,my:`${date} အတွက် အတည်ပြု GLO ပထမဆု၊ ၃ လုံးဆုနှင့် နောက်ဆုံး ၂ လုံးဆု။`};return{title:titles[language],description:descriptions[language],canonical:`${SITE_URL}/results/${date}`}}
export const STAT_TOPICS={"digit-frequency":"Thai Lottery Digit Frequency Statistics","tens-units":"Thai Lottery Tens and Units Statistics","hot-cold":"Thai Lottery Recent Frequency History",gap:"Thai Lottery Historical Digit Gaps",sum:"Thai Lottery Last 2-Digit Sum Statistics","even-odd":"Thai Lottery Even and Odd Statistics","high-low":"Thai Lottery High and Low Statistics",pairs:"Thai Lottery Exact Pair History"}as const;

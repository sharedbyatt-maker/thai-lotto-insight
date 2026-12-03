import type { FullPrizeDraw } from "./full-ticket-checker";

export const SANook_LOTTO_URL = "https://news.sanook.com/lotto/";
const SANook_DETAIL_URL = "https://news.sanook.com/lotto/check";

const thaiMonths = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
const thaiDigits = (value: string) => value.replace(/[๐-๙]/g, digit => String("๐๑๒๓๔๕๖๗๘๙".indexOf(digit)));
const normalizeText = (html: string) => thaiDigits(html
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
  .replace(/<!--([\s\S]*?)-->/g, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;|&#160;/gi, " ")
  .replace(/&amp;/gi, "&")
  .replace(/&#0*39;|&apos;/gi, "'")
  .replace(/&quot;/gi, '"')
  .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#([0-9]+);/g, (_, code: string) => String.fromCodePoint(parseInt(code, 10)))
  .replace(/\s+/g, " ")
  .trim());

export function findSanookDetailUrl(homeHtml: string, drawDate: string): string | null {
  const expectedDate = thaiDateLabel(drawDate);
  const links = /<a\b[^>]*href=["']([^"']*\/lotto\/check\/[^"']*)["'][^>]*>[\s\S]*?<\/a>/gi;
  for (const match of homeHtml.matchAll(links)) {
    try {
      const candidate = new URL(match[1], SANook_LOTTO_URL);
      const [year, month, day] = drawDate.split("-");
      if (candidate.origin === new URL(SANook_LOTTO_URL).origin &&
          candidate.pathname === `/lotto/check/${day}${month}${Number(year) + 543}/` &&
          normalizeText(homeHtml).includes(expectedDate)) return candidate.toString();
    } catch { /* ignore malformed links */ }
  }
  return null;
}

type Section = { key: keyof Pick<FullPrizeDraw, "firstPrize" | "nearFirst" | "front3" | "last3" | "last2" | "secondPrize" | "thirdPrize" | "fourthPrize" | "fifthPrize">; pattern: RegExp; count: number; digits: number };

const sections: Section[] = [
  { key: "firstPrize", pattern: /รางวัลที่ 1\s*รางวัลละ\s*6,000,000\s*บาท/i, count: 1, digits: 6 },
  { key: "front3", pattern: /เลขหน้า 3 ตัว\s*2\s*รางวัลๆ\s*ละ\s*4,000\s*บาท/i, count: 2, digits: 3 },
  { key: "last3", pattern: /เลขท้าย 3 ตัว\s*2\s*รางวัลๆ\s*ละ\s*4,000\s*บาท/i, count: 2, digits: 3 },
  { key: "last2", pattern: /เลขท้าย 2 ตัว\s*1\s*รางวัลๆ\s*ละ\s*2,000\s*บาท/i, count: 1, digits: 2 },
  { key: "nearFirst", pattern: /รางวัลข้างเคียงรางวัลที่ 1\s*2\s*รางวัลๆ\s*ละ\s*100,000\s*บาท/i, count: 2, digits: 6 },
  { key: "secondPrize", pattern: /รางวัลที่ 2 มี 5 รางวัลๆ\s*ละ\s*200,000\s*บาท/i, count: 5, digits: 6 },
  { key: "thirdPrize", pattern: /รางวัลที่ 3 มี 10 รางวัลๆ\s*ละ\s*80,000\s*บาท/i, count: 10, digits: 6 },
  { key: "fourthPrize", pattern: /รางวัลที่ 4 มี 50 รางวัลๆ\s*ละ\s*40,000\s*บาท/i, count: 50, digits: 6 },
  { key: "fifthPrize", pattern: /รางวัลที่ 5 มี 100 รางวัลๆ\s*ละ\s*20,000\s*บาท/i, count: 100, digits: 6 },
];

function sectionNumbers(text: string, section: Section, start: number, end: number): string[] {
  const numberBlock = /^(?:[0-9]+|x+)(?: (?:[0-9]+|x+))*/i.exec(text.slice(start, end).trim());
  const values = numberBlock?.[0].split(" ") ?? [];
  if (values.some(value => value.length !== section.digits || !/^\d+$/.test(value))) return [];
  return values.length === section.count && new Set(values).size === section.count ? values : [];
}

function thaiDateLabel(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return `${day} ${thaiMonths[month - 1]} ${year + 543}`;
}

async function hash(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Sanook's result detail page publishes the complete nine-category L6 prize
 * list. It is a preliminary secondary source until GLO independently confirms it.
 * Partial reads accept only complete individual categories and reject placeholders.
 * Strict reads still require every category.
 */
export async function parseSanookFullDraw(html: string, drawDate: string, sourceUrl: string, allowPartial = false): Promise<FullPrizeDraw> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(drawDate)) throw new Error("Invalid Sanook draw date");
  const text = normalizeText(html);
  if (!text.includes(`งวดวันที่ ${thaiDateLabel(drawDate)}`)) {
    throw new Error("Sanook page date does not match the requested draw");
  }

  const located = sections.flatMap(section => {
    const match = section.pattern.exec(text);
    if (!match || match.index === undefined) return [];
    return [{ section, heading: match.index, start: match.index + match[0].length }];
  }).sort((a, b) => a.start - b.start);

  const parsed = new Map<string, string[]>();
  for (let index = 0; index < located.length; index++) {
    const current = located[index];
    const sectionEnd = located[index + 1]?.heading ?? text.length;
    parsed.set(String(current.section.key), sectionNumbers(text, current.section, current.start, sectionEnd));
  }

  const firstPrize = parsed.get("firstPrize")?.[0] ?? "";
  const last2 = parsed.get("last2")?.[0] ?? "";
  if (![...parsed.values()].some(numbers => numbers.length)) throw new Error("Sanook has no available prizes");
  const draw = {
    drawDate,
    firstPrize,
    nearFirst: parsed.get("nearFirst") ?? [],
    front3: parsed.get("front3") ?? [],
    last3: parsed.get("last3") ?? [],
    last2,
    secondPrize: parsed.get("secondPrize") ?? [],
    thirdPrize: parsed.get("thirdPrize") ?? [],
    fourthPrize: parsed.get("fourthPrize") ?? [],
    fifthPrize: parsed.get("fifthPrize") ?? [],
    source: "Sanook (preliminary)",
    sourceUrl,
    sourceHash: await hash(JSON.stringify({drawDate, prizes: [...parsed].filter(([, values]) => values.length).sort(([a], [b]) => a.localeCompare(b))})),
    verifiedAt: new Date().toISOString(),
  };
  const repeatedFifthPrize = draw.drawDate === "2019-08-01" && draw.fifthPrize.filter(number => number === "354809").length === 2;
  const counts = [
    [draw.nearFirst, 2, 6], [draw.front3, 2, 3], [draw.last3, 2, 3],
    [draw.secondPrize, 5, 6], [draw.thirdPrize, 10, 6], [draw.fourthPrize, 50, 6],
    [draw.fifthPrize, 100, 6, repeatedFifthPrize ? 99 : 100],
  ] as const;
  const complete = /^\d{6}$/.test(draw.firstPrize) && /^\d{2}$/.test(draw.last2) &&
    counts.every(([values, expected, digits, distinct = expected]) =>
      values.length === expected && new Set(values).size === distinct &&
      values.every(number => number.length === digits && /^\d+$/.test(number)));
  if (!complete && !allowPartial) throw new Error("Sanook page did not contain a complete, valid 173-number prize set");
  return { ...draw, completeness: complete ? "FULL_PRIZE_SET_VERIFIED" : "SUMMARY_VERIFIED" };
}

export async function fetchSanookFullDraw(drawDate: string): Promise<FullPrizeDraw> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(drawDate)) throw new Error("Invalid Sanook draw date");
  const [year, month, day] = drawDate.split("-");
  const thaiPath = `${day}${month}${Number(year) + 543}`;
  const sourceUrl = `${SANook_DETAIL_URL}/${thaiPath}/`;
  const response = await fetch(sourceUrl, {
    headers: {
      accept: "text/html,application/xhtml+xml",
      "user-agent": "Mozilla/5.0 (compatible; ThaiLottoInsight/3.2; +https://thai-lotto-insight.sharedbyatt.workers.dev)",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`Sanook HTTP ${response.status}`);
  const html = await response.text();
  if (html.length < 1000) throw new Error("Sanook returned an unexpectedly short page");
  return parseSanookFullDraw(html, drawDate, sourceUrl, true);
}

"use client";

import {ArrowLeft, ArrowRight, BadgeCheck, ChevronRight, TicketCheck} from "lucide-react";
import Link from "next/link";
import {useMemo, useRef, useState} from "react";
import {ticketCheckerHref} from "../lib/ticket-check-link";
import {p2} from "../lib/phase2-i18n";
import type {readPublicResults} from "../lib/public-draws";
import {AdSlot} from "./ad-slot";
import {useLanguage} from "./language-provider";
import {DataMeta, PublicPage} from "./public-shell";

type Data = Awaited<ReturnType<typeof readPublicResults>> | {
  status: "source_error";
  results: readonly [];
  dataMeta?: never;
  liveDraw?: never;
};

const pageSize = 10;
const monthOptions = Array.from({length: 12}, (_, index) => String(index + 1).padStart(2, "0"));
const archiveCopy = {
  en: {draws: "Draw history", date: "Draw date", older: "Older", newer: "Newer"},
  my: {draws: "ထီဖွင့်မှတ်တမ်း", date: "ထီဖွင့်ရက်", older: "ရက်ဟောင်း", newer: "ရက်သစ်"},
  th: {draws: "ประวัติผลรางวัล", date: "วันที่ออกรางวัล", older: "งวดเก่ากว่า", newer: "งวดใหม่กว่า"},
};

export default function ResultsPage({data}: {data: Data}) {
  const {language, t} = useLanguage();
  const copy = archiveCopy[language];
  const [year, setYear] = useState("all");
  const [month, setMonth] = useState("all");
  const [page, setPage] = useState(1);
  const listHeading = useRef<HTMLHeadingElement>(null);

  const years = useMemo(() => [...new Set(data.results.map(draw => draw.drawDate.slice(0, 4)))], [data.results]);
  const matches = data.results.filter(draw =>
    (year === "all" || draw.drawDate.slice(0, 4) === year) &&
    (month === "all" || draw.drawDate.slice(5, 7) === month),
  );
  const pageCount = Math.ceil(matches.length / pageSize);
  const currentPage = Math.min(page, Math.max(1, pageCount));
  const offset = (currentPage - 1) * pageSize;
  const pageDraws = matches.slice(offset, offset + pageSize);
  const latest = matches[0];
  const live = data.liveDraw;

  function goToPage(nextPage: number) {
    setPage(nextPage);
    listHeading.current?.focus();
  }

  return <PublicPage>
    <section className="results-archive mx-auto max-w-6xl px-4">
      <header className="archive-heading">
        <div>
          <h1>{p2(language,"archive")}</h1>
          <p><BadgeCheck size={15} aria-hidden="true"/>{p2(language,"verifiedOnly")}</p>
        </div>
        <Link className="archive-check-link" href={ticketCheckerHref()}>
          <TicketCheck size={17} aria-hidden="true"/>{t("navChecker")}
        </Link>
      </header>

      <AdSlot placement="results_inline"/>
      {live && <article className="panel-premium mb-6">
        <time className="font-bold" dateTime={live.drawDate}>{live.drawDate}</time>
        <p className="mt-2 text-sm">{live.source.split(" ")[0]}</p>
        <div className="my-4 flex flex-wrap gap-4 font-bold">
          {live.firstPrize && <span>{t("firstPrize")} {live.firstPrize}</span>}
          {live.front3.length > 0 && <span>{t("front3")} {live.front3.join(" · ")}</span>}
          {live.last3.length > 0 && <span>{t("last3")} {live.last3.join(" · ")}</span>}
          {live.last2 && <span>{t("last2")} {live.last2}</span>}
        </div>
        <Link href={`/results/${live.drawDate}`} className="badge">{p2(language,"viewDraw")}</Link>
        <Link href={ticketCheckerHref(live.drawDate)} className="ml-4 font-bold">{t("navChecker")}</Link>
      </article>}

      <div className="panel-premium archive-overview">
        <div className="archive-filters flex flex-wrap gap-3">
          <label className="text-sm font-bold text-[#56645c]">
            {p2(language,"year")}
            <select className="ml-2 rounded-xl border border-[#d1dbd4] bg-white px-3 py-2.5" value={year} onChange={event => {setYear(event.target.value); setPage(1);}}>
              <option value="all">{p2(language,"all")}</option>
              {years.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold text-[#56645c]">
            {p2(language,"month")}
            <select className="ml-2 rounded-xl border border-[#d1dbd4] bg-white px-3 py-2.5" value={month} onChange={event => {setMonth(event.target.value); setPage(1);}}>
              <option value="all">{p2(language,"all")}</option>
              {monthOptions.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>

        {latest && <div className="archive-latest mt-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <small>{p2(language,"latestInView")}</small>
            <div className="mt-2 flex flex-wrap items-baseline gap-4">
              <time className="font-bold" dateTime={latest.drawDate}>{latest.drawDate}</time>
              <span className="font-mono text-3xl font-black tracking-[.08em]">{latest.firstPrize}</span>
              <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-lg font-black">{t("last2")}: {latest.last2}</span>
            </div>
          </div>
          <Link className="rounded-xl px-4 py-2.5 text-center font-black" href={`/results/${latest.drawDate}`}>{p2(language,"viewDraw")} →</Link>
        </div>}

        <details className="archive-source">
          <summary>{t("source")}</summary>
          <DataMeta data={data}/>
        </details>
      </div>

      {pageDraws.length > 0 ? <section className="archive-history" aria-labelledby="archive-list-heading">
        <header>
          <h2 ref={listHeading} id="archive-list-heading" tabIndex={-1}>{copy.draws}</h2>
          <span className="archive-range" role="status">{offset + 1}–{offset + pageDraws.length} / {matches.length}</span>
        </header>
        <div className="archive-table-frame">
          <table className="archive-table" aria-labelledby="archive-list-heading">
            <thead>
              <tr>
                <th scope="col">{copy.date}</th>
                <th scope="col">{t("firstPrize")}</th>
                <th scope="col">{t("last2")}</th>
                <th scope="col"><span className="sr-only">{p2(language,"viewDraw")}</span></th>
              </tr>
            </thead>
            <tbody>
              {pageDraws.map(draw => <tr key={draw.drawDate}>
                <th scope="row"><time dateTime={draw.drawDate}>{draw.drawDate}</time></th>
                <td className="archive-number">{draw.firstPrize || "—"}</td>
                <td className="archive-number archive-last-two">{draw.last2 || "—"}</td>
                <td>
                  <Link href={`/results/${draw.drawDate}`} className="archive-draw-link" aria-label={`${p2(language,"viewDraw")} ${draw.drawDate}`}>
                    <ChevronRight size={19} aria-hidden="true"/>
                  </Link>
                </td>
              </tr>)}
            </tbody>
          </table>
        </div>
        {pageCount > 1 && <nav className="archive-pagination" aria-label={copy.draws}>
          <button type="button" disabled={currentPage === 1} onClick={() => goToPage(currentPage - 1)}>
            <ArrowLeft size={15} aria-hidden="true"/>{copy.newer}
          </button>
          <button type="button" disabled={currentPage === pageCount} onClick={() => goToPage(currentPage + 1)}>
            {copy.older}<ArrowRight size={15} aria-hidden="true"/>
          </button>
        </nav>}
      </section> : <div className="empty mt-8">{data.status === "source_error" ? t("sourceError") : t("noData")}</div>}
    </section>
  </PublicPage>;
}

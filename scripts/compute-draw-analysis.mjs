import {readFile, writeFile} from "node:fs/promises";
import {createServer} from "vite";

const [archiveFile, outputFile] = process.argv.slice(2);
const archive = JSON.parse(await readFile(archiveFile,"utf8"));
const draws = archive.results.map(({drawDate,last2,firstPrize}) => ({drawDate,last2,firstPrize}))
  .sort((a,b)=>a.drawDate.localeCompare(b.drawDate));
if (draws.length < 100 || draws.some((draw,index) =>
  !/^\d{4}-\d{2}-\d{2}$/.test(draw.drawDate) || !/^\d{2}$/.test(draw.last2) ||
  !/^\d{6}$/.test(draw.firstPrize) || draw.drawDate === draws[index-1]?.drawDate)) {
  throw new Error("Verified draw archive has unexpected records");
}

const vite = await createServer({appType:"custom",configFile:false,server:{middlewareMode:true,ws:false}});
try {
  const {prepareAnalysis} = await vite.ssrLoadModule("/lib/prepare-analysis.ts");
  await writeFile(outputFile,JSON.stringify(await prepareAnalysis(draws)));
} finally {
  await vite.close();
}

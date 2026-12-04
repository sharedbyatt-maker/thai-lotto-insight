import test from"node:test";import assert from"node:assert/strict";import{readFileSync,existsSync}from"node:fs";const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),"utf8");
test("footer links to independent attribution without repeating the notices",()=>{
  const shell=read("components/public-shell.tsx");
  const sources=read("app/data-sources/page.tsx");
  assert.doesNotMatch(shell,/commercialLicense|Independent informational website|t\("informational"\)/);
  assert.match(shell,/href="\/data-sources"/);
  assert.match(shell,/href="\/disclaimer"/);
  assert.doesNotMatch(sources,/commercialLicense/);
  assert.match(sources,/not affiliated with or endorsed by GLO/);
});
test("AdSense readiness pages have metadata and sitemap discovery",()=>{for(const route of["about","privacy","cookies","disclaimer","contact"]){assert.ok(existsSync(new URL(`../app/${route}/page.tsx`,import.meta.url)));assert.ok(existsSync(new URL(`../app/${route}/layout.tsx`,import.meta.url)));assert.match(read("app/sitemap.ts"),new RegExp(`/${route}`))}});
test("optional advertising storage is consent gated",()=>{const source=read("components/platform-quality.tsx");assert.match(source,/tl-cookie-consent/);assert.match(source,/Optional advertising cookies stay off/);assert.match(source,/essential/);assert.match(source,/accepted/)});
test("monetization requires data-license approval and unsafe ad code is absent",()=>{const source=read("lib/commercial.ts");assert.match(source,/COMMERCIAL_DATA_LICENSE_APPROVED/);assert.match(source,/ADS_PROVIDER_CONFIGURED/);const publicCode=["app/page.tsx","components/public-shell.tsx","components/platform-quality.tsx"].map(read).join("\n");assert.doesNotMatch(publicCode,/dangerouslySetInnerHTML|affiliate\s+(link|url)|betting operator/i)});
test("legal work cannot mutate locked prediction",()=>{const changed=["lib/legal-copy.ts","components/legal-page.tsx","components/platform-quality.tsx","lib/commercial.ts"].map(read).join("\n");assert.doesNotMatch(changed,/(UPDATE|DELETE FROM|INSERT INTO)\s+v3_predictions/i)});

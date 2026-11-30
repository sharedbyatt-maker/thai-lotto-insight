import {createHmac} from "node:crypto";

const deployCredential = process.env.CLOUDFLARE_API_TOKEN;
if (!deployCredential) throw new Error("Cloudflare deployment credential is required");
process.stdout.write(createHmac("sha256",deployCredential).update("thai-lotto-insight:publish-analysis:v1").digest("hex"));

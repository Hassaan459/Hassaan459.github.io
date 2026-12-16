// Fetches FixForFlex's public user numbers and writes data/stats.json.
// Run daily by .github/workflows/update-stats.yml. If a source fails, its last good numbers are kept.
import fs from "node:fs";

const FILE = new URL("../data/stats.json", import.meta.url);
const CHROME = "https://chromewebstore.google.com/detail/fixforflex/lpoiadgibcikiljlhhaampdcbdnjicga";
const AMO = "https://addons.mozilla.org/api/v5/addons/addon/fixforflex/";

const old = JSON.parse(fs.readFileSync(FILE, "utf8"));
const next = structuredClone(old);
const UA = { "user-agent": "Mozilla/5.0 (portfolio stats updater)", "accept-language": "en-US,en;q=0.9" };

async function chrome() {
  const html = await (await fetch(CHROME, { headers: UA })).text();
  // The listing shows e.g. "152 users" and "5.0 ... 5 ratings"
  const users = html.match(/>\s*([\d,]+)\+?\s*users?\s*</i) || html.match(/([\d,]+)\+?[\s\u00a0]+users/i);
  if (!users) {
    const hits = [...html.matchAll(/users/gi)].slice(0, 8).map((m) => JSON.stringify(html.slice(Math.max(0, m.index - 90), m.index + 30)));
    throw new Error("Chrome: user count not found. Page length " + html.length + ". Context: " + hits.join(" | "));
  }
  next.chrome.users = Number(users[1].replace(/,/g, ""));
  const rating = html.match(/"ratingValue"\s*:\s*"?([\d.]+)/) || html.match(/>([\d]\.[\d])<[^>]*>[^<]*<[^>]*>\s*★?/);
  if (rating) next.chrome.rating = Number(rating[1]);
  const count = html.match(/"ratingCount"\s*:\s*"?(\d+)/) || html.match(/([\d,]+)\s+ratings?/i);
  if (count) next.chrome.ratings = Number(count[1].replace(/,/g, ""));
}

async function firefox() {
  const r = await fetch(AMO, { headers: UA });
  if (!r.ok) throw new Error("Firefox: HTTP " + r.status);
  const a = await r.json();
  next.firefox.users = a.average_daily_users ?? next.firefox.users;
  next.firefox.downloads = a.weekly_downloads ?? next.firefox.downloads;
}

const results = await Promise.allSettled([chrome(), firefox()]);
results.forEach((r) => r.status === "rejected" && console.warn(String(r.reason)));

// Combined figure: Chrome users plus Firefox installs, whichever Firefox number is larger.
next.users = next.chrome.users + Math.max(next.firefox.users || 0, next.firefox.downloads || 0);
next.usersRounded = next.users >= 10 ? `${Math.floor(next.users / 10) * 10}+` : String(next.users);
const changed = JSON.stringify({ ...next, updated: 0 }) !== JSON.stringify({ ...old, updated: 0 });
next.updated = new Date().toISOString().slice(0, 10);
if (results.some((r) => r.status === "fulfilled")) fs.writeFileSync(FILE, JSON.stringify(next, null, 2) + "\n");
console.log(changed ? "Updated" : "No change in numbers", next);

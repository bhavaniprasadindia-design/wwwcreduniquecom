/**
 * Learning Engine — pure aggregation helpers (no I/O, no AI, credit-light).
 *
 * The real long-term advantage of the marketing engine is answering, from
 * CredUnique's OWN results:
 *   - Which topics generated the most enquiries?
 *   - Which platform produced the best-converting leads?
 *   - Which CTA performed best?
 *   - Which content format (carousel, reel, article) worked best?
 *   - Which posting time produced the highest engagement?
 *
 * These functions turn published posts + their recorded metrics into ranked
 * insights. Everything is deterministic arithmetic on rows already in the DB —
 * no model calls — so running the Learning page costs nothing in AI credits.
 */

export interface LearningPost {
  id: string;
  title: string;
  theme: string | null;
  format: string | null;
  cta_label: string | null;
  platforms: string[] | null;
  language: string | null;
  schedule_at: string | null;
  status: string;
  campaign_name: string | null;
}

export interface LearningMetric {
  post_id: string;
  platform: string;
  reach: number | null;
  impressions?: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  clicks: number | null;
  leads_count: number | null;
  notes?: string | null;
  recorded_at: string;
}

export interface Totals {
  posts: number;
  measuredPosts: number;
  reach: number;
  engagement: number;
  clicks: number;
  leads: number;
  engagementRate: number; // engagement / reach
  leadRate: number; // leads / reach
}

export interface GroupStat {
  key: string;
  posts: number;
  reach: number;
  engagement: number;
  clicks: number;
  leads: number;
  engagementRate: number; // engagement / reach
  leadConversion: number; // leads / reach (proxy for quality of audience converted)
}

export interface TimeStat {
  key: string; // weekday name or hour bucket label
  index: number; // sort order
  posts: number;
  engagement: number;
  leads: number;
  reach: number;
  engagementRate: number;
}

export interface PostStat extends GroupStat {
  id: string;
  title: string;
  status: string;
  platforms: string[];
}

export interface LearningInsights {
  totals: Totals;
  byTopic: GroupStat[];
  byPlatform: GroupStat[];
  byFormat: GroupStat[];
  byCta: GroupStat[];
  byWeekday: TimeStat[];
  byHourBucket: TimeStat[];
  topPosts: PostStat[];
}

const n = (v: number | null | undefined): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const engagementOf = (m: LearningMetric): number => n(m.likes) + n(m.comments) + n(m.shares);
// Prefer impressions as the rate denominator when available; fall back to reach.
const viewsOf = (m: LearningMetric): number => (n(m.impressions) > 0 ? n(m.impressions) : n(m.reach));
const rate = (num: number, den: number): number => (den > 0 ? num / den : 0);

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const HOUR_BUCKETS: { label: string; from: number; to: number }[] = [
  { label: "Early (12am–6am)", from: 0, to: 5 },
  { label: "Morning (6am–12pm)", from: 6, to: 11 },
  { label: "Afternoon (12pm–5pm)", from: 12, to: 16 },
  { label: "Evening (5pm–9pm)", from: 17, to: 20 },
  { label: "Night (9pm–12am)", from: 21, to: 23 },
];

interface Acc {
  posts: Set<string>;
  reach: number;
  views: number; // impressions where available, else reach — denominator for rates
  engagement: number;
  clicks: number;
  leads: number;
}

const newAcc = (): Acc => ({ posts: new Set(), reach: 0, views: 0, engagement: 0, clicks: 0, leads: 0 });

const finalize = (key: string, a: Acc): GroupStat => ({
  key,
  posts: a.posts.size,
  reach: a.reach,
  engagement: a.engagement,
  clicks: a.clicks,
  leads: a.leads,
  engagementRate: rate(a.engagement, a.views),
  leadConversion: rate(a.leads, a.views),
});

function groupBy(
  metrics: LearningMetric[],
  keyFor: (m: LearningMetric) => string | null,
): GroupStat[] {
  const map = new Map<string, Acc>();
  for (const m of metrics) {
    const key = keyFor(m);
    if (!key) continue;
    let acc = map.get(key);
    if (!acc) {
      acc = newAcc();
      map.set(key, acc);
    }
    acc.posts.add(m.post_id);
    acc.reach += n(m.reach);
    acc.views += viewsOf(m);
    acc.engagement += engagementOf(m);
    acc.clicks += n(m.clicks);
    acc.leads += n(m.leads_count);
  }
  return Array.from(map.entries())
    .map(([k, a]) => finalize(k, a))
    .sort((x, y) => y.leads - x.leads || y.engagement - x.engagement);
}

/**
 * Build the full insight set from posts and their recorded metrics.
 * Posts without metrics still count toward total posts but not toward any
 * performance group (you can't learn from a post you haven't measured).
 */
export function buildInsights(posts: LearningPost[], metrics: LearningMetric[]): LearningInsights {
  const postById = new Map(posts.map((p) => [p.id, p]));
  // Only learn from metrics whose post still exists.
  const valid = metrics.filter((m) => postById.has(m.post_id));

  const totalsAcc = newAcc();
  for (const m of valid) {
    totalsAcc.posts.add(m.post_id);
    totalsAcc.reach += n(m.reach);
    totalsAcc.views += viewsOf(m);
    totalsAcc.engagement += engagementOf(m);
    totalsAcc.clicks += n(m.clicks);
    totalsAcc.leads += n(m.leads_count);
  }

  const totals: Totals = {
    posts: posts.length,
    measuredPosts: totalsAcc.posts.size,
    reach: totalsAcc.reach,
    engagement: totalsAcc.engagement,
    clicks: totalsAcc.clicks,
    leads: totalsAcc.leads,
    engagementRate: rate(totalsAcc.engagement, totalsAcc.views),
    leadRate: rate(totalsAcc.leads, totalsAcc.views),
  };

  const byTopic = groupBy(valid, (m) => {
    const p = postById.get(m.post_id);
    return p?.theme?.trim() || p?.title?.trim() || null;
  });

  const byPlatform = groupBy(valid, (m) => m.platform?.trim() || null);

  const byFormat = groupBy(valid, (m) => postById.get(m.post_id)?.format?.trim() || null);

  const byCta = groupBy(valid, (m) => postById.get(m.post_id)?.cta_label?.trim() || null);

  // Posting time — anchored on the post's scheduled time.
  const weekdayMap = new Map<number, Acc>();
  const bucketMap = new Map<number, Acc>();
  for (const m of valid) {
    const p = postById.get(m.post_id);
    if (!p?.schedule_at) continue;
    const d = new Date(p.schedule_at);
    if (Number.isNaN(d.getTime())) continue;
    const wd = d.getDay();
    const hr = d.getHours();
    const bucketIdx = HOUR_BUCKETS.findIndex((b) => hr >= b.from && hr <= b.to);

    let wacc = weekdayMap.get(wd);
    if (!wacc) {
      wacc = newAcc();
      weekdayMap.set(wd, wacc);
    }
    wacc.posts.add(m.post_id);
    wacc.reach += n(m.reach);
    wacc.views += viewsOf(m);
    wacc.engagement += engagementOf(m);
    wacc.leads += n(m.leads_count);

    if (bucketIdx >= 0) {
      let bacc = bucketMap.get(bucketIdx);
      if (!bacc) {
        bacc = newAcc();
        bucketMap.set(bucketIdx, bacc);
      }
      bacc.posts.add(m.post_id);
      bacc.reach += n(m.reach);
      bacc.views += viewsOf(m);
      bacc.engagement += engagementOf(m);
      bacc.leads += n(m.leads_count);
    }
  }

  const byWeekday: TimeStat[] = Array.from(weekdayMap.entries())
    .map(([idx, a]) => ({
      key: WEEKDAYS[idx],
      index: idx,
      posts: a.posts.size,
      engagement: a.engagement,
      leads: a.leads,
      reach: a.reach,
      engagementRate: rate(a.engagement, a.views),
    }))
    .sort((x, y) => x.index - y.index);

  const byHourBucket: TimeStat[] = Array.from(bucketMap.entries())
    .map(([idx, a]) => ({
      key: HOUR_BUCKETS[idx].label,
      index: idx,
      posts: a.posts.size,
      engagement: a.engagement,
      leads: a.leads,
      reach: a.reach,
      engagementRate: rate(a.engagement, a.views),
    }))
    .sort((x, y) => x.index - y.index);

  // Top posts — aggregate metrics across platforms per post.
  const perPost = new Map<string, Acc>();
  for (const m of valid) {
    let acc = perPost.get(m.post_id);
    if (!acc) {
      acc = newAcc();
      perPost.set(m.post_id, acc);
    }
    acc.posts.add(m.post_id);
    acc.reach += n(m.reach);
    acc.views += viewsOf(m);
    acc.engagement += engagementOf(m);
    acc.clicks += n(m.clicks);
    acc.leads += n(m.leads_count);
  }
  const topPosts: PostStat[] = Array.from(perPost.entries())
    .map(([id, a]) => {
      const p = postById.get(id);
      return {
        ...finalize(p?.title || "Untitled", a),
        id,
        title: p?.title || "Untitled",
        status: p?.status || "",
        platforms: p?.platforms ?? [],
      };
    })
    .sort((x, y) => y.leads - x.leads || y.engagement - x.engagement)
    .slice(0, 10);

  return { totals, byTopic, byPlatform, byFormat, byCta, byWeekday, byHourBucket, topPosts };
}

export const FORMAT_OPTIONS = [
  "image",
  "carousel",
  "reel",
  "video",
  "article",
  "text",
  "story",
] as const;

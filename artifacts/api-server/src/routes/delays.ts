import { Router, type IRouter } from "express";
import { db, delayInfoTable } from "@workspace/db";
import { desc, sql, count, avg, max } from "drizzle-orm";
import {
  GetDelaysResponse,
  GetDelayRankingQueryParams,
  GetDelayRankingResponse,
  FetchLatestDelaysResponse,
} from "@workspace/api-zod";
import { scrapeYahooTransit } from "../lib/trainScraper.js";

const router: IRouter = Router();

router.get("/delays", async (_req, res): Promise<void> => {
  const delays = await db
    .select()
    .from(delayInfoTable)
    .orderBy(desc(delayInfoTable.fetchedAt))
    .limit(200);
  res.json(GetDelaysResponse.parse(delays));
});

router.get("/delays/ranking", async (req, res): Promise<void> => {
  const params = GetDelayRankingQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const rankingType = params.data.type ?? "line";
  const limit = params.data.limit ?? 20;

  if (rankingType === "station") {
    const rows = await db
      .select({
        name: delayInfoTable.stationName,
        companyName: delayInfoTable.companyName,
        delayCount: count(delayInfoTable.id),
        avgDelayMinutes: avg(delayInfoTable.delayMinutes),
        maxDelayMinutes: max(delayInfoTable.delayMinutes),
        lat: delayInfoTable.lat,
        lng: delayInfoTable.lng,
      })
      .from(delayInfoTable)
      .where(sql`${delayInfoTable.stationName} IS NOT NULL`)
      .groupBy(
        delayInfoTable.stationName,
        delayInfoTable.companyName,
        delayInfoTable.lat,
        delayInfoTable.lng,
      )
      .orderBy(desc(count(delayInfoTable.id)))
      .limit(limit);

    const ranked = rows.map((r, i) => ({
      rank: i + 1,
      name: r.name ?? "不明駅",
      type: "station",
      companyName: r.companyName,
      delayCount: Number(r.delayCount),
      avgDelayMinutes: r.avgDelayMinutes ? Number(r.avgDelayMinutes) : null,
      maxDelayMinutes: r.maxDelayMinutes ?? null,
      lat: r.lat ?? null,
      lng: r.lng ?? null,
      recentCauses: [],
    }));

    res.json(GetDelayRankingResponse.parse(ranked));
    return;
  }

  const rows = await db
    .select({
      name: delayInfoTable.lineName,
      companyName: delayInfoTable.companyName,
      delayCount: count(delayInfoTable.id),
      avgDelayMinutes: avg(delayInfoTable.delayMinutes),
      maxDelayMinutes: max(delayInfoTable.delayMinutes),
      lat: delayInfoTable.lat,
      lng: delayInfoTable.lng,
    })
    .from(delayInfoTable)
    .groupBy(
      delayInfoTable.lineName,
      delayInfoTable.companyName,
      delayInfoTable.lat,
      delayInfoTable.lng,
    )
    .orderBy(desc(count(delayInfoTable.id)))
    .limit(limit);

  const ranked = rows.map((r, i) => ({
    rank: i + 1,
    name: r.name,
    type: "line",
    companyName: r.companyName,
    delayCount: Number(r.delayCount),
    avgDelayMinutes: r.avgDelayMinutes ? Number(r.avgDelayMinutes) : null,
    maxDelayMinutes: r.maxDelayMinutes ?? null,
    lat: r.lat ?? null,
    lng: r.lng ?? null,
    recentCauses: [],
  }));

  res.json(GetDelayRankingResponse.parse(ranked));
});

router.post("/delays/fetch", async (_req, res): Promise<void> => {
  try {
    const count = await fetchAndStoreDelays();
    res.json(
      FetchLatestDelaysResponse.parse({
        success: true,
        fetchedCount: count,
        message: `${count}件の遅延情報を取得しました`,
      }),
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "取得に失敗しました";
    res.json(
      FetchLatestDelaysResponse.parse({
        success: false,
        fetchedCount: 0,
        message,
      }),
    );
  }
});

async function fetchAndStoreDelays(): Promise<number> {
  const scraped = await scrapeYahooTransit();

  if (scraped.length === 0) {
    return 0;
  }

  const now = new Date();
  const rows = scraped.map((item) => ({
    lineName: item.lineName,
    companyName: item.companyName,
    status: item.status,
    description: item.description ?? null,
    cause: item.cause ?? null,
    delayMinutes: null,
    lat: item.lat ?? null,
    lng: item.lng ?? null,
    source: "yahoo-transit",
    fetchedAt: now,
  }));

  await db.insert(delayInfoTable).values(rows);
  return rows.length;
}

export default router;

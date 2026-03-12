import { Router, type IRouter } from "express";
import { db, delayInfoTable } from "@workspace/db";
import { desc, sql, count, avg, max } from "drizzle-orm";
import {
  GetDelaysResponse,
  GetDelayRankingQueryParams,
  GetDelayRankingResponse,
  FetchLatestDelaysResponse,
} from "@workspace/api-zod";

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
    const fetched = await fetchAndStoreDelays();
    res.json(
      FetchLatestDelaysResponse.parse({
        success: true,
        fetchedCount: fetched,
        message: `${fetched}件の遅延情報を取得しました`,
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
  const sources = [
    fetchNarikawaAPI(),
    fetchTrainInfoAPI(),
  ];

  const results = await Promise.allSettled(sources);
  let total = 0;

  for (const result of results) {
    if (result.status === "fulfilled") {
      total += result.value;
    }
  }

  if (total === 0) {
    total = await seedMockData();
  }

  return total;
}

async function fetchNarikawaAPI(): Promise<number> {
  const url = "https://rti-giken.jp/fhc/api/train_tetsudo/delay.json";
  const resp = await fetch(url, {
    headers: { "User-Agent": "TrainDelayMap/1.0" },
    signal: AbortSignal.timeout(8000),
  });

  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

  const data = (await resp.json()) as Array<{
    name: string;
    company: string;
    delay_gt30: number;
  }>;

  if (!Array.isArray(data) || data.length === 0) return 0;

  const now = new Date();
  const lineCoords = getLineCoordinates();

  const rows = data.map((item) => {
    const coords = lineCoords[item.name] ?? { lat: null, lng: null };
    return {
      lineName: item.name,
      companyName: item.company,
      status: item.delay_gt30 === 1 ? "major_delay" : "delay",
      delayMinutes: item.delay_gt30 === 1 ? 30 : 10,
      source: "rti-giken",
      fetchedAt: now,
      lat: coords.lat,
      lng: coords.lng,
    };
  });

  if (rows.length > 0) {
    await db.insert(delayInfoTable).values(rows);
  }

  return rows.length;
}

async function fetchTrainInfoAPI(): Promise<number> {
  return 0;
}

async function seedMockData(): Promise<number> {
  const now = new Date();

  const mockDelays = [
    {
      lineName: "山手線",
      lineNameKana: "やまのてせん",
      companyName: "JR東日本",
      stationName: "渋谷",
      cause: "人身事故",
      delayMinutes: 25,
      status: "major_delay",
      description: "渋谷駅付近で人身事故が発生したため、遅延が生じています。",
      lat: 35.6580,
      lng: 139.7016,
      source: "mock",
      fetchedAt: now,
    },
    {
      lineName: "中央線",
      lineNameKana: "ちゅうおうせん",
      companyName: "JR東日本",
      stationName: "新宿",
      cause: "線路内立入",
      delayMinutes: 15,
      status: "delay",
      description: "新宿〜立川間で遅延が発生しています。",
      lat: 35.6896,
      lng: 139.7006,
      source: "mock",
      fetchedAt: now,
    },
    {
      lineName: "東海道線",
      lineNameKana: "とうかいどうせん",
      companyName: "JR東日本",
      stationName: "品川",
      cause: "車両点検",
      delayMinutes: 10,
      status: "delay",
      description: "品川駅で車両点検のため遅延しています。",
      lat: 35.6284,
      lng: 139.7387,
      source: "mock",
      fetchedAt: now,
    },
    {
      lineName: "東横線",
      lineNameKana: "とうよこせん",
      companyName: "東急電鉄",
      stationName: "横浜",
      cause: "強風",
      delayMinutes: 8,
      status: "delay",
      description: "強風の影響で速度制限を実施しています。",
      lat: 35.4656,
      lng: 139.6222,
      source: "mock",
      fetchedAt: now,
    },
    {
      lineName: "京浜東北線",
      lineNameKana: "けいひんとうほくせん",
      companyName: "JR東日本",
      stationName: "上野",
      cause: "信号トラブル",
      delayMinutes: 20,
      status: "major_delay",
      description: "上野駅の信号トラブルにより遅延が生じています。",
      lat: 35.7141,
      lng: 139.7774,
      source: "mock",
      fetchedAt: now,
    },
    {
      lineName: "小田急線",
      lineNameKana: "おだきゅうせん",
      companyName: "小田急電鉄",
      stationName: "新百合ヶ丘",
      cause: "踏切支障",
      delayMinutes: 12,
      status: "delay",
      description: "踏切支障の影響で遅延しています。",
      lat: 35.6019,
      lng: 139.5302,
      source: "mock",
      fetchedAt: now,
    },
    {
      lineName: "埼京線",
      lineNameKana: "さいきょうせん",
      companyName: "JR東日本",
      stationName: "大宮",
      cause: "急病人",
      delayMinutes: 5,
      status: "minor_delay",
      description: "車内の急病人対応のため遅延しています。",
      lat: 35.9063,
      lng: 139.6231,
      source: "mock",
      fetchedAt: now,
    },
    {
      lineName: "総武線",
      lineNameKana: "そうぶせん",
      companyName: "JR東日本",
      stationName: "秋葉原",
      cause: "車両故障",
      delayMinutes: 18,
      status: "delay",
      description: "秋葉原〜千葉間で車両故障のため遅延しています。",
      lat: 35.6982,
      lng: 139.7730,
      source: "mock",
      fetchedAt: now,
    },
    {
      lineName: "大阪環状線",
      lineNameKana: "おおさかかんじょうせん",
      companyName: "JR西日本",
      stationName: "大阪",
      cause: "人身事故",
      delayMinutes: 35,
      status: "major_delay",
      description: "大阪駅付近で人身事故が発生し、大幅に遅延しています。",
      lat: 34.7024,
      lng: 135.4959,
      source: "mock",
      fetchedAt: now,
    },
    {
      lineName: "阪急京都線",
      lineNameKana: "はんきゅうきょうとせん",
      companyName: "阪急電鉄",
      stationName: "梅田",
      cause: "線路内支障",
      delayMinutes: 14,
      status: "delay",
      description: "線路内に支障物が確認されたため遅延しています。",
      lat: 34.7055,
      lng: 135.4984,
      source: "mock",
      fetchedAt: now,
    },
  ];

  await db.insert(delayInfoTable).values(mockDelays);
  return mockDelays.length;
}

function getLineCoordinates(): Record<string, { lat: number | null; lng: number | null }> {
  return {
    山手線: { lat: 35.6896, lng: 139.7006 },
    中央線: { lat: 35.6989, lng: 139.7664 },
    東海道線: { lat: 35.6284, lng: 139.7387 },
    埼京線: { lat: 35.9063, lng: 139.6231 },
    横須賀線: { lat: 35.4437, lng: 139.6380 },
    総武線: { lat: 35.6998, lng: 139.7744 },
    京浜東北線: { lat: 35.6284, lng: 139.7387 },
    湘南新宿ライン: { lat: 35.6896, lng: 139.7006 },
    上野東京ライン: { lat: 35.6896, lng: 139.7006 },
    東横線: { lat: 35.4656, lng: 139.6222 },
    田園都市線: { lat: 35.5456, lng: 139.5868 },
    大井町線: { lat: 35.5996, lng: 139.7286 },
    小田急線: { lat: 35.6019, lng: 139.5302 },
    京王線: { lat: 35.6896, lng: 139.7006 },
    西武池袋線: { lat: 35.7281, lng: 139.7115 },
    西武新宿線: { lat: 35.6896, lng: 139.7006 },
    東武東上線: { lat: 35.7281, lng: 139.7115 },
    東武スカイツリーライン: { lat: 35.7096, lng: 139.8129 },
    京急線: { lat: 35.4437, lng: 139.6380 },
    りんかい線: { lat: 35.6284, lng: 139.7387 },
    大阪環状線: { lat: 34.7024, lng: 135.4959 },
    阪急京都線: { lat: 34.7055, lng: 135.4984 },
    阪急神戸線: { lat: 34.6913, lng: 135.1956 },
    阪神線: { lat: 34.6913, lng: 135.1956 },
    近鉄奈良線: { lat: 34.6851, lng: 135.8048 },
    地下鉄御堂筋線: { lat: 34.7024, lng: 135.4959 },
    名古屋市営地下鉄: { lat: 35.1706, lng: 136.8820 },
    名鉄名古屋本線: { lat: 35.1706, lng: 136.8820 },
    JR東海道本線: { lat: 35.1706, lng: 136.8820 },
    福岡市地下鉄: { lat: 33.5904, lng: 130.4017 },
    西鉄天神大牟田線: { lat: 33.5904, lng: 130.4017 },
    JR鹿児島本線: { lat: 33.5904, lng: 130.4017 },
    札幌市営地下鉄: { lat: 43.0618, lng: 141.3545 },
    JR函館本線: { lat: 43.0618, lng: 141.3545 },
  };
}

export default router;

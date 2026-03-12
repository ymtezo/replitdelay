interface ScrapedDelay {
  lineName: string;
  companyName: string;
  status: string;
  description: string | null;
  cause: string | null;
  lat: number | null;
  lng: number | null;
}

const YAHOO_AREAS = [1, 2, 3, 4, 5, 6, 7, 8];

export async function scrapeYahooTransit(): Promise<ScrapedDelay[]> {
  const results: ScrapedDelay[] = [];

  await Promise.all(
    YAHOO_AREAS.map(async (area) => {
      try {
        const resp = await fetch(
          `https://transit.yahoo.co.jp/traininfo/area/${area}/`,
          {
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
              "Accept-Language": "ja,en;q=0.9",
              Accept: "text/html,application/xhtml+xml",
            },
            signal: AbortSignal.timeout(10000),
          },
        );

        if (!resp.ok) return;
        const html = await resp.text();

        const troubled = parseDelayTable(html);
        results.push(...troubled);
      } catch {
      }
    }),
  );

  return deduplicateByLine(results);
}

function parseDelayTable(html: string): ScrapedDelay[] {
  const delays: ScrapedDelay[] = [];

  const sectionMatch = html.match(
    /class="elmTblLstLine trouble">([\s\S]*?)<\/div>/,
  );
  if (!sectionMatch) return delays;

  const section = sectionMatch[1];

  const rowRegex =
    /<tr><td><a[^>]*>([^<]+)<\/a><\/td><td><span[^>]*><\/span><span[^>]*>([^<]+)<\/span><\/td><td>([^<]*)<\/td><\/tr>/g;
  let match: RegExpExecArray | null;

  while ((match = rowRegex.exec(section)) !== null) {
    const lineName = match[1].trim();
    const statusText = match[2].trim();
    const description = match[3].trim() || null;

    const cause = extractCause(description ?? "");
    const coords = LINE_COORDINATES[lineName] ?? LINE_COORDINATES[normalizeLineName(lineName)];
    const companyName = getCompanyName(lineName);

    delays.push({
      lineName,
      companyName,
      status: mapStatus(statusText),
      description,
      cause,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
    });
  }

  return delays;
}

function normalizeLineName(name: string): string {
  return name.replace(/\[.*?\]/, "").replace(/（.*?）/, "").trim();
}

function extractCause(description: string): string | null {
  const causes = [
    "人身事故",
    "線路内立入",
    "車両故障",
    "信号トラブル",
    "信号機故障",
    "踏切支障",
    "踏切安全確認",
    "強風",
    "大雨",
    "大雪",
    "地震",
    "落石",
    "土砂崩れ",
    "停電",
    "架線支障",
    "急病人",
    "線路障害",
    "ポイント故障",
    "車両点検",
    "火災",
    "落雷",
    "工事",
    "輸送障害",
    "線路内",
    "運転見合わせ",
  ];

  for (const cause of causes) {
    if (description.includes(cause)) return cause;
  }
  return null;
}

function mapStatus(text: string): string {
  if (text.includes("見合わせ")) return "suspended";
  if (text.includes("遅延")) return "delay";
  if (text.includes("運転状況")) return "trouble";
  if (text.includes("乱れ")) return "trouble";
  if (text.includes("一部")) return "partial";
  return "trouble";
}

function deduplicateByLine(delays: ScrapedDelay[]): ScrapedDelay[] {
  const seen = new Set<string>();
  return delays.filter((d) => {
    if (seen.has(d.lineName)) return false;
    seen.add(d.lineName);
    return true;
  });
}

function getCompanyName(lineName: string): string {
  const name = lineName.toLowerCase();

  if (name.includes("jr") || lineName.includes("東日本") || lineName.includes("西日本") ||
    lineName.includes("東海道本線") || lineName.includes("中央本線") ||
    lineName.includes("山手線") || lineName.includes("京浜東北") ||
    lineName.includes("総武") || lineName.includes("埼京") ||
    lineName.includes("高崎") || lineName.includes("宇都宮") ||
    lineName.includes("上野東京") || lineName.includes("湘南新宿") ||
    lineName.includes("横須賀") || lineName.includes("内房") ||
    lineName.includes("外房") || lineName.includes("成田") ||
    lineName.includes("武蔵野") || lineName.includes("南武") ||
    lineName.includes("横浜線") || lineName.includes("鶴見") ||
    lineName.includes("常磐") || lineName.includes("水戸") ||
    lineName.includes("仙石") || lineName.includes("石巻") ||
    lineName.includes("花輪") || lineName.includes("大湊") ||
    lineName.includes("五能") || lineName.includes("奥羽") ||
    lineName.includes("釧網") || lineName.includes("函館") ||
    lineName.includes("宗谷") || lineName.includes("根室") ||
    lineName.includes("石北") || lineName.includes("室蘭") ||
    lineName.includes("千歳") || lineName.includes("日高")
  ) {
    if (lineName.includes("豊橋") || lineName.includes("米原") || lineName.includes("名古屋") ||
      lineName.includes("東海道本線[")) return "JR東海";
    if (lineName.includes("大阪") || lineName.includes("京都") || lineName.includes("神戸") ||
      lineName.includes("姫路") || lineName.includes("奈良") || lineName.includes("和歌山") ||
      lineName.includes("琵琶湖") || lineName.includes("湖西") || lineName.includes("草津") ||
      lineName.includes("山陰") || lineName.includes("山陽")) return "JR西日本";
    if (lineName.includes("釧網") || lineName.includes("函館") || lineName.includes("宗谷") ||
      lineName.includes("根室") || lineName.includes("石北") || lineName.includes("室蘭") ||
      lineName.includes("千歳") || lineName.includes("日高") || lineName.includes("札幌")) return "JR北海道";
    if (lineName.includes("仙台") || lineName.includes("仙石") || lineName.includes("石巻") ||
      lineName.includes("花輪") || lineName.includes("大湊") || lineName.includes("五能") ||
      lineName.includes("奥羽") || lineName.includes("東北本線")) return "JR東日本";
    return "JR東日本";
  }
  if (lineName.includes("東急")) return "東急電鉄";
  if (lineName.includes("小田急")) return "小田急電鉄";
  if (lineName.includes("京王")) return "京王電鉄";
  if (lineName.includes("西武")) return "西武鉄道";
  if (lineName.includes("東武")) return "東武鉄道";
  if (lineName.includes("京急")) return "京浜急行電鉄";
  if (lineName.includes("京成")) return "京成電鉄";
  if (lineName.includes("相模鉄道") || lineName.includes("相鉄")) return "相模鉄道";
  if (lineName.includes("東京メトロ") || lineName.includes("有楽町") || lineName.includes("丸ノ内") ||
    lineName.includes("銀座線") || lineName.includes("日比谷") || lineName.includes("東西線") ||
    lineName.includes("千代田") || lineName.includes("南北線") || lineName.includes("副都心")) return "東京メトロ";
  if (lineName.includes("都営") || lineName.includes("浅草線") || lineName.includes("三田線") ||
    lineName.includes("新宿線") || lineName.includes("大江戸線")) return "東京都交通局";
  if (lineName.includes("りんかい")) return "東京臨海高速鉄道";
  if (lineName.includes("ゆりかもめ")) return "ゆりかもめ";
  if (lineName.includes("阪急")) return "阪急電鉄";
  if (lineName.includes("阪神")) return "阪神電気鉄道";
  if (lineName.includes("近鉄") || lineName.includes("近畿日本")) return "近畿日本鉄道";
  if (lineName.includes("南海")) return "南海電気鉄道";
  if (lineName.includes("京阪")) return "京阪電気鉄道";
  if (lineName.includes("地下鉄") && lineName.includes("大阪")) return "大阪市高速電気軌道";
  if (lineName.includes("名鉄") || lineName.includes("名古屋鉄道")) return "名古屋鉄道";
  if (lineName.includes("名古屋市営") || (lineName.includes("地下鉄") && lineName.includes("名"))) return "名古屋市交通局";
  if (lineName.includes("西鉄")) return "西日本鉄道";
  if (lineName.includes("福岡市地下鉄")) return "福岡市交通局";
  if (lineName.includes("札幌市営") || (lineName.includes("地下鉄") && lineName.includes("札"))) return "札幌市交通局";
  return "その他";
}

const LINE_COORDINATES: Record<string, { lat: number; lng: number }> = {
  山手線: { lat: 35.6896, lng: 139.7006 },
  "中央本線": { lat: 35.6989, lng: 139.7664 },
  "中央線": { lat: 35.6989, lng: 139.7664 },
  "中央総武線(各停)": { lat: 35.6989, lng: 139.7664 },
  "中央総武線（各停）": { lat: 35.6989, lng: 139.7664 },
  "東海道本線[東京～熱海]": { lat: 35.4437, lng: 139.6380 },
  "東海道本線": { lat: 35.4437, lng: 139.6380 },
  "東海道本線[豊橋～米原]": { lat: 34.9756, lng: 137.0965 },
  "東海道本線[米原～神戸]": { lat: 34.9500, lng: 135.5000 },
  "埼京線": { lat: 35.9063, lng: 139.6231 },
  "横須賀線": { lat: 35.4437, lng: 139.6380 },
  "総武線": { lat: 35.6998, lng: 139.7744 },
  "総武本線": { lat: 35.6998, lng: 139.7744 },
  "京浜東北線": { lat: 35.6284, lng: 139.7387 },
  "湘南新宿ライン": { lat: 35.6896, lng: 139.7006 },
  "上野東京ライン": { lat: 35.7141, lng: 139.7774 },
  "武蔵野線": { lat: 35.7600, lng: 139.7900 },
  "南武線": { lat: 35.5700, lng: 139.6500 },
  "横浜線": { lat: 35.4440, lng: 139.6380 },
  "常磐線": { lat: 35.8700, lng: 140.0000 },
  "高崎線": { lat: 36.3910, lng: 139.0600 },
  "宇都宮線": { lat: 36.5580, lng: 139.8830 },
  "内房線": { lat: 35.3000, lng: 139.9000 },
  "外房線": { lat: 35.4000, lng: 140.2000 },
  "成田線": { lat: 35.7800, lng: 140.3200 },
  "東急東横線": { lat: 35.4656, lng: 139.6222 },
  "東急田園都市線": { lat: 35.5456, lng: 139.5868 },
  "東急大井町線": { lat: 35.5996, lng: 139.7286 },
  "東急目黒線": { lat: 35.5800, lng: 139.7000 },
  "東急池上線": { lat: 35.5500, lng: 139.7100 },
  "東急世田谷線": { lat: 35.6400, lng: 139.6400 },
  "東急多摩川線": { lat: 35.5700, lng: 139.6800 },
  "小田急小田原線": { lat: 35.6019, lng: 139.5302 },
  "小田急江ノ島線": { lat: 35.4010, lng: 139.4400 },
  "小田急多摩線": { lat: 35.6300, lng: 139.4500 },
  "京王線": { lat: 35.6396, lng: 139.5800 },
  "京王相模原線": { lat: 35.5700, lng: 139.4600 },
  "京王井の頭線": { lat: 35.6600, lng: 139.6300 },
  "西武池袋線": { lat: 35.7281, lng: 139.7115 },
  "西武新宿線": { lat: 35.7100, lng: 139.6200 },
  "西武拝島線": { lat: 35.7200, lng: 139.4800 },
  "西武多摩湖線": { lat: 35.7200, lng: 139.4800 },
  "東武東上線": { lat: 35.9500, lng: 139.4800 },
  "東武スカイツリーライン": { lat: 35.7096, lng: 139.8129 },
  "東武伊勢崎線": { lat: 35.7096, lng: 139.8129 },
  "東武日光線": { lat: 36.4500, lng: 139.6400 },
  "京急本線": { lat: 35.4437, lng: 139.6380 },
  "京急線": { lat: 35.4437, lng: 139.6380 },
  "京成本線": { lat: 35.7000, lng: 139.9000 },
  "相模鉄道本線": { lat: 35.4660, lng: 139.3900 },
  "相鉄線": { lat: 35.4660, lng: 139.3900 },
  "りんかい線": { lat: 35.6100, lng: 139.7750 },
  "銀座線": { lat: 35.6896, lng: 139.7006 },
  "丸ノ内線": { lat: 35.7000, lng: 139.7500 },
  "日比谷線": { lat: 35.6600, lng: 139.7500 },
  "東西線": { lat: 35.6900, lng: 139.8200 },
  "千代田線": { lat: 35.7300, lng: 139.7800 },
  "有楽町線": { lat: 35.7000, lng: 139.7200 },
  "半蔵門線": { lat: 35.6500, lng: 139.7200 },
  "南北線": { lat: 35.7200, lng: 139.7000 },
  "副都心線": { lat: 35.7200, lng: 139.7100 },
  "都営浅草線": { lat: 35.6500, lng: 139.7500 },
  "都営三田線": { lat: 35.7300, lng: 139.7300 },
  "都営新宿線": { lat: 35.6900, lng: 139.7600 },
  "都営大江戸線": { lat: 35.6900, lng: 139.7200 },
  "大阪環状線": { lat: 34.7024, lng: 135.4959 },
  "阪急京都線": { lat: 34.9000, lng: 135.6400 },
  "阪急神戸線": { lat: 34.6913, lng: 135.1956 },
  "阪急宝塚線": { lat: 34.8000, lng: 135.4000 },
  "阪急千里線": { lat: 34.8000, lng: 135.5000 },
  "阪神本線": { lat: 34.6913, lng: 135.1956 },
  "阪神なんば線": { lat: 34.6700, lng: 135.3000 },
  "近鉄奈良線": { lat: 34.6851, lng: 135.8048 },
  "近鉄大阪線": { lat: 34.6200, lng: 135.9000 },
  "近鉄京都線": { lat: 34.9000, lng: 135.7200 },
  "近鉄橿原線": { lat: 34.5000, lng: 135.7000 },
  "近鉄南大阪線": { lat: 34.5000, lng: 135.6000 },
  "南海本線": { lat: 34.2800, lng: 135.3800 },
  "南海高野線": { lat: 34.3500, lng: 135.5000 },
  "京阪本線": { lat: 34.8000, lng: 135.6000 },
  "御堂筋線": { lat: 34.7024, lng: 135.4959 },
  "谷町線": { lat: 34.7000, lng: 135.5100 },
  "四つ橋線": { lat: 34.6800, lng: 135.4900 },
  "中央線（大阪）": { lat: 34.6900, lng: 135.5200 },
  "名古屋本線": { lat: 35.1706, lng: 136.8820 },
  "名鉄名古屋本線": { lat: 35.1706, lng: 136.8820 },
  "名古屋市営地下鉄東山線": { lat: 35.1700, lng: 136.9000 },
  "名古屋市営地下鉄桜通線": { lat: 35.1600, lng: 136.9000 },
  "名古屋市営地下鉄鶴舞線": { lat: 35.1700, lng: 136.8800 },
  "西鉄天神大牟田線": { lat: 33.5904, lng: 130.4017 },
  "福岡市地下鉄空港線": { lat: 33.5900, lng: 130.4200 },
  "福岡市地下鉄七隈線": { lat: 33.5700, lng: 130.3800 },
  "JR鹿児島本線": { lat: 33.5904, lng: 130.4017 },
  "札幌市営地下鉄南北線": { lat: 43.0618, lng: 141.3545 },
  "札幌市営地下鉄東西線": { lat: 43.0618, lng: 141.4000 },
  "函館本線": { lat: 43.7700, lng: 142.0000 },
  "釧網本線": { lat: 43.8000, lng: 144.5000 },
  "宗谷本線": { lat: 44.5000, lng: 142.2000 },
  "根室本線": { lat: 43.0000, lng: 143.5000 },
  "石北本線": { lat: 43.8000, lng: 143.0000 },
  "室蘭本線": { lat: 42.5000, lng: 141.0000 },
  "千歳線": { lat: 42.8000, lng: 141.6000 },
  "日高本線": { lat: 42.5000, lng: 142.0000 },
  "仙石線": { lat: 38.2700, lng: 141.0500 },
  "石巻線": { lat: 38.4300, lng: 141.3000 },
  "東北本線": { lat: 38.5000, lng: 141.0000 },
  "奥羽本線": { lat: 39.5000, lng: 140.5000 },
  "山形新幹線": { lat: 38.2500, lng: 140.3400 },
  "秋田新幹線": { lat: 39.7170, lng: 140.1020 },
  "東北新幹線": { lat: 38.0000, lng: 140.5000 },
  "上越新幹線": { lat: 36.8000, lng: 139.0000 },
  "北陸新幹線": { lat: 36.6000, lng: 137.8000 },
  "山陽新幹線": { lat: 34.7000, lng: 135.5000 },
  "東海道新幹線": { lat: 35.1706, lng: 136.8820 },
};

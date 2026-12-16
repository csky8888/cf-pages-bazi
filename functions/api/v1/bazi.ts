import { Solar } from 'lunar-javascript';

interface BaziRequest {
  name?: string;
  birth_datetime: string; // 'YYYY-MM-DD HH:MM:SS'
  longitude?: number;
  gender?: 'male' | 'female';
  sect?: 1 | 2;
  use_eot?: boolean;
  target_year?: number;
}

const WUXING_MAP: Record<string, string> = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
  '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
  '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
  '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水'
};

function calcEquationOfTimeMinutes(dt: Date): number {
  const startOfYear = new Date(Date.UTC(dt.getUTCFullYear(), 0, 0));
  const diff = dt.getTime() - startOfYear.getTime();
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  const b = (2.0 * Math.PI * (dayOfYear - 81)) / 365.0;
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}

function parseDateTime(str: string): { y: number; m: number; d: number; h: number; min: number; s: number } | null {
  const match = str.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
  if (!match) return null;
  return {
    y: parseInt(match[1], 10),
    m: parseInt(match[2], 10),
    d: parseInt(match[3], 10),
    h: parseInt(match[4], 10),
    min: parseInt(match[5], 10),
    s: match[6] ? parseInt(match[6], 10) : 0
  };
}

function formatDate(dt: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())} ${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}:${pad(dt.getUTCSeconds())}`;
}

export const onRequestPost: PagesFunction = async (context) => {
  try {
    const body = (await context.request.json()) as BaziRequest;
    const name = body.name || '訪客';
    const birthStr = body.birth_datetime || '1980-01-01 00:00:00';
    const longitude = typeof body.longitude === 'number' ? body.longitude : 121.144;
    const gender = body.gender === 'female' ? 'female' : 'male';
    const sect = body.sect === 1 ? 1 : 2;
    const useEot = body.use_eot !== false;
    const targetYear = typeof body.target_year === 'number' ? body.target_year : 2027;

    const parsed = parseDateTime(birthStr);
    if (!parsed) {
      return new Response(JSON.stringify({ error: '時間格式錯誤，請使用 YYYY-MM-DD HH:MM:SS' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      });
    }

    const baseUtcMs = Date.UTC(parsed.y, parsed.m - 1, parsed.d, parsed.h, parsed.min, parsed.s);
    const baseDate = new Date(baseUtcMs);

    const lonOffsetMin = (longitude - 120.0) * 4.0;
    const eotMin = useEot ? calcEquationOfTimeMinutes(baseDate) : 0.0;
    const totalOffsetMin = lonOffsetMin + eotMin;
    const trueSolarDate = new Date(baseUtcMs + Math.round(totalOffsetMin * 60 * 1000));

    const solar = Solar.fromYmdHms(
      trueSolarDate.getUTCFullYear(),
      trueSolarDate.getUTCMonth() + 1,
      trueSolarDate.getUTCDate(),
      trueSolarDate.getUTCHours(),
      trueSolarDate.getUTCMinutes(),
      trueSolarDate.getUTCSeconds()
    );
    const lunar = solar.getLunar();
    const bazi = lunar.getEightChar();
    bazi.setSect(sect);

    const pillarsRaw = [bazi.getYear(), bazi.getMonth(), bazi.getDay(), bazi.getTime()];
    const wuxingCounts: Record<string, number> = { '木': 0, '火': 0, '土': 0, '金': 0, '水': 0 };
    for (const p of pillarsRaw) {
      wuxingCounts[WUXING_MAP[p[0]]] = (wuxingCounts[WUXING_MAP[p[0]]] || 0) + 1;
      wuxingCounts[WUXING_MAP[p[1]]] = (wuxingCounts[WUXING_MAP[p[1]]] || 0) + 1;
    }

    const prevJie = lunar.getPrevJie();
    const nextJie = lunar.getNextJie();

    const genderCode = gender === 'male' ? 1 : 0;
    const yun = bazi.getYun(genderCode);
    const daYunArr = yun.getDaYun();
    const dayunList = [];
    let targetLiuyueList: Array<{ month_index: number; ganzhi: string }> = [];

    for (let i = 1; i < Math.min(daYunArr.length, 9); i++) {
      const dy = daYunArr[i];
      dayunList.push({
        start_age: dy.getStartAge(),
        end_age: dy.getEndAge(),
        start_year: dy.getStartYear(),
        end_year: dy.getEndYear(),
        pillar: dy.getGanZhi()
      });

      if (dy.getStartYear() <= targetYear && targetYear <= dy.getEndYear()) {
        const liuNianArr = dy.getLiuNian();
        for (const ln of liuNianArr) {
          if (ln.getYear() === targetYear) {
            targetLiuyueList = ln.getLiuYue().map((ly: any, idx: number) => ({
              month_index: idx + 1,
              ganzhi: ly.getGanZhi()
            }));
          }
        }
      }
    }

    const buildPillar = (
      gan: string,
      zhi: string,
      shishenGan: string,
      hideGan: string[],
      shishenZhi: string[],
      nayin: string,
      xingyun: string,
      xunkong: string
    ) => ({
      ganzhi: gan + zhi,
      gan,
      gan_wuxing: WUXING_MAP[gan],
      zhi,
      zhi_wuxing: WUXING_MAP[zhi],
      shishen: shishenGan,
      hidden: hideGan.map((g, idx) => ({
        gan: g,
        wuxing: WUXING_MAP[g],
        shishen: shishenZhi[idx] || ''
      })),
      nayin,
      xingyun,
      xunkong
    });

    const result = {
      meta: {
        name,
        gender: gender === 'male' ? '乾造 (男)' : '坤造 (女)',
        standard_time: birthStr,
        true_solar_time: formatDate(trueSolarDate),
        longitude,
        lon_offset_min: Number(lonOffsetMin.toFixed(2)),
        eot_offset_min: Number(eotMin.toFixed(2)),
        total_offset_min: Number(totalOffsetMin.toFixed(2)),
        sect: sect === 2 ? '00:00 換日 (傳統早晚子時)' : '23:00 換日',
        lunar_date: `${lunar.getYearInGanZhi()}年 ${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
        prev_jieqi: `${prevJie.getName()} (${prevJie.getSolar().toYmdHms()})`,
        next_jieqi: `${nextJie.getName()} (${nextJie.getSolar().toYmdHms()})`
      },
      day_master: {
        gan: bazi.getDayGan(),
        wuxing: WUXING_MAP[bazi.getDayGan()]
      },
      wuxing_counts: wuxingCounts,
      pillars: {
        year: buildPillar(bazi.getYearGan(), bazi.getYearZhi(), bazi.getYearShiShenGan(), bazi.getYearHideGan(), bazi.getYearShiShenZhi(), bazi.getYearNaYin(), bazi.getYearDiShi(), bazi.getYearXunKong()),
        month: buildPillar(bazi.getMonthGan(), bazi.getMonthZhi(), bazi.getMonthShiShenGan(), bazi.getMonthHideGan(), bazi.getMonthShiShenZhi(), bazi.getMonthNaYin(), bazi.getMonthDiShi(), bazi.getMonthXunKong()),
        day: buildPillar(bazi.getDayGan(), bazi.getDayZhi(), '日主', bazi.getDayHideGan(), bazi.getDayShiShenZhi(), bazi.getDayNaYin(), bazi.getDayDiShi(), bazi.getDayXunKong()),
        hour: buildPillar(bazi.getTimeGan(), bazi.getTimeZhi(), bazi.getTimeShiShenGan(), bazi.getTimeHideGan(), bazi.getTimeShiShenZhi(), bazi.getTimeNaYin(), bazi.getTimeDiShi(), bazi.getTimeXunKong())
      },
      start_yun_info: `出生後 ${yun.getStartYear()} 年 ${yun.getStartMonth()} 個月 ${yun.getStartDay()} 天起運`,
      dayun: dayunList,
      target_year: targetYear,
      target_liuyue: targetLiuyueList
    };

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*'
      }
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || '排盤運算發生錯誤' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }
};

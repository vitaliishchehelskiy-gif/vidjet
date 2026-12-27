// Мой день: время, календарь, погода и вход в Spotify.
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const FULL = { maxWidth: "infinity", maxHeight: "infinity" }, LEFT = { maxWidth: "infinity", frameAlign: "leading" };

// Погода в 2-3 цветах
const draw = (d, w, h, paint) => Path({ d, width: w, height: h, ...paint });
const line = (color, lineWidth = 2) => ({ stroke: color, lineWidth, lineCap: "round" });
const onGrid = s => s.match(/[A-Z][^A-Z]*/g).map(c => [c[0], ...(c.slice(1).match(/[\d.]+/g) || []).map((v, i) => (c[0] === "A" && i > 2 ? +v : v / 20))]);
const SKY_GLYPHS = { low: "M5 17.4C3.3 17.4 2 16.1 2 14.4C2 12.9 3.1 11.6 4.6 11.4C5.3 9.6 7 8.4 9 8.4C11.4 8.4 13.3 10.1 13.7 12.4C14.9 12.7 15.8 13.7 15.8 14.9C15.8 16.3 14.7 17.4 13.3 17.4Z", mid: "M5.6 15.6C3.7 15.6 2.2 14.1 2.2 12.2C2.2 10.5 3.5 9 5.2 8.8C6 6.4 7.9 4.6 10.2 4.6C12.9 4.6 15.1 6.8 15.5 9.6C16.9 9.9 17.8 11.2 17.8 12.6C17.8 14.3 16.6 15.6 15 15.6Z", high: "M5.6 12.4C3.7 12.4 2.2 10.9 2.2 9C2.2 7.3 3.5 5.8 5.2 5.6C6 3.6 7.9 2.2 10.2 2.2C12.9 2.2 15.1 4.2 15.5 6.8C16.9 7.1 17.8 8.2 17.8 9.6C17.8 11.2 16.6 12.4 15 12.4Z",
  sun: "M9.4 6.8C9.9 5.2 11.4 4.2 13 4.2C15.1 4.2 16.8 5.9 16.8 8C16.8 9.1 16.3 10.1 15.6 10.8C15.3 10.7 15.1 10.6 14.9 10.6C14 8.4 11.9 6.9 9.4 6.8Z", rays: "M13 1L13 2.2M17.9 3.1L17.1 3.9M20 8L18.8 8M8.1 3.1L8.9 3.9", moon: "M10.4 6.9C10.5 4.6 11.9 2.7 13.9 2C13.5 4.9 15.6 7.6 18.6 7.7C18.1 9.3 16.9 10.5 15.4 11C15.2 10.9 15.1 10.8 14.9 10.7C14.1 8.7 12.4 7.3 10.4 6.9Z",
  rain: "M6.4 14.6L5.4 17.8M10.4 14.6L9.4 17.8M14.4 14.6L13.4 17.8", drizzle: "M6 14.8L5.7 15.8M10 16.6L9.7 17.6M14 14.8L13.7 15.8", snow: "M6 15.2L6 15.3M10 15.2L10 15.3M14 15.2L14 15.3M8 17.8L8 17.9M12 17.8L12 17.9", fog: "M4 14.9L14 14.9M6 17.6L16 17.6", storm: "M10.8 13.2L7.6 16.6L9.8 16.6L9 19.4L12.6 15.6L10.2 15.6Z" };
const SAY = { clear: "Ясно", partly: "Облачно", cloud: "Пасмурно", fog: "Туман", drizzle: "Морось", rain: "Дождь", snow: "Снег", storm: "Гроза" };
const skyGlyph = (kind, font, cloud, sun, wet = cloud, night = false) => { const s = font * 1.2, fill = (k, c) => draw(onGrid(SKY_GLYPHS[k]), s, s, { fill: c }), rule = (k, c, w = 13) => draw(onGrid(SKY_GLYPHS[k]), s, s, line(c, s / w));
  return kind === "clear" ? Icon(night ? "moon" : "sun", { style: "fill", font, color: sun, label: SAY[kind] }) : ZStack({ width: s, height: s, label: SAY[kind] }, kind === "partly" ? [fill("low", cloud), fill(night ? "moon" : "sun", sun), night ? null : rule("rays", sun, 16)] : kind === "cloud" ? fill("mid", cloud) : [fill("high", cloud), kind === "storm" ? fill(kind, sun) : rule(kind, kind === "rain" || kind === "drizzle" ? wet : cloud, kind === "snow" ? 11 : 13)]); };
const kindOf = c => (c <= 1 ? "clear" : c === 2 ? "partly" : c === 3 ? "cloud" : c <= 48 ? "fog" : c <= 57 ? "drizzle" : (c >= 71 && c <= 77) || c === 85 || c === 86 ? "snow" : c >= 95 ? "storm" : "rain");
const WORDS = { clear: "Ясно", partly: "Облачно", cloud: "Пасмурно", fog: "Туман", drizzle: "Морось", rain: "Дождь", snow: "Снег", storm: "Гроза" };
const deg = v => String(Math.round(v) || 0).replace("-", "\u2212") + "°";

// Дни как целые числа
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);
const monthGrid = (year, month, firstWeekday = 0) => { const first = weekOf(dayAt(year, month, 1), firstWeekday)[0], weeks = Math.ceil((dayAt(year, month + 1, 1) - first) / 7); return Array.from({ length: weeks }, (_, w) => daysFrom(first + w * 7, 7).map(day => ({ day, n: partsOf(day).n, inMonth: partsOf(day).month === (month + 11) % 12 + 1 }))); };

// Матовый металл: серебро в светлом режиме, графит в тёмном. Пластины матового стекла с тонкой светлой кромкой.
const P = (light, dark) => ({ light, dark });
const RU = "ru-RU", INK = P("#15171A", "#F5F6F7"), SOFT = P("#15171AC4", "#F5F6F7C4"), PAPER = P("#F7F8F9", "#1A1C1F");
const METAL = { linear: [P("#EEEFF1", "#3B3E43"), P("#CDD0D4", "#24262A"), P("#DEE0E3", "#2F3236"), P("#BFC3C8", "#141518")], from: "topLeading", to: "bottomTrailing" };
const GLASS = { linear: [P("#FFFFFFA6", "#FFFFFF2B"), P("#FFFFFF52", "#FFFFFF12")], from: "top", to: "bottom" }, EDGE = { color: P("#FFFFFFB3", "#FFFFFF33"), width: 1 };
const glass = (height, ...kids) => VStack({ spacing: 0, height, maxWidth: "infinity", margin: { horizontal: height > 260 ? 0 : -4 }, padding: { horizontal: 4, vertical: 6 }, background: GLASS, cornerRadius: 16, border: EDGE }, kids);
const t = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const soft = (s, font = 13, o = {}) => t(s, font, "regular", { color: SOFT, ...o });

// Час прогноза, который идёт сейчас
const nowOf = ctx => { const w = ctx.state.w, h = w?.hours.filter(x => x.at <= ctx.now).pop(); return h && ctx.now - h.at < 3600000 ? h : w ? { temp: w.temp, code: w.code, day: w.day } : null; };
const tempOf = (ctx, h) => deg(h.temp) + (ctx.state.w.unit === "fahrenheit" ? "F" : "C");
const emptyWord = ctx => (ctx.state.err === "city" ? "Город не найден" : ctx.loadError || ctx.state.err ? "Нет погоды" : "Погода скоро");

widget = {
  layout: 2,
  settings: { location: { title: "Город", type: "text", default: "", reload: true } }, // пусто: погода там, где вы сейчас
  perSettings: ["w", "place", "err"],
  initialState: { w: null, place: "", err: "" },
  refreshMinutes: 30,
  async load(ctx) {
    const city = settingsOf(ctx).location.trim(), miss = err => { ctx.state.w = null; ctx.state.place = ""; ctx.state.err = err; };
    let lat, lon, place;
    if (city) {
      const find = async name => { const r = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&language=ru&name=" + encodeURIComponent(name)); if (!r.ok) throw new Error("HTTP " + r.status + " for city: " + (await r.text()).slice(0, 200)); return (await r.json()).results?.[0]; };
      let hit = await find(city);
      const words = city.split(/\s+/), cut = n => words.slice(0, -n).join(" ") + ", " + words.slice(-n).join(" ");
      if (!hit && !city.includes(",") && words.length > 1) hit = (await Promise.all([1, 2].filter(n => n < words.length).map(n => find(cut(n))))).find(Boolean);
      if (!hit) return miss("city");
      lat = hit.latitude; lon = hit.longitude;
      place = [hit.name, ["US", "CA", "AU"].includes(hit.country_code) ? hit.admin1 : hit.country].filter(Boolean).join(", ");
    } else {
      let here;
      try { here = await location.current({ maxAge: 600, place: true }); } catch (e) { if (!ctx.state.w) throw e; return miss("location"); }
      lat = here.latitude; lon = here.longitude; place = here.place?.city ?? here.place?.name ?? "";
    }
    const unit = ctx.units.temperature;
    const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + lat.toFixed(2) + "&longitude=" + lon.toFixed(2)
      + "&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,weather_code"
      + "&forecast_days=6&timezone=auto&timeformat=unixtime&temperature_unit=" + unit);
    if (!r.ok) throw new Error("HTTP " + r.status + " for forecast: " + (await r.text()).slice(0, 200));
    const d = await r.json();
    ctx.state.w = { unit, zone: d.timezone, temp: d.current.temperature_2m, code: d.current.weather_code, day: d.current.is_day === 1,
      hours: d.hourly.time.map((at, i) => ({ at: at * 1000, temp: d.hourly.temperature_2m[i], code: d.hourly.weather_code[i], day: d.hourly.is_day[i] === 1 })).filter(h => h.at > ctx.now - 3600000).slice(0, 36),
      days: d.daily.time.map((at, i) => ({ at: at * 1000, hi: d.daily.temperature_2m_max[i], lo: d.daily.temperature_2m_min[i], code: d.daily.weather_code[i] })) };
    ctx.state.place = place; ctx.state.err = "";
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  timeline(ctx) { const d = new Date(ctx.now); return Array.from({ length: 6 }, (_, i) => ({ at: new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + i + 1).getTime() + 1000, state: {} })); },
  render(ctx) {
    const f = ctx.family, H = ctx.height, w = ctx.state.w, now = nowOf(ctx), zone = ctx.timeZone, today = dayOf(ctx.now, zone), p = partsOf(today);
    const root = { containerBackground: METAL, tint: INK, color: INK, design: "rounded", padding: 4, ...FULL };
    const clockText = formatOf(ctx.units.hours === 12 ? "en-US" : "en-GB", { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(ctx.now)).replace(/\s?[AP]M/, "");
    const clock = font => Text(clockText, { liveClock: zone, font, weight: "bold", color: INK, lineLimit: 1, minScale: 0.6, accentable: true, ...LEFT });
    const date = sayDay(today, RU, f === "small" ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "long" });
    const sky = (h, size = 17) => skyGlyph(kindOf(h.code), size, INK, INK, SOFT, h.day === false);
    const spotify = Link("https://open.spotify.com/", Icon("music-notes", { style: "fill", font: 17, color: INK, label: "Открыть Spotify", width: 36, height: 36, background: GLASS, clip: "circle", border: EDGE }));
    const wide = Link("https://open.spotify.com/", HStack({ spacing: 6, height: 40, maxWidth: "infinity", background: INK, clip: "capsule" }, Icon("music-notes", { style: "fill", font: 17, color: PAPER }), t("Spotify", 15, "semibold", { color: PAPER })));
    const refresh = Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Обновить погоду", font: 17, color: SOFT, width: 32, height: 32, frameAlign: "topTrailing" }));
    const one = { minScale: 0.7, ...LEFT }, typed = ctx.state.place.includes(", ");   // город из настроек: с областью или страной, в 2 строки
    const placeLine = now ? soft(ctx.state.place || "Здесь", 13, { ...one, lineLimit: typed ? 2 : 1 }) : null;

    if (f === "small") return VStack({ ...root, align: "leading", spacing: 0 }, clock(34), soft(date, 15, one), Spacer({ minLength: 0 }), placeLine,
      HStack({ spacing: 6, maxWidth: "infinity", margin: { trailing: -4 } }, now
        ? VStack({ align: "leading", spacing: 6, ...LEFT }, HStack({ spacing: 4 }, t(tempOf(ctx, now), 15, "semibold", { minScale: 0.8 }), sky(now, 13)), typed ? null : soft(WORDS[kindOf(now.code)], 13, LEFT))
        : soft(emptyWord(ctx), 13, { lineLimit: 2, ...LEFT }), spotify));

    const weather = VStack({ align: "leading", spacing: 6, width: 112, frameAlign: "leading" }, now
      ? [HStack({ spacing: 6 }, t(tempOf(ctx, now), 15, "semibold"), sky(now, 15)), typed ? null : soft(WORDS[kindOf(now.code)], 15, LEFT), placeLine]
      : soft(emptyWord(ctx), 13, { lineLimit: 2, ...LEFT }));
    const top = own => HStack({ align: "top", spacing: 8, height: 66, maxWidth: "infinity" }, VStack({ align: "leading", spacing: 2, ...LEFT }, soft(date, 15, one), clock(34)), weather,
      HStack({ align: "top", spacing: own ? 8 : 0 }, own ? spotify : null, refresh));

    // Сегодня стоит в залитом круге, выходные чуть тише
    const cell = (day, n, size, shown = true) => ZStack({ maxWidth: "infinity", height: size }, day === today ? Circle({ fill: INK, width: size, height: size }) : null,
      t(n, 13, day === today ? "bold" : "regular", { color: day === today ? PAPER : [0, 6].includes(partsOf(day).weekday) ? SOFT : INK, monospacedDigit: true, hidden: !shown }));
    const heads = HStack({ spacing: 0, height: 16 }, weekOf(today, 1).map(day => soft(sayDay(day, RU, { weekday: "short" }), 13, { maxWidth: "infinity" })));
    if (f === "medium") return VStack({ ...root, spacing: 0 }, top(true), Spacer({ minLength: 0 }), heads, HStack({ spacing: 0 }, weekOf(today, 1).map(day => cell(day, partsOf(day).n, 26))));

    const month = outer => { const height = outer - 12, grid = monthGrid(p.year, p.month, 1), row = (height - 16) / grid.length, size = Math.min(34, Math.floor(row) - 1);
      return glass(outer, heads, grid.map(week => HStack({ spacing: 0, height: row }, week.map(c => cell(c.day, c.n, size, c.inMonth))))); };
    const hour = ms => formatOf(ctx.units.hours === 12 ? "en-US" : "en-GB", ctx.units.hours === 12 ? { hour: "numeric", timeZone: w.zone ?? zone } : { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: w.zone ?? zone }).format(new Date(ms)).replace(/\s/, "");
    const next = w ? w.hours.filter(h => h.at > ctx.now).slice(0, 6) : [];
    const strip = next.length ? HStack({ spacing: 0, height: 58, maxWidth: "infinity" }, next.map(h => VStack({ spacing: 2, maxWidth: "infinity" }, soft(hour(h.at)), ZStack({ height: 21 }, sky(h)), t(deg(h.temp), 13, "semibold"))))
      : HStack({ spacing: 8, height: 58, maxWidth: "infinity" }, Icon("cloud", { font: 28, style: "fill", color: SOFT, label: "Погода" }), soft("Здесь будут ближайшие часы", 13));
    if (f === "large") return VStack({ ...root, spacing: 0 }, top(true), Spacer({ height: 10 }), month(H - 32 - 66 - 20 - 70 - 8), Spacer({ height: 10 }), glass(70, strip));

    const zoneDay = w ? dayOf(ctx.now, w.zone ?? zone) : 0;
    const days = w ? w.days.map(d => ({ ...d, day: dayOf(d.at, w.zone ?? zone) })).filter(d => d.day > zoneDay).slice(0, 4) : [];
    const list = days.length ? List({ id: "days", spacing: 0 }, days.map(d => HStack({ spacing: 8, height: 32, maxWidth: "infinity" }, t(sayDay(d.day, RU, { weekday: "long" }), 15, "semibold", LEFT), ZStack({ width: 26 }, sky(d)),
      soft(deg(d.lo), 15, { width: 40, frameAlign: "trailing", monospacedDigit: true }), t(deg(d.hi), 15, "semibold", { width: 40, frameAlign: "trailing", monospacedDigit: true }))))
      : VStack({ spacing: 8, ...FULL }, soft("Здесь будет прогноз по дням", 13));
    if (f === "extraWide") return HStack({ ...root, spacing: 32 }, VStack({ ...FULL }, month(H - 40)), VStack({ spacing: 0, ...FULL }, top(false), Spacer({ height: 4 }), glass(70, strip), Spacer({ height: 4 }), VStack({ height: 128 }, list), Spacer({ minLength: 0 }), wide));
    return VStack({ ...root, spacing: 0 }, top(false), Spacer({ height: 10 }), month(H - 40 - 66 - 70 - 128 - 40 - 38), Spacer({ height: 10 }), glass(70, strip), Spacer({ height: 8 }), VStack({ height: 128 }, list), Spacer({ height: 10 }), wide);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const now = nowOf(ctx); return VStack({ spacing: 1 }, Icon(now && now.day === false ? "moon" : now && kindOf(now.code) !== "clear" ? "cloud" : "sun", { font: 17, style: "fill", label: "Погода" }), Text(now ? deg(now.temp) : "–", { font: 17, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const now = nowOf(ctx), day = dayOf(ctx.now, ctx.timeZone); return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(sayDay(day, RU, { weekday: "short", day: "numeric", month: "long" }), { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
      Text(now ? tempOf(ctx, now) + ", " + WORDS[kindOf(now.code)].toLowerCase() : emptyWord(ctx), { font: 15, lineLimit: 1, minScale: 0.6 }), now ? Text(ctx.state.place || "Здесь", { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 }) : null); },
    inline: ctx => { const now = nowOf(ctx); return Text(now ? tempOf(ctx, now) + ", " + WORDS[kindOf(now.code)].toLowerCase() : emptyWord(ctx)); },
  },
};

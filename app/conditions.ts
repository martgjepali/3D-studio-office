export type LocationInfo = {
  latitude: number;
  longitude: number;
  city: string;
};
export type Forecast = {
  place: LocationInfo;
  timezone: string;
  current: { temperature_2m: number; weather_code: number; is_day: number };
  daily: {
    time: number[];
    sunrise: (number | null)[];
    sunset: (number | null)[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
  };
};

export function weatherIndex(code: number) {
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 3;
  if (code >= 51) return 2;
  return code >= 2 ? 1 : 0;
}

// Keep the finer WMO descriptions in the forecast even where several
// different conditions share a single 3D particle effect.
export function describeWeather(code: number) {
  if (code >= 95) return "Thunderstorms";
  if (code === 45 || code === 48) return "Fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code === 66 || code === 67) return "Freezing rain";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 1) return "Mostly clear";
  return ["Clear", "Cloudy", "Rain", "Snow"][weatherIndex(code)];
}

export function conditions(
  now: Date,
  forecast?: Forecast,
  place?: LocationInfo,
) {
  const hour = now.getHours() + now.getMinutes() / 60;
  let time = hour < 6 || hour >= 19 ? 3 : hour < 7 ? 0 : hour < 16 ? 1 : 2;
  const latitude = forecast?.place.latitude ?? place?.latitude;
  const season =
    (Math.floor(((now.getMonth() + 10) % 12) / 3) +
      (latitude !== undefined && latitude < 0 ? 2 : 0)) %
    4;
  if (!forecast) return [time, 0, season];

  const seconds = now.getTime() / 1000;
  const { daily, current } = forecast;
  const index = daily.time.reduce((last, t, i) => (t <= seconds ? i : last), 0);
  const rise = daily.sunrise[index],
    set = daily.sunset[index];
  if (rise && set && set > rise) {
    const duration = set - rise;
    time =
      seconds < rise || seconds >= set
        ? 3
        : seconds < rise + Math.min(3600, duration * 0.2)
          ? 0
          : seconds >= set - Math.min(10800, duration * 0.25)
            ? 2
            : 1;
  } else time = current.is_day ? 1 : 3;
  return [time, weatherIndex(current.weather_code), season];
}

export async function locate(signal: AbortSignal): Promise<LocationInfo> {
  const options = { signal, cache: "no-store" as const };
  const local = await fetch("/api/location", options);
  // Outside Vercel, make this request in the browser so the provider
  // sees the visitor's network instead of the Next server's address.
  const response =
    local.status === 200
      ? local
      : await fetch(
          "https://ipwho.is/?fields=success,latitude,longitude,city",
          { ...options, referrerPolicy: "no-referrer" },
        );
  if (!response.ok) throw new Error("Location unavailable");
  const { latitude, longitude, city } = await response.json();
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  )
    throw new Error("Invalid location");
  return { latitude, longitude, city: typeof city === "string" ? city : "" };
}

export async function getForecast(
  place: LocationInfo,
  signal: AbortSignal,
): Promise<Forecast> {
  const query = new URLSearchParams({
    latitude: place.latitude.toFixed(2),
    longitude: place.longitude.toFixed(2),
    current: "temperature_2m,weather_code,is_day",
    daily: "sunrise,sunset,weather_code,temperature_2m_max,temperature_2m_min",
    forecast_days: "3",
    timezone: "auto",
    timeformat: "unixtime",
  });
  const res = await fetch("https://api.open-meteo.com/v1/forecast?" + query, {
    signal,
    referrerPolicy: "no-referrer",
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Forecast unavailable");
  const { timezone, current, daily } = await res.json();
  if (
    !Number.isFinite(current?.weather_code) ||
    !Number.isFinite(current?.temperature_2m) ||
    !daily?.time?.length ||
    !daily.sunrise ||
    !daily.sunset ||
    !daily.weather_code ||
    !daily.temperature_2m_max ||
    !daily.temperature_2m_min
  )
    throw new Error("Invalid forecast");
  return { place, timezone, current, daily };
}

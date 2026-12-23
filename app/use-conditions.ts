import { useEffect, useState } from "react";
import {
  conditions,
  locate,
  getForecast,
  type Forecast,
  type LocationInfo,
} from "./conditions";

export function useConditions() {
  const [mode, setMode] = useState<"live" | "manual" | "cycle">("live");
  const [settings, setSettings] = useState([1, 0, 0]);
  const [forecast, setForecast] = useState<Forecast>();
  const [offline, setOffline] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (mode === "manual") return;
    if (mode === "cycle") {
      const timer = setInterval(
        () =>
          setSettings(([t, w, s]) => [
            (t + 1) % 4,
            (w + 1) % 4,
            t === 3 ? (s + 1) % 4 : s,
          ]),
        8500,
      );
      return () => clearInterval(timer);
    }
    const controller = new AbortController();
    let place: LocationInfo | undefined;
    let data: Forecast | undefined;
    let due = 0,
      pending = false;
    function sync() {
      const next = conditions(new Date(), data, place);
      setSettings((old) => (old.every((n, i) => next[i] === n) ? old : next));
    }
    async function tick() {
      if (document.hidden || pending) return;
      sync();
      if (Date.now() < due) return;
      pending = true;
      const signal = AbortSignal.any([
        controller.signal,
        AbortSignal.timeout(10000),
      ]);
      try {
        place ??= await locate(signal);
        data = await getForecast(place, signal);
        const nextDay = data.daily.time[1] * 1000;
        due = Math.min(
          Date.now() + 15 * 60000,
          nextDay > Date.now() ? nextDay : Infinity,
        );
      } catch {
        data = undefined;
        due = Date.now() + 2 * 60000;
      } finally {
        pending = false;
        if (!controller.signal.aborted) {
          setForecast(data);
          setOffline(!data);
          sync();
        }
      }
    }
    const start = setTimeout(tick, 0);
    const timer = setInterval(tick, 30000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("online", refresh);
    function refresh() {
      place = undefined;
      due = 0;
      void tick();
    }
    return () => {
      controller.abort();
      clearTimeout(start);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("online", refresh);
    };
  }, [mode, retry]);

  function adjust(index: number, delta: number) {
    setMode("manual");
    setSettings((values) =>
      values.map((n, i) => (i === index ? (n + delta + 4) % 4 : n)),
    );
  }
  function live() {
    setOffline(false);
    setForecast(undefined);
    setMode("live");
    setRetry((n) => n + 1);
  }
  return { settings, mode, setMode, adjust, live, forecast, offline };
}

"use client";

import { useConditions } from "./use-conditions";
import { describeWeather } from "./conditions";
import { MusicPlayer, type MusicControls } from "./music-player";
import { LoadingScreen, type Phase } from "./loading-screen";
import { CvLinks, Projects } from "./projects";
import dynamic from "next/dynamic";
import type { start, DeskState, Fireside } from "./game";
import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Minus,
  RotateCcw,
  CircleHelp,
  X,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Sun,
  CloudRain,
  Cloud,
  Snowflake,
  Moon,
  Sunrise,
  Leaf,
  Flower2,
  TreePine,
  Trees,
  BookOpen,
  Coffee,
  LogOut,
} from "lucide-react";

const Computer = dynamic(() => import("./computer"), {
  ssr: false,
  loading: () => <span className="status">Starting Mart OS…</span>,
});
// Lucide has no tobacco pipe.
function Pipe({ size = 24, strokeWidth = 2 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 11h8v3.5l10-6.5" />
      <path d="M3 11v5a4 4 0 0 0 4 4h1.500c2 0 3.2-1 4.3-2.200L21 8" />
      <path d="M7 8c-1.5-1.5 1.5-2.5 0-4.5" />
    </svg>
  );
}
const sections = ["Work", "Education", "About"] as const;
const controls = [
  {
    name: "Time",
    items: ["Sunrise", "Day", "Late Afternoon", "Night"],
    icons: [Sunrise, Sun, Clock3, Moon],
  },
  {
    name: "Weather",
    items: ["Clear", "Cloudy", "Rain", "Snow"],
    icons: [Sun, Cloud, CloudRain, Snowflake],
  },
  {
    name: "Season",
    items: ["Spring", "Summer", "Autumn", "Winter"],
    icons: [Flower2, Trees, Leaf, TreePine],
  },
];

export default function Home() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [panel, setPanel] = useState<string>("Menu");
  function open(title: string) {
    setPanel(title);
    setModal(true);
    dialog.current?.showModal();
    dialog.current?.querySelector("button")?.focus();
  }
  const { settings, mode, setMode, adjust, live, forecast, offline } =
    useConditions();
  const [time, weather, season] = settings;
  const music = useRef<MusicControls>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<ReturnType<typeof start> | null>(null);
  const [desk, setDesk] = useState<DeskState>("off");
  const [fireside, setFireside] = useState<Fireside>({
    seated: false,
    lit: true,
    wood: true,
    low: false,
    using: null,
  });
  const [modal, setModal] = useState(false);
  const [hint, setHint] = useState("");
  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let cancelled = false;
    import("./game")
      .then(async ({ start, loadModels }) => {
        // Fetching this code was the first part.
        const report = (done: number) => {
          if (!cancelled) setProgress((p) => Math.max(p, 0.12 + done * 0.83));
        };
        report(0);
        const models = await loadModels(report);
        if (cancelled || !canvas.current) return;
        game.current = start(canvas.current, models, {
          open,
          computer: setDesk,
          music: () => music.current?.toggle(),
          hint: setHint,
          fireside: setFireside,
        });
        setPhase("settling");
      })
      .catch((error) => {
        console.error(error);
        if (!cancelled) setPhase("failed");
      });
    return () => {
      cancelled = true;
      game.current?.dispose();
      game.current = null;
    };
  }, []);
  useEffect(() => {
    game.current?.set(settings, modal);
  }, [settings, modal, phase]);
  useEffect(() => {
    if (phase !== "opening") return;
    // Without motion there is no animation to end.
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => setPhase("open"), calm ? 0 : 2500);
    return () => clearTimeout(timer);
  }, [phase]);
  useEffect(() => {
    if (phase !== "settling") return;
    // The first frame is slow to draw. Open up once it is on screen.
    let frame = requestAnimationFrame(() => {
      setProgress(1);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => setPhase("opening"));
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  return (
    <main
      data-desk={desk}
      data-phase={phase}
      aria-busy={phase === "loading" || phase === "settling"}
      data-time={time}
      data-weather={weather}
      data-season={season}
    >
      <div className="gameFrame" aria-hidden="true" />
      <canvas
        ref={canvas}
        className="game"
        tabIndex={desk === "off" ? 0 : -1}
        aria-label="Interactive studio. Walk with arrow keys or WASD, click the floor to move, drag to orbit and press E near objects."
      />
      <MusicPlayer ref={music} />
      {desk === "active" && (
        <Computer exit={() => game.current?.focusDesk(false)} />
      )}
      {desk === "enter" && (
        <button
          className="cancelFly"
          onClick={() => game.current?.focusDesk(false)}
        >
          Back to studio
        </button>
      )}
      {phase !== "open" && (
        <LoadingScreen
          phase={phase}
          progress={progress}
          opened={() => setPhase("open")}
        />
      )}
      <header>
        <div>
          <h1>Mart Gjepali</h1>
          <p>Software Developer</p>
          <button
            className="forecastButton"
            onClick={() => open("Local forecast")}
          >
            {mode !== "live" ? (
              "Local forecast"
            ) : offline ? (
              "Weather unavailable"
            ) : forecast ? (
              <>{Math.round(forecast.current.temperature_2m)}°C · Forecast</>
            ) : (
              "Checking weather…"
            )}
            <ChevronRight size={14} />
          </button>
        </div>
        <button className="menu" onClick={() => open("Menu")}>
          Menu <i />
        </button>
      </header>
      {[
        ["Work", "Computer"],
        ["Education"],
        ["About"],
        ["Pet cat"],
        ["Headphones"],
        ["Toss ball"],
        ["Armchair", "Sit by the fire"],
        [
          "Fireplace",
          fireside.lit
            ? "Put out the fire"
            : fireside.wood
              ? "Light the fire"
              : "Bring wood for the fire",
        ],
        ["Firewood", "Add a log"],
      ].map(([name, label = name]) => (
        <button
          key={name}
          hidden
          className="spot"
          data-point={name}
          data-calling={(name === "Firewood" && fireside.low) || undefined}
          onClick={() => game.current?.interact(name)}
        >
          <span>{label}</span>
        </button>
      ))}
      {fireside.seated && desk === "off" && (
        <div className="fireside" role="group" aria-label="By the fire">
          {(
            [
              ["pipe", "Pipe", Pipe],
              ["book", "Book", BookOpen],
              ["coffee", "Coffee", Coffee],
            ] as const
          ).map(([name, label, Icon]) => (
            <button
              key={name}
              aria-pressed={fireside.using === name}
              onClick={() => game.current?.interact(name)}
            >
              <Icon size={19} strokeWidth={1.9} />
              {label}
            </button>
          ))}
          <button onClick={() => game.current?.interact("Armchair")}>
            <LogOut size={19} strokeWidth={1.9} />
            Stand up
          </button>
        </div>
      )}
      <div className="tools">
        <button onClick={() => game.current?.zoomBy(1.15)} aria-label="Zoom in">
          <Plus />
        </button>
        <button
          onClick={() => game.current?.zoomBy(1 / 1.15)}
          aria-label="Zoom out"
        >
          <Minus />
        </button>
        <button onClick={() => game.current?.reset()} aria-label="Reset view">
          <RotateCcw />
        </button>
        <button onClick={() => open("How to play")} aria-label="Controls">
          <CircleHelp />
        </button>
      </div>
      <div className="instructions">
        {hint || (
          <>
            <span className="desktopHint">
              Click a circle to explore · Click the floor to walk · Drag to
              orbit
            </span>
            <span className="touchHint">
              Tap a circle to explore · Drag to orbit
            </span>
          </>
        )}
      </div>
      <section className="station" aria-label="Studio settings">
        {controls.map(({ name, items, icons }, i) => {
          const value = settings[i],
            Icon = icons[value];
          return (
            <div className="dial" key={name} role="group" aria-label={name}>
              <button
                className="reading"
                onClick={() => adjust(i, 1)}
                aria-label={
                  name + ": " + items[value] + ". Change " + name.toLowerCase()
                }
              >
                <Icon size={24} strokeWidth={1.75} />
                {items[value]}
              </button>
              <button
                aria-label={"Previous " + name}
                onClick={() => adjust(i, -1)}
              >
                <ChevronLeft />
              </button>
              <button aria-label={"Next " + name} onClick={() => adjust(i, 1)}>
                <ChevronRight />
              </button>
            </div>
          );
        })}
        <button
          role="switch"
          aria-checked={mode === "live"}
          aria-label="Live local conditions"
          className="auto"
          onClick={() => (mode === "live" ? setMode("manual") : live())}
        >
          Live <i />
        </button>
      </section>
      <dialog
        className={panel === "Work" ? "workDialog" : undefined}
        ref={dialog}
        onClose={() => setModal(false)}
        aria-labelledby="panel-title"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <article>
          <button
            className="close"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          <h2 id="panel-title">{panel}</h2>
          {panel === "Local forecast" && (
            <div className="forecast">
              {mode !== "live" ? (
                <p>
                  {mode === "cycle"
                    ? "The studio is cycling through scenes."
                    : "You’re setting the scene manually."}
                </p>
              ) : offline ? (
                <p>
                  Live weather is unavailable. The studio uses your device clock
                  and a clear sky while it retries.
                </p>
              ) : forecast ? (
                <>
                  <h3>
                    {forecast.place.city || "Nearby"} ·{" "}
                    {Math.round(forecast.current.temperature_2m)}°C
                  </h3>
                  <p>Now · {describeWeather(forecast.current.weather_code)}</p>
                  {forecast.daily.time.map((stamp, i) => (
                    <div className="forecastDay" key={stamp}>
                      <strong>
                        {i === 0
                          ? "Today"
                          : new Date((stamp + 43200) * 1000).toLocaleDateString(
                              "en",
                              { timeZone: forecast.timezone, weekday: "short" },
                            )}
                      </strong>
                      <span>
                        {describeWeather(forecast.daily.weather_code[i])}
                      </span>
                      <span>
                        {Math.round(forecast.daily.temperature_2m_min[i])}° /{" "}
                        {Math.round(forecast.daily.temperature_2m_max[i])}°C
                      </span>
                    </div>
                  ))}
                </>
              ) : (
                <p>Checking local conditions…</p>
              )}
              <p>
                Live uses your approximate IP location and local sunrise and
                sunset. Changing a dial switches to manual control.
              </p>
              <p>
                Weather by{" "}
                <a
                  href="https://open-meteo.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open-Meteo
                </a>
                . Location by Vercel or{" "}
                <a
                  href="https://ipwho.is/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  ipwho.is
                </a>
                .
              </p>
              {(mode !== "live" || offline) && (
                <button onClick={live}>
                  {offline && mode === "live"
                    ? "Retry weather"
                    : "Use live conditions"}
                </button>
              )}
              <button
                onClick={() => {
                  setMode(mode === "cycle" ? "manual" : "cycle");
                  dialog.current?.close();
                }}
              >
                {mode === "cycle" ? "Stop cycling" : "Cycle through scenes"}
              </button>
            </div>
          )}
          {panel === "How to play" && (
            <>
              <h3>Explore the room</h3>
              <p>Select a circle to interact with an object.</p>
              <p>
                Tap the floor or use WASD or the arrow keys. Drag to orbit,
                scroll to zoom, and press R to reset the view.
              </p>
              <p>
                Open the monitors for Mart OS and the code editor, the books for
                Education, or Mart for About. Click the headphones to play or
                pause music. Tap the ball to toss it while the cat is awake. Tap
                her to pet her, even when she’s sleeping. Press E near an object
                to interact.
              </p>
              <p>
                Sit in the armchair by the fire to smoke the pipe, read the book
                or drink the coffee. The fire burns lower as its logs run out,
                then dies. Click the firewood to add a log and bring it back, or
                the fireplace to light it or put it out.
              </p>
              <p className="credit">
                Desk chair based on{" "}
                <a
                  href="https://sketchfab.com/3d-models/gaming-chair-601afdea98f14c488ee0be0ffb4b92dd"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Gaming chair
                </a>{" "}
                by snjvsngh_negi, simplified, under{" "}
                <a
                  href="https://creativecommons.org/licenses/by/4.0/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  CC BY 4.0
                </a>
                .
              </p>
            </>
          )}
          {panel === "About" && (
            <>
              <h3>Hi, I’m Mart Gjepali.</h3>
              <p>
                I’m a software developer with over five years of experience
                building web applications and services. I work across the stack,
                mostly with Python, Java and JavaScript.
              </p>
              <p>
                My background in business informatics shapes how I approach
                software. I start with the problem a business needs to solve,
                then work out what to build.
              </p>
            </>
          )}
          {panel === "Work" && <Projects />}
          {panel === "Education" && (
            <>
              <h3>Artificial Intelligence</h3>
              <p>Master’s degree</p>
              <h3>Business Informatics</h3>
              <p>Bachelor’s degree</p>
            </>
          )}
          <nav aria-label="Explore the studio">
            {panel === "Menu" && phase === "open" && (
              <button
                onClick={() => {
                  dialog.current?.close();
                  game.current?.focusDesk(true);
                }}
              >
                Computer <ArrowRight size={19} />
              </button>
            )}
            {sections
              .filter((s) => s !== panel)
              .map((s) => (
                <button onClick={() => open(s)} key={s}>
                  {s}
                  <ArrowRight size={19} />
                </button>
              ))}
          </nav>
          {(panel === "Menu" || panel === "About") && <CvLinks />}
        </article>
      </dialog>
    </main>
  );
}

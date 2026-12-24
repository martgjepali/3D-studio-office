"use client";

import { RotateCcw } from "lucide-react";
import type { AnimationEvent, CSSProperties } from "react";
import "./loading-screen.css";

/** The room is ready at "settling" and in view from "opening" onwards. */
export type Phase = "loading" | "settling" | "opening" | "open" | "failed";

/**
 * The studio's round window from outside. The sun comes up as the room loads,
 * then the visitor goes in through the glass.
 */
export function LoadingScreen({
  phase,
  progress,
  opened,
}: {
  phase: Exclude<Phase, "open">;
  progress: number;
  opened: () => void;
}) {
  const failed = phase === "failed";
  const percent = Math.round(progress * 100);
  return (
    <div
      className="loader"
      data-phase={phase}
      style={{ "--loaded": failed ? 0 : progress } as CSSProperties}
      onAnimationEnd={(event: AnimationEvent) => {
        if (event.target === event.currentTarget) opened();
      }}
    >
      <div className="loaderWall" />
      <svg className="loaderWindow" viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <linearGradient id="loaderDusk" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2b3358" />
            <stop offset="0.72" stopColor="#8b6d8d" />
          </linearGradient>
          <linearGradient id="loaderDawn" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#77bdea" />
            <stop offset="0.72" stopColor="#ffe3b4" />
          </linearGradient>
          <linearGradient id="loaderBrass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f3c877" />
            <stop offset="0.5" stopColor="#c09348" />
            <stop offset="1" stopColor="#e2ae58" />
          </linearGradient>
          <clipPath id="loaderGlass">
            <circle cx="100" cy="100" r="88" />
          </clipPath>
        </defs>
        <g className="loaderView" clipPath="url(#loaderGlass)">
          <rect width="200" height="200" fill="url(#loaderDusk)" />
          <rect
            className="loaderLight"
            width="200"
            height="200"
            fill="url(#loaderDawn)"
          />
          <circle className="loaderSun" cx="118" cy="62" r="15" />
          <path
            fill="#a7647a"
            d="M0 122 22 96l9 8 17-30 11 13 9-9 20 31 13-14 12 9 21-35 10 15 8-6 20 28 28-16v110H0Z"
          />
          <path
            fill="#ffc39a"
            d="m48 74 11 13-6 9-5-7-7 6Zm86-5 10 15-7 10-5-8-7 7Z"
          />
          <path fill="#3f6653" d="M0 134c30-16 52-12 82 2s74 8 118-14v78H0Z" />
          <path fill="#24483f" d="M0 160c44-18 82-10 118-4s58 0 82-8v52H0Z" />
          <path fill="#4a2f28" d="M62 143h20v13H62Z" />
          <path fill="#7b4a35" d="m59 144 13-11 13 11Z" />
          <path fill="#ffd27c" d="M69 147h6v5h-6Z" />
          <path
            fill="#17342e"
            d="m140 168 9-29 9 29Zm17 5 7-23 7 23ZM28 171l8-26 8 26Z"
          />
          {/* Shade from the walls while it is dark out. */}
          <rect
            className="loaderShade"
            width="200"
            height="200"
            fill="#1b2140"
          />
        </g>
        <circle
          className="loaderRing"
          cx="100"
          cy="100"
          r="92"
          stroke="#7a5a3c"
        />
        <circle
          className="loaderRing loaderFill"
          cx="100"
          cy="100"
          r="92"
          pathLength="1"
          stroke="url(#loaderBrass)"
        />
      </svg>
      <div className="loaderCaption">
        {failed ? (
          <div role="alert">
            <p>The 3D studio didn’t load.</p>
            <p className="loaderHelp">
              Check your connection and try again. My work is also in the Menu.
            </p>
            <button onClick={() => location.reload()}>
              <RotateCcw size={18} aria-hidden="true" /> Try again
            </button>
          </div>
        ) : (
          <>
            <p id="loaderLabel">Opening the studio</p>
            <p
              className="loaderPercent"
              role="progressbar"
              aria-labelledby="loaderLabel"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              {percent}%
            </p>
          </>
        )}
      </div>
    </div>
  );
}

import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { Play, Pause, X, Volume2, VolumeX } from "lucide-react";

export type MusicControls = { toggle: () => void };

export function MusicPlayer({ ref }: { ref: Ref<MusicControls> }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [show, setShow] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [volume, setVolume] = useState(35);
  function toggle() {
    const track = audio.current!;
    setShow(true);
    if (!track.paused) {
      track.pause();
      return;
    }
    track.volume = volume / 100;
    setFailed(false);
    void track.play().catch((err) => {
      if (err.name !== "AbortError") setFailed(true);
    });
  }
  useImperativeHandle(ref, () => ({ toggle }));
  return (
    <>
      <audio
        ref={audio}
        preload="none"
        loop
        src="/studio/window-seat.mp3"
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => {
          setFailed(true);
          setPlaying(false);
        }}
      />
      {show && (
        <div
          className="musicPlayer"
          data-playing={playing}
          role="group"
          aria-label="Studio music"
        >
          <button
            aria-label={playing ? "Pause music" : "Play music"}
            onClick={toggle}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <span role="status">
            {failed ? "Playback failed" : "Window Seat"}
          </span>
          <label>
            {volume ? <Volume2 /> : <VolumeX />}
            <input
              type="range"
              aria-label="Music volume"
              value={volume}
              onChange={(e) => {
                const value = e.target.valueAsNumber;
                audio.current!.volume = value / 100;
                setVolume(value);
              }}
            />
          </label>
          <button
            aria-label="Stop and close music"
            onClick={() => {
              audio.current!.pause();
              audio.current!.currentTime = 0;
              setShow(false);
            }}
          >
            <X />
          </button>
        </div>
      )}
    </>
  );
}

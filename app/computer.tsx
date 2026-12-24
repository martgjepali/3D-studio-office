"use client";

import { useEffect, useRef, useState } from "react";
import { Projects } from "./projects";
import { basicSetup } from "codemirror";
import { EditorView } from "@codemirror/view";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { oneDark } from "@codemirror/theme-one-dark";
import {
  ArrowLeft,
  BriefcaseBusiness,
  CodeXml,
  FileCode2,
  FolderClosed,
  Globe2,
  Maximize2,
  Minimize2,
  Minus,
  RotateCcw,
  Save,
  SquareTerminal,
} from "lucide-react";
import {
  artwork,
  readFiles,
  samples,
  storageKey,
  type Files,
} from "./workspace";
import "./computer.css";

type FileName = keyof Files;
type App = "Code" | "Files" | "Work" | "Desktop";
const names = Object.keys(samples) as FileName[];
const apps = [
  ["Code", CodeXml],
  ["Files", FolderClosed],
  ["Work", BriefcaseBusiness],
] as const;

function Editor({
  name,
  initial,
  change,
}: {
  name: FileName;
  initial: string;
  change: (name: FileName, value: string) => void;
}) {
  const parent = useRef<HTMLDivElement>(null);
  const start = useRef(initial);
  const update = useRef(change);
  useEffect(() => {
    update.current = change;
  }, [change]);
  useEffect(() => {
    const view = new EditorView({
      doc: start.current,
      parent: parent.current!,
      extensions: [
        basicSetup,
        oneDark,
        name === "index.html" ? html() : css(),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({
          "aria-label": "Edit " + name,
          spellcheck: "false",
        }),
        EditorView.updateListener.of((e) => {
          if (e.docChanged) update.current(name, e.state.doc.toString());
        }),
      ],
    });
    return () => view.destroy();
  }, [name]);
  return <div className="editorMount" ref={parent} />;
}

function Clock() {
  const [now, set] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => set(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  return (
    <time>
      {now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })}
    </time>
  );
}

type Artwork = Record<string, string>;
/** The preview's pictures and font, inlined because its sandbox has no network. */
async function loadArtwork(): Promise<Artwork> {
  const entries = await Promise.all(
    artwork.map(async (path) => {
      const blob = await (await fetch(path)).blob();
      const data = await new Promise<string>((done, fail) => {
        const reader = new FileReader();
        reader.onload = () => done(reader.result as string);
        reader.onerror = () => fail(reader.error);
        reader.readAsDataURL(blob);
      });
      return [path, data] as const;
    }),
  );
  return Object.fromEntries(entries);
}

function previewDocument(files: Files, art: Artwork, settled = false) {
  // Static HTML/CSS only. The sandbox also assigns an isolated origin.
  const page =
    `<style>${files["style.css"]}</style>${files["index.html"]}`.replace(
      /\/monitor\/[\w-]+\.\w+/g,
      (path) => art[path] ?? path,
    );
  // Only the first view plays its entrance. Later edits show the finished page.
  const still = settled
    ? "<style>*{animation-delay:-60s!important}</style>"
    : "";
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">${still}${page}`;
}

export default function Computer({ exit }: { exit: () => void }) {
  const [files, setFiles] = useState(readFiles);
  const [art, setArt] = useState<Artwork | null>(null);
  const [preview, setPreview] = useState("");
  const [app, setApp] = useState<App>("Code");
  const [file, setFile] = useState<FileName>("index.html");
  const [large, setLarge] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [restore, setRestore] = useState(false);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState("");
  const back = useRef<HTMLButtonElement>(null);
  const timer = useRef<number>(0);
  useEffect(() => {
    back.current?.focus({ preventScroll: true });
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    let open = true;
    // Without the artwork the page still shows its words and colours.
    loadArtwork()
      .catch(() => ({}))
      .then((loaded) => open && setArt(loaded));
    return () => {
      open = false;
    };
  }, []);
  const rendered = useRef<Files | null>(null);
  useEffect(() => {
    if (!art || files === rendered.current) return;
    const first = !rendered.current;
    const id = setTimeout(
      () => {
        rendered.current = files;
        setPreview(previewDocument(files, art, !first));
      },
      first ? 0 : 220,
    );
    return () => clearTimeout(id);
  }, [files, art]);
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(files));
      setMessage("Saved on this device");
    } catch {
      setMessage("Storage unavailable");
    }
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(""), 2500);
  }
  function select(name: FileName) {
    setFile(name);
    setApp("Code");
    setShowPreview(false);
    setRestore(false);
  }
  function change(name: FileName, value: string) {
    setFiles((old) => ({ ...old, [name]: value }));
    setMessage("Unsaved");
  }
  return (
    <div
      className={
        "computer" +
        (large ? " expanded" : "") +
        (showPreview ? " previewing" : "")
      }
      role="region"
      aria-label="Mart OS"
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          save();
        }
      }}
    >
      <div className="deskBar">
        <button ref={back} onClick={exit}>
          <ArrowLeft />
          Back to studio
        </button>
        <div className="viewSwitch">
          <button
            aria-pressed={!showPreview}
            onClick={() => setShowPreview(false)}
          >
            Desktop
          </button>
          <button
            aria-pressed={showPreview}
            onClick={() => setShowPreview(true)}
          >
            Preview
          </button>
        </div>
        <button className="expand" onClick={() => setLarge(!large)}>
          {large ? <Minimize2 /> : <Maximize2 />}
          {large ? "Fit screens" : "Expand"}
        </button>
      </div>
      <section className="glass leftDisplay" aria-label="Desktop">
        <div className="osBar">
          <SquareTerminal />
          <b>Mart OS</b>
          <span>{app}</span>
          <Clock />
        </div>
        <div className="windowBody">
          <div className="appRail">
            {apps.map(([label, Icon]) => (
              <button
                key={label}
                title={label}
                aria-label={label}
                aria-pressed={app === label}
                onClick={() => {
                  setApp(label);
                  setRestore(false);
                }}
              >
                <Icon />
                <small>{label}</small>
              </button>
            ))}
          </div>
          {app === "Desktop" && (
            <div className="wallpaper">
              <span>Mart’s studio</span>
              <button onClick={() => setApp("Code")}>
                <CodeXml />
                Open editor
              </button>
            </div>
          )}
          <div className="program" hidden={app === "Desktop"}>
            <div className="programBar">
              {app === "Code" ? (
                names.map((n) => (
                  <button
                    key={n}
                    aria-pressed={file === n}
                    onClick={() => select(n)}
                  >
                    {n}
                  </button>
                ))
              ) : (
                <b>{app === "Work" ? "Work" : "Studio files"}</b>
              )}
              <button
                className="mini"
                title="Minimize"
                aria-label="Minimize"
                onClick={() => setApp("Desktop")}
              >
                <Minus />
              </button>
            </div>
            {names.map((n) => (
              <div
                className="filePane"
                key={n}
                hidden={app !== "Code" || file !== n}
              >
                <Editor
                  key={revision}
                  name={n}
                  initial={files[n]}
                  change={change}
                />
              </div>
            ))}
            {app === "Files" && (
              <div className="folders">
                {names.map((n) => (
                  <button key={n} onClick={() => select(n)}>
                    <FileCode2 />
                    {n}
                  </button>
                ))}
              </div>
            )}
            {app === "Work" && <Projects />}
            {app === "Code" && (
              <div className="editorActions">
                {restore ? (
                  <>
                    <span>Reset both files?</span>
                    <button
                      onClick={() => {
                        setFiles(samples);
                        setRevision((v) => v + 1);
                        setRestore(false);
                        setMessage("Unsaved");
                      }}
                    >
                      Reset
                    </button>
                    <button onClick={() => setRestore(false)}>Cancel</button>
                  </>
                ) : (
                  <>
                    <span role="status">{message || "Live preview"}</span>
                    <button
                      title="Reset example"
                      onClick={() => setRestore(true)}
                    >
                      <RotateCcw />
                      Reset
                    </button>
                    <button title="Save to this browser" onClick={save}>
                      <Save />
                      Save
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
      <section className="glass rightDisplay" aria-label="Live preview">
        <div className="osBar">
          <Globe2 />
          <b>Preview</b>
          <span>studio / index.html</span>
          <i />
          Live
        </div>
        <iframe
          title="Website preview"
          sandbox=""
          referrerPolicy="no-referrer"
          srcDoc={preview}
        />
      </section>
      <div className="deskHelp">
        {app === "Work"
          ? "Select a project to open its live site"
          : "Edit HTML or CSS to update the preview"}{" "}
        · Esc to leave
      </div>
    </div>
  );
}

"use client";

// Listening to this tab's sound, for the automatic subtitle timing. The browser
// asks once ("share this tab"); the permission lasts until the page is reloaded
// or closed, across episodes (MovieNest changes page without reloading). Nothing
// is recorded or sent anywhere: only how loud the voice band is, a few times a
// second, kept in memory.

import { useSyncExternalStore } from "react";

export type ListenState =
  /** not asked yet (or stopped) */
  | "off"
  | "asking"
  | "on"
  /** the person said no */
  | "refused"
  /** shared, but without the tab's sound (the box was unticked, or the browser can't) */
  | "silent"
  /** this browser or address can't share a tab's sound */
  | "unsupported";

let state: ListenState = "off";
let stream: MediaStream | null = null;
let context: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let bins: Float32Array<ArrayBuffer> | null = null;
const listeners = new Set<() => void>();

function set(next: ListenState) {
  state = next;
  for (const l of listeners) l();
}

/** Whether this page can ask at all: Chrome or Edge, on a secure address (http://localhost counts, movienest.local doesn't). */
export function canListen(): boolean {
  return typeof window !== "undefined" && window.isSecureContext && typeof navigator.mediaDevices?.getDisplayMedia === "function";
}

function stop() {
  stream?.getTracks().forEach((t) => t.stop());
  context?.close().catch(() => undefined);
  stream = null;
  context = null;
  analyser = null;
  bins = null;
}

/** Ask to listen to this tab. Must run from a click. */
export async function startListening(): Promise<ListenState> {
  if (state === "on" || state === "asking") return state;
  if (!canListen()) {
    set("unsupported");
    return state;
  }
  set("asking");
  try {
    const s = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: true,
      // Chrome: offer this tab first, with "share tab audio" ticked
      preferCurrentTab: true,
      selfBrowserSurface: "include",
      systemAudio: "exclude",
    } as DisplayMediaStreamOptions);
    // only the sound is used
    s.getVideoTracks().forEach((t) => t.stop());
    const audio = s.getAudioTracks()[0];
    if (!audio) {
      s.getTracks().forEach((t) => t.stop());
      set("silent");
      return state;
    }
    stop();
    stream = s;
    context = new AudioContext();
    analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0;
    context.createMediaStreamSource(s).connect(analyser);
    bins = new Float32Array(analyser.frequencyBinCount);
    // "Stop sharing" in Chrome's bar
    audio.addEventListener("ended", () => {
      stop();
      set("off");
    });
    set("on");
  } catch (err) {
    stop();
    set(err instanceof DOMException && err.name === "NotAllowedError" ? "refused" : "unsupported");
  }
  return state;
}

/** The voice band (300–3400 Hz) and the rest (60–300 Hz, 3.4–8 kHz) right now, in dB; null when not listening. */
export function hearNow(): { voice: number; rest: number } | null {
  if (!analyser || !bins || !context) return null;
  if (context.state === "suspended") context.resume().catch(() => undefined);
  analyser.getFloatFrequencyData(bins);
  const hz = context.sampleRate / analyser.fftSize;
  const band = (lo: number, hi: number) => {
    let p = 0;
    for (let i = Math.ceil(lo / hz); i <= Math.min(bins!.length - 1, Math.floor(hi / hz)); i++) p += 10 ** (bins![i]! / 10);
    return p;
  };
  const voice = band(300, 3400);
  const rest = band(60, 300) + band(3400, 8000);
  return { voice: 10 * Math.log10(voice + 1e-12), rest: 10 * Math.log10(rest + 1e-12) };
}

export function useListenState(): ListenState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => "off" as ListenState,
  );
}

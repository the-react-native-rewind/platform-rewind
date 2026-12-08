/**
 * One small interface over the two kinds of tape: a YouTube video (IFrame
 * Player API, loaded lazily on first use) and a self-hosted file.
 */
export interface Engine {
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  time(): number;
  duration(): number;
  setRate(rate: number): void;
  setMuted(muted: boolean): void;
  playing(): boolean;
  destroy(): void;
}

type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  setPlaybackRate(rate: number): void;
  mute(): void;
  unMute(): void;
  getPlayerState(): number;
  destroy(): void;
};

type YTNamespace = {
  Player: new (
    el: HTMLElement,
    options: {
      videoId: string;
      host?: string;
      width?: string;
      height?: string;
      playerVars?: Record<string, number | string>;
      events?: { onReady?: (e: { target: YTPlayer }) => void; onStateChange?: (e: { data: number }) => void };
    },
  ) => YTPlayer;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT) resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      apiPromise = null;
      reject(new Error("YouTube player did not load"));
    };
    document.head.appendChild(script);
  });
  return apiPromise;
}

export async function createYouTubeEngine(
  mount: HTMLElement,
  videoId: string,
  onState: (playing: boolean) => void,
): Promise<Engine> {
  const YT = await loadYouTubeApi();
  const target = document.createElement("div");
  mount.appendChild(target);
  return new Promise((resolve) => {
    const player = new YT.Player(target, {
      videoId,
      host: "https://www.youtube-nocookie.com",
      width: "100%",
      height: "100%",
      playerVars: { autoplay: 1, mute: 1, controls: 0, playsinline: 1, rel: 0, modestbranding: 1, disablekb: 1 },
      events: {
        onReady: () => {
          player.mute();
          player.playVideo();
          resolve({
            play: () => player.playVideo(),
            pause: () => player.pauseVideo(),
            seek: (s) => player.seekTo(Math.max(0, s), true),
            time: () => player.getCurrentTime() || 0,
            duration: () => player.getDuration() || 0,
            setRate: (r) => player.setPlaybackRate(r),
            setMuted: (m) => (m ? player.mute() : player.unMute()),
            playing: () => player.getPlayerState() === 1,
            destroy: () => {
              player.destroy();
              mount.replaceChildren();
            },
          });
        },
        onStateChange: (e) => onState(e.data === 1),
      },
    });
  });
}

export function createFileEngine(video: HTMLVideoElement, onState: (playing: boolean) => void): Engine {
  const onPlay = () => onState(true);
  const onPause = () => onState(false);
  video.addEventListener("play", onPlay);
  video.addEventListener("pause", onPause);
  video.addEventListener("ended", onPause);
  video.muted = true;
  void video.play().catch(() => onState(false));
  return {
    play: () => void video.play().catch(() => onState(false)),
    pause: () => video.pause(),
    seek: (s) => {
      video.currentTime = Math.min(Math.max(0, s), video.duration || s);
    },
    time: () => video.currentTime,
    duration: () => (Number.isFinite(video.duration) ? video.duration : 0),
    setRate: (r) => {
      video.playbackRate = r;
    },
    setMuted: (m) => {
      video.muted = m;
    },
    playing: () => !video.paused && !video.ended,
    destroy: () => {
      video.pause();
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("ended", onPause);
    },
  };
}

"use client";

import { useEffect, useRef, useCallback, forwardRef, useImperativeHandle, useState } from "react";
import { openBookmark } from "./listening-progress";
import Image from "next/image";
import { Play } from "lucide-react";
import styles from "./YoutubePlayer.module.css";

function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m}:${s.toString().padStart(2, "0")}`;
}

interface YoutubePlayerProps {
  videoId: string;
  onReady?: () => void;
}

export interface YoutubePlayerHandle {
  seekTo: (seconds: number) => void;
  getCurrentTime: () => number;
}

declare global {
  interface Window {
    YT: {
      Player: new (
        el: HTMLElement,
        opts: {
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayer }) => void;
            onStateChange?: (e: { data: number }) => void;
          };
        }
      ) => YTPlayer;
      PlayerState: { PLAYING: number };
    };
    onYouTubeIframeAPIReady: () => void;
  }
}

interface YTPlayer {
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  playVideo: () => void;
}

const YoutubePlayer = forwardRef<YoutubePlayerHandle, YoutubePlayerProps>(
  function YoutubePlayer({ videoId, onReady }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const playerRef = useRef<YTPlayer | null>(null);
    const [activated, setActivated] = useState(false);
    const [bookmark, setBookmark] = useState<Awaited<ReturnType<typeof openBookmark>> | null>(null);
    const savedTime = bookmark?.start ?? 0;
    const pendingSeek = useRef<number | null>(null);
    const playingSince = useRef(0);

    useEffect(() => {
      let alive = true;
      void openBookmark(videoId).then(result => { if (alive) setBookmark(result); });
      return () => { alive = false; };
    }, [videoId]);

    // Stop the old tab before it can advance a sibling's bookmark. The server
    // independently checks the selected player and revision on every write.
    useEffect(() => {
      if (!bookmark) return;
      let live = true;
      const reset = () => {
        if (!live) return;
        live = false;
        bookmark.stop();
        window.location.reload();
      };
      const verify = async () => {
        if (!document.hidden && !(await bookmark.sameReader())) reset();
      };
      const resume = (event: PageTransitionEvent) => { if (event.persisted) void verify(); };
      const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("family-games-player") : null;
      if (channel) channel.onmessage = reset;
      document.addEventListener("visibilitychange", verify);
      window.addEventListener("pageshow", resume);
      return () => {
        live = false;
        channel?.close();
        document.removeEventListener("visibilitychange", verify);
        window.removeEventListener("pageshow", resume);
      };
    }, [bookmark]);

    const initPlayer = useCallback(() => {
      if (!containerRef.current) return;
      
      const start = pendingSeek.current ?? Math.max(0, savedTime - 2);

      playerRef.current = new window.YT.Player(containerRef.current, {
        videoId,
        playerVars: {
          rel: 0,
          modestbranding: 1,
          autoplay: 1,
          start,
          origin: typeof window !== "undefined" ? window.location.origin : "",
        },
        events: {
          onReady: ({ target }) => {
            if (pendingSeek.current !== null) {
              target.seekTo(pendingSeek.current, true);
              pendingSeek.current = null;
            }
            onReady?.();
          },
          onStateChange: ({ data }) => {
            if (data === 1) playingSince.current = Date.now();
            else {
              if (playingSince.current && playerRef.current) {
                void bookmark?.sample(playerRef.current.getCurrentTime(), (Date.now() - playingSince.current) / 1000);
              }
              playingSince.current = 0;
              void bookmark?.flush();
            }
          },
        },
      });
    }, [videoId, onReady, bookmark, savedTime]);

    useEffect(() => {
      if (!activated || !bookmark) return;
      const sample = () => {
        if (!playingSince.current || !playerRef.current?.getCurrentTime) return;
        const now = Date.now();
        void bookmark.sample(playerRef.current.getCurrentTime(), (now - playingSince.current) / 1000);
        playingSince.current = now;
      };
      const interval = setInterval(sample, 5000);
      const finish = () => { sample(); void bookmark.flush(true); };
      window.addEventListener("pagehide", finish);
      return () => {
        finish();
        clearInterval(interval);
        window.removeEventListener("pagehide", finish);
      };
    }, [activated, bookmark]);

    useEffect(() => {
      if (!activated || !bookmark) return;
      if (typeof window === "undefined") return;

      if (window.YT && window.YT.Player) {
        initPlayer();
      } else {
        const existing = document.getElementById("yt-iframe-api");
        if (!existing) {
          const tag = document.createElement("script");
          tag.id = "yt-iframe-api";
          tag.src = "https://www.youtube.com/iframe_api";
          document.head.appendChild(tag);
        }
        window.onYouTubeIframeAPIReady = initPlayer;
      }

      return () => {
        if (window.onYouTubeIframeAPIReady === initPlayer) window.onYouTubeIframeAPIReady = () => {};
      };
    }, [activated, initPlayer, bookmark]);

    useImperativeHandle(ref, () => ({
      seekTo(seconds: number) {
        if (!playerRef.current?.seekTo) {
          pendingSeek.current = seconds;
          setActivated(true);
          return;
        }
        playerRef.current.seekTo(seconds, true);
        playerRef.current.playVideo();
      },
      getCurrentTime() {
        return playerRef.current?.getCurrentTime() ?? 0;
      },
    }));

    const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;

    if (!activated) {
      return (
        <div className={styles.wrapper}>
          <button
            className={styles.facade}
            onClick={() => setActivated(true)}
            aria-label="Play video"
            type="button"
          >
            <Image
              width={1280} height={720} unoptimized
              src={thumbnailUrl}
              alt="Video thumbnail"
              className={styles.thumbnail}
              loading="eager"
            />
            <div className={styles.playOverlay}>
              {savedTime > 2 ? (
                <div className={styles.continueBtn}>
                  <Play size={20} fill="white" color="white" />
                  Continue Listening {formatTime(savedTime)}
                </div>
              ) : (
                <div className={styles.playBtn}>
                  <Play size={32} fill="white" color="white" />
                </div>
              )}
            </div>
          </button>
        </div>
      );
    }

    return (
      <div className={styles.wrapper}>
        <div ref={containerRef} className={styles.player} />
      </div>
    );
  }
);

export default YoutubePlayer;

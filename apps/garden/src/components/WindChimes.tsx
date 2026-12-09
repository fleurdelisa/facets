"use client";

import { useEffect, useRef } from "react";
import { mountWindChimes } from "./windChimesScene";

/** The full-screen hanafurin walkway behind the landing page's text. */
export function WindChimes() {
  const bg = useRef<HTMLCanvasElement>(null);
  const gl = useRef<HTMLCanvasElement>(null);
  const fx = useRef<HTMLCanvasElement>(null);
  const wind = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!bg.current || !gl.current || !fx.current || !wind.current) return;
    return mountWindChimes({ bg: bg.current, gl: gl.current, fx: fx.current, wind: wind.current });
  }, []);

  return (
    <>
      <canvas ref={bg} aria-hidden="true" />
      <canvas
        ref={gl}
        role="img"
        aria-label="A short wooden pergola walkway lined with glass hydrangea wind chimes, opening onto a bright sky with big clouds"
      />
      <canvas ref={fx} className="overlay" aria-hidden="true" />
      <canvas ref={wind} className="overlay" aria-hidden="true" />
    </>
  );
}

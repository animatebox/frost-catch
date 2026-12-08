"use client";

/**
 * AnimateBox.dev — Frost Catch (React)
 * https://animatebox.dev
 *
 * Thin client wrapper around createFrostCatch. Children must include
 * elements marked with data-line. Requires WebGL2.
 *
 * © AnimateBox.dev — free / licensed use per product terms.
 */

import { useEffect, useRef } from "react";
import { createFrostCatch } from "./frost-catch.js";
import "./FrostCatch.css";

/**
 * @param {{
 *   children?: import("react").ReactNode,
 *   duration?: number,
 *   letter?: number,
 *   line?: number,
 *   blur?: number,
 *   haloRadius?: number,
 *   haloTaps?: number,
 *   pad?: string | number | [string | number, string | number],
 *   overlap?: boolean,
 *   autoplay?: boolean,
 *   replayOnClick?: boolean,
 *   className?: string,
 *   as?: keyof HTMLElementTagNameMap,
 * }} props
 */
export function FrostCatch({
  children,
  duration = 1,
  letter = 0.04,
  line = 0.3,
  blur = 0.12,
  haloRadius = 0.32,
  haloTaps = 24,
  pad = "1em",
  overlap = true,
  autoplay = true,
  replayOnClick = true,
  className = "",
  as: Tag = "div",
}) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const instance = createFrostCatch(root, {
      duration,
      letter,
      line,
      blur,
      haloRadius,
      haloTaps,
      pad,
      overlap,
      autoplay,
      replayOnClick,
    });

    return () => instance.destroy();
  }, [
    duration,
    letter,
    line,
    blur,
    haloRadius,
    haloTaps,
    pad,
    overlap,
    autoplay,
    replayOnClick,
    children,
  ]);

  return (
    <Tag
      ref={rootRef}
      className={`ab-frost-catch ${className}`.trim()}
      data-animatebox="frost-catch"
      data-ab-brand="AnimateBox.dev"
    >
      {children}
    </Tag>
  );
}

export default FrostCatch;

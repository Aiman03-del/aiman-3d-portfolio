"use client";

import { Component, type ReactNode } from "react";

type Props = {
  /** Short name for console warnings, e.g. "landscape" or "canvas". */
  label?: string;
  /** Rendered instead of the children when something inside throws.
      Defaults to nothing — inside the 3D canvas that simply skips the
      failed piece while the rest of the scene keeps rendering. */
  fallback?: ReactNode;
  children: ReactNode;
};

type State = { failed: boolean };

/**
 * Error boundary that keeps one broken piece (a missing 3D model, a failed
 * texture, a WebGL hiccup) from taking the whole page down with it.
 * Used around each scene group inside the canvas and around the canvas
 * itself in the DOM.
 */
export default class SafeBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn(
      `[safe-boundary] "${this.props.label ?? "scene"}" failed and was skipped:`,
      error
    );
  }

  render() {
    if (this.state.failed) return this.props.fallback ?? null;
    return this.props.children;
  }
}

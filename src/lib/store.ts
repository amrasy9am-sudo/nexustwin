"use client";
import { create } from "zustand";
import { Engine } from "./engine";

let engine: Engine | null = null;
export function getEngine(): Engine {
  if (!engine) engine = new Engine();
  return engine;
}

/** Re-render subscribers once per simulated second. */
export const useTick = create<{ tick: number; bump: () => void }>((set) => ({ tick: 0, bump: () => set((s) => ({ tick: s.tick + 1 })) }));

export function useEngine(): Engine {
  useTick((s) => s.tick);
  return getEngine();
}

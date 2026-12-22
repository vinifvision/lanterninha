// O aviso "Marcado como visto", que aparece depois do "Já vi" e some sozinho. Guarda só de qual filme é.
import { useSyncExternalStore } from 'react';
import { toInfo } from './films';
import type { FilmInfo } from './types';

/** `n` muda a cada aviso: marcar outro filme em seguida recomeça o tempo. */
export interface SeenNotice { info: FilmInfo; n: number }

let cur: SeenNotice | null = null;
let n = 0;
const listeners = new Set<() => void>();
const set = (v: SeenNotice | null) => { cur = v; listeners.forEach((l) => l()); };
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

export const seenToast = {
  show(info: FilmInfo) { set({ info: toInfo(info), n: ++n }); },
  hide() { if (cur) set(null); },
};
export const useSeenToast = () => useSyncExternalStore(subscribe, () => cur);

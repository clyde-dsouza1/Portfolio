/* Imperative effects bus. FxLayer installs the real implementations on mount. */

export type CutOptions = {
  /** Big VT323 line shown while the silhouette covers the screen. */
  title: string;
  /** Small prompt line above it, e.g. "F1  RUN WORKS.EXE". */
  chapter?: string;
  /** How many 24fps frames the cover holds after `during` resolves. */
  frames?: number;
  /** Runs while the card covers the screen (route swap, scroll jump). */
  during?: () => void | Promise<void>;
};

export type BurstOptions = { count?: number };

type FxApi = {
  cut: (o: CutOptions) => Promise<void>;
  impact: () => Promise<void>;
  burst: (x: number, y: number, o?: BurstOptions) => void;
};

export const fx: FxApi = {
  cut: async (o) => {
    await o.during?.();
  },
  impact: async () => {},
  burst: () => {},
};

export function installFx(api: FxApi) {
  Object.assign(fx, api);
}

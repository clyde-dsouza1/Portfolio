/* Imperative effects bus. FxLayer installs the real implementations on mount. */

export type CutOptions = {
  title: string;
  cjk?: string;
  chapter?: string;
  variant?: 'crimson' | 'ink';
  /** How many 24fps frames the card holds after the cut. */
  frames?: number;
  /** Runs while the card covers the screen (route swap, scroll jump). */
  during?: () => void | Promise<void>;
};

export type BurstOptions = { color?: 'ink' | 'crimson' | 'jade' | 'paper'; count?: number };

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

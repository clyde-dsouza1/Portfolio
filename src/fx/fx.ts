/* Imperative effects bus. FxLayer installs the real implementations on mount. */

export type BurstOptions = { count?: number };

type FxApi = {
  /** Two-frame inverted impact frame (rate-limited, skipped for reduced motion). */
  impact: () => Promise<void>;
  /** ASCII speed lines radiating from a point. */
  burst: (x: number, y: number, o?: BurstOptions) => void;
};

export const fx: FxApi = {
  impact: async () => {},
  burst: () => {},
};

export function installFx(api: FxApi) {
  Object.assign(fx, api);
}

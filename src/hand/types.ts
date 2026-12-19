/* ------------------------------------------------------------------
   Shared contract for the ASCII hand.
   gestures.ts (pose data), the engine (skeleton + ASCII renderer) and
   the controller all agree on these types. Do not change them casually.
   ------------------------------------------------------------------

   Coordinate frame (rest pose = all zeros):
   - A RIGHT hand, palm facing the viewer, fingers pointing straight up (+y),
     thumb on the viewer's right (+x), camera looking down -z (camera at +z).
   - All angles are in DEGREES.

   Finger joints (index, middle, ring, pinky):
   - curl[0] = MCP (knuckle), curl[1] = PIP (middle joint), curl[2] = DIP (tip joint).
     Positive = flexion, bending toward the palm side (tips come toward the camera).
     Realistic ranges: MCP -20..90, PIP 0..110, DIP 0..80.
   - spread = abduction in the palm plane. Positive = away from the middle finger
     (index spreads toward the thumb, ring/pinky toward the pinky side).
     For the middle finger, positive = toward the thumb side. Range about -15..25.

   Thumb:
   - curl[0] = CMC flexion (swings the whole thumb across the palm), curl[1] = MCP, curl[2] = IP.
     Ranges: CMC -10..50, MCP 0..60, IP -10..80.
   - spread = CMC abduction, away from the index in the palm plane (0..60; ~35 is a relaxed open hand).
   - opposition = rotation of the thumb toward facing the fingertips (0..90). Needed for OK / pinch.

   Wrist (applied to the whole hand, about the wrist joint):
   - pitch: + flexes the hand toward the palm side (fingers tip toward the camera). -70..80
   - yaw:   rotation about the forearm's long axis (pronation/supination), + turns the thumb away
            from the camera. -180..180 (the engine may also use it for a full spin).
   - roll:  in-screen-plane rotation (radial/ulnar deviation + forearm tilt), + = counter-clockwise
            on screen. -60..60 for gestures.
   - x, y:  small offset of the whole hand in "hand units" (palm height = 1). Used for waves,
            beckons, bobbing. Keep within about -0.4..0.4.
*/

export type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';

export type Finger = {
  /** [MCP, PIP, DIP] for fingers; [CMC, MCP, IP] for the thumb. Degrees. */
  curl: [number, number, number];
  /** Abduction in the palm plane, degrees. */
  spread: number;
};

export type Thumb = Finger & {
  /** Rotation toward facing the fingertips, degrees (0..90). */
  opposition: number;
};

export type Wrist = {
  pitch: number;
  yaw: number;
  roll: number;
  x: number;
  y: number;
};

export type Pose = {
  thumb: Thumb;
  index: Finger;
  middle: Finger;
  ring: Finger;
  pinky: Finger;
  wrist: Wrist;
};

/** A deep-partial pose: keyframes only list what they change; the rest carries over from the previous keyframe. */
export type PosePatch = {
  thumb?: Partial<Thumb>;
  index?: Partial<Finger>;
  middle?: Partial<Finger>;
  ring?: Partial<Finger>;
  pinky?: Partial<Finger>;
  wrist?: Partial<Wrist>;
};

/** Easing names the engine understands. */
export type Ease = 'linear' | 'inOut' | 'out' | 'in' | 'snap' | 'hold';

export type Keyframe = {
  /** Normalised time 0..1 within the gesture. The first keyframe must be t: 0. */
  t: number;
  pose: PosePatch;
  /** Easing used to arrive AT this keyframe from the previous one. Default 'inOut'. */
  ease?: Ease;
};

export type GestureId =
  | 'idle'
  | 'wave'
  | 'point'
  | 'count'
  | 'peace'
  | 'thumbsUp'
  | 'ok'
  | 'beckon'
  | 'callMe'
  | 'fingerDrum'
  | 'fist'
  | 'steeple'
  | 'snap';

export type Gesture = {
  id: GestureId;
  /** Short label, shown in the hand window's status bar, e.g. "WAVE". */
  label: string;
  /** Seconds for one pass through the keyframes. */
  duration: number;
  /** Repeat count after the first pass (0 = play once). Ignored for idle, which always loops. */
  repeat: number;
  keyframes: Keyframe[];
};

/** Which gesture each nav target triggers. */
export type HandTarget = 'top' | 'works' | 'skills' | 'about' | 'contact';

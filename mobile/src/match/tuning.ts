export type Feel = {
  steadyDrag: boolean;
  earlyPlay: boolean;
  flick: boolean;
  landing: boolean;
  stakes: boolean;
};

export const FEEL: Feel = {
  steadyDrag: true,
  earlyPlay: true,
  flick: true,
  landing: true,
  stakes: true,
};

export const TUNING = {
  dragStartPt: 10,
  dragTapPt: 20,
  leanDegPerPtPerS: 0.014,
  leanMaxDeg: 18,
  leanFollow: 0.3,
  leanHoldMs: 70,
  earlyPlayMs: 250,
  flickReachMs: 120,
  flightMs: 430,
  contactLeadMs: 40,
  shakeStepMs: 42,
  shakeTrickPlain: 1,
  shakeHurtPlain: 0.8,
  shakeTrickOther: 0.3,
  shakeTrickWanted: 0.6,
  shakeTrickExtra: 0.8,
  shakeHurt: 1,
  shakeLastLife: 1.6,
};

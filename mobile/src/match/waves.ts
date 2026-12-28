const LINE = 17;

export const WAVES = [0, 32, 60, 88].map((radius) => {
  const reach = radius * Math.SQRT1_2;
  return {
    path: radius
      ? `M${-reach} ${-reach}A${radius} ${radius} 0 0 1 ${reach} ${-reach}`
      : "M0 0L0 0.01",
    width: radius ? LINE : LINE * 1.5,
  };
});

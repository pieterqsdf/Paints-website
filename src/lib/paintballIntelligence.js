export const AUDIENCES = [
  { value: 'paintball_volwassenen', label: 'Paintball volwassenen' },
  { value: 'paintball_kinderen', label: 'Paintball kinderen' },
];

export function settingsToMap(rows = []) {
  return Object.fromEntries(rows.map((row) => [row.key, Number(row.value)]));
}

export function calculatePaintballAdvice({ audience, players = 0, boxes = 0, fillStations = 0, settings = {} }) {
  const child = audience === 'paintball_kinderen';
  const perPlayer = settings[child ? 'child_recommended_paintballs' : 'adult_recommended_paintballs'] ?? (child ? 300 : 400);
  const startingAir = settings[child ? 'child_starting_air_shots' : 'adult_starting_air_shots'] ?? 400;
  const perBox = settings.paintballs_per_box ?? 2000;
  const stationCapacity = settings.fill_station_extra_shots ?? 8000;
  const recommendedPaintballs = Math.max(0, players) * perPlayer;
  const recommendedBoxes = players > 0 ? Math.ceil(recommendedPaintballs / perBox) : 0;
  const selectedPaintballs = Math.max(0, boxes) * perBox;
  const availableAir = Math.max(0, players) * startingAir + Math.max(0, fillStations) * stationCapacity;
  const shortage = Math.max(0, selectedPaintballs - availableAir);
  return { perPlayer, perBox, recommendedPaintballs, recommendedBoxes, selectedPaintballs, availableAir, shortage, extraStationsNeeded: shortage > 0 ? Math.ceil(shortage / stationCapacity) : 0, hasEnoughAir: shortage === 0 };
}

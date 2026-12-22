// Share of sound absorbed (0-1) at 125, 250, 500, 1000, 2000 and 4000 Hz.
// Values from the materials database of pyroomacoustics (MIT licence), which
// collects published laboratory tables. "id" is the name used there.
export const MATERIALS = [
  { id: "curtains_cotton_0.5", key: "curtain", place: "walls", bands: [0.3, 0.45, 0.65, 0.56, 0.59, 0.71] },
  { id: "curtains_0.2", key: "lightCurtain", place: "walls", bands: [0.05, 0.06, 0.39, 0.63, 0.7, 0.73] },
  { id: "rockwool_50mm_40kgm3", key: "panel", place: "walls", bands: [0.23, 0.59, 0.86, 0.86, 0.86, 0.86] },
  { id: "felt_5mm", key: "felt", place: "walls", bands: [0.02, 0.02, 0.05, 0.15, 0.3, 0.4] },
  { id: "ceiling_fissured_tile", key: "tile", place: "ceiling", bands: [0.49, 0.53, 0.53, 0.75, 0.92, 0.99] },
  { id: "acoustical_plaster_25mm", key: "plaster", place: "ceiling", bands: [0.17, 0.36, 0.66, 0.65, 0.62, 0.68] },
  { id: "carpet_tufted_9m", key: "carpet", place: "floor", bands: [0.08, 0.08, 0.3, 0.6, 0.75, 0.8] },
  { id: "carpet_thin", key: "thinCarpet", place: "floor", bands: [0.02, 0.04, 0.08, 0.2, 0.35, 0.4] },
].map((m) => ({ ...m, alpha: (m.bands[2] + m.bands[3] + m.bands[4]) / 3 }));

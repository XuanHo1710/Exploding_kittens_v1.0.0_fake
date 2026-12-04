// Shared by the astral-monsters effects (files starting with _ are helpers, not effects).
// The effects of the six new monster attack kinds (burrow, spit, roar, charge, grab, summon).
// They reuse the stage and motifs of ../astral-bosses/_kit.js. Drawn small (played at scale ~1) and tinted at run time
// by element (`astral-monsters/<id>@frost`), so the matter is saturated and the dirt and dust stay grey.
export * from "../astral-bosses/_kit.js";

/** Default ramp: a saturated green that the runtime tint maps onto any element. */
export const SAP = ["#07160c", "#0f3a1c", "#1c6b2c", "#35a63e", "#72d24c", "#b6f26c", "#eaffbe", "#ffffff"];
/** Grey earth: low saturation, so tinting leaves it alone. */
export const DIRT = ["#26231f", "#3c3833", "#55504a", "#6e6862", "#8a847d", "#a8a29b"];

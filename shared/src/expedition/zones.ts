/** Danh mục khu con (zone). Agent 8 của đợt 012 điền dữ liệu. */
import type { ExpeditionProfile, RealmMapSpec } from './types';
import type { ZoneSpec } from './zone-types';
import { EXPEDITION_REALMS_BY_ID } from './realms';
import { ZONES_01 } from './zones-data-01';
import { ZONES_02 } from './zones-data-02';
import { ZONES_03 } from './zones-data-03';
import { ZONES_04 } from './zones-data-04';
import { ZONES_05 } from './zones-data-05';
import { ZONES_06 } from './zones-data-06';
import { ZONES_07 } from './zones-data-07';

export { EXPEDITION_REALM_PORTALS } from './zones-portals';

/** 14 khu: mỗi vùng gốc một vùng hoang và một hầm. */
export const EXPEDITION_ZONES: readonly ZoneSpec[] = [
  ...ZONES_01, ...ZONES_02, ...ZONES_03, ...ZONES_04, ...ZONES_05, ...ZONES_06, ...ZONES_07,
];

export const EXPEDITION_ZONES_BY_ID: Readonly<Record<string, ZoneSpec>> = Object.fromEntries(EXPEDITION_ZONES.map((z) => [z.zoneId, z]));

/** Nơi người chơi đang đứng: khu con nếu có, không thì vùng gốc. */
export function areaSpecOf(profile: Pick<ExpeditionProfile, 'currentMapId' | 'currentZoneId'>): RealmMapSpec {
  const zone = profile.currentZoneId ? EXPEDITION_ZONES_BY_ID[profile.currentZoneId] : undefined;
  return zone && zone.mapId === profile.currentMapId ? zone.spec : EXPEDITION_REALMS_BY_ID[profile.currentMapId];
}

/** Id dùng cho đường dẫn ảnh, sương mù, đàn quái. */
export const areaIdOf = (spec: RealmMapSpec): string => spec.zoneId ?? spec.mapId;

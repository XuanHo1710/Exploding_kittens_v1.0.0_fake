/** Cổng từ 7 vùng gốc sang khu con. Sinh bởi `python3 tools/expedition/map_zone_grid.py --export`. Không sửa tay. */
import type { RealmMapId } from './types';
import type { ZonePortalSpec } from './zone-types';

export const EXPEDITION_REALM_PORTALS: Readonly<Record<RealmMapId, readonly ZonePortalSpec[]>> = {
  '01-dawn-meadow': [
    { portalId: '01-dawn-meadow_portal_1', x: 158, y: 34, to: '01-dawn-meadow-wilds', toPortalId: '01-dawn-meadow-wilds_portal_1', labelVi: 'Sang Đồng Sau Gặt', requiresGatekeepers: ['01-dawn-meadow_gk_1', '01-dawn-meadow_gk_2'] },
    { portalId: '01-dawn-meadow_portal_2', x: 144, y: 33, to: '01-dawn-meadow-dungeon', toPortalId: '01-dawn-meadow-dungeon_portal_2', labelVi: 'Lối tắt xuống Kho Thóc Dưới Rễ', requiresGatekeepers: ['01-dawn-meadow_gk_1', '01-dawn-meadow_gk_2'], requiresChampion: '01-dawn-meadow-dungeon_champion' },
  ],
  '02-everfrost-peaks': [
    { portalId: '02-everfrost-peaks_portal_1', x: 140, y: 6, to: '02-everfrost-peaks-wilds', toPortalId: '02-everfrost-peaks-wilds_portal_1', labelVi: 'Sang Sông Băng Nứt', requiresGatekeepers: ['02-everfrost-peaks_gk_1', '02-everfrost-peaks_gk_2'] },
    { portalId: '02-everfrost-peaks_portal_2', x: 69, y: 12, to: '02-everfrost-peaks-dungeon', toPortalId: '02-everfrost-peaks-dungeon_portal_2', labelVi: 'Lối tắt xuống Trạm Thư Đông', requiresGatekeepers: ['02-everfrost-peaks_gk_1', '02-everfrost-peaks_gk_2'], requiresChampion: '02-everfrost-peaks-dungeon_champion' },
  ],
  '03-sunken-dunes': [
    { portalId: '03-sunken-dunes_portal_1', x: 118, y: 5, to: '03-sunken-dunes-wilds', toPortalId: '03-sunken-dunes-wilds_portal_1', labelVi: 'Sang Chợ Cát', requiresGatekeepers: ['03-sunken-dunes_gk_1', '03-sunken-dunes_gk_2'] },
    { portalId: '03-sunken-dunes_portal_2', x: 142, y: 30, to: '03-sunken-dunes-dungeon', toPortalId: '03-sunken-dunes-dungeon_portal_2', labelVi: 'Lối tắt xuống Bếp Vua', requiresGatekeepers: ['03-sunken-dunes_gk_1', '03-sunken-dunes_gk_2'], requiresChampion: '03-sunken-dunes-dungeon_champion' },
  ],
  '04-abyssal-sanctum': [
    { portalId: '04-abyssal-sanctum_portal_1', x: 140, y: 45, to: '04-abyssal-sanctum-wilds', toPortalId: '04-abyssal-sanctum-wilds_portal_1', labelVi: 'Sang Nghĩa Địa Tàu', requiresGatekeepers: ['04-abyssal-sanctum_gk_1', '04-abyssal-sanctum_gk_2'] },
    { portalId: '04-abyssal-sanctum_portal_2', x: 108, y: 68, to: '04-abyssal-sanctum-dungeon', toPortalId: '04-abyssal-sanctum-dungeon_portal_2', labelVi: 'Lối tắt xuống Hầm Tàu Cả', requiresGatekeepers: ['04-abyssal-sanctum_gk_1', '04-abyssal-sanctum_gk_2'], requiresChampion: '04-abyssal-sanctum-dungeon_champion' },
  ],
  '05-cinder-caldera': [
    { portalId: '05-cinder-caldera_portal_1', x: 24, y: 5, to: '05-cinder-caldera-wilds', toPortalId: '05-cinder-caldera-wilds_portal_1', labelVi: 'Sang Đồng Tro', requiresGatekeepers: ['05-cinder-caldera_gk_1', '05-cinder-caldera_gk_2'] },
    { portalId: '05-cinder-caldera_portal_2', x: 101, y: 6, to: '05-cinder-caldera-dungeon', toPortalId: '05-cinder-caldera-dungeon_portal_2', labelVi: 'Lối tắt xuống Kho Giáp', requiresGatekeepers: ['05-cinder-caldera_gk_1', '05-cinder-caldera_gk_2'], requiresChampion: '05-cinder-caldera-dungeon_champion' },
  ],
  '06-nocturne-veil': [
    { portalId: '06-nocturne-veil_portal_1', x: 135, y: 5, to: '06-nocturne-veil-wilds', toPortalId: '06-nocturne-veil-wilds_portal_1', labelVi: 'Sang Dốc Đom Đóm', requiresGatekeepers: ['06-nocturne-veil_gk_1', '06-nocturne-veil_gk_2'] },
    { portalId: '06-nocturne-veil_portal_2', x: 113, y: 5, to: '06-nocturne-veil-dungeon', toPortalId: '06-nocturne-veil-dungeon_portal_2', labelVi: 'Lối tắt xuống Nhà Ngủ Dưới Gốc', requiresGatekeepers: ['06-nocturne-veil_gk_1', '06-nocturne-veil_gk_2'], requiresChampion: '06-nocturne-veil-dungeon_champion' },
  ],
  '07-aurora-zenith': [
    { portalId: '07-aurora-zenith_portal_1', x: 161, y: 78, to: '07-aurora-zenith-wilds', toPortalId: '07-aurora-zenith-wilds_portal_1', labelVi: 'Sang Dốc Tiếng Vọng', requiresGatekeepers: ['07-aurora-zenith_gk_1'] },
    { portalId: '07-aurora-zenith_portal_2', x: 162, y: 46, to: '07-aurora-zenith-dungeon', toPortalId: '07-aurora-zenith-dungeon_portal_2', labelVi: 'Lối tắt xuống Tháp Chuông Băng', requiresGatekeepers: ['07-aurora-zenith_gk_1'], requiresChampion: '07-aurora-zenith-dungeon_champion' },
  ],
};

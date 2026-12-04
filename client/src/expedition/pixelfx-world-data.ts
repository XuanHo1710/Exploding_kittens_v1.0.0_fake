/** Tra cứu nhỏ cho pixelfx-world, tách riêng để phần vẽ không kéo theo dữ liệu. */
import { EXPEDITION_GATEKEEPERS_BY_ID } from '../../../shared/src';

export const GATEKEEPER_OF = (id: string) => EXPEDITION_GATEKEEPERS_BY_ID[id];

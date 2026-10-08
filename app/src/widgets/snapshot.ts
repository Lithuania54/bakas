import type { Fuel } from '@shared/pricing';

import { FUEL_NAME } from '@/data/networks';
import { ct, price3, street } from '@/lib/format';
import type { Priced } from '@/state/app';

export function toSnapshot(best: Priced, fuel: Fuel) {
  return {
    fuel: fuel === 'benzinas_95' ? '95' : FUEL_NAME[fuel],
    price: price3(best.you),
    name: best.s.brand,
    street: street(best.s.address),
    discount: best.discount ? `−${ct(best.discount.ct)} ct su kortele` : '',
  };
}

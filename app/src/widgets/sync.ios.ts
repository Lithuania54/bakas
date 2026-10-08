import type { Fuel } from '@shared/pricing';

import type { Priced } from '@/state/app';
import BakasWidget from './BakasWidget';
import { toSnapshot } from './snapshot';

let last = '';
export function syncWidget(best: Priced, fuel: Fuel) {
  const snap = toSnapshot(best, fuel);
  const key = JSON.stringify(snap);
  if (key === last) return;
  last = key;
  try { BakasWidget.updateSnapshot(snap); } catch {}
}

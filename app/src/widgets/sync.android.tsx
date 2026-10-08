import type { Fuel } from '@shared/pricing';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { kv } from '@/lib/kv';
import type { Priced } from '@/state/app';
import { BakasAndroidWidget } from './BakasAndroidWidget';
import { toSnapshot } from './snapshot';
import { WIDGET_KEY } from './task-handler';

let last = '';
export function syncWidget(best: Priced, fuel: Fuel) {
  const snap = toSnapshot(best, fuel);
  const key = JSON.stringify(snap);
  if (key === last) return;
  last = key;
  kv.set(WIDGET_KEY, key).catch(() => {});
  requestWidgetUpdate({ widgetName: 'Bakas', renderWidget: () => <BakasAndroidWidget s={snap} /> }).catch(() => {});
}

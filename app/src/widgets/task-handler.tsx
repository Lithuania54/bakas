// Android widget task handler: Android asks for a fresh rendering (added, periodic update, resize);
// we render the last snapshot the app saved.
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { kv } from '@/lib/kv';
import { BakasAndroidWidget, type WidgetSnapshot } from './BakasAndroidWidget';

export const WIDGET_KEY = 'bakas.widget.snapshot';

export async function widgetTaskHandler({ widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  let s: WidgetSnapshot | null = null;
  try {
    const raw = await kv.get(WIDGET_KEY);
    s = raw ? (JSON.parse(raw) as WidgetSnapshot) : null;
  } catch {}
  renderWidget(<BakasAndroidWidget s={s} />);
}

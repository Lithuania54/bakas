// Entry point: Expo Router, plus the Android widget task handler (it must be registered at startup,
// because Android can wake the app in the background just to render the widget).
// On a desktop browser the web preview shows the app inside a phone frame instead (src/lib/phone-frame.web.ts).
import { Platform } from 'react-native';

import { mountPhoneFrame, shouldFramePhone } from './src/lib/phone-frame';

if (shouldFramePhone()) {
  mountPhoneFrame();
} else {
  require('expo-router/entry');
}

if (Platform.OS === 'android') {
  const { registerWidgetTaskHandler } = require('react-native-android-widget');
  const { widgetTaskHandler } = require('./src/widgets/task-handler');
  registerWidgetTaskHandler(widgetTaskHandler);
}

import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTask } from './src/widget/task';

if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTask);

import 'expo-router/entry'; // must stay last

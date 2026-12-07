import { Tabs } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/theme';

const icons: Record<string, string> = {
  index: 'M3 10l9-7 9 7v10h-6v-6H9v6H3z',
  chats: 'M4 4h16v13H9l-5 4zm4 5h8m-8 4h5',
  library: 'M3 5h7l2 3h9v12H3z',
  models: 'M12 3l8 5v8l-8 5-8-5V8zm-8 5l8 5 8-5m-8 5v8',
};

export default function WorkspaceTabs() {
  const { colors } = useTheme();
  return <Tabs screenOptions={({ route }) => ({
    headerShown: false,
    tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
    tabBarActiveTintColor: colors.accent,
    tabBarInactiveTintColor: colors.muted,
    tabBarHideOnKeyboard: true,
    tabBarLabelStyle: { fontFamily: 'Manrope_600SemiBold' },
    tabBarIcon: ({ color }) => <Svg width={22} height={22} viewBox="0 0 24 24"><Path d={icons[route.name]} stroke={color} strokeWidth={1.5} fill="none" strokeLinejoin="round" /></Svg>,
  })}>
    <Tabs.Screen name="index" options={{ title: 'Home' }} />
    <Tabs.Screen name="chats" options={{ title: 'Chats' }} />
    <Tabs.Screen name="library" options={{ title: 'Library' }} />
    <Tabs.Screen name="models" options={{ title: 'Models' }} />
  </Tabs>;
}

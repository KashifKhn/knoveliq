import { Tabs } from 'expo-router';
import { FloatingTabBar } from '@/components/shell';
import { useTheme } from '@/theme';

export default function WorkspaceTabs() {
  const { colors } = useTheme();
  return <Tabs
    tabBar={(props) => <FloatingTabBar {...props} />}
    screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}>
    <Tabs.Screen name="index" options={{ title: 'Home' }} />
    <Tabs.Screen name="chats" options={{ title: 'Chats' }} />
    <Tabs.Screen name="library" options={{ title: 'Library' }} />
    <Tabs.Screen name="models" options={{ title: 'Models' }} />
  </Tabs>;
}

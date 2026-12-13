import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { fonts } from '../theme';
import { api } from '../api/client';
import { clearSession } from '../api/session';

const MENU_ITEMS = [
  { icon: '🏠', label: 'Dashboard', route: 'UserDashboard' },
  { icon: '🔍', label: 'Discover', route: 'DiscoverSurveys' },
  { icon: '📋', label: 'My Surveys', route: 'UserMySurveys' },
   { icon: '📥', label: 'Responses', route: 'UserResponses' }, 
  { icon: '🎁', label: 'Rewards', route: 'UserRewards' },
   { icon: '🔔', label: 'Alerts', route: 'UserNotifications' },
  { icon: '👤', label: 'Profile', route: 'UserProfile' },
  { icon: '📊', label: 'Activity', route: 'MyActivity' },
   { icon: '❓', label: 'Help', route: 'UserHelpSupport' },
  { icon: '⚙️', label: 'Settings', route: 'UserSettings' },
];

// `unreadCount` can be passed by a screen that already knows it (UserNotificationsScreen);
// otherwise the sidebar asks the server each time the screen comes into focus.
export default function UserTopSidebar({ navigation, activeRoute, unreadCount }) {
  const [fetchedUnread, setFetchedUnread] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      api.get('/notifications/unread-count')
        .then((res) => { if (active) setFetchedUnread(res.count); })
        .catch(() => {}); // the badge is optional; ignore errors
      return () => { active = false; };
    }, [])
  );

  const unread = unreadCount ?? fetchedUnread;

  const logout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await clearSession();
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {MENU_ITEMS.map((item, index) => {
          const isActive = activeRoute === item.route;
          return (
            <TouchableOpacity
              key={index}
              style={[styles.menuItem, isActive && styles.menuItemActive]}
              onPress={() => navigation.navigate(item.route)}
            >
              <Text style={styles.menuIcon}>{item.icon}</Text>
              {item.route === 'UserNotifications' && unread > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text>
                </View>
              )}
              <Text style={[styles.menuLabel, isActive && styles.menuLabelActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          style={[styles.menuItem, styles.logoutItem]}
          onPress={logout}
        >
          <Text style={styles.menuIcon}>🚪</Text>
          <Text style={[styles.menuLabel, { color: '#DC2626' }]}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#FCE4EF', paddingVertical: 10 },
  scrollContent: { paddingHorizontal: 16, gap: 12, alignItems: 'center' },
  menuItem: { alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor: 'transparent', minWidth: 80 },
  menuItemActive: { backgroundColor: '#FFF3F9', borderColor: '#A9235C' },
  menuIcon: { fontSize: 18, marginBottom: 4 },
  menuLabel: { fontFamily: fonts.sansMedium, fontSize: 11, color: '#7A5F6B' },
  menuLabelActive: { fontFamily: fonts.sansBold, color: '#A9235C' },
  badge: { position: 'absolute', top: 2, right: 14, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { fontFamily: fonts.sansBold, fontSize: 10, color: '#FFF' },
  logoutItem: { backgroundColor: '#FEE2E2', borderColor: '#FECACA', marginLeft: 10 },
});
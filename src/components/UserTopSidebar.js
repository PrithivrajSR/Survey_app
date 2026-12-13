import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { fonts } from '../theme';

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

export default function UserTopSidebar({ navigation, activeRoute }) {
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
              <Text style={[styles.menuLabel, isActive && styles.menuLabelActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          style={[styles.menuItem, styles.logoutItem]}
          onPress={() => navigation.navigate('Login')}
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
  logoutItem: { backgroundColor: '#FEE2E2', borderColor: '#FECACA', marginLeft: 10 },
});
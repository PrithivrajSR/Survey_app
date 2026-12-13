import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
} from 'react-native';
import { fonts } from '../../theme';
import UserTopSidebar from '../../components/UserTopSidebar';

// --- MOCK DATA ---
const INITIAL_NOTIFICATIONS = [
  {
    id: '1',
    type: 'survey',
    title: 'New Survey Available!',
    message: 'A new Technology survey just went live. Earn ₹30 for 8 minutes.',
    time: '2 hours ago',
    isRead: false,
    icon: '📢',
    color: '#3B82F6', // Blue
  },
  {
    id: '2',
    type: 'reward',
    title: 'Reward Credited',
    message: '₹20 has been added to your wallet for the Shopping Preferences survey.',
    time: '5 hours ago',
    isRead: false,
    icon: '💰',
    color: '#10B981', // Green
  },
  {
    id: '3',
    type: 'deadline',
    title: 'Survey Deadline Reminder',
    message: 'The "Food Habits Survey" you started ends in 24 hours. Complete it now!',
    time: '1 day ago',
    isRead: false,
    icon: '⏰',
    color: '#F59E0B', // Orange
  },
  {
    id: '4',
    type: 'verification',
    title: 'Account Verified Successfully',
    message: 'Your profile is now 100% complete and verified. You have access to all premium surveys.',
    time: '2 days ago',
    isRead: true,
    icon: '✅',
    color: '#16A34A', // Dark Green
  },
  {
    id: '5',
    type: 'completion',
    title: 'Survey Completion Confirmed',
    message: 'Your response for the "Tech Usage Trends" survey was successfully submitted.',
    time: '3 days ago',
    isRead: true,
    icon: '📋',
    color: '#8B5CF6', // Purple
  },
  {
    id: '6',
    type: 'admin',
    title: 'Admin Announcement',
    message: 'BloomSurvey will be undergoing scheduled maintenance on Sunday from 2 AM to 4 AM.',
    time: '1 week ago',
    isRead: true,
    icon: '📣',
    color: '#A9235C', // Pink
  },
];

export default function UserNotificationsScreen({ navigation }) {
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
  };

  const markAsRead = (id) => {
    setNotifications(prev => 
      prev.map(n => n.id === id ? { ...n, isRead: true } : n)
    );
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <SafeAreaView style={styles.safe}>
      {/* --- HORIZONTAL SIDEBAR --- */}
      <UserTopSidebar navigation={navigation} activeRoute="UserNotifications" />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        {/* --- HEADER --- */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Notifications</Text>
            <Text style={styles.subtitle}>You have {unreadCount} unread messages.</Text>
          </View>
          
          {unreadCount > 0 && (
            <TouchableOpacity style={styles.markReadBtn} onPress={markAllAsRead}>
              <Text style={styles.markReadText}>Mark all read</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* --- NOTIFICATIONS LIST --- */}
        <View style={styles.listContainer}>
          {notifications.map((notif, index) => {
            const isLast = index === notifications.length - 1;
            return (
              <TouchableOpacity 
                key={notif.id} 
                style={[
                  styles.notificationCard, 
                  !notif.isRead && styles.notificationUnread,
                  !isLast && styles.notificationBorder
                ]}
                onPress={() => markAsRead(notif.id)}
                activeOpacity={0.7}
              >
                {/* Icon Box */}
                <View style={[styles.iconBox, { backgroundColor: `${notif.color}15` }]}>
                  <Text style={{ fontSize: 20 }}>{notif.icon}</Text>
                </View>

                {/* Content */}
                <View style={styles.contentContainer}>
                  <Text style={[styles.notifTitle, !notif.isRead && styles.notifTitleUnread]}>
                    {notif.title}
                  </Text>
                  <Text style={styles.notifMessage} numberOfLines={2}>
                    {notif.message}
                  </Text>
                  <Text style={styles.notifTime}>{notif.time}</Text>
                </View>

                {/* Unread Dot Indicator */}
                {!notif.isRead && <View style={[styles.unreadDot, { backgroundColor: notif.color }]} />}
              </TouchableOpacity>
            );
          })}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF3F9' },
  container: { padding: 20, paddingBottom: 40 },

  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 20, 
    marginTop: 10 
  },
  title: { 
    fontFamily: fonts.serif, 
    fontSize: 28, 
    color: '#3A2430', 
    fontWeight: '700' 
  },
  subtitle: { 
    fontFamily: fonts.sans, 
    fontSize: 14, 
    color: '#7A5F6B', 
    marginTop: 4 
  },
  
  markReadBtn: {
    backgroundColor: '#FFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A9235C',
  },
  markReadText: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    color: '#A9235C',
  },

  // List
  listContainer: { 
    backgroundColor: '#FFF', 
    borderRadius: 20, 
    borderWidth: 1, 
    borderColor: '#FCE4EF',
    overflow: 'hidden',
  },
  notificationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    position: 'relative',
  },
  notificationUnread: {
    backgroundColor: '#FFF8FB', // Very light pink for unread
  },
  notificationBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#FFF3F9',
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  contentContainer: {
    flex: 1,
  },
  notifTitle: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: '#7A5F6B',
    marginBottom: 4,
  },
  notifTitleUnread: {
    fontFamily: fonts.sansBold,
    color: '#3A2430',
  },
  notifMessage: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: '#7A5F6B',
    lineHeight: 18,
    marginBottom: 6,
  },
  notifTime: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: '#9CA3AF',
  },
  unreadDot: {
    position: 'absolute',
    top: 20,
    right: 16,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
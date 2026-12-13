import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { fonts } from '../../theme';
import UserTopSidebar from '../../components/UserTopSidebar';
import { api, timeAgo } from '../../api/client';

// Icon and colour for each notification type sent by the server.
const TYPE_STYLES = {
  survey: { icon: '📢', color: '#3B82F6' },
  reward: { icon: '💰', color: '#10B981' },
  deadline: { icon: '⏰', color: '#F59E0B' },
  verification: { icon: '✅', color: '#16A34A' },
  completion: { icon: '📋', color: '#8B5CF6' },
  admin: { icon: '📣', color: '#A9235C' },
};

export default function UserNotificationsScreen({ navigation }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setNotifications(await api.get('/notifications?limit=100'));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const markAllAsRead = async () => {
    const previous = notifications;
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    try {
      await api.post('/notifications/read-all');
    } catch (e) {
      setNotifications(previous);
      Alert.alert('Error', e.message);
    }
  };

  const markAsRead = async (notif) => {
    if (notif.is_read) return;
    setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, is_read: true } : n));
    try {
      await api.post(`/notifications/${notif.id}/read`);
    } catch (e) {
      setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, is_read: false } : n));
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <SafeAreaView style={styles.safe}>
      {/* --- HORIZONTAL SIDEBAR --- */}
      <UserTopSidebar navigation={navigation} activeRoute="UserNotifications" unreadCount={loading ? undefined : unreadCount} />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#A9235C" />}
      >
        
        {/* --- HEADER --- */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Notifications</Text>
            <Text style={styles.subtitle}>
              {loading ? 'Loading…' : `You have ${unreadCount} unread ${unreadCount === 1 ? 'message' : 'messages'}.`}
            </Text>
          </View>
          
          {unreadCount > 0 && (
            <TouchableOpacity style={styles.markReadBtn} onPress={markAllAsRead}>
              <Text style={styles.markReadText}>Mark all read</Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#A9235C" style={{ marginTop: 40 }} />
        ) : error ? (
          <View style={styles.listContainer}>
            <View style={styles.notificationCard}>
              <View style={styles.contentContainer}>
                <Text style={styles.notifMessage}>{error}</Text>
                <TouchableOpacity onPress={() => { setLoading(true); load(); }}>
                  <Text style={[styles.markReadText, { marginTop: 8 }]}>Try again</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.listContainer}>
            <View style={styles.notificationCard}>
              <View style={styles.contentContainer}>
                <Text style={styles.notifTitle}>No notifications yet</Text>
                <Text style={styles.notifMessage}>We'll let you know about new surveys and rewards here.</Text>
              </View>
            </View>
          </View>
        ) : (
        /* --- NOTIFICATIONS LIST --- */
        <View style={styles.listContainer}>
          {notifications.map((notif, index) => {
            const isLast = index === notifications.length - 1;
            const look = TYPE_STYLES[notif.type] || TYPE_STYLES.admin;
            return (
              <TouchableOpacity 
                key={notif.id} 
                style={[
                  styles.notificationCard, 
                  !notif.is_read && styles.notificationUnread,
                  !isLast && styles.notificationBorder
                ]}
                onPress={() => markAsRead(notif)}
                activeOpacity={0.7}
              >
                {/* Icon Box */}
                <View style={[styles.iconBox, { backgroundColor: `${look.color}15` }]}>
                  <Text style={{ fontSize: 20 }}>{look.icon}</Text>
                </View>

                {/* Content */}
                <View style={styles.contentContainer}>
                  <Text style={[styles.notifTitle, !notif.is_read && styles.notifTitleUnread]}>
                    {notif.title}
                  </Text>
                  <Text style={styles.notifMessage} numberOfLines={notif.is_read ? 2 : undefined}>
                    {notif.message}
                  </Text>
                  <Text style={styles.notifTime}>{timeAgo(notif.created_at)}</Text>
                </View>

                {/* Unread Dot Indicator */}
                {!notif.is_read && <View style={[styles.unreadDot, { backgroundColor: look.color }]} />}
              </TouchableOpacity>
            );
          })}
        </View>
        )}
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
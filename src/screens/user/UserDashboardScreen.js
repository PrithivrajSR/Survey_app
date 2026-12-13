import React, { useCallback, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, SafeAreaView,
  TouchableOpacity, Image, Modal, ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { fonts } from '../../theme';
import UserTopSidebar from '../../components/UserTopSidebar';
import { api, formatMoney, timeAgo } from '../../api/client';
import { getUser } from '../../api/session';

const NOTIFICATION_ICONS = {
  reward: '💰', survey: '📢', completion: '✅', deadline: '⏰', verification: '🛡️', admin: '🔔',
};

const ACTIVITY_COLORS = {
  survey_completed: '#10B981', survey_reward: '#F59E0B', bonus: '#F59E0B',
  withdrawal: '#3B82F6', voucher: '#8B5CF6', refund: '#3B82F6',
};

// Wait for every request; a failing one (e.g. a teammate's endpoint) just leaves its section empty.
async function settle(promise, fallback) {
  try {
    return await promise;
  } catch (e) {
    return fallback;
  }
}

export default function UserDashboardScreen({ navigation }) {
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({
    name: '', categories: [], recommended: [], recent: [], ongoing: [], completedCount: 0,
    availableCount: 0, totalEarned: 0, notifications: [], unread: 0, streak: 0, activity: [],
  });

  const load = useCallback(async () => {
    setError('');
    try {
      const tzOffset = -new Date().getTimezoneOffset();
      const [user, categories, recommended, recent, available, ongoing, completed, wallet, notifications, unread, activity] =
        await Promise.all([
          settle(getUser(), null),
          settle(api.get('/categories'), []),
          api.get('/surveys/recommended'),
          settle(api.get('/surveys/recent'), []),
          settle(api.get('/surveys'), []),
          settle(api.get('/my/surveys?tab=ongoing'), []),
          settle(api.get('/my/surveys?tab=completed'), []),
          settle(api.get('/my/wallet?limit=1'), null),
          settle(api.get('/notifications?limit=10'), []),
          settle(api.get('/notifications/unread-count'), { count: 0 }),
          settle(api.get(`/my/activity?tz_offset_minutes=${tzOffset}&limit=3`), null),
        ]);
      const timeline = activity ? activity.timeline.flatMap((day) => day.items).slice(0, 3) : [];
      setData({
        name: user?.name || '',
        categories,
        recommended,
        recent,
        ongoing,
        completedCount: completed.length,
        availableCount: available.length,
        totalEarned: wallet ? wallet.total_earned : 0,
        notifications,
        unread: unread.count,
        streak: activity ? activity.stats.current_streak : 0,
        activity: timeline,
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openNotifications = () => {
    setNotificationsVisible(true);
    if (data.unread > 0) {
      api.post('/notifications/read-all')
        .then(() => setData((d) => ({ ...d, unread: 0 })))
        .catch(() => {});
    }
  };

  const handleStartSurvey = (surveyId) => {
    navigation.navigate('SurveyParticipation', { surveyId });
  };

  const firstName = data.name.split(' ')[0];
  const continueItem = data.ongoing[0];
  const continuePercent = continueItem ? continueItem.progress.progress_percent : 0;

  const renderSurveyCard = (survey, recentStyle) => (
    <View key={survey.id} style={styles.surveyCard}>
      <View style={[styles.surveyImageBox, recentStyle && { backgroundColor: '#F3E8FF' }]}>
        <Text style={{ fontSize: 28 }}>{survey.category?.icon || (recentStyle ? '📱' : '🎁')}</Text>
      </View>
      <View style={styles.surveyInfo}>
        <Text style={styles.surveyTitle}>{survey.title}</Text>
        <Text style={styles.surveyMeta}>
          ⏱ {survey.estimated_minutes ? `${survey.estimated_minutes} min` : 'Quick'} • Reward: <Text style={{ color: '#A9235C', fontWeight: '700' }}>{formatMoney(survey.reward_per_response)}</Text>
        </Text>
      </View>
      <TouchableOpacity style={styles.startBtn} onPress={() => handleStartSurvey(survey.id)}>
        <Text style={styles.startBtnText}>Start →</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      {/* SIDEBAR */}
      <UserTopSidebar navigation={navigation} activeRoute="UserDashboard" />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        {/* HEADER */}
        <View style={styles.header}>
          <View style={{ width: 40 }}>
            <Image
              source={{ uri: `https://ui-avatars.com/api/?name=${encodeURIComponent(data.name || 'User')}&background=FCE5EE&color=A9235C` }}
              style={styles.avatarTop}
            />
          </View>
          <View style={styles.brandRow}>
            <Text style={styles.brandIcon}>🪷</Text>
            <Text style={styles.brandName}>Survey<Text style={{ color: '#A9235C' }}>Sakhi</Text></Text>
          </View>
          <TouchableOpacity style={styles.notificationBtn} onPress={openNotifications}>
            <Text style={styles.notificationIcon}>🔔</Text>
            {data.unread > 0 && (
              <View style={styles.notificationDot}><Text style={styles.notificationDotText}>{data.unread > 9 ? '9+' : data.unread}</Text></View>
            )}
          </TouchableOpacity>
        </View>

        {/* HERO */}
        <View style={styles.heroSection}>
          <View style={{ flex: 1, zIndex: 2 }}>
            <Text style={styles.heroGreeting}>Hello{firstName ? `, ${firstName}` : ''}! 👋</Text>
            <Text style={styles.heroSub}>Your opinions are{'\n'}making a difference!</Text>
          </View>
          <View style={styles.imageWrapper}>
            <Image 
              source={require('../../../assets/girl-illustration.png')} 
              style={styles.girlImage}
              resizeMode="contain"
            />
          </View>
        </View>

        {loading && <ActivityIndicator color="#A9235C" style={{ marginBottom: 20 }} />}
        {!loading && !!error && (
          <TouchableOpacity onPress={load}>
            <Text style={styles.errorText}>{error} Tap to retry.</Text>
          </TouchableOpacity>
        )}

        {/* STAT CARDS */}
        <View style={styles.statsGrid}>
          <TouchableOpacity style={styles.statCard} onPress={() => navigation.navigate('UserRewards')}>
            <View style={styles.statTopRow}>
              <View style={[styles.statIconBox, { backgroundColor: '#FCE4EF' }]}><Text style={{ fontSize: 20 }}>👛</Text></View>
            </View>
            <Text style={styles.statValue}>{formatMoney(data.totalEarned)}</Text>
            <Text style={styles.statLabel}>Total Earned</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.statCard} onPress={() => navigation.navigate('DiscoverSurveys')}>
            <View style={styles.statTopRow}>
              <View style={[styles.statIconBox, { backgroundColor: '#F3E8FF' }]}><Text style={{ fontSize: 20 }}>📋</Text></View>
            </View>
            <Text style={styles.statValue}>{data.availableCount}</Text>
            <Text style={styles.statLabel}>Available Surveys</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.statCard} onPress={() => navigation.navigate('UserMySurveys')}>
            <View style={styles.statTopRow}>
              <View style={[styles.statIconBox, { backgroundColor: '#FCE4EF' }]}><Text style={{ fontSize: 20 }}>🔖</Text></View>
            </View>
            <Text style={styles.statValue}>{data.ongoing.length}</Text>
            <Text style={styles.statLabel}>Saved Surveys</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.statCard} onPress={() => navigation.navigate('UserMySurveys')}>
            <View style={styles.statTopRow}>
              <View style={[styles.statIconBox, { backgroundColor: '#DCFCE7' }]}><Text style={{ fontSize: 20 }}>✅</Text></View>
            </View>
            <Text style={styles.statValue}>{data.completedCount}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </TouchableOpacity>
        </View>

        {/* CONTINUE SURVEY */}
        {continueItem && (
          <View style={styles.continueCard}>
            <View style={styles.continuePill}><Text style={styles.continuePillText}>INCOMPLETE SURVEY</Text></View>
            <Text style={styles.continueTitle}>{continueItem.survey.title}</Text>
            <Text style={styles.continueMeta}>
              You left off at question {Math.min(continueItem.progress.answered_count + 1, continueItem.progress.question_count)} of {continueItem.progress.question_count}
            </Text>
            <View style={styles.progressRow}>
              <View style={styles.progressBarBg}><View style={[styles.progressBarFill, { width: `${continuePercent}%` }]} /></View>
              <Text style={styles.progressText}>{continuePercent}% complete</Text>
            </View>
            <TouchableOpacity style={styles.continueSolidBtn} onPress={() => handleStartSurvey(continueItem.survey.id)}>
              <Text style={styles.continueSolidText}>Continue →</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* DAILY SURVEY STREAK */}
        <View style={styles.streakCard}>
          <View style={styles.streakLeft}>
            <View style={styles.streakIconCircle}>
              <Text style={{ fontSize: 32 }}>🔥</Text>
            </View>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.streakTitle}>{data.streak} Day Streak!</Text>
              <Text style={styles.streakDesc}>
                {data.streak > 0 ? 'Complete a survey every day to keep your streak going!' : 'Complete a survey today to start a streak!'}
              </Text>
            </View>
          </View>
          <View style={styles.streakRight}>
             <Text style={styles.streakCount}>{data.streak}</Text>
             <Text style={styles.streakDays}>DAYS</Text>
          </View>
        </View>

        {/* CATEGORIES */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>📂 Explore Categories</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
          {data.categories.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={styles.categoryCard}
              onPress={() => navigation.navigate('DiscoverSurveys', { category: cat.id })}
            >
              <Text style={styles.categoryIcon}>{cat.icon || '📁'}</Text>
              <Text style={styles.categoryName}>{cat.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* RECOMMENDED */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>⭐ Recommended for You</Text>
        </View>
        {!loading && data.recommended.length === 0 && (
          <Text style={styles.emptyText}>No new surveys right now. Check back soon!</Text>
        )}
        {data.recommended.map((survey) => renderSurveyCard(survey, false))}

        {/* RECENTLY ADDED */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>📢 Recently Added</Text>
        </View>
        {!loading && data.recent.length === 0 && (
          <Text style={styles.emptyText}>Nothing new yet.</Text>
        )}
        {data.recent.map((survey) => renderSurveyCard(survey, true))}

        {/* RECENT ACTIVITY */}
        <Text style={[styles.sectionTitle, { marginTop: 12 }]}>Recent Activity</Text>
        <View style={styles.activityTimelineCard}>
          {data.activity.length === 0 && (
            <Text style={styles.activityTime}>No activity yet. Complete a survey to get started!</Text>
          )}
          {data.activity.map((activity, index) => {
            const isLast = index === data.activity.length - 1;
            return (
              <View key={activity.id} style={styles.timelineItem}>
                <View style={styles.timelineLeft}>
                  <View style={[styles.timelineDot, { backgroundColor: ACTIVITY_COLORS[activity.kind] || '#10B981' }]} />
                  {!isLast && <View style={styles.timelineLine} />}
                </View>
                <View style={[styles.timelineContent, isLast && { paddingBottom: 0 }]}>
                  <Text style={styles.activityText}>{activity.title}</Text>
                  <Text style={styles.activityTime}>{timeAgo(activity.at)}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* NOTIFICATIONS MODAL */}
      <Modal visible={notificationsVisible} transparent animationType="slide" onRequestClose={() => setNotificationsVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Notifications</Text>
              <TouchableOpacity onPress={() => setNotificationsVisible(false)}><Text style={{ fontSize: 24, color: '#A9235C' }}>×</Text></TouchableOpacity>
            </View>
            <ScrollView>
              {data.notifications.length === 0 && (
                <Text style={styles.notifDesc}>You're all caught up.</Text>
              )}
              {data.notifications.map((notif) => (
                <View key={notif.id} style={styles.notifItem}>
                  <View style={styles.notifIconBox}><Text style={{ fontSize: 18 }}>{NOTIFICATION_ICONS[notif.type] || '🔔'}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.notifTitle}>{notif.title}</Text>
                    <Text style={styles.notifDesc}>{notif.message}</Text>
                    <Text style={styles.notifTime}>{timeAgo(notif.created_at)}</Text>
                  </View>
                </View>
              ))}
              <TouchableOpacity
                onPress={() => { setNotificationsVisible(false); navigation.navigate('UserNotifications'); }}
              >
                <Text style={styles.viewAllText}>View all notifications →</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF3F9' },
  container: { padding: 16, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, marginTop: 10 },
  avatarTop: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: '#FCE4EF' },
  brandRow: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  brandIcon: { fontSize: 24 },
  brandName: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '700', color: '#A9235C' },
  notificationBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#FCE4EF' },
  notificationIcon: { fontSize: 20 },
  notificationDot: { position: 'absolute', top: 4, right: 4, width: 18, height: 18, borderRadius: 9, backgroundColor: '#A9235C', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFF' },
  notificationDotText: { color: '#FFF', fontSize: 9, fontWeight: 'bold' },
  heroSection: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  heroGreeting: { fontFamily: fonts.serif, fontSize: 28, color: '#3A2430', marginBottom: 4 },
  heroSub: { fontFamily: fonts.sans, fontSize: 14, color: '#7A5F6B', lineHeight: 20 },
  imageWrapper: { width: 160, height: 160, justifyContent: 'flex-end', alignItems: 'center', marginTop: -20 },
  girlImage: { width: '100%', height: '100%' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
  statCard: { width: '48%', backgroundColor: '#FFF', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#FCE4EF' },
  statTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  statIconBox: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badgePill: { backgroundColor: '#FCE4EF', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  badgePillText: { fontFamily: fonts.sansBold, fontSize: 10, color: '#A9235C' },
  statValue: { fontFamily: fonts.serif, fontSize: 26, color: '#3A2430', fontWeight: '700', marginBottom: 4 },
  statLabel: { fontFamily: fonts.sans, fontSize: 13, color: '#7A5F6B' },
  continueCard: { backgroundColor: '#A9235C', borderRadius: 20, padding: 20, marginBottom: 16 },
  continuePill: { backgroundColor: 'rgba(255,255,255,0.2)', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginBottom: 8 },
  continuePillText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  continueTitle: { fontFamily: fonts.sansBold, fontSize: 18, color: '#FFF', marginBottom: 4 },
  continueMeta: { fontFamily: fonts.sans, fontSize: 12, color: 'rgba(255,255,255,0.8)', marginBottom: 16 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  progressBarBg: { flex: 1, height: 6, backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 3 },
  progressBarFill: { height: '100%', backgroundColor: '#FFF', borderRadius: 3 },
  progressText: { color: '#FFF', fontSize: 12, fontWeight: '600' },
  continueSolidBtn: { backgroundColor: '#FFF', paddingVertical: 12, borderRadius: 20, alignItems: 'center', alignSelf: 'flex-end', paddingHorizontal: 24 },
  continueSolidText: { color: '#A9235C', fontWeight: '700', fontSize: 14 },

  streakCard: { backgroundColor: '#FFF8E7', borderRadius: 20, padding: 16, marginBottom: 24, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#FDE68A' },
  streakLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  streakIconCircle: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center' },
  streakTitle: { fontFamily: fonts.sansBold, fontSize: 16, color: '#92400E', marginBottom: 4 },
  streakDesc: { fontFamily: fonts.sans, fontSize: 12, color: '#B45309', lineHeight: 18 },
  streakRight: { alignItems: 'center', marginLeft: 10 },
  streakCount: { fontFamily: fonts.serif, fontSize: 32, fontWeight: '700', color: '#D97706' },
  streakDays: { fontFamily: fonts.sansBold, fontSize: 10, color: '#D97706', letterSpacing: 1 },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, marginTop: 8 },
  sectionTitle: { fontFamily: fonts.sansBold, fontSize: 16, color: '#3A2430' },
  categoryScroll: { gap: 12, paddingBottom: 20 },
  categoryCard: { width: 100, backgroundColor: '#FFF', borderRadius: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 1, borderColor: '#FCE4EF' },
  categoryIcon: { fontSize: 28, marginBottom: 8 },
  categoryName: { fontFamily: fonts.sansMedium, fontSize: 13, color: '#3A2430' },
  surveyCard: { backgroundColor: '#FFF', borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#FCE4EF', marginBottom: 12 },
  surveyImageBox: { width: 60, height: 60, borderRadius: 12, backgroundColor: '#FFF3F9', alignItems: 'center', justifyContent: 'center' },
  surveyInfo: { flex: 1 },
  surveyTitle: { fontFamily: fonts.sansBold, fontSize: 15, color: '#3A2430', marginBottom: 4 },
  surveyMeta: { fontFamily: fonts.sans, fontSize: 12, color: '#7A5F6B' },
  startBtn: { backgroundColor: '#A9235C', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 },
  startBtnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  activityTimelineCard: { backgroundColor: '#FFF', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#FCE4EF', marginBottom: 20 },
  timelineItem: { flexDirection: 'row', marginBottom: 4 },
  timelineLeft: { width: 20, alignItems: 'center', marginRight: 12 },
  timelineDot: { width: 12, height: 12, borderRadius: 6, marginTop: 4 },
  timelineLine: { width: 2, flex: 1, backgroundColor: '#FCE4EF', marginVertical: 4 },
  timelineContent: { flex: 1, paddingBottom: 24 },
  activityText: { fontFamily: fonts.sans, fontSize: 14, color: '#3A2430', lineHeight: 20 },
  activityTime: { fontFamily: fonts.sans, fontSize: 12, color: '#7A5F6B', marginTop: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontFamily: fonts.serif, fontSize: 22, color: '#3A2430' },
  notifItem: { flexDirection: 'row', gap: 14, marginBottom: 20 },
  notifIconBox: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFF3F9', alignItems: 'center', justifyContent: 'center' },
  notifTitle: { fontFamily: fonts.sansBold, fontSize: 14, color: '#3A2430', marginBottom: 2 },
  notifDesc: { fontFamily: fonts.sans, fontSize: 13, color: '#7A5F6B', lineHeight: 18, marginBottom: 4 },
  notifTime: { fontFamily: fonts.sans, fontSize: 11, color: '#9CA3AF' },
  viewAllText: { fontFamily: fonts.sansBold, fontSize: 14, color: '#A9235C', textAlign: 'center', paddingVertical: 8 },
  emptyText: { fontFamily: fonts.sans, fontSize: 13, color: '#7A5F6B', marginBottom: 16 },
  errorText: { fontFamily: fonts.sans, fontSize: 13, color: '#B91C1C', textAlign: 'center', marginBottom: 16 },
});
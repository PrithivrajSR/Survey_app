import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { fonts } from '../../theme';
import UserTopSidebar from '../../components/UserTopSidebar';
import { api, formatDate, formatMoney } from '../../api/client';

// How each timeline item kind looks.
const KIND_STYLES = {
  survey_completed: { icon: '✅', bg: '#DCFCE7' },
  survey_reward: { icon: '💰', bg: '#DCFCE7' },
  bonus: { icon: '🔥', bg: '#DCFCE7' },
  refund: { icon: '↩️', bg: '#DCFCE7' },
  withdrawal: { icon: '🏦', bg: '#FCE4EF' },
  voucher: { icon: '🎁', bg: '#FCE4EF' },
};

const MEDALS = ['🥇', '🥈', '🥉'];

// "2026-12-13" (a local date from the server) -> "Today", "Yesterday" or "13 Dec 2026".
function dayLabel(isoDate) {
  const today = new Date();
  const toKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (isoDate === toKey(today)) return 'Today';
  if (isoDate === toKey(yesterday)) return 'Yesterday';
  return formatDate(`${isoDate}T00:00:00`);
}

function timeLabel(iso) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function amountLabel(amount) {
  if (amount === null || amount === undefined) return '';
  return `${amount >= 0 ? '+' : '-'}${formatMoney(Math.abs(amount))}`;
}

export default function MyActivityScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState('Timeline'); // 'Timeline' or 'Leaderboard'
  const [activity, setActivity] = useState(null);
  const [leaderboard, setLeaderboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const offset = -new Date().getTimezoneOffset();
      const [act, board] = await Promise.all([
        api.get(`/my/activity?tz_offset_minutes=${offset}`),
        api.get('/leaderboard'),
      ]);
      setActivity(act);
      setLeaderboard(board);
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

  const stats = activity?.stats;
  const STATS = [
    { id: '1', label: 'Surveys Taken', value: stats ? String(stats.surveys_taken) : '–', icon: '📝', color: '#FCE4EF', textColor: '#A9235C' },
    { id: '2', label: 'Total Earned', value: stats ? formatMoney(stats.total_earned) : '–', icon: '💰', color: '#DCFCE7', textColor: '#16A34A' },
    { id: '3', label: 'Current Streak', value: stats ? `${stats.current_streak} ${stats.current_streak === 1 ? 'Day' : 'Days'}` : '–', icon: '🔥', color: '#FEF3C7', textColor: '#D97706' },
  ];

  // The caller's own row is added at the bottom when they're outside the top 10.
  const entries = leaderboard?.entries || [];
  const me = leaderboard?.me;
  const rows = me && !entries.some(e => e.is_me) ? [...entries, me] : entries;

  return (
    <SafeAreaView style={styles.safe}>
      {/* --- HORIZONTAL SIDEBAR --- */}
      <UserTopSidebar navigation={navigation} activeRoute="MyActivity" />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        <View style={styles.header}>
          <Text style={styles.title}>My Activity</Text>
          <Text style={styles.subtitle}>Track your progress and see how you rank.</Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#A9235C" style={{ marginTop: 40 }} />
        ) : error ? (
          <View style={styles.timelineCard}>
            <View style={styles.timelineItem}>
              <View style={styles.timelineContent}>
                <Text style={styles.itemTitle}>{error}</Text>
              </View>
              <TouchableOpacity onPress={() => { setLoading(true); load(); }}>
                <Text style={[styles.itemPoints, { color: '#A9235C' }]}>Retry</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
        <View>
        {/* --- TOP STATS --- */}
        <View style={styles.statsGrid}>
          {STATS.map((stat) => (
            <View key={stat.id} style={[styles.statCard, { backgroundColor: stat.color }]}>
              <Text style={{ fontSize: 24, marginBottom: 8 }}>{stat.icon}</Text>
              <Text style={[styles.statValue, { color: stat.textColor }]}>{stat.value}</Text>
              <Text style={[styles.statLabel, { color: stat.textColor }]}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* --- TABS --- */}
        <View style={styles.tabContainer}>
          <TouchableOpacity 
            style={[styles.tabBtn, activeTab === 'Timeline' && styles.tabBtnActive]}
            onPress={() => setActiveTab('Timeline')}
          >
            <Text style={[styles.tabText, activeTab === 'Timeline' && styles.tabTextActive]}>Activity Timeline</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tabBtn, activeTab === 'Leaderboard' && styles.tabBtnActive]}
            onPress={() => setActiveTab('Leaderboard')}
          >
            <Text style={[styles.tabText, activeTab === 'Leaderboard' && styles.tabTextActive]}>Leaderboard</Text>
          </TouchableOpacity>
        </View>

        {/* --- TIMELINE TAB --- */}
        {activeTab === 'Timeline' && (
          <View>
            {activity.timeline.length === 0 && (
              <View style={styles.timelineCard}>
                <View style={styles.timelineItem}>
                  <View style={styles.timelineContent}>
                    <Text style={styles.itemTitle}>No activity yet</Text>
                    <Text style={styles.itemTime}>Complete a survey to start your streak.</Text>
                  </View>
                </View>
              </View>
            )}
            {activity.timeline.map((group) => (
              <View key={group.date} style={styles.timelineGroup}>
                <Text style={styles.timelineDate}>{dayLabel(group.date)}</Text>
                
                <View style={styles.timelineCard}>
                  {group.items.map((item, index) => {
                    const isLast = index === group.items.length - 1;
                    const isEarn = item.amount === null || item.amount >= 0;
                    const look = KIND_STYLES[item.kind] || KIND_STYLES.survey_completed;
                    return (
                      <View key={item.id} style={[styles.timelineItem, !isLast && styles.timelineBorder]}>
                        <View style={[styles.timelineIconBox, { backgroundColor: look.bg }]}>
                          <Text style={{ fontSize: 16 }}>{look.icon}</Text>
                        </View>
                        <View style={styles.timelineContent}>
                          <Text style={styles.itemTitle}>{item.title}</Text>
                          <Text style={styles.itemTime}>{timeLabel(item.at)}</Text>
                        </View>
                        <Text style={[
                          styles.itemPoints, 
                          { color: isEarn ? '#16A34A' : '#A9235C' }
                        ]}>
                          {amountLabel(item.amount)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* --- LEADERBOARD TAB --- */}
        {activeTab === 'Leaderboard' && (
          <View style={styles.leaderboardCard}>
            <Text style={styles.leaderboardHeader}>Top Contributors</Text>
            {rows.length === 0 && (
              <Text style={styles.footerText}>No one has earned rewards yet. Be the first!</Text>
            )}
            {rows.map((user, index) => {
              const isLast = index === rows.length - 1;
              return (
                <View 
                  key={`${user.rank}-${index}`} 
                  style={[
                    styles.leaderboardRow, 
                    !isLast && styles.timelineBorder,
                    user.is_me && styles.leaderboardRowMe
                  ]}
                >
                  <Text style={styles.rankIcon}>{MEDALS[user.rank - 1] || String(user.rank)}</Text>
                  <Text style={[styles.userName, user.is_me && styles.userNameMe]}>
                    {user.name}{user.is_me ? ' (You)' : ''}
                  </Text>
                  <Text style={[styles.userPoints, user.is_me && styles.userPointsMe]}>
                    {formatMoney(user.total_earned)}
                  </Text>
                </View>
              );
            })}
            
            <View style={styles.leaderboardFooter}>
              <Text style={styles.footerText}>Complete more surveys to climb the leaderboard!</Text>
            </View>
          </View>
        )}
        </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF3F9' },
  container: { padding: 20, paddingBottom: 40 },

  header: { marginBottom: 20, marginTop: 10 },
  title: { fontFamily: fonts.serif, fontSize: 28, color: '#3A2430', fontWeight: '700' },
  subtitle: { fontFamily: fonts.sans, fontSize: 14, color: '#7A5F6B', marginTop: 4 },

  // Stats Grid
  statsGrid: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  statCard: { flex: 1, borderRadius: 16, padding: 16, alignItems: 'center' },
  statValue: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '700', marginBottom: 4 },
  statLabel: { fontFamily: fonts.sansBold, fontSize: 11, textAlign: 'center' },

  // Tabs
  tabContainer: { flexDirection: 'row', backgroundColor: '#FFF', borderRadius: 12, padding: 4, marginBottom: 24, borderWidth: 1, borderColor: '#FCE4EF' },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 8 },
  tabBtnActive: { backgroundColor: '#A9235C' },
  tabText: { fontFamily: fonts.sansBold, fontSize: 13, color: '#7A5F6B' },
  tabTextActive: { color: '#FFF' },

  // Timeline
  timelineGroup: { marginBottom: 20 },
  timelineDate: { fontFamily: fonts.sansBold, fontSize: 14, color: '#3A2430', marginBottom: 12, marginLeft: 4 },
  timelineCard: { backgroundColor: '#FFF', borderRadius: 20, paddingHorizontal: 20, borderWidth: 1, borderColor: '#FCE4EF' },
  timelineItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16 },
  timelineBorder: { borderBottomWidth: 1, borderBottomColor: '#FFF3F9' },
  timelineIconBox: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  timelineContent: { flex: 1 },
  itemTitle: { fontFamily: fonts.sansMedium, fontSize: 14, color: '#3A2430', marginBottom: 2 },
  itemTime: { fontFamily: fonts.sans, fontSize: 12, color: '#7A5F6B' },
  itemPoints: { fontFamily: fonts.sansBold, fontSize: 15 },

  // Leaderboard
  leaderboardCard: { backgroundColor: '#FFF', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#FCE4EF' },
  leaderboardHeader: { fontFamily: fonts.sansBold, fontSize: 16, color: '#3A2430', marginBottom: 16 },
  leaderboardRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16 },
  leaderboardRowMe: { backgroundColor: '#FFF3F9', borderRadius: 12, marginVertical: 4, paddingHorizontal: 12 },
  rankIcon: { fontFamily: fonts.sansBold, fontSize: 18, width: 30, color: '#7A5F6B' },
  userName: { flex: 1, fontFamily: fonts.sansMedium, fontSize: 15, color: '#3A2430' },
  userNameMe: { fontFamily: fonts.sansBold, color: '#A9235C' },
  userPoints: { fontFamily: fonts.sansBold, fontSize: 15, color: '#7A5F6B' },
  userPointsMe: { color: '#A9235C' },
  leaderboardFooter: { marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#FCE4EF', alignItems: 'center' },
  footerText: { fontFamily: fonts.sans, fontSize: 12, color: '#7A5F6B', textAlign: 'center' },
});
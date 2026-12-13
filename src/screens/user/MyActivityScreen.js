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
const STATS = [
  { id: '1', label: 'Surveys Taken', value: '24', icon: '📝', color: '#FCE4EF', textColor: '#A9235C' },
  { id: '2', label: 'Total Earned', value: '₹1,450', icon: '💰', color: '#DCFCE7', textColor: '#16A34A' },
  { id: '3', label: 'Current Streak', value: '5 Days', icon: '🔥', color: '#FEF3C7', textColor: '#D97706' },
];

const ACTIVITY_HISTORY = [
  {
    id: '1',
    date: 'Today',
    items: [
      { id: '1-1', title: 'Completed "Shopping Preferences"', time: '2:30 PM', points: '+₹20', type: 'survey', icon: '✅' },
      { id: '1-2', title: 'Redeemed Amazon Voucher', time: '10:15 AM', points: '-₹200', type: 'redeem', icon: '🎁' },
    ],
  },
  {
    id: '2',
    date: 'Yesterday',
    items: [
      { id: '2-1', title: 'Completed "Tech Usage Trends"', time: '4:45 PM', points: '+₹30', type: 'survey', icon: '✅' },
      { id: '2-2', title: 'Earned 5-Day Streak Bonus', time: '9:00 AM', points: '+₹50', type: 'bonus', icon: '🔥' },
    ],
  },
  {
    id: '3',
    date: '12 Nov 2026',
    items: [
      { id: '3-1', title: 'Completed "Food Habits Survey"', time: '1:20 PM', points: '+₹15', type: 'survey', icon: '✅' },
    ],
  },
];

const LEADERBOARD = [
  { rank: 1, name: 'Sarah M.', points: '4,250', icon: '🥇' },
  { rank: 2, name: 'David K.', points: '3,890', icon: '🥈' },
  { rank: 3, name: 'Jane Doe (You)', points: '3,450', icon: '🥉', isMe: true },
  { rank: 4, name: 'Alex J.', points: '3,100', icon: '4' },
];

export default function MyActivityScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState('Timeline'); // 'Timeline' or 'Leaderboard'

  return (
    <SafeAreaView style={styles.safe}>
      {/* --- HORIZONTAL SIDEBAR --- */}
      <UserTopSidebar navigation={navigation} activeRoute="MyActivity" />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        <View style={styles.header}>
          <Text style={styles.title}>My Activity</Text>
          <Text style={styles.subtitle}>Track your progress and see how you rank.</Text>
        </View>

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
            {ACTIVITY_HISTORY.map((group) => (
              <View key={group.id} style={styles.timelineGroup}>
                <Text style={styles.timelineDate}>{group.date}</Text>
                
                <View style={styles.timelineCard}>
                  {group.items.map((item, index) => {
                    const isLast = index === group.items.length - 1;
                    const isEarn = item.points.startsWith('+');
                    return (
                      <View key={item.id} style={[styles.timelineItem, !isLast && styles.timelineBorder]}>
                        <View style={[
                          styles.timelineIconBox, 
                          { backgroundColor: item.type === 'redeem' ? '#FCE4EF' : '#DCFCE7' }
                        ]}>
                          <Text style={{ fontSize: 16 }}>{item.icon}</Text>
                        </View>
                        <View style={styles.timelineContent}>
                          <Text style={styles.itemTitle}>{item.title}</Text>
                          <Text style={styles.itemTime}>{item.time}</Text>
                        </View>
                        <Text style={[
                          styles.itemPoints, 
                          { color: isEarn ? '#16A34A' : '#A9235C' }
                        ]}>
                          {item.points}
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
            <Text style={styles.leaderboardHeader}>Top Participants This Month</Text>
            {LEADERBOARD.map((user, index) => {
              const isLast = index === LEADERBOARD.length - 1;
              return (
                <View 
                  key={user.rank} 
                  style={[
                    styles.leaderboardRow, 
                    !isLast && styles.timelineBorder,
                    user.isMe && styles.leaderboardRowMe
                  ]}
                >
                  <Text style={styles.rankIcon}>{user.icon}</Text>
                  <Text style={[styles.userName, user.isMe && styles.userNameMe]}>
                    {user.name}
                  </Text>
                  <Text style={[styles.userPoints, user.isMe && styles.userPointsMe]}>
                    {user.points} pts
                  </Text>
                </View>
              );
            })}
            
            <View style={styles.leaderboardFooter}>
              <Text style={styles.footerText}>Complete more surveys to climb the leaderboard!</Text>
            </View>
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
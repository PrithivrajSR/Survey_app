import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, SafeAreaView,
  TouchableOpacity, Image, Modal,
} from 'react-native';
import { fonts } from '../../theme';
import UserTopSidebar from '../../components/UserTopSidebar';

// --- MOCK DATA ---
const CATEGORIES = [
  { id: '1', name: 'Shopping', icon: '🛍️' },
  { id: '2', name: 'Education', icon: '🎓' },
  { id: '3', name: 'Technology', icon: '💻' },
  { id: '4', name: 'Lifestyle', icon: '☕' },
];

const RECOMMENDED_SURVEYS = [
  { id: '1', title: 'Shopping Preferences 2026', time: '5 min', reward: '₹20' },
  { id: '2', title: 'Food Habits Survey', time: '4 min', reward: '₹15' },
];

const RECENTLY_ADDED_SURVEYS = [
  { id: '3', title: 'Lifestyle Choices Survey', time: '8 min', reward: '₹30' },
  { id: '4', title: 'Fitness Tracking Apps', time: '6 min', reward: '₹25' },
];

const NOTIFICATIONS = [
  { id: '1', title: 'Reward Credited', desc: '₹20 added to your wallet.', time: '2h ago', icon: '💰' },
  { id: '2', title: 'New Survey Available', desc: 'A new Technology survey just went live.', time: '5h ago', icon: '📢' },
];

const ACTIVITY_TIMELINE = [
  { id: '1', title: 'You completed a shopping survey', time: '2 hours ago', color: '#10B981' },
  { id: '2', title: 'Your response was approved', time: '5 hours ago', color: '#3B82F6' },
  { id: '3', title: '₹20 reward added to your wallet', time: '5 hours ago', color: '#F59E0B' },
];

export default function UserDashboardScreen({ navigation }) {
  const [notificationsVisible, setNotificationsVisible] = useState(false);

  // Helper function to navigate to the survey
  const handleStartSurvey = (surveyTitle) => {
    navigation.navigate('SurveyParticipation', { 
      surveyName: surveyTitle,
      status: 'Pending', // Tell the next screen this is a fresh start
      progress: 0 
    });
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* SIDEBAR */}
      <UserTopSidebar navigation={navigation} activeRoute="UserDashboard" />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        {/* HEADER */}
        <View style={styles.header}>
          <View style={{ width: 40 }}>
            <Image
              source={{ uri: 'https://ui-avatars.com/api/?name=Jane+Doe&background=FCE5EE&color=A9235C' }}
              style={styles.avatarTop}
            />
          </View>
          <View style={styles.brandRow}>
            <Text style={styles.brandIcon}>🪷</Text>
            <Text style={styles.brandName}>Survey<Text style={{ color: '#A9235C' }}>Sakhi</Text></Text>
          </View>
          <TouchableOpacity style={styles.notificationBtn} onPress={() => setNotificationsVisible(true)}>
            <Text style={styles.notificationIcon}>🔔</Text>
            <View style={styles.notificationDot}><Text style={styles.notificationDotText}>3</Text></View>
          </TouchableOpacity>
        </View>

        {/* HERO */}
        <View style={styles.heroSection}>
          <View style={{ flex: 1, zIndex: 2 }}>
            <Text style={styles.heroGreeting}>Hello, Jane! 👋</Text>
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

        {/* STAT CARDS */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <View style={styles.statTopRow}>
              <View style={[styles.statIconBox, { backgroundColor: '#FCE4EF' }]}><Text style={{ fontSize: 20 }}>👛</Text></View>
              <View style={styles.badgePill}><Text style={styles.badgePillText}>+12%</Text></View>
            </View>
            <Text style={styles.statValue}>₹1,250</Text>
            <Text style={styles.statLabel}>Total Earned</Text>
          </View>
          <View style={styles.statCard}>
            <View style={styles.statTopRow}>
              <View style={[styles.statIconBox, { backgroundColor: '#F3E8FF' }]}><Text style={{ fontSize: 20 }}>📋</Text></View>
            </View>
            <Text style={styles.statValue}>12</Text>
            <Text style={styles.statLabel}>Available Surveys</Text>
          </View>
          <View style={styles.statCard}>
            <View style={styles.statTopRow}>
              <View style={[styles.statIconBox, { backgroundColor: '#FCE4EF' }]}><Text style={{ fontSize: 20 }}>🔖</Text></View>
            </View>
            <Text style={styles.statValue}>4</Text>
            <Text style={styles.statLabel}>Saved Surveys</Text>
          </View>
          <View style={styles.statCard}>
            <View style={styles.statTopRow}>
              <View style={[styles.statIconBox, { backgroundColor: '#DCFCE7' }]}><Text style={{ fontSize: 20 }}>✅</Text></View>
            </View>
            <Text style={styles.statValue}>18</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </View>
        </View>



{/* CONTINUE SURVEY */}
<View style={styles.continueCard}>
  <View style={styles.continuePill}><Text style={styles.continuePillText}>INCOMPLETE SURVEY</Text></View>
  <Text style={styles.continueTitle}>Customer Feedback Survey</Text>
  <Text style={styles.continueMeta}>You left off at question 3 of 5</Text>
  <View style={styles.progressRow}>
    <View style={styles.progressBarBg}><View style={styles.progressBarFill} /></View>
    <Text style={styles.progressText}>60% complete</Text>
  </View>
  
  {/* 👇 UPDATED BUTTON HERE 👇 */}
  <TouchableOpacity 
    style={styles.continueSolidBtn} 
    onPress={() => navigation.navigate('SurveyParticipation', { 
      surveyName: 'Customer Feedback Survey',
      status: 'Ongoing',
      progress: 60 // Pass the exact progress here
    })}
  >
    <Text style={styles.continueSolidText}>Continue →</Text>
  </TouchableOpacity>
</View>

        {/* DAILY SURVEY STREAK */}
        <View style={styles.streakCard}>
          <View style={styles.streakLeft}>
            <View style={styles.streakIconCircle}>
              <Text style={{ fontSize: 32 }}>🔥</Text>
            </View>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.streakTitle}>5 Day Streak!</Text>
              <Text style={styles.streakDesc}>Complete 1 more survey today to unlock a 50 bonus points!</Text>
            </View>
          </View>
          <View style={styles.streakRight}>
             <Text style={styles.streakCount}>5</Text>
             <Text style={styles.streakDays}>DAYS</Text>
          </View>
        </View>

        {/* CATEGORIES */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>📂 Explore Categories</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity key={cat.id} style={styles.categoryCard}>
              <Text style={styles.categoryIcon}>{cat.icon}</Text>
              <Text style={styles.categoryName}>{cat.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* RECOMMENDED */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>⭐ Recommended for You</Text>
        </View>
        {RECOMMENDED_SURVEYS.map((survey) => (
          <View key={survey.id} style={styles.surveyCard}>
            <View style={styles.surveyImageBox}><Text style={{ fontSize: 28 }}>🎁</Text></View>
            <View style={styles.surveyInfo}>
              <Text style={styles.surveyTitle}>{survey.title}</Text>
              <Text style={styles.surveyMeta}>⏱ {survey.time} • Reward: <Text style={{ color: '#A9235C', fontWeight: '700' }}>{survey.reward}</Text></Text>
            </View>
            {/* 👇 UPDATED BUTTON HERE 👇 */}
            <TouchableOpacity 
              style={styles.startBtn}
              onPress={() => handleStartSurvey(survey.title)}
            >
              <Text style={styles.startBtnText}>Start →</Text>
            </TouchableOpacity>
          </View>
        ))}

        {/* RECENTLY ADDED */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>📢 Recently Added</Text>
        </View>
        {RECENTLY_ADDED_SURVEYS.map((survey) => (
          <View key={survey.id} style={styles.surveyCard}>
            <View style={[styles.surveyImageBox, { backgroundColor: '#F3E8FF' }]}><Text style={{ fontSize: 28 }}>📱</Text></View>
            <View style={styles.surveyInfo}>
              <Text style={styles.surveyTitle}>{survey.title}</Text>
              <Text style={styles.surveyMeta}>⏱ {survey.time} • Reward: <Text style={{ color: '#A9235C', fontWeight: '700' }}>{survey.reward}</Text></Text>
            </View>
            {/* 👇 UPDATED BUTTON HERE 👇 */}
            <TouchableOpacity 
              style={styles.startBtn}
              onPress={() => handleStartSurvey(survey.title)}
            >
              <Text style={styles.startBtnText}>Start →</Text>
            </TouchableOpacity>
          </View>
        ))}

        {/* RECENT ACTIVITY */}
        <Text style={[styles.sectionTitle, { marginTop: 12 }]}>Recent Activity</Text>
        <View style={styles.activityTimelineCard}>
          {ACTIVITY_TIMELINE.map((activity, index) => {
            const isLast = index === ACTIVITY_TIMELINE.length - 1;
            return (
              <View key={activity.id} style={styles.timelineItem}>
                <View style={styles.timelineLeft}>
                  <View style={[styles.timelineDot, { backgroundColor: activity.color }]} />
                  {!isLast && <View style={styles.timelineLine} />}
                </View>
                <View style={[styles.timelineContent, isLast && { paddingBottom: 0 }]}>
                  <Text style={styles.activityText}>{activity.title}</Text>
                  <Text style={styles.activityTime}>{activity.time}</Text>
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
              {NOTIFICATIONS.map((notif) => (
                <View key={notif.id} style={styles.notifItem}>
                  <View style={styles.notifIconBox}><Text style={{ fontSize: 18 }}>{notif.icon}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.notifTitle}>{notif.title}</Text>
                    <Text style={styles.notifDesc}>{notif.desc}</Text>
                    <Text style={styles.notifTime}>{notif.time}</Text>
                  </View>
                </View>
              ))}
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
  progressBarFill: { width: '60%', height: '100%', backgroundColor: '#FFF', borderRadius: 3 },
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
});
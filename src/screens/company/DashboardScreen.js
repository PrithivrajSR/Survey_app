import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Image,
} from 'react-native';
import { colors, fonts } from '../../theme';

const MENU_ITEMS = [
  { icon: '🏠', label: 'Dashboard', active: true },
   { icon: '🏢', label: 'Profile', route: 'CompanyProfile' }, 
  { icon: '➕', label: 'Create Survey', route: 'CreateSurvey' },
  { icon: '📋', label: 'My Surveys', route: 'MySurveys' },
  { icon: '✏️', label: 'Draft Surveys', route: 'DraftSurveys' },
  { icon: '🚀', label: 'Published',route: 'PublishedSurveys' },
  { icon: '👥', label: 'Responses', route: 'Responses'},
  { icon: '📊', label: 'Analytics', route: 'Analytics' },
  { icon: '⚙️', label: 'Settings', route: 'Settings' },
  { icon: '❓', label: 'Help', route: 'HelpSupport'},
];

export default function DashboardScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.safe}>
      {/* Sidebar (Horizontal scroll for mobile) */}
      <View style={styles.sidebar}>
        <View style={styles.sidebarHeader}>
          <Text style={styles.logoText}>
            Bloom<Text style={styles.logoAccent}>Survey</Text>
          </Text>
        </View>
        
        {/* Profile Summary (Mobile view at top) */}
        <View style={styles.profileSummary}>
          <Image
            source={{ uri: 'https://ui-avatars.com/api/?name=ABC+Foods&background=FCE5EE&color=A9235C' }}
            style={styles.avatar}
          />
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>
              ABC Foods <Text style={styles.verifiedBadge}>✔</Text>
            </Text>
            <Text style={styles.profileRole}>Insight Maker</Text>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.menuScroll}>
          {MENU_ITEMS.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={[styles.menuItem, item.active && styles.menuItemActive]}
              onPress={() => {
  if (item.route) {
    navigation.navigate(item.route);
  } else {
    Alert.alert("Coming Soon", `${item.label} screen is not built yet.`);
  }
}}
            >
              <Text style={styles.menuIcon}>{item.icon}</Text>
              <Text style={[styles.menuLabel, item.active && styles.menuLabelActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.menuItem, styles.logoutItem]}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.menuIcon}>🚪</Text>
            <Text style={[styles.menuLabel, { color: '#DC2626' }]}>Logout</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Main Content Wrapper */}
      <ScrollView contentContainerStyle={styles.contentContainer}>
        
        {/* Page Header */}
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>Dashboard Overview</Text>
          <Text style={styles.pageSubtitle}>Welcome back, ABC Foods! Here is your platform summary.</Text>
        </View>

        {/* Stat Cards (Grid 4 -> 2x2 on mobile) */}
        <View style={styles.gridRow}>
          <StatCard icon="📋" title="Total Surveys" value="18" type="purple" />
          <StatCard icon="⚡" title="Active Surveys" value="12" type="green" />
        </View>
        <View style={styles.gridRow}>
          <StatCard icon="📥" title="Total Responses" value="850" type="blue" />
          <StatCard icon="💰" title="Reward Budget" value="₹4,500" type="orange" />
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity 
            style={styles.btnPrimary} 
            onPress={() => navigation.navigate('CreateSurvey')}
          >
            <Text style={styles.btnText}>➕ Create Survey</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnOutline}>
            <Text style={[styles.btnText, { color: colors.rose }]}>📋 View Surveys</Text>
          </TouchableOpacity>
        </View>

        {/* Analytics Overview (Grid 2) */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Analytics Overview</Text>
            <Text style={styles.cardSubtitle}>Last 6 Months</Text>
          </View>
          <View style={styles.chartArea}>
             {/* Simulated Chart Line & Dots */}
            <View style={styles.chartLine} />
            <View style={styles.chartLabels}>
              {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map(m => (
                <Text key={m} style={styles.chartLabel}>{m}</Text>
              ))}
            </View>
          </View>
        </View>

        {/* Reward Overview (Grid 2) */}
        <View style={styles.card}>
          <Text style={[styles.cardTitle, { marginBottom: 20 }]}>Reward Overview</Text>
          <ProgressBar label="Total Budget" value="₹10,000" percent={100} color={colors.info} />
          <ProgressBar label="Spent Amount" value="₹5,500" percent={55} color={colors.warning} />
          <ProgressBar label="Remaining Amount" value="₹4,500" percent={45} color={colors.rose} />
        </View>

        {/* Active Surveys (Grid 2) */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Active Surveys</Text>
            <Text style={styles.linkText}>View All →</Text>
          </View>
          
          <ActivityItem 
            icon="📋" type="success"
            title="Customer Feedback Survey" desc="248 responses" time="● Live • Ends on 30 Nov 2026" 
          />
          <ActivityItem 
            icon="📋" type="info"
            title="Event Registration Survey" desc="320 responses" time="● Live • Ends on 25 Nov 2026" 
          />
        </View>

        {/* Survey Performance (Grid 2) */}
        <View style={styles.card}>
          <Text style={[styles.cardTitle, { marginBottom: 20 }]}>Survey Performance</Text>
          <ProgressBar label="Customer Feedback Survey" value="248 / 500" percent={49.6} color={colors.rose} />
          <ProgressBar label="Event Registration Survey" value="320 / 400" percent={80} color={colors.success} />
          <ProgressBar label="Product Review Survey" value="512 / 600" percent={85} color={colors.info} />
        </View>

        {/* Recent Responses (Grid 2) */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Recent Responses</Text>
            <Text style={styles.linkText}>View All →</Text>
          </View>
          
          {/* Table Header */}
          <View style={styles.tableHeader}>
            <Text style={styles.thText}>Respondent</Text>
            <Text style={styles.thText}>Submitted</Text>
          </View>
          {/* Table Rows */}
          <TableRow name="User123" time="3 mins ago" />
          <TableRow name="User456" time="10 mins ago" />
          <TableRow name="User789" time="25 mins ago" />
        </View>

        {/* Recent Activity (Grid 2) */}
        <View style={styles.card}>
          <Text style={[styles.cardTitle, { marginBottom: 20 }]}>Recent Activity</Text>
          <ActivityItem icon="🚀" type="warning" title="Survey Published" time="15 min ago" />
          <ActivityItem icon="💾" type="purple" title="Draft Saved" time="1 hour ago" />
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

// --- Reusable Components (Translating HTML CSS to RN) ---

const StatCard = ({ icon, title, value, type }) => {
  const bgColors = { purple: colors.purpleBg, green: colors.successBg, blue: colors.infoBg, orange: colors.warningBg };
  const textColors = { purple: colors.purple, green: colors.success, blue: colors.info, orange: colors.warning };
  
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: bgColors[type] }]}>
        <Text style={{ color: textColors[type], fontSize: 18 }}>{icon}</Text>
      </View>
      <View style={styles.statInfo}>
        <Text style={styles.statInfoH3}>{title}</Text>
        <Text style={styles.statValue}>{value}</Text>
      </View>
    </View>
  );
};

const ProgressBar = ({ label, value, percent, color }) => (
  <View style={styles.progressContainer}>
    <View style={styles.progressHeader}>
      <Text style={styles.progressLabel}>{label}</Text>
      <Text style={styles.progressValue}>{value}</Text>
    </View>
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${percent}%`, backgroundColor: color }]} />
    </View>
  </View>
);

const ActivityItem = ({ icon, type, title, desc, time }) => {
  const bgColors = { success: colors.successBg, info: colors.infoBg, warning: colors.warningBg, purple: colors.purpleBg };
  const textColors = { success: colors.success, info: colors.info, warning: colors.warning, purple: colors.purple };

  return (
    <View style={styles.activityItem}>
      <View style={[styles.activityIcon, { backgroundColor: bgColors[type] }]}>
        <Text style={{ color: textColors[type] }}>{icon}</Text>
      </View>
      <View style={styles.activityContent}>
        <Text style={styles.activityTitle}>{title}</Text>
        {desc && <Text style={styles.activityDesc}>{desc}</Text>}
        <Text style={styles.activityTime}>{time}</Text>
      </View>
    </View>
  );
};

const TableRow = ({ name, time }) => (
  <View style={styles.tableRow}>
    <Text style={styles.tdText}>{name}</Text>
    <Text style={styles.tdText}>{time}</Text>
  </View>
);

// --- Styles (Matching company.css) ---
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  
  // Sidebar
  sidebar: { backgroundColor: colors.white, borderBottomWidth: 1, borderColor: colors.line, paddingTop: 10 },
  sidebarHeader: { paddingHorizontal: 20, paddingBottom: 10 },
  logoText: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '700', color: colors.ink },
  logoAccent: { color: colors.rose, fontStyle: 'italic' },
  
  profileSummary: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 15, borderBottomWidth: 1, borderColor: colors.line },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.roseSoft, marginRight: 12 },
  profileInfo: { flex: 1 },
  profileName: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.ink, flexDirection: 'row', alignItems: 'center' },
  verifiedBadge: { color: colors.info, fontSize: 12, marginLeft: 4 },
  profileRole: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft },
  
  menuScroll: { paddingHorizontal: 10, paddingVertical: 10, gap: 8 },
  menuItem: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 6, alignItems: 'center', borderWidth: 1, borderColor: 'transparent' },
  menuItemActive: { backgroundColor: colors.roseSoft, borderColor: colors.rose },
  menuIcon: { fontSize: 16, marginBottom: 2 },
  menuLabel: { fontFamily: fonts.sansMedium, fontSize: 11, color: colors.inkSoft },
  menuLabelActive: { fontFamily: fonts.sansBold, color: colors.rose },
  logoutItem: { backgroundColor: '#FEE2E2', borderColor: '#FECACA', marginLeft: 10 },

  // Main Content
  contentContainer: { padding: 20 },
  
  pageHeader: { marginBottom: 20 },
  pageTitle: { fontFamily: fonts.serif, fontSize: 28, color: colors.ink, marginBottom: 8 },
  pageSubtitle: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft },

  // Cards & Layout
  gridRow: { flexDirection: 'row', gap: 15, marginBottom: 15 },
  statCard: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, padding: 15, borderRadius: 12, borderWidth: 1, borderColor: colors.line, shadowColor: '#000', shadowOpacity: 0.02, shadowRadius: 10, elevation: 2 },
  statIcon: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  statInfo: { flex: 1 },
  statInfoH3: { fontFamily: fonts.sansBold, fontSize: 11, color: colors.inkSoft, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  statValue: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '700', color: colors.rose },

  // Quick Actions
  quickActions: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  btnPrimary: { flex: 1, backgroundColor: colors.rose, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  btnOutline: { flex: 1, backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.rose, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  btnText: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.white },

  // Cards
  card: { backgroundColor: colors.white, padding: 20, borderRadius: 12, borderWidth: 1, borderColor: colors.line, marginBottom: 20, shadowColor: '#000', shadowOpacity: 0.02, shadowRadius: 10, elevation: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  cardTitle: { fontFamily: fonts.serif, fontSize: 18, color: colors.ink },
  cardSubtitle: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft },
  linkText: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.rose },

  // Chart Mock
    // Chart Mock
  chartArea: { 
    height: 150, 
    justifyContent: 'flex-end', 
    paddingTop: 20, 
    overflow: 'hidden' // <-- ADD THIS LINE HERE
  },
  chartLine: { height: 2, backgroundColor: colors.rose, width: '100%', opacity: 0.5, transform: [{ rotate: '-8deg' }], marginBottom: 30 },
  chartLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  chartLabel: { fontFamily: fonts.sansBold, fontSize: 11, color: colors.inkSoft },
  // Progress Bars
  progressContainer: { marginBottom: 15 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressLabel: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.ink },
  progressValue: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.ink },
  progressTrack: { height: 10, backgroundColor: colors.paper, borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 5 },

  // Activity List
  activityItem: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 15, borderBottomWidth: 1, borderColor: colors.line },
  activityIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 15 },
  activityContent: { flex: 1 },
  activityTitle: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.ink, marginBottom: 4 },
  activityDesc: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft, marginBottom: 4 },
  activityTime: { fontFamily: fonts.sans, fontSize: 12, color: '#A68A99', marginTop: 4 },

  // Tables
  tableHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, backgroundColor: colors.paper, paddingHorizontal: 10, borderRadius: 6, marginBottom: 8 },
  thText: { fontFamily: fonts.sansBold, fontSize: 11, color: colors.inkSoft, textTransform: 'uppercase', letterSpacing: 0.5 },
  tableRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 10, borderBottomWidth: 1, borderColor: colors.line },
  tdText: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
});
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Image,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, fonts } from '../../theme';
import { api, formatDate, formatMoney, timeAgo } from '../../api/client';
import { clearSession, getUser } from '../../api/session';

const BAR_COLORS = [colors.rose, colors.success, colors.info];
const ITEM_TYPES = ['success', 'info', 'warning', 'purple'];

const ACTIVITY_FOR_STATUS = {
  draft: { icon: '💾', type: 'purple', title: 'Draft Saved' },
  active: { icon: '🚀', type: 'warning', title: 'Survey Published' },
  closed: { icon: '🏁', type: 'info', title: 'Survey Closed' },
};

const percentOf = (part, whole) => (whole ? Math.min(100, (part / whole) * 100) : 0);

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
  const [companyName, setCompanyName] = useState('');
  const [summary, setSummary] = useState(null);
  const [recentSurveys, setRecentSurveys] = useState([]);
  const [recentResponses, setRecentResponses] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    const user = await getUser();
    setCompanyName(user?.name || '');
    try {
      // The summary is required; the other panels just stay empty if they fail.
      const [dashboard, surveys, responses, stats] = await Promise.allSettled([
        api.get('/company/dashboard'),
        api.get('/company/surveys'),
        api.get('/company/responses'),
        api.get('/company/analytics?days=30'),
      ]);
      if (dashboard.status === 'rejected') throw dashboard.reason;
      setSummary(dashboard.value);
      setRecentSurveys(surveys.status === 'fulfilled' ? surveys.value.slice(0, 3) : []);
      setRecentResponses(
        responses.status === 'fulfilled'
          ? responses.value.filter(r => r.submitted_at).slice(0, 3)
          : []
      );
      setAnalytics(stats.status === 'fulfilled' ? stats.value : null);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load the dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const logout = async () => {
    await clearSession();
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  const counts = summary?.counts || { total: 0, active: 0, draft: 0, closed: 0 };
  const totalCost = summary?.estimated_total_cost || 0;
  const paid = summary?.rewards_paid || 0;
  const remaining = Math.max(0, totalCost - paid);
  const activeSurveys = summary?.active_surveys || [];
  const series = analytics?.series || [];
  const maxBucket = Math.max(1, ...series.map(b => b.responses));
  const displayName = companyName || 'there';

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
            source={{ uri: `https://ui-avatars.com/api/?name=${encodeURIComponent(companyName || 'Company')}&background=FCE5EE&color=A9235C` }}
            style={styles.avatar}
          />
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{companyName}</Text>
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
                } else if (!item.active) {
                  Alert.alert('Coming Soon', `${item.label} screen is not built yet.`);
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
            onPress={logout}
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
          <Text style={styles.pageSubtitle}>Welcome back, {displayName}! Here is your platform summary.</Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.rose} style={{ marginTop: 30 }} />
        ) : error ? (
          <View style={styles.card}>
            <Text style={[styles.cardTitle, { marginBottom: 8 }]}>Could not load the dashboard</Text>
            <Text style={styles.cardSubtitle}>{error}</Text>
            <TouchableOpacity
              style={[styles.btnOutline, { marginTop: 16 }]}
              onPress={() => { setLoading(true); loadDashboard(); }}
            >
              <Text style={[styles.btnText, { color: colors.rose }]}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
        <>
        {/* Stat Cards (Grid 4 -> 2x2 on mobile) */}
        <View style={styles.gridRow}>
          <StatCard icon="📋" title="Total Surveys" value={String(counts.total)} type="purple" />
          <StatCard icon="⚡" title="Active Surveys" value={String(counts.active)} type="green" />
        </View>
        <View style={styles.gridRow}>
          <StatCard icon="📥" title="Total Responses" value={String(summary.total_responses)} type="blue" />
          <StatCard icon="⏳" title="Awaiting Review" value={String(summary.awaiting_review)} type="orange" />
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity 
            style={styles.btnPrimary} 
            onPress={() => navigation.navigate('CreateSurvey', { surveyId: null })}
          >
            <Text style={styles.btnText}>➕ Create Survey</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnOutline} onPress={() => navigation.navigate('MySurveys')}>
            <Text style={[styles.btnText, { color: colors.rose }]}>📋 View Surveys</Text>
          </TouchableOpacity>
        </View>

        {/* Analytics Overview (Grid 2) */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Analytics Overview</Text>
            <Text style={styles.cardSubtitle}>Last 30 Days</Text>
          </View>
          {series.length === 0 ? (
            <Text style={styles.cardSubtitle}>No responses in this period yet.</Text>
          ) : (
            <View style={styles.chartArea}>
              <View style={styles.chartBars}>
                {series.map(b => (
                  <View key={b.start} style={styles.chartBarSlot}>
                    <Text style={styles.chartLabel}>{b.responses}</Text>
                    <View style={[styles.chartBar, { height: `${percentOf(b.responses, maxBucket) * 0.7}%` }]} />
                  </View>
                ))}
              </View>
              <View style={styles.chartLabels}>
                {series.map(b => (
                  <Text key={b.start} style={styles.chartLabel}>{b.label}</Text>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* Reward Overview (Grid 2) */}
        <View style={styles.card}>
          <Text style={[styles.cardTitle, { marginBottom: 20 }]}>Reward Overview</Text>
          <ProgressBar label="Estimated Total Cost" value={formatMoney(totalCost)} percent={totalCost ? 100 : 0} color={colors.info} />
          <ProgressBar label="Rewards Paid" value={formatMoney(paid)} percent={percentOf(paid, totalCost)} color={colors.warning} />
          <ProgressBar label="Remaining" value={formatMoney(remaining)} percent={percentOf(remaining, totalCost)} color={colors.rose} />
        </View>

        {/* Active Surveys (Grid 2) */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Active Surveys</Text>
            <TouchableOpacity onPress={() => navigation.navigate('PublishedSurveys')}>
              <Text style={styles.linkText}>View All →</Text>
            </TouchableOpacity>
          </View>
          {activeSurveys.length === 0 ? (
            <Text style={styles.cardSubtitle}>No active surveys. Publish one to start collecting responses.</Text>
          ) : (
            activeSurveys.slice(0, 3).map((s, i) => (
              <ActivityItem
                key={s.id}
                icon="📋" type={ITEM_TYPES[i % 2]}
                title={s.title} desc={`${s.response_count} responses`}
                time={`● Live • Ends on ${formatDate(s.ends_at)}`}
              />
            ))
          )}
        </View>

        {/* Survey Performance (Grid 2) */}
        <View style={styles.card}>
          <Text style={[styles.cardTitle, { marginBottom: 20 }]}>Survey Performance</Text>
          {activeSurveys.length === 0 ? (
            <Text style={styles.cardSubtitle}>Progress of your active surveys will appear here.</Text>
          ) : (
            activeSurveys.slice(0, 5).map((s, i) => (
              <ProgressBar
                key={s.id}
                label={s.title}
                value={`${s.response_count} / ${s.target_responses ?? '-'}`}
                percent={percentOf(s.response_count, s.target_responses)}
                color={BAR_COLORS[i % BAR_COLORS.length]}
              />
            ))
          )}
        </View>

        {/* Recent Responses (Grid 2) */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Recent Responses</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Responses')}>
              <Text style={styles.linkText}>View All →</Text>
            </TouchableOpacity>
          </View>
          
          {/* Table Header */}
          <View style={styles.tableHeader}>
            <Text style={styles.thText}>Respondent</Text>
            <Text style={styles.thText}>Submitted</Text>
          </View>
          {/* Table Rows */}
          {recentResponses.length === 0 ? (
            <Text style={[styles.cardSubtitle, { marginTop: 10 }]}>No responses yet.</Text>
          ) : (
            recentResponses.map(r => (
              <TableRow key={r.id} name={r.contributor_name} time={timeAgo(r.submitted_at)} />
            ))
          )}
        </View>

        {/* Recent Activity (Grid 2) */}
        <View style={styles.card}>
          <Text style={[styles.cardTitle, { marginBottom: 20 }]}>Recent Activity</Text>
          {recentSurveys.length === 0 ? (
            <Text style={styles.cardSubtitle}>Create your first survey to see activity here.</Text>
          ) : (
            recentSurveys.map(s => {
              const a = ACTIVITY_FOR_STATUS[s.status] || ACTIVITY_FOR_STATUS.draft;
              const at = s.status === 'closed' ? s.closed_at : s.status === 'active' ? s.published_at : s.updated_at;
              return (
                <ActivityItem key={s.id} icon={a.icon} type={a.type} title={a.title} desc={s.title} time={timeAgo(at)} />
              );
            })
          )}
        </View>
        </>
        )}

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

  // Chart
  chartArea: { 
    height: 150, 
    justifyContent: 'flex-end', 
    paddingTop: 20, 
    overflow: 'hidden' // <-- ADD THIS LINE HERE
  },
  chartBars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 8 },
  chartBarSlot: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  chartBar: { width: 18, minHeight: 2, borderRadius: 4, backgroundColor: colors.rose, opacity: 0.8, marginTop: 4 },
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
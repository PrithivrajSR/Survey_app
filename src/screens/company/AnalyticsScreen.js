import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  Share,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, fonts } from '../../theme';
import { api } from '../../api/client';

const TIMEFRAMES = [
  { label: 'Last 7 Days', value: 7 },
  { label: 'Last 30 Days', value: 30 },
  { label: 'Last 90 Days', value: 90 },
  { label: 'This Year', value: 365 },
];

const SURVEY_COLORS = [
  { color: colors.info, bg: colors.infoBg },
  { color: colors.success, bg: colors.successBg },
  { color: colors.purple, bg: colors.purpleBg },
  { color: colors.warning, bg: colors.warningBg },
  { color: colors.rose, bg: colors.roseSoft },
];

const pct = (value) => (value === null || value === undefined ? '–' : `${Math.round(value)}%`);
const num = (value) => Number(value || 0).toLocaleString('en-IN');

export default function AnalyticsScreen({ navigation }) {
  const [selectedTimeframe, setSelectedTimeframe] = useState(TIMEFRAMES[1]); // Default to 30 days
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (timeframe) => {
    setLoading(true);
    setError('');
    try {
      setData(await api.get(`/company/analytics?days=${timeframe.value}`));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(selectedTimeframe);
    }, [load, selectedTimeframe])
  );

  const series = data?.series || [];
  const maxValue = Math.max(1, ...series.map((p) => p.responses));
  // With many bars, only label every few so the text doesn't overlap.
  const labelEvery = series.length > 7 ? Math.ceil(series.length / 5) : 1;
  const completion = data?.completion_rate;

  // Export Logic
  const handleExport = async () => {
    if (!data) return;
    try {
      const lines = [
        `Analytics Report (${selectedTimeframe.label})`,
        '',
        `Responses Received: ${num(data.responses_received)}`,
        `Approved: ${num(data.approved)}`,
        `Approval Rate: ${pct(data.approval_rate)}`,
        `Completion Rate: ${pct(data.completion_rate)}`,
        '',
        'Top Surveys:',
        ...data.top_surveys.map(
          (s) => `- ${s.title}: ${s.responses} responses${s.target_percent !== null ? `, ${pct(s.target_percent)} of target` : ''}`
        ),
      ];
      await Share.share({ title: 'Analytics Report', message: lines.join('\n') });
    } catch (e) {
      Alert.alert('Error', 'Could not share the report.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.h1}>Analytics & Reports</Text>
            <Text style={styles.subtitle}>Get insights from your surveys.</Text>
          </View>
          <TouchableOpacity style={[styles.btnPrimary, !data && { opacity: 0.6 }]} onPress={handleExport} disabled={!data}>
            <Text style={styles.btnPrimaryText}>📥 Export</Text>
          </TouchableOpacity>
        </View>

        {/* Timeframe Selector (Horizontal Chips) */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {TIMEFRAMES.map(tf => (
            <TouchableOpacity
              key={tf.value}
              style={[styles.chip, selectedTimeframe.value === tf.value && styles.chipActive]}
              onPress={() => setSelectedTimeframe(tf)}
            >
              <Text style={[styles.chipText, selectedTimeframe.value === tf.value && styles.chipTextActive]}>
                {tf.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {loading && !data ? (
          <ActivityIndicator size="large" color={colors.rose} style={{ marginTop: 40 }} />
        ) : error && !data ? (
          <View style={styles.card}>
            <Text style={styles.legendText}>{error}</Text>
            <TouchableOpacity onPress={() => load(selectedTimeframe)} style={{ marginTop: 12 }}>
              <Text style={styles.linkText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : data ? (
          <View style={loading && { opacity: 0.5 }}>
            {/* Summary Stats */}
            <View style={styles.statGrid}>
              <View style={styles.statCard}>
                <Text style={[styles.statIcon, { backgroundColor: colors.successBg, color: colors.success }]}>📥</Text>
                <Text style={styles.statLabel}>Responses</Text>
                <Text style={styles.statValue}>{num(data.responses_received)}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statIcon, { backgroundColor: colors.infoBg, color: colors.info }]}>✅</Text>
                <Text style={styles.statLabel}>Approved</Text>
                <Text style={styles.statValue}>{num(data.approved)}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statIcon, { backgroundColor: colors.warningBg, color: colors.warning }]}>📈</Text>
                <Text style={styles.statLabel}>Approval Rate</Text>
                <Text style={styles.statValue}>{pct(data.approval_rate)}</Text>
              </View>
            </View>

            {/* Response Trend Chart */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Response Trend</Text>
              <View style={styles.chartContainer}>
                <View style={styles.chartYAxis}>
                  <Text style={styles.axisText}>{maxValue}</Text>
                  <Text style={styles.axisText}>{Math.round(maxValue / 2)}</Text>
                  <Text style={styles.axisText}>0</Text>
                </View>
                <View style={styles.chartBars}>
                  {series.map((item, index) => (
                    <View key={item.start} style={styles.barWrapper}>
                      <View style={[styles.bar, { height: `${(item.responses / maxValue) * 85}%` }, item.responses === 0 && { minHeight: 2, opacity: 0.3 }]} />
                      <Text style={styles.barLabel} numberOfLines={1}>
                        {index % labelEvery === 0 ? item.label : ' '}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>

            {/* Survey Performance */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Survey Performance</Text>
              <View style={styles.donutContainer}>
                <View style={styles.donutOuter}>
                  <View style={styles.donutInner}>
                    <Text style={styles.donutText}>{pct(completion)}</Text>
                    <Text style={styles.donutSub}>Completed</Text>
                  </View>
                </View>

                <View style={styles.legendContainer}>
                  <View style={styles.legendItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={[styles.legendDot, { backgroundColor: colors.rose }]} />
                      <Text style={styles.legendText}>Completed</Text>
                    </View>
                    <Text style={styles.legendValue}>{pct(completion)}</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={[styles.legendDot, { backgroundColor: colors.warning }]} />
                      <Text style={styles.legendText}>Not finished</Text>
                    </View>
                    <Text style={styles.legendValue}>{completion === null ? '–' : pct(100 - completion)}</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={[styles.legendDot, { backgroundColor: colors.line }]} />
                      <Text style={styles.legendText}>Started</Text>
                    </View>
                    <Text style={styles.legendValue}>{num(data.started)}</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Top Performing Surveys */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Top Performing Surveys</Text>
                <TouchableOpacity onPress={() => navigation.navigate('MySurveys')}>
                  <Text style={styles.linkText}>View All →</Text>
                </TouchableOpacity>
              </View>

              {data.top_surveys.length === 0 && (
                <Text style={styles.legendText}>No responses in this period yet.</Text>
              )}
              {data.top_surveys.map((survey, index) => {
                const palette = SURVEY_COLORS[index % SURVEY_COLORS.length];
                const rate = survey.target_percent ?? 0;
                return (
                  <View key={survey.id} style={styles.topSurveyRow}>
                    <View style={[styles.surveyIcon, { backgroundColor: palette.bg }]}>
                      <Text style={{ color: palette.color, fontSize: 16 }}>📋</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.surveyName}>{survey.title}</Text>
                      <Text style={styles.surveyResponses}>{survey.responses} responses</Text>
                    </View>
                    <View style={styles.progressContainer}>
                      <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${rate}%`, backgroundColor: palette.color }]} />
                      </View>
                      <Text style={[styles.surveyRate, { color: palette.color }]}>{pct(survey.target_percent)} of target</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

      </ScrollView>
    </SafeAreaView>
  );
}

// --- STYLES ---
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  container: { padding: 20, paddingBottom: 40 },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  h1: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink, marginBottom: 4 },
  subtitle: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  btnPrimary: {
    backgroundColor: colors.rose,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  btnPrimaryText: { fontFamily: fonts.sansBold, color: colors.white, fontSize: 13 },

  // Chips
  chipRow: { gap: 8, marginBottom: 20 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipActive: { backgroundColor: colors.roseSoft, borderColor: colors.rose },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.inkSoft },
  chipTextActive: { fontFamily: fonts.sansBold, color: colors.rose },

  // Stat Grid
  statGrid: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statCard: {
    flex: 1,
    backgroundColor: colors.white,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'flex-start',
  },
  statIcon: { fontSize: 18, width: 34, height: 34, textAlign: 'center', lineHeight: 34, borderRadius: 8, overflow: 'hidden', marginBottom: 8 },
  statLabel: { fontFamily: fonts.sansMedium, fontSize: 11, color: colors.inkSoft, marginBottom: 4 },
  statValue: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '700', color: colors.ink },

  // Cards
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  cardTitle: { fontFamily: fonts.serif, fontSize: 18, color: colors.ink, marginBottom: 16 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  linkText: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.rose },

  // Trend Chart (Simulated)
  chartContainer: { flexDirection: 'row', height: 180, marginTop: 10 },
  chartYAxis: { justifyContent: 'space-between', paddingRight: 10 },
  axisText: { fontFamily: fonts.sans, fontSize: 10, color: colors.inkSoft },
  chartBars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  barWrapper: { flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end' },
  bar: { width: '40%', backgroundColor: colors.rose, borderRadius: 4 },
  barLabel: { fontFamily: fonts.sansMedium, fontSize: 10, color: colors.inkSoft, marginTop: 8 },

  // Donut Chart
  donutContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingVertical: 10 },
  donutOuter: {
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 15,
    borderColor: colors.rose, // Default full color
    borderRightColor: colors.warning, // Simulate partial
    borderBottomColor: colors.line, // Simulate not started
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutInner: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white, width: 100, height: 100, borderRadius: 50 },
  donutText: { fontFamily: fonts.serif, fontSize: 24, fontWeight: '700', color: colors.ink },
  donutSub: { fontFamily: fonts.sans, fontSize: 10, color: colors.inkSoft, marginTop: 2 },

  // Legend
  legendContainer: { flex: 1, paddingLeft: 20 },
  legendItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  legendDot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  legendText: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  legendValue: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.ink },

  // Top Surveys
  topSurveyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  surveyIcon: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  surveyName: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.ink },
  surveyResponses: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  progressContainer: { width: 90, alignItems: 'flex-end' },
  progressTrack: { width: '100%', height: 6, backgroundColor: colors.paper, borderRadius: 3, overflow: 'hidden', marginBottom: 4 },
  progressFill: { height: '100%', borderRadius: 3 },
  surveyRate: { fontFamily: fonts.sansBold, fontSize: 11 },
});
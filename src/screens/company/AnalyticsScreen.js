import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  Share,
} from 'react-native';
import { colors, fonts } from '../../theme';

// --- MOCK DATA & TIMEFRAMES ---
const TIMEFRAMES = [
  { label: 'Last 7 Days', value: '7', views: '820', responses: '312', rate: '74%' },
  { label: 'Last 30 Days', value: '30', views: '3,450', responses: '1,248', rate: '78%' },
  { label: 'Last 90 Days', value: '90', views: '8,900', responses: '3,450', rate: '82%' },
  { label: 'This Year', value: '365', views: '12,400', responses: '5,100', rate: '80%' },
];

const TOP_SURVEYS = [
  { id: '1', name: 'Customer Feedback Survey', responses: 248, rate: 80, color: colors.info, bg: colors.infoBg },
  { id: '2', name: 'Event Registration Survey', responses: 320, rate: 65, color: colors.success, bg: colors.successBg },
  { id: '3', name: 'Product Review Survey', responses: 512, rate: 92, color: colors.purple, bg: colors.purpleBg },
];

export default function AnalyticsScreen({ navigation }) {
  const [selectedTimeframe, setSelectedTimeframe] = useState(TIMEFRAMES[1]); // Default to 30 days
  
  // Hardcoded chart data based on the HTML example
  const [chartData] = useState([
    { label: 'Week 1', value: 80 },
    { label: 'Week 2', value: 40 },
    { label: 'Week 3', value: 60 },
    { label: 'Week 4', value: 20 },
    { label: 'Current', value: 10 },
  ]);

  // Export Logic
  const handleExport = async () => {
    Alert.alert(
      'Generating Report',
      'Preparing your analytics report for export...',
      [{
        text: 'OK',
        onPress: async () => {
          try {
            const message = `Analytics Report (${selectedTimeframe.label})\n\nTotal Views: ${selectedTimeframe.views}\nCompleted Responses: ${selectedTimeframe.responses}\nAvg Completion Rate: ${selectedTimeframe.rate}`;
            await Share.share({ title: 'Analytics Report', message });
          } catch (error) {
            console.log(error);
          }
        }
      }]
    );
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
          <TouchableOpacity style={styles.btnPrimary} onPress={handleExport}>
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

        {/* Summary Stats */}
        <View style={styles.statGrid}>
          <View style={styles.statCard}>
            <Text style={[styles.statIcon, { backgroundColor: colors.successBg, color: colors.success }]}>📥</Text>
            <Text style={styles.statLabel}>Total Views</Text>
            <Text style={styles.statValue}>{selectedTimeframe.views}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statIcon, { backgroundColor: colors.infoBg, color: colors.info }]}>✅</Text>
            <Text style={styles.statLabel}>Completed</Text>
            <Text style={styles.statValue}>{selectedTimeframe.responses}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statIcon, { backgroundColor: colors.warningBg, color: colors.warning }]}>📈</Text>
            <Text style={styles.statLabel}>Avg. Rate</Text>
            <Text style={styles.statValue}>{selectedTimeframe.rate}</Text>
          </View>
        </View>

        {/* Response Trend Chart (Simulated Line Chart) */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Response Trend</Text>
          <View style={styles.chartContainer}>
            {/* Y-axis labels (optional) */}
            <View style={styles.chartYAxis}>
              <Text style={styles.axisText}>100</Text>
              <Text style={styles.axisText}>50</Text>
              <Text style={styles.axisText}>0</Text>
            </View>
            
            {/* Bars representing the line points */}
            <View style={styles.chartBars}>
              {chartData.map((item, index) => (
                <View key={index} style={styles.barWrapper}>
                  <View style={[styles.bar, { height: `${100 - item.value}%` }]} />
                  <Text style={styles.barLabel}>{item.label}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Survey Performance (Donut Chart Simulation) */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Survey Performance</Text>
          <View style={styles.donutContainer}>
            {/* Custom Donut Chart using border tricks */}
            <View style={styles.donutOuter}>
              <View style={styles.donutInner}>
                <Text style={styles.donutText}>78%</Text>
                <Text style={styles.donutSub}>Completed</Text>
              </View>
            </View>

            {/* Legend */}
            <View style={styles.legendContainer}>
              <View style={styles.legendItem}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={[styles.legendDot, { backgroundColor: colors.rose }]} />
                  <Text style={styles.legendText}>Completed</Text>
                </View>
                <Text style={styles.legendValue}>78%</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={[styles.legendDot, { backgroundColor: colors.warning }]} />
                  <Text style={styles.legendText}>Partial</Text>
                </View>
                <Text style={styles.legendValue}>12%</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={[styles.legendDot, { backgroundColor: colors.line }]} />
                  <Text style={styles.legendText}>Not Started</Text>
                </View>
                <Text style={styles.legendValue}>10%</Text>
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

          {TOP_SURVEYS.map(survey => (
            <View key={survey.id} style={styles.topSurveyRow}>
              <View style={[styles.surveyIcon, { backgroundColor: survey.bg }]}>
                <Text style={{ color: survey.color, fontSize: 16 }}>📋</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.surveyName}>{survey.name}</Text>
                <Text style={styles.surveyResponses}>{survey.responses} responses</Text>
              </View>
              <View style={styles.progressContainer}>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${survey.rate}%`, backgroundColor: survey.color }]} />
                </View>
                <Text style={[styles.surveyRate, { color: survey.color }]}>{survey.rate}%</Text>
              </View>
            </View>
          ))}
        </View>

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
  bar: { width: '40%', backgroundColor: colors.rose, borderRadius: 4, minHeight: 10 },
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
  progressContainer: { width: 80, alignItems: 'flex-end' },
  progressTrack: { width: '100%', height: 6, backgroundColor: colors.paper, borderRadius: 3, overflow: 'hidden', marginBottom: 4 },
  progressFill: { height: '100%', borderRadius: 3 },
  surveyRate: { fontFamily: fonts.sansBold, fontSize: 11 },
});
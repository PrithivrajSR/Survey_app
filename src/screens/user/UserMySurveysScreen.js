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
const ONGOING_SURVEYS = [
  {
    id: '1',
    name: 'Customer Feedback Survey',
    startDate: '12 Nov 2026',
    progress: 60,
    completedQuestions: '3 / 5',
    icon: '📝',
  },
  {
    id: '2',
    name: 'Shopping Preferences 2026',
    startDate: '15 Nov 2026',
    progress: 25,
    completedQuestions: '2 / 8',
    icon: '🛍️',
  },
];

const COMPLETED_SURVEYS = [
  {
    id: '3',
    name: 'Food Habits Survey',
    startDate: '01 Nov 2026',
    progress: 100,
    completedQuestions: '10 / 10',
    icon: '🍔',
  },
  {
    id: '4',
    name: 'Tech Usage Trends',
    startDate: '28 Oct 2026',
    progress: 100,
    completedQuestions: '6 / 6',
    icon: '💻',
  },
];

const PENDING_SURVEYS = [
  {
    id: '5',
    name: 'Healthcare Accessibility',
    startDate: '18 Nov 2026',
    progress: 0,
    completedQuestions: '0 / 12',
    icon: '🏥',
  },
];

const TABS = ['Ongoing', 'Completed', 'Pending'];

export default function UserMySurveysScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState('Ongoing');

  // Get data based on active tab
  const getSurveyData = () => {
    switch (activeTab) {
      case 'Ongoing':
        return ONGOING_SURVEYS;
      case 'Completed':
        return COMPLETED_SURVEYS;
      case 'Pending':
        return PENDING_SURVEYS;
      default:
        return [];
    }
  };

  const currentSurveys = getSurveyData();

  return (
    <SafeAreaView style={styles.safe}>
      {/* --- HORIZONTAL SIDEBAR --- */}
      <UserTopSidebar navigation={navigation} activeRoute="UserMySurveys" />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        <View style={styles.header}>
          <Text style={styles.title}>My Surveys</Text>
          <Text style={styles.subtitle}>Track your survey progress and history.</Text>
        </View>

        {/* --- TABS --- */}
        <View style={styles.tabContainer}>
          {TABS.map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tabBtn, activeTab === tab && styles.tabBtnActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* --- SURVEY LIST --- */}
        {currentSurveys.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 40, marginBottom: 12 }}>📭</Text>
            <Text style={styles.emptyTitle}>No {activeTab} Surveys</Text>
            <Text style={styles.emptyDesc}>You don't have any surveys in this category yet.</Text>
          </View>
        ) : (
          currentSurveys.map((survey) => (
            <View key={survey.id} style={styles.card}>
              
              {/* Card Header */}
              <View style={styles.cardTop}>
                <View style={styles.iconBox}>
                  <Text style={{ fontSize: 24 }}>{survey.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.surveyName}>{survey.name}</Text>
                  <Text style={styles.surveyDate}>Started: {survey.startDate}</Text>
                </View>
              </View>

              {/* Progress Area */}
              <View style={styles.progressSection}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>Progress</Text>
                  <Text style={styles.progressPercent}>{survey.progress}%</Text>
                </View>
                <View style={styles.progressBarBg}>
                  <View style={[styles.progressBarFill, { width: `${survey.progress}%` }]} />
                </View>
                <Text style={styles.questionsText}>
                  Questions completed: <Text style={{ fontWeight: '700', color: '#3A2430' }}>{survey.completedQuestions}</Text>
                </Text>
              </View>

              {/* Action Buttons */}
              <View style={styles.actionRow}>
                <TouchableOpacity 
                  style={styles.viewDetailsBtn}
                  onPress={() => navigation.navigate('SurveyParticipation', { 
                    surveyId: survey.id, 
                    surveyName: survey.name, 
                    status: 'Completed', 
                    progress: 100
                  })}
                >
                  <Text style={styles.viewDetailsText}>View Details</Text>
                </TouchableOpacity>
                
                {activeTab !== 'Completed' && (
                  <TouchableOpacity 
                    style={styles.continueBtn}
                    onPress={() => navigation.navigate('SurveyParticipation', { 
                      surveyId: survey.id, 
                      surveyName: survey.name, 
                      status: activeTab, 
                      progress: survey.progress 
                    })}
                  >
                    <Text style={styles.continueText}>
                      {activeTab === 'Pending' ? 'Start Survey →' : 'Continue →'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

            </View>
          ))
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

  // Tabs
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 4,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#FCE4EF',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabBtnActive: {
    backgroundColor: '#A9235C',
  },
  tabText: {
    fontFamily: fonts.sansBold,
    fontSize: 13,
    color: '#7A5F6B',
  },
  tabTextActive: {
    color: '#FFF',
  },

  // Card
  card: {
    backgroundColor: '#FFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FCE4EF',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 20,
  },
  iconBox: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: '#FFF3F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  surveyName: {
    fontFamily: fonts.sansBold,
    fontSize: 16,
    color: '#3A2430',
    marginBottom: 4,
  },
  surveyDate: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: '#7A5F6B',
  },

  // Progress
  progressSection: {
    marginBottom: 20,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressLabel: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: '#7A5F6B',
  },
  progressPercent: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    color: '#A9235C',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#FFF3F9',
    borderRadius: 4,
    marginBottom: 8,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#A9235C',
    borderRadius: 4,
  },
  questionsText: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: '#7A5F6B',
  },

  // Actions
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#FCE4EF',
    paddingTop: 16,
  },
  viewDetailsBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#FCE4EF',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  viewDetailsText: {
    fontFamily: fonts.sansBold,
    fontSize: 13,
    color: '#7A5F6B',
  },
  continueBtn: {
    flex: 2,
    backgroundColor: '#A9235C',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  continueText: {
    fontFamily: fonts.sansBold,
    fontSize: 13,
    color: '#FFF',
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: '#3A2430',
    fontWeight: '700',
    marginBottom: 4,
  },
  emptyDesc: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: '#7A5F6B',
    textAlign: 'center',
  },
});
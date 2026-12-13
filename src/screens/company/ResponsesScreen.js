import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  Modal,
  Share,
} from 'react-native';
import { colors, fonts } from '../../theme';

// --- MOCK DATA ---
const INITIAL_RESPONSES = [
  {
    id: '1',
    name: 'User123',
    survey: 'Customer Feedback Survey',
    date: '20 Nov 2026, 3:45 PM',
    status: 'completed',
    answers: [
      { q: '1. How satisfied are you with our product?', a: 'Very Satisfied' },
      { q: '2. What is your favorite flavor?', a: 'Dark Chocolate' },
      { q: '3. How often do you purchase our products?', a: 'Once a week' },
    ],
  },
  {
    id: '2',
    name: 'User456',
    survey: 'Customer Feedback Survey',
    date: '20 Nov 2026, 3:40 PM',
    status: 'completed',
    answers: [
      { q: '1. How satisfied are you with our product?', a: 'Satisfied' },
      { q: '2. What is your favorite flavor?', a: 'Vanilla' },
      { q: '3. How often do you purchase our products?', a: 'Once a month' },
    ],
  },
  {
    id: '3',
    name: 'User789',
    survey: 'Event Registration Survey',
    date: '20 Nov 2026, 3:35 PM',
    status: 'completed',
    answers: [
      { q: '1. Will you attend the upcoming event?', a: 'Yes, definitely.' },
      { q: '2. How many guests will you bring?', a: '2' },
    ],
  },
  {
    id: '4',
    name: 'User999',
    survey: 'Event Registration Survey',
    date: '20 Nov 2026, 3:30 PM',
    status: 'flagged',
    answers: [
      { q: '1. Will you attend the upcoming event?', a: 'Maybe' },
      { q: '2. How many guests will you bring?', a: '0' },
    ],
  },
];

const SURVEY_OPTIONS = ['All Surveys', 'Customer Feedback Survey', 'Event Registration Survey'];

export default function ResponsesScreen({ navigation }) {
  const [responses] = useState(INITIAL_RESPONSES);
  const [search, setSearch] = useState('');
  const [surveyFilter, setSurveyFilter] = useState('All Surveys');
  const [selectedResponse, setSelectedResponse] = useState(null);

  // --- FILTER LOGIC ---
  const filteredResponses = useMemo(() => {
    return responses.filter(r => {
      const matchesSearch = r.name.toLowerCase().includes(search.trim().toLowerCase());
      const matchesSurvey = surveyFilter === 'All Surveys' || r.survey === surveyFilter;
      return matchesSearch && matchesSurvey;
    });
  }, [responses, search, surveyFilter]);

  // --- EXPORT LOGIC ---
  const exportData = async () => {
    try {
      const header = 'Respondent,Survey,Date,Status\n';
      const rows = filteredResponses
        .map(r => `${r.name},"${r.survey}","${r.date}",${r.status}`)
        .join('\n');
      
      await Share.share({
        title: 'Survey Responses',
        message: `Survey Responses Export:\n\n${header}${rows}`,
      });
    } catch (error) {
      Alert.alert('Export Error', 'Could not generate the export.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        
        {/* Header Row */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.h1}>Survey Responses</Text>
            <Text style={styles.subtitle}>View and manage participant responses.</Text>
          </View>
          <TouchableOpacity style={styles.btnOutline} onPress={exportData}>
            <Text style={styles.btnOutlineText}>📥 Export CSV</Text>
          </TouchableOpacity>
        </View>

        {/* Summary Cards - FIXED LAYOUT */}
        <View style={styles.statGrid}>
          <View style={styles.statCard}>
            <Text style={[styles.statIcon, { backgroundColor: colors.successBg }]}>👥</Text>
            <View style={styles.statTextContainer}>
              <Text style={styles.statLabel} numberOfLines={1}>TOTAL</Text>
              <Text style={styles.statValue}>850</Text>
            </View>
          </View>
          
          <View style={styles.statCard}>
            <Text style={[styles.statIcon, { backgroundColor: colors.infoBg }]}>📅</Text>
            <View style={styles.statTextContainer}>
              <Text style={styles.statLabel} numberOfLines={1}>THIS MONTH</Text>
              <Text style={styles.statValue}>624</Text>
            </View>
          </View>
          
          <View style={styles.statCard}>
            <Text style={[styles.statIcon, { backgroundColor: colors.purpleBg }]}>📈</Text>
            <View style={styles.statTextContainer}>
              <Text style={styles.statLabel} numberOfLines={1}>COMPLETION</Text>
              <Text style={styles.statValue}>78%</Text>
            </View>
          </View>
        </View>

        {/* Filters */}
        <View style={styles.filterBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {SURVEY_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt}
                style={[styles.filterChip, surveyFilter === opt && styles.filterChipActive]}
                onPress={() => setSurveyFilter(opt)}
              >
                <Text style={[styles.filterChipText, surveyFilter === opt && styles.filterChipTextActive]}>
                  {opt}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TextInput
            style={styles.search}
            value={search}
            onChangeText={setSearch}
            placeholder="Search respondent..."
            placeholderTextColor={colors.inkSoft}
          />
        </View>

        {/* Responses List */}
        {filteredResponses.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 40, marginBottom: 10 }}>📄</Text>
            <Text style={styles.emptyText}>No responses match your filters.</Text>
          </View>
        ) : (
          filteredResponses.map(response => (
            <View key={response.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{response.name.charAt(0)}</Text>
                </View>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{response.name}</Text>
                  <Text style={styles.cardMeta} numberOfLines={1}>{response.survey}</Text>
                </View>
                <View style={[
                  styles.badge, 
                  { backgroundColor: response.status === 'completed' ? colors.successBg : colors.warningBg }
                ]}>
                  <Text style={[
                    styles.badgeText, 
                    { color: response.status === 'completed' ? colors.success : colors.warning }
                  ]}>
                    {response.status === 'completed' ? 'Completed' : 'Flagged'}
                  </Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <Text style={styles.dateText}>📅 {response.date}</Text>
                <TouchableOpacity 
                  style={styles.btnOutline} 
                  onPress={() => setSelectedResponse(response)}
                >
                  <Text style={styles.btnOutlineText}>View Answers</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Modal for Viewing Answers */}
      <Modal
        visible={!!selectedResponse}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSelectedResponse(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Response from {selectedResponse?.name}
              </Text>
              <TouchableOpacity onPress={() => setSelectedResponse(null)}>
                <Text style={{ fontSize: 24, color: colors.inkSoft }}>×</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false}>
              {selectedResponse?.answers.map((ans, index) => (
                <View key={index} style={styles.answerItem}>
                  <Text style={styles.answerQ}>{ans.q}</Text>
                  <View style={styles.answerABox}>
                    <Text style={styles.answerA}>{ans.a}</Text>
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

// --- STYLES ---
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  container: { padding: 20, paddingBottom: 40 },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  h1: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink, marginBottom: 4 },
  subtitle: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },

  // Buttons
  btnOutline: {
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: colors.white,
  },
  btnOutlineText: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    color: colors.ink,
  },

  // --- FIXED STAT CARDS ---
  statGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    flexDirection: 'row', // Icon and text side-by-side, but text stacks vertically
    alignItems: 'center',
    backgroundColor: colors.white,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 8,
  },
  statIcon: {
    fontSize: 18,
    width: 32,
    height: 32,
    textAlign: 'center',
    lineHeight: 32, // Centers the emoji vertically
    borderRadius: 8,
    overflow: 'hidden',
  },
  statTextContainer: {
    flex: 1, // Ensures the text container takes up the remaining space
    justifyContent: 'center',
  },
  statLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 9, // Slightly smaller to fit "COMPLETION"
    color: colors.inkSoft,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: {
    fontFamily: fonts.serif,
    fontSize: 16,
    fontWeight: '700',
    color: colors.rose,
    marginTop: 2,
  },

  // Filters
  filterBar: {
    marginBottom: 16,
    gap: 12,
  },
  filterRow: {
    gap: 8,
  },
  filterChip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  filterChipActive: {
    backgroundColor: colors.roseSoft,
    borderColor: colors.rose,
  },
  filterChipText: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    color: colors.inkSoft,
  },
  filterChipTextActive: {
    fontFamily: fonts.sansBold,
    color: colors.rose,
  },
  search: {
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 8,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.ink,
  },

  // Response Cards
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.roseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fonts.sansBold,
    fontSize: 16,
    color: colors.rose,
  },
  cardTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 15,
    color: colors.ink,
  },
  cardMeta: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.inkSoft,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontFamily: fonts.sansBold,
    fontSize: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 12,
  },
  dateText: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.inkSoft,
  },

  // Empty State
  emptyState: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderStyle: 'dashed',
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.inkSoft,
    textAlign: 'center',
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 24,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingBottom: 16,
    marginBottom: 16,
  },
  modalTitle: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: colors.ink,
    flex: 1,
  },
  answerItem: {
    marginBottom: 16,
  },
  answerQ: {
    fontFamily: fonts.sansBold,
    fontSize: 13,
    color: colors.ink,
    marginBottom: 6,
  },
  answerABox: {
    backgroundColor: colors.paper,
    padding: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.line,
  },
  answerA: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.inkSoft,
  },
});
import React, { useState, useMemo, useCallback } from 'react';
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
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, fonts } from '../../theme';
import { api, formatDateTime, formatMoney } from '../../api/client';

const ALL = 'all';
const REVIEWABLE = ['submitted', 'under_review', 'flagged'];

const STATUS_STYLE = {
  submitted: { label: 'Submitted', bg: colors.infoBg, fg: colors.info },
  under_review: { label: 'Under Review', bg: colors.purpleBg, fg: colors.purple },
  approved: { label: 'Approved', bg: colors.successBg, fg: colors.success },
  rejected: { label: 'Rejected', bg: '#FEE2E2', fg: '#DC2626' },
  flagged: { label: 'Flagged', bg: colors.warningBg, fg: colors.warning },
};
const statusStyle = status => STATUS_STYLE[status] || { label: status, bg: colors.roseSoft, fg: colors.rose };

export default function ResponsesScreen({ navigation, route }) {
  const routeSurveyId = route?.params?.surveyId;
  const [responses, setResponses] = useState([]);
  const [surveys, setSurveys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [surveyFilter, setSurveyFilter] = useState(routeSurveyId ? Number(routeSurveyId) : ALL);
  const [selectedResponse, setSelectedResponse] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [acting, setActing] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Another screen can open this one with { surveyId } to show that survey's responses.
  useFocusEffect(
    useCallback(() => {
      if (routeSurveyId) setSurveyFilter(Number(routeSurveyId));
    }, [routeSurveyId])
  );

  const load = useCallback(async () => {
    setError('');
    try {
      const [list, surveyList] = await Promise.all([
        api.get('/company/responses'),
        api.get('/company/surveys').catch(() => []),
      ]);
      setResponses(list);
      setSurveys(surveyList.filter(s => s.status !== 'draft'));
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

  // Filter chips: published surveys, plus any survey that has responses.
  const surveyOptions = useMemo(() => {
    const map = new Map();
    surveys.forEach(s => map.set(s.id, s.title));
    responses.forEach(r => {
      if (!map.has(r.survey_id)) map.set(r.survey_id, r.survey_title);
    });
    if (surveyFilter !== ALL && !map.has(surveyFilter)) map.set(surveyFilter, `Survey #${surveyFilter}`);
    return [{ id: ALL, title: 'All Surveys' }, ...Array.from(map, ([id, title]) => ({ id, title }))];
  }, [surveys, responses, surveyFilter]);

  // --- FILTER LOGIC ---
  const filteredResponses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return responses.filter(r => {
      const matchesSearch =
        !q || r.contributor_name.toLowerCase().includes(q) || r.survey_title.toLowerCase().includes(q);
      const matchesSurvey = surveyFilter === ALL || r.survey_id === surveyFilter;
      return matchesSearch && matchesSurvey;
    });
  }, [responses, search, surveyFilter]);

  const stats = useMemo(() => {
    const scoped = responses.filter(r => surveyFilter === ALL || r.survey_id === surveyFilter);
    const now = new Date();
    const thisMonth = scoped.filter(r => {
      const d = new Date(r.submitted_at);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
    const reviewed = scoped.filter(r => r.status === 'approved' || r.status === 'rejected');
    const approved = reviewed.filter(r => r.status === 'approved').length;
    const rate = reviewed.length ? Math.round((approved / reviewed.length) * 100) : 0;
    return { total: scoped.length, thisMonth, rate };
  }, [responses, surveyFilter]);

  // --- DETAIL + REVIEW ---
  const openResponse = async response => {
    setSelectedResponse({ ...response, answers: null });
    setFeedback(response.review_feedback || '');
    setDetailLoading(true);
    try {
      const detail = await api.get(`/company/responses/${response.id}`);
      setSelectedResponse(detail);
    } catch (e) {
      Alert.alert('Error', e.message);
      setSelectedResponse(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const review = async action => {
    if (!selectedResponse) return;
    const text = feedback.trim();
    if (action === 'reject' && !text) {
      Alert.alert('Reason Needed', 'Please write a reason before rejecting this response.');
      return;
    }
    setActing(true);
    try {
      const body = text ? { feedback: text } : undefined;
      const updated = await api.post(`/company/responses/${selectedResponse.id}/${action}`, body);
      setSelectedResponse(updated);
      setResponses(prev => prev.map(r => (r.id === updated.id ? { ...r, ...updated } : r)));
      const done = { approve: 'approved and the reward paid', reject: 'rejected', flag: 'flagged' }[action];
      Alert.alert('Done', `Response ${done}.`);
      if (action === 'approve') load(); // the survey may have closed at its target
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setActing(false);
    }
  };

  // --- EXPORT LOGIC ---
  const exportData = async () => {
    setExporting(true);
    try {
      const query = surveyFilter === ALL ? '' : `?survey_id=${surveyFilter}`;
      const csv = await api.text(`/company/responses/export.csv${query}`);
      await Share.share({
        title: 'Survey Responses',
        message: csv,
      });
    } catch (error) {
      Alert.alert('Export Error', error.message || 'Could not generate the export.');
    } finally {
      setExporting(false);
    }
  };

  const canReview = selectedResponse && REVIEWABLE.includes(selectedResponse.status);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        
        {/* Header Row */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.h1}>Survey Responses</Text>
            <Text style={styles.subtitle}>View and manage participant responses.</Text>
          </View>
          <TouchableOpacity style={styles.btnOutline} onPress={exportData} disabled={exporting}>
            {exporting ? (
              <ActivityIndicator size="small" color={colors.rose} />
            ) : (
              <Text style={styles.btnOutlineText}>📥 Export CSV</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Summary Cards - FIXED LAYOUT */}
        <View style={styles.statGrid}>
          <View style={styles.statCard}>
            <Text style={[styles.statIcon, { backgroundColor: colors.successBg }]}>👥</Text>
            <View style={styles.statTextContainer}>
              <Text style={styles.statLabel} numberOfLines={1}>TOTAL</Text>
              <Text style={styles.statValue}>{stats.total}</Text>
            </View>
          </View>
          
          <View style={styles.statCard}>
            <Text style={[styles.statIcon, { backgroundColor: colors.infoBg }]}>📅</Text>
            <View style={styles.statTextContainer}>
              <Text style={styles.statLabel} numberOfLines={1}>THIS MONTH</Text>
              <Text style={styles.statValue}>{stats.thisMonth}</Text>
            </View>
          </View>
          
          <View style={styles.statCard}>
            <Text style={[styles.statIcon, { backgroundColor: colors.purpleBg }]}>📈</Text>
            <View style={styles.statTextContainer}>
              <Text style={styles.statLabel} numberOfLines={1}>APPROVED</Text>
              <Text style={styles.statValue}>{stats.rate}%</Text>
            </View>
          </View>
        </View>

        {/* Filters */}
        <View style={styles.filterBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {surveyOptions.map(opt => (
              <TouchableOpacity
                key={String(opt.id)}
                style={[styles.filterChip, surveyFilter === opt.id && styles.filterChipActive]}
                onPress={() => setSurveyFilter(opt.id)}
              >
                <Text style={[styles.filterChipText, surveyFilter === opt.id && styles.filterChipTextActive]}>
                  {opt.title}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TextInput
            style={styles.search}
            value={search}
            onChangeText={setSearch}
            placeholder="Search respondent or survey..."
            placeholderTextColor={colors.inkSoft}
          />
        </View>

        {/* Responses List */}
        {loading ? (
          <ActivityIndicator size="large" color={colors.rose} style={{ marginTop: 30 }} />
        ) : error ? (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 40, marginBottom: 10 }}>⚠️</Text>
            <Text style={styles.emptyText}>{error}</Text>
            <TouchableOpacity style={[styles.btnOutline, { marginTop: 12 }]} onPress={load}>
              <Text style={styles.btnOutlineText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : filteredResponses.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 40, marginBottom: 10 }}>📄</Text>
            <Text style={styles.emptyText}>
              {responses.length === 0 ? 'No responses yet.' : 'No responses match your filters.'}
            </Text>
          </View>
        ) : (
          filteredResponses.map(response => {
            const badge = statusStyle(response.status);
            return (
              <View key={response.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{(response.contributor_name || '?').charAt(0)}</Text>
                  </View>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.cardTitle} numberOfLines={1}>{response.contributor_name}</Text>
                    <Text style={styles.cardMeta} numberOfLines={1}>{response.survey_title}</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.badgeText, { color: badge.fg }]}>{badge.label}</Text>
                  </View>
                </View>

                <View style={styles.cardFooter}>
                  <Text style={styles.dateText}>📅 {formatDateTime(response.submitted_at)}</Text>
                  <TouchableOpacity 
                    style={styles.btnOutline} 
                    onPress={() => openResponse(response)}
                  >
                    <Text style={styles.btnOutlineText}>View Answers</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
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
                Response from {selectedResponse?.contributor_name}
              </Text>
              <TouchableOpacity onPress={() => setSelectedResponse(null)}>
                <Text style={{ fontSize: 24, color: colors.inkSoft }}>×</Text>
              </TouchableOpacity>
            </View>

            {selectedResponse && (
              <View style={styles.modalMetaRow}>
                <View style={[styles.badge, { backgroundColor: statusStyle(selectedResponse.status).bg }]}>
                  <Text style={[styles.badgeText, { color: statusStyle(selectedResponse.status).fg }]}>
                    {statusStyle(selectedResponse.status).label}
                  </Text>
                </View>
                <Text style={styles.dateText}>Reward {formatMoney(selectedResponse.reward_amount)}</Text>
              </View>
            )}
            
            <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
              {detailLoading || !selectedResponse?.answers ? (
                <ActivityIndicator color={colors.rose} style={{ marginVertical: 20 }} />
              ) : (
                selectedResponse.answers.map((ans, index) => (
                  <View key={ans.question_id} style={styles.answerItem}>
                    <Text style={styles.answerQ}>{index + 1}. {ans.question}</Text>
                    <View style={styles.answerABox}>
                      <Text style={styles.answerA}>{ans.answer || '(no answer)'}</Text>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>

            {canReview ? (
              <View style={styles.reviewBox}>
                <TextInput
                  style={styles.search}
                  value={feedback}
                  onChangeText={setFeedback}
                  placeholder="Feedback (required to reject)"
                  placeholderTextColor={colors.inkSoft}
                  multiline
                />
                <View style={styles.reviewRow}>
                  <TouchableOpacity
                    style={[styles.reviewBtn, { backgroundColor: colors.success }]}
                    onPress={() => review('approve')}
                    disabled={acting}
                  >
                    <Text style={styles.reviewBtnText}>Approve</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.reviewBtn, { backgroundColor: '#DC2626' }]}
                    onPress={() => review('reject')}
                    disabled={acting}
                  >
                    <Text style={styles.reviewBtnText}>Reject</Text>
                  </TouchableOpacity>
                  {selectedResponse.status !== 'flagged' && (
                    <TouchableOpacity
                      style={[styles.reviewBtn, { backgroundColor: colors.warning }]}
                      onPress={() => review('flag')}
                      disabled={acting}
                    >
                      <Text style={styles.reviewBtnText}>Flag</Text>
                    </TouchableOpacity>
                  )}
                </View>
                {acting && <ActivityIndicator color={colors.rose} style={{ marginTop: 8 }} />}
              </View>
            ) : (
              selectedResponse?.review_feedback ? (
                <Text style={[styles.dateText, { marginTop: 12 }]}>
                  Feedback: {selectedResponse.review_feedback}
                </Text>
              ) : null
            )}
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
  modalMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  reviewBox: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 12,
    marginTop: 8,
    gap: 10,
  },
  reviewRow: {
    flexDirection: 'row',
    gap: 8,
  },
  reviewBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  reviewBtnText: {
    fontFamily: fonts.sansBold,
    fontSize: 13,
    color: colors.white,
  },
});
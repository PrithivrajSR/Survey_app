import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, fonts } from '../../theme';
import { api, formatDate } from '../../api/client';

const ICON_STYLES = {
  active: [
    { iconBg: colors.infoBg, iconColor: colors.info },
    { iconBg: colors.warningBg, iconColor: colors.warning },
  ],
  closed: [{ iconBg: colors.purpleBg, iconColor: colors.purple }],
  draft: [{ iconBg: colors.paper, iconColor: colors.inkSoft }],
};

const toCard = (survey, index) => {
  const icons = ICON_STYLES[survey.status] || ICON_STYLES.draft;
  return {
    id: survey.id,
    name: survey.title,
    category: survey.category_name || 'Uncategorised',
    status: survey.status,
    responses: survey.response_count,
    total: survey.target_responses ?? '-',
    date: formatDate(survey.published_at || survey.updated_at),
    ...icons[index % icons.length],
  };
};

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'closed', label: 'Closed' },
  { key: 'draft', label: 'Draft' },
];

const STATUS_STYLES = {
  active: { bg: colors.successBg, text: colors.success, label: 'Active' },
  closed: { bg: colors.line, text: colors.inkSoft, label: 'Closed' },
  draft: { bg: colors.warningBg, text: colors.warning, label: 'Draft' },
};

export default function MySurveysScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [surveys, setSurveys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // --- LOAD (all statuses; tabs and search filter on the phone) ---
  const loadSurveys = useCallback(async () => {
    try {
      const data = await api.get('/company/surveys');
      setSurveys(data.map(toCard));
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load your surveys.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSurveys();
    }, [loadSurveys])
  );

  // --- FILTER LOGIC ---
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return surveys.filter(s => {
      const matchesTab = activeTab === 'all' || s.status === activeTab;
      const matchesSearch = s.name.toLowerCase().includes(term);
      return matchesTab && matchesSearch;
    });
  }, [surveys, activeTab, search]);

  // --- COUNTS PER TAB ---
  const tabCounts = useMemo(() => {
    return TABS.reduce((acc, t) => {
      acc[t.key] =
        t.key === 'all'
          ? surveys.length
          : surveys.filter(s => s.status === t.key).length;
      return acc;
    }, {});
  }, [surveys]);

  const handleEdit = (survey) =>
    navigation.navigate('CreateSurvey', { surveyId: survey.id });

  const handleDuplicate = async (survey) => {
    try {
      const copy = await api.post(`/company/surveys/${survey.id}/duplicate`);
      loadSurveys();
      Alert.alert('Duplicated', `"${copy.title}" was saved as a draft.`, [
        { text: 'Later' },
        { text: 'Edit Now', onPress: () => navigation.navigate('CreateSurvey', { surveyId: copy.id }) },
      ]);
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not duplicate the survey.');
    }
  };

  const handleDelete = (survey) =>
    Alert.alert('Delete', `Delete "${survey.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/company/surveys/${survey.id}`);
            setSurveys(prev => prev.filter(s => s.id !== survey.id));
          } catch (err) {
            Alert.alert('Cannot Delete', err.message || 'Could not delete the survey.');
          }
        },
      },
    ]);

  const handleClose = (survey) =>
    Alert.alert('Close Survey', `Stop collecting responses for "${survey.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Close Survey',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.post(`/company/surveys/${survey.id}/close`);
            loadSurveys();
          } catch (err) {
            Alert.alert('Error', err.message || 'Could not close the survey.');
          }
        },
      },
    ]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.h1}>My Surveys</Text>
            <Text style={styles.subtitle}>Manage all your created surveys</Text>
          </View>
          <TouchableOpacity
            style={styles.btnPrimary}
            onPress={() => navigation.navigate('CreateSurvey', { surveyId: null })}
          >
            <Text style={styles.btnPrimaryText}>+ Create</Text>
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          {TABS.map(t => {
            const active = activeTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.tab, active && styles.tabActive]}
                onPress={() => setActiveTab(t.key)}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {t.label}{' '}
                  <Text style={[styles.tabCount, active && { color: colors.rose }]}>
                    {tabCounts[t.key]}
                  </Text>
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Search */}
        <TextInput
          style={styles.search}
          value={search}
          onChangeText={setSearch}
          placeholder="Search surveys by name..."
          placeholderTextColor={colors.inkSoft}
        />

        {/* Survey List */}
        {loading ? (
          <ActivityIndicator size="large" color={colors.rose} style={{ marginTop: 30 }} />
        ) : error ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>{error}</Text>
            <TouchableOpacity style={[styles.btnOutline, { marginTop: 12 }]} onPress={() => { setLoading(true); loadSurveys(); }}>
              <Text style={styles.btnOutlineText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 40, marginBottom: 10 }}>📄</Text>
            <Text style={styles.emptyText}>
              No surveys found matching your criteria.
            </Text>
          </View>
        ) : (
          filtered.map(survey => {
            const statusStyle = STATUS_STYLES[survey.status];
            return (
              <View key={survey.id} style={styles.card}>
                {/* Top Row: Icon + Name + Status */}
                <View style={styles.cardTop}>
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: survey.iconBg },
                    ]}
                  >
                    <Text style={{ color: survey.iconColor, fontSize: 16 }}>📋</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{survey.name}</Text>
                    <Text style={styles.cardSubtitle}>{survey.category}</Text>
                  </View>
                  <View
                    style={[styles.badge, { backgroundColor: statusStyle.bg }]}
                  >
                    <Text style={[styles.badgeText, { color: statusStyle.text }]}>
                      {statusStyle.label}
                    </Text>
                  </View>
                </View>

                {/* Middle Row: Responses + Date */}
                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>
                    <Text style={{ fontWeight: '700', color: colors.ink }}>
                      {survey.responses}
                    </Text>
                    {' / '}
                    {survey.total} responses
                  </Text>
                  <Text style={styles.metaText}>📅 {survey.date}</Text>
                </View>

                {/* Divider */}
                <View style={styles.divider} />

                {/* Bottom Row: Actions */}
                <View style={styles.actionsRow}>
                  {survey.status === 'draft' ? (
                    <TouchableOpacity
                      style={styles.btnOutline}
                      onPress={() => handleEdit(survey)}
                    >
                      <Text style={styles.btnOutlineText}>Continue</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={styles.btnOutline}
                      onPress={() => navigation.navigate('Responses', { surveyId: survey.id })}
                    >
                      <Text style={styles.btnOutlineText}>View Responses</Text>
                    </TouchableOpacity>
                  )}

                  <View style={{ flex: 1 }} />

                  {survey.status === 'active' && (
                    <TouchableOpacity
                      style={styles.iconBtn}
                      onPress={() => handleClose(survey)}
                    >
                      <Text style={styles.iconBtnText}>⏹️</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.iconBtn, { marginLeft: 8 }]}
                    onPress={() => handleDuplicate(survey)}
                  >
                    <Text style={styles.iconBtnText}>📑</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.iconBtn, { marginLeft: 8 }]}
                    onPress={() => handleDelete(survey)}
                  >
                    <Text style={styles.iconBtnText}>🗑️</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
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
    marginBottom: 20,
  },
  h1: {
    fontFamily: fonts.serif,
    fontSize: 26,
    color: colors.ink,
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.inkSoft,
  },

  btnPrimary: {
    backgroundColor: colors.rose,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  btnPrimaryText: {
    fontFamily: fonts.sansBold,
    color: colors.white,
    fontSize: 13,
  },

  // Tabs
  tabsRow: { gap: 8, paddingBottom: 12 },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  tabActive: {
    backgroundColor: colors.roseSoft,
    borderColor: colors.rose,
  },
  tabText: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
    color: colors.inkSoft,
  },
  tabTextActive: {
    color: colors.rose,
    fontFamily: fonts.sansBold,
  },
  tabCount: {
    fontFamily: fonts.sansBold,
    color: colors.inkSoft,
    fontSize: 11,
  },

  // Search
  search: {
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 8,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.ink,
    marginBottom: 16,
  },

  // Card
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.02,
    shadowRadius: 10,
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 15,
    color: colors.ink,
  },
  cardSubtitle: {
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
    fontSize: 11,
  },

  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  metaText: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.inkSoft,
  },

  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginBottom: 12,
  },

  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnOutline: {
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
  },
  btnOutlineText: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    color: colors.ink,
  },
  iconBtn: {
    backgroundColor: colors.paper,
    width: 34,
    height: 34,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  iconBtnText: {
    fontSize: 14,
  },

  // Empty
  emptyState: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.inkSoft,
    textAlign: 'center',
  },
});
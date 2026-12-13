import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from '@react-navigation/native';
import { colors, fonts } from '../../theme';
import { api, formatDate, formatMoney } from '../../api/client';

// Card colours, cycled through the list.
const CARD_STYLES = [
  { iconBg: colors.successBg, iconColor: colors.success, barColor: colors.rose },
  { iconBg: colors.infoBg, iconColor: colors.info, barColor: colors.success },
  { iconBg: colors.purpleBg, iconColor: colors.purple, barColor: colors.info },
];

const toCard = (survey, index) => ({
  id: survey.id,
  name: survey.title,
  endsOn: formatDate(survey.ends_at),
  reward: survey.reward_per_response,
  responses: survey.response_count,
  target: survey.target_responses || 0,
  ...CARD_STYLES[index % CARD_STYLES.length],
});

export default function PublishedSurveysScreen({ navigation }) {
  const [surveys, setSurveys] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSurveys = useCallback(async () => {
    try {
      const data = await api.get('/company/surveys?status=active');
      setSurveys(data.map(toCard));
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load your published surveys.');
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
  const filteredSurveys = surveys.filter(s =>
    s.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  // --- SHARE LOGIC ---
  const shareSurvey = async (survey) => {
    let url;
    try {
      ({ url } = await api.get(`/company/surveys/${survey.id}/share-link`));
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not get the share link.');
      return;
    }

    try {
      await Clipboard.setStringAsync(url);
      Alert.alert(
        'Link Copied!',
        `${url}\n\nYou can now share this link with participants.`
      );
    } catch (err) {
      Alert.alert('Your Survey Link', url);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* Page Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.h1}>Published Surveys</Text>
            <Text style={styles.subtitle}>
              Your live surveys currently accepting responses.
            </Text>
          </View>
          <TouchableOpacity
            style={styles.btnPrimary}
            onPress={() => navigation.navigate('CreateSurvey', { surveyId: null })}
          >
            <Text style={styles.btnPrimaryText}>+ New</Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <TextInput
          style={styles.search}
          value={search}
          onChangeText={setSearch}
          placeholder="Search published surveys..."
          placeholderTextColor={colors.inkSoft}
        />

        {/* Survey List */}
        {loading ? (
          <ActivityIndicator size="large" color={colors.rose} style={{ marginTop: 30 }} />
        ) : error ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Could not load surveys</Text>
            <Text style={styles.emptyDesc}>{error}</Text>
            <TouchableOpacity style={styles.btnPrimary} onPress={() => { setLoading(true); loadSurveys(); }}>
              <Text style={styles.btnPrimaryText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : filteredSurveys.length === 0 ? (
          // --- EMPTY STATE ---
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 48, marginBottom: 15 }}>🚀</Text>
            <Text style={styles.emptyTitle}>No Published Surveys Found</Text>
            <Text style={styles.emptyDesc}>
              You don't have any live surveys matching this search.
            </Text>
            <TouchableOpacity
              style={styles.btnPrimary}
              onPress={() => navigation.navigate('CreateSurvey', { surveyId: null })}
            >
              <Text style={styles.btnPrimaryText}>Publish a New Survey</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredSurveys.map(survey => {
            const percent = survey.target ? Math.min(100, (survey.responses / survey.target) * 100) : 0;
            return (
              <View key={survey.id} style={styles.pubCard}>
                {/* Top: Icon + Details */}
                <View style={styles.pubInfo}>
                  <View style={[styles.pubIcon, { backgroundColor: survey.iconBg }]}>
                    <Text style={{ color: survey.iconColor, fontSize: 22 }}>📋</Text>
                  </View>

                  <View style={styles.pubDetails}>
                    <Text style={styles.pubTitle}>{survey.name}</Text>

                    <View style={styles.pubMeta}>
                      <Text style={styles.liveText}>● Live</Text>
                      <Text style={styles.metaText}>Ends {survey.endsOn}</Text>
                      <Text style={styles.metaText}>Reward: {formatMoney(survey.reward)}</Text>
                    </View>

                    {/* Progress */}
                    <View style={styles.progressHeader}>
                      <Text style={styles.progressLabel}>Progress</Text>
                      <Text style={styles.progressValue}>
                        {survey.responses} / {survey.target} responses
                      </Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${percent}%`,
                            backgroundColor: survey.barColor,
                          },
                        ]}
                      />
                    </View>
                  </View>
                </View>

                {/* Actions */}
                <View style={styles.pubActions}>
                  <TouchableOpacity
                    style={styles.btnOutline}
                    onPress={() =>
                      navigation.navigate('Responses', { surveyId: survey.id })
                    }
                  >
                    <Text style={styles.btnOutlineText}>View Responses</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.btnPrimary}
                    onPress={() => shareSurvey(survey)}
                  >
                    <Text style={styles.btnPrimaryText}>Share Link</Text>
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
    marginBottom: 20,
  },

  // Pub Card
  pubCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.02,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    gap: 16,
  },
  pubInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  pubIcon: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pubDetails: {
    flex: 1,
  },
  pubTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 16,
    color: colors.ink,
    marginBottom: 8,
  },
  pubMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 12,
  },
  liveText: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    color: colors.success,
  },
  metaText: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.inkSoft,
  },

  // Progress
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    color: colors.inkSoft,
  },
  progressValue: {
    fontFamily: fonts.sansBold,
    fontSize: 11,
    color: colors.ink,
  },
  progressTrack: {
    height: 8,
    backgroundColor: colors.paper,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },

  // Actions
  pubActions: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  btnOutline: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  btnOutlineText: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    color: colors.ink,
  },

  // Empty state
  emptyState: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderStyle: 'dashed',
    marginTop: 10,
  },
  emptyTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 16,
    color: colors.ink,
    marginBottom: 6,
  },
  emptyDesc: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.inkSoft,
    textAlign: 'center',
    marginBottom: 20,
  },
});
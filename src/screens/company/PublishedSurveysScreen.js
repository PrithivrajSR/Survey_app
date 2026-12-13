import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { colors, fonts } from '../../theme';

// --- MOCK DATA ---
const INITIAL_SURVEYS = [
  {
    id: '1',
    name: 'Customer Feedback Survey',
    endsOn: '30 Nov 2026',
    reward: 20,
    responses: 248,
    target: 500,
    iconBg: colors.successBg,
    iconColor: colors.success,
    barColor: colors.rose,
  },
  {
    id: '2',
    name: 'Event Registration Survey',
    endsOn: '25 Nov 2026',
    reward: 15,
    responses: 320,
    target: 400,
    iconBg: colors.infoBg,
    iconColor: colors.info,
    barColor: colors.success,
  },
  {
    id: '3',
    name: 'Product Review Survey',
    endsOn: '28 Nov 2026',
    reward: 25,
    responses: 512,
    target: 600,
    iconBg: colors.purpleBg,
    iconColor: colors.purple,
    barColor: colors.info,
  },
];

export default function PublishedSurveysScreen({ navigation }) {
  const [surveys] = useState(INITIAL_SURVEYS);
  const [search, setSearch] = useState('');

  // --- FILTER LOGIC (Replaces searchSurveys()) ---
  const filteredSurveys = surveys.filter(s =>
    s.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  // --- SHARE LOGIC (Replaces shareSurvey()) ---
  const shareSurvey = async (surveyName) => {
    const fakeUrl = `https://bloomsurvey.com/s/${surveyName
      .replace(/\s+/g, '-')
      .toLowerCase()}`;

    try {
      await Clipboard.setStringAsync(fakeUrl);
      Alert.alert(
        'Link Copied!',
        `${fakeUrl}\n\nYou can now share this link with participants.`
      );
    } catch (err) {
      Alert.alert('Your Survey Link', fakeUrl);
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
            onPress={() => navigation.navigate('CreateSurvey')}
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
        {filteredSurveys.length === 0 ? (
          // --- EMPTY STATE ---
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 48, marginBottom: 15 }}>🚀</Text>
            <Text style={styles.emptyTitle}>No Published Surveys Found</Text>
            <Text style={styles.emptyDesc}>
              You don't have any live surveys matching this search.
            </Text>
            <TouchableOpacity
              style={styles.btnPrimary}
              onPress={() => navigation.navigate('CreateSurvey')}
            >
              <Text style={styles.btnPrimaryText}>Publish a New Survey</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredSurveys.map(survey => {
            const percent = (survey.responses / survey.target) * 100;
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
                      <Text style={styles.metaText}>Reward: ₹{survey.reward}</Text>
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
                      Alert.alert('View Responses', `Viewing "${survey.name}"`)
                    }
                  >
                    <Text style={styles.btnOutlineText}>View Responses</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.btnPrimary}
                    onPress={() => shareSurvey(survey.name)}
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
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, fonts } from '../../theme';

const DRAFT_KEY = 'resumeDraft';

// --- MOCK DATA ---
const INITIAL_DRAFTS = [
  {
    id: '1',
    name: 'Tech Trends Survey',
    lastEdited: '20 Nov 2026, 2:30 PM',
    questions: 5,
    iconBg: colors.warningBg,
    iconColor: colors.warning,
  },
  {
    id: '2',
    name: 'Student Interest Survey',
    lastEdited: '19 Nov 2026, 5:15 PM',
    questions: 3,
    iconBg: colors.successBg,
    iconColor: colors.success,
  },
  {
    id: '3',
    name: 'Product Idea Survey',
    lastEdited: '17 Nov 2026, 1:20 PM',
    questions: 8,
    iconBg: colors.infoBg,
    iconColor: colors.info,
  },
];

export default function DraftSurveysScreen({ navigation }) {
  const [drafts, setDrafts] = useState(INITIAL_DRAFTS);
  const [search, setSearch] = useState('');

  // --- FILTER LOGIC ---
  const filteredDrafts = drafts.filter(d =>
    d.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  // --- DELETE LOGIC ---
  const deleteDraft = (id) => {
    Alert.alert(
      'Delete Draft',
      'Are you sure you want to delete this draft? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => setDrafts(prev => prev.filter(d => d.id !== id)),
        },
      ]
    );
  };

  // --- CONTINUE EDITING (FIXED LOGIC) ---
  const continueDraft = async (draft) => {
    // 1. Create the mock saved data
    const savedData = {
      title: draft.name,
      description: `This is a saved description for ${draft.name}.`,
      type: 'multiple',
      target: 100,
      reward: 20,
      step: 2, // Resume at Step 2 (Customize)
      // ⚠️ The shape here MUST be an array of objects with { text, options: [] }
      questions: [
        {
          text: 'How often do you use this product?',
          options: ['Daily', 'Weekly', 'Monthly'],
        },
        {
          text: 'What is your favorite feature?',
          options: ['Speed', 'Design', 'Price'],
        },
      ],
    };

    try {
      // 2. Save to AsyncStorage
      await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(savedData));
      console.log('💾 Draft Saved Successfully:', savedData);
      
      // 3. Navigate to Create Survey with the resume flag
      navigation.navigate('CreateSurvey', { resume: true });
    } catch (error) {
      console.error('❌ Failed to save draft:', error);
      Alert.alert('Error', 'Could not load the draft. Please try again.');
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
            <Text style={styles.h1}>Draft Surveys</Text>
            <Text style={styles.subtitle}>
              Continue working on your incomplete surveys before publishing them.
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
          placeholder="Search drafts by name..."
          placeholderTextColor={colors.inkSoft}
        />

        {/* Drafts List */}
        {filteredDrafts.length === 0 ? (
          // --- EMPTY STATE ---
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 48, marginBottom: 15 }}>📄</Text>
            <Text style={styles.emptyTitle}>No Drafts Found</Text>
            <Text style={styles.emptyDesc}>
              You don't have any saved drafts matching this search.
            </Text>
            <TouchableOpacity
              style={styles.btnPrimary}
              onPress={() => navigation.navigate('CreateSurvey')}
            >
              <Text style={styles.btnPrimaryText}>Create a New Survey</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredDrafts.map(draft => (
            <View key={draft.id} style={styles.draftCard}>
              {/* Left: Icon + Details */}
              <View style={styles.draftInfo}>
                <View style={[styles.draftIcon, { backgroundColor: draft.iconBg }]}>
                  <Text style={{ color: draft.iconColor, fontSize: 22 }}>📋</Text>
                </View>

                <View style={styles.draftDetails}>
                  <Text style={styles.draftTitle}>{draft.name}</Text>

                  <View style={styles.draftMeta}>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>Draft</Text>
                    </View>
                    <Text style={styles.metaText}>
                      Last edited: {draft.lastEdited}
                    </Text>
                  </View>

                  <Text style={styles.metaText}>
                    Questions: {draft.questions}
                  </Text>
                </View>
              </View>

              {/* Right: Actions */}
              <View style={styles.draftActions}>
                <TouchableOpacity
                  style={styles.btnContinue}
                  onPress={() => continueDraft(draft)}
                >
                  <Text style={styles.btnContinueText}>Continue</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => deleteDraft(draft.id)}
                >
                  <Text style={{ fontSize: 14 }}>🗑️</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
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

  // Draft Card
  draftCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    flexWrap: 'wrap',
    gap: 12,
  },
  draftInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
    minWidth: 200,
  },
  draftIcon: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftDetails: {
    flex: 1,
  },
  draftTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 16,
    color: colors.ink,
    marginBottom: 6,
  },
  draftMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
    marginBottom: 4,
  },
  badge: {
    backgroundColor: colors.warningBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: {
    fontFamily: fonts.sansBold,
    fontSize: 10,
    color: colors.warning,
  },
  metaText: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.inkSoft,
  },

  // Actions
  draftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnContinue: {
    backgroundColor: colors.rose,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  btnContinueText: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    color: colors.white,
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
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import StepProgress from '../../components/StepProgress';
import SurveyTypeCard from '../../components/SurveyTypeCard';
import QuestionBlock from '../../components/QuestionBlock';
import { colors, fonts } from '../../theme';

const DRAFT_KEY = 'resumeDraft';

const SURVEY_TYPES = [
  { key: 'multiple', icon: '☑', label: 'Multiple Choice' },
  { key: 'checkbox', icon: '📝', label: 'Checkbox' },
  { key: 'rating',   icon: '⭐', label: 'Rating' },
  { key: 'open',     icon: '💬', label: 'Open Ended' },
];

const uid = () => Date.now().toString() + Math.random().toString(36).slice(2, 7);

const makeBlankQuestion = (type) => ({
  id: uid(),
  text: '',
  options: (type === 'multiple' || type === 'checkbox')
    ? [{ id: uid(), text: '' }, { id: uid(), text: '' }]
    : [],
});

export default function CreateSurveyScreen({ route, navigation }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [surveyType, setSurveyType] = useState('multiple');
  const [target, setTarget] = useState('');
  const [reward, setReward] = useState('');
  const [questions, setQuestions] = useState([]);
  const [isDraft, setIsDraft] = useState(false);

  // ---------------------------------------------------------
  // LOAD DRAFT ON MOUNT
  // ---------------------------------------------------------
  useEffect(() => {
    let isMounted = true;

    const loadDraft = async () => {
      if (route?.params?.resume !== true) {
        if (isMounted) {
          setQuestions([makeBlankQuestion('multiple')]);
        }
        return;
      }

      try {
        const raw = await AsyncStorage.getItem(DRAFT_KEY);
        if (!raw) {
          Alert.alert('No Draft Found', 'Could not load the draft.');
          if (isMounted) setQuestions([makeBlankQuestion('multiple')]);
          return;
        }

        const saved = JSON.parse(raw);
        if (!isMounted) return;

        setTitle(saved.title || '');
        setDescription(saved.description || '');
        const type = saved.type || 'multiple';
        setSurveyType(type);
        setTarget(String(saved.target || ''));
        setReward(String(saved.reward || ''));
        setCurrentStep(saved.step || 2);
        setIsDraft(true);

        const loadedQuestions = (saved.questions || []).map((q) => ({
          id: uid(),
          text: q.text || '',
          options: (q.options || []).map((opt) => ({
            id: uid(),
            text: typeof opt === 'string' ? opt : opt.text || '',
          })),
        }));

        setQuestions(
          loadedQuestions.length ? loadedQuestions : [makeBlankQuestion(type)]
        );

        await AsyncStorage.removeItem(DRAFT_KEY);
      } catch (err) {
        console.error('❌ Error loading draft:', err);
        Alert.alert('Error', 'Could not load the draft. Please try again.');
        if (isMounted) setQuestions([makeBlankQuestion('multiple')]);
      }
    };

    loadDraft();

    return () => {
      isMounted = false;
    };
  }, [route?.params?.resume]);

  // ---------------------------------------------------------
  // HANDLE SURVEY TYPE CHANGE
  // ---------------------------------------------------------
  const handleTypeChange = (newType) => {
    setSurveyType(newType);
    
    // If the user switches type, we must reset the options for all questions
    // so they match the new type (e.g., clearing options for 'rating' or 'open')
    setQuestions((prevQuestions) =>
      prevQuestions.map((q) => ({
        ...q,
        options: (newType === 'multiple' || newType === 'checkbox')
          ? (q.options.length > 0 ? q.options : [{ id: uid(), text: '' }, { id: uid(), text: '' }])
          : [],
      }))
    );
  };

  // ---------------------------------------------------------
  // QUESTION HANDLERS
  // ---------------------------------------------------------
  const addQuestion = () =>
    setQuestions((q) => [...q, makeBlankQuestion(surveyType)]);

  const removeQuestion = (id) =>
    setQuestions((q) => q.filter((item) => item.id !== id));

  const updateQuestionText = (id, text) =>
    setQuestions((q) =>
      q.map((item) => (item.id === id ? { ...item, text } : item))
    );

  const addOption = (qid) =>
    setQuestions((q) =>
      q.map((item) =>
        item.id === qid
          ? { ...item, options: [...item.options, { id: uid(), text: '' }] }
          : item
      )
    );

  const updateOption = (qid, oid, text) =>
    setQuestions((q) =>
      q.map((item) =>
        item.id === qid
          ? {
              ...item,
              options: item.options.map((o) =>
                o.id === oid ? { ...o, text } : o
              ),
            }
          : item
      )
    );

  const removeOption = (qid, oid) =>
    setQuestions((q) =>
      q.map((item) =>
        item.id === qid
          ? { ...item, options: item.options.filter((o) => o.id !== oid) }
          : item
      )
    );

  // ---------------------------------------------------------
  // NAVIGATION
  // ---------------------------------------------------------
  const nextStep = () => {
    if (currentStep === 1 && !title.trim()) {
      Alert.alert('Missing Title', 'Please enter a survey title before proceeding.');
      return;
    }
    if (currentStep < 3) setCurrentStep((s) => s + 1);
  };

  const prevStep = () => {
    if (currentStep > 1) setCurrentStep((s) => s - 1);
  };

  // ---------------------------------------------------------
  // SAVE / PUBLISH
  // ---------------------------------------------------------
  const saveDraft = async () => {
    const payload = {
      title,
      description,
      type: surveyType,
      target,
      reward,
      step: currentStep,
      questions: questions.map((q) => ({
        text: q.text,
        options: q.options.map((o) => o.text),
      })),
    };

    try {
      await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
      setIsDraft(true);
      Alert.alert('Saved', "Draft saved! Resume it from 'Draft Surveys'.");
    } catch (err) {
      console.error('❌ Error saving draft:', err);
      Alert.alert('Error', 'Could not save draft.');
    }
  };

  const publishSurvey = () => {
    Alert.alert('Success 🎉', 'Survey Published Successfully!', [
      { text: 'OK', onPress: () => navigation.navigate('Dashboard') },
    ]);
  };

  const estimatedCost = (Number(target) || 0) * (Number(reward) || 0);

  // ---------------------------------------------------------
  // RENDER
  // ---------------------------------------------------------
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.h1}>Create a New Survey</Text>
          <Text style={styles.subtitle}>
            Design your survey by adding a title, description, and questions.
          </Text>

          {isDraft && (
            <View style={styles.draftBanner}>
              <Text style={styles.draftText}>✏️ You are editing a saved draft.</Text>
            </View>
          )}

          <StepProgress currentStep={currentStep} />

          {/* ---------- STEP 1 ---------- */}
          {currentStep === 1 && (
            <View>
              <Text style={styles.label}>Survey Title</Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="Enter your survey title..."
                placeholderTextColor={colors.inkSoft}
              />

              <Text style={styles.label}>Description (Optional)</Text>
              <TextInput
                style={[styles.input, styles.textarea]}
                value={description}
                onChangeText={setDescription}
                placeholder="Add a short description..."
                placeholderTextColor={colors.inkSoft}
                multiline
              />

              <Text style={styles.label}>Survey Type</Text>
              <View style={styles.typeGrid}>
                {SURVEY_TYPES.map((t) => (
                  <SurveyTypeCard
                    key={t.key}
                    icon={t.icon}
                    label={t.label}
                    selected={surveyType === t.key}
                    onPress={() => handleTypeChange(t.key)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* ---------- STEP 2 ---------- */}
          {currentStep === 2 && (
            <View>
              <View style={styles.row2}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.label}>Target Responses</Text>
                  <TextInput
                    style={styles.input}
                    value={target}
                    onChangeText={setTarget}
                    keyboardType="numeric"
                    placeholder="e.g., 100"
                    placeholderTextColor={colors.inkSoft}
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={styles.label}>Reward per Response (₹)</Text>
                  <TextInput
                    style={styles.input}
                    value={reward}
                    onChangeText={setReward}
                    keyboardType="numeric"
                    placeholder="e.g., 20"
                    placeholderTextColor={colors.inkSoft}
                  />
                </View>
              </View>

              <Text style={styles.label}>Questions</Text>

              {questions.map((q, idx) => (
                <QuestionBlock
                  key={q.id}
                  index={idx}
                  question={q}
                  questionType={surveyType} // <-- Pass type down
                  onRemove={() => removeQuestion(q.id)}
                  onChangeText={(t) => updateQuestionText(q.id, t)}
                  onAddOption={() => addOption(q.id)}
                  onUpdateOption={(oid, t) => updateOption(q.id, oid, t)}
                  onRemoveOption={(oid) => removeOption(q.id, oid)}
                />
              ))}

              <TouchableOpacity
                style={styles.addQuestionBtn}
                onPress={addQuestion}
              >
                <Text style={styles.addQuestionText}>+ Add New Question</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ---------- STEP 3 ---------- */}
          {currentStep === 3 && (
            <View>
              <View style={{ alignItems: 'center', paddingVertical: 24 }}>
                <Text style={{ fontSize: 56 }}>🎉</Text>
                <Text style={styles.h2}>Ready to Publish?</Text>
                <Text style={styles.muted}>Your survey is ready to go live.</Text>
              </View>

              <View style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Status:</Text>
                  <View style={styles.badgeGreen}>
                    <Text style={styles.badgeGreenText}>Ready</Text>
                  </View>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Estimated Cost:</Text>
                  <Text style={{ fontWeight: '700' }}>₹{estimatedCost}</Text>
                </View>
              </View>
            </View>
          )}

          {/* ---------- ACTIONS ---------- */}
          <View style={styles.actions}>
            {currentStep > 1 && (
              <TouchableOpacity style={styles.btnOutline} onPress={prevStep}>
                <Text style={styles.btnOutlineText}>← Back</Text>
              </TouchableOpacity>
            )}

            <View style={{ flex: 1 }} />

            {(isDraft || currentStep === 2) && currentStep < 3 && (
              <TouchableOpacity style={styles.btnOutline} onPress={saveDraft}>
                <Text style={styles.btnOutlineText}>Save as Draft</Text>
              </TouchableOpacity>
            )}

            {currentStep < 3 ? (
              <TouchableOpacity style={styles.btnPrimary} onPress={nextStep}>
                <Text style={styles.btnPrimaryText}>Next →</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={publishSurvey}
              >
                <Text style={styles.btnPrimaryText}>Publish Survey 🚀</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------
// STYLES
// ---------------------------------------------------------
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  scroll: { padding: 20, paddingBottom: 40 },
  h1: { fontFamily: fonts.serif, fontSize: 24, fontWeight: '700', color: colors.ink },
  h2: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '700', color: colors.ink, marginTop: 8 },
  subtitle: { fontFamily: fonts.sans, color: colors.inkSoft, marginTop: 4, marginBottom: 16 },
  muted: { fontFamily: fonts.sans, color: colors.inkSoft, marginTop: 6 },

  label: { fontFamily: fonts.sansBold, fontWeight: '600', color: colors.ink, marginTop: 14, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.white,
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.ink,
  },
  textarea: { minHeight: 80, textAlignVertical: 'top' },

  row2: { flexDirection: 'row' },

  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
    justifyContent: 'space-between',
  },

  draftBanner: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  draftText: { fontFamily: fonts.sansBold, color: '#92400E', fontWeight: '600' },

  addQuestionBtn: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.inkSoft,
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  addQuestionText: { fontFamily: fonts.sansBold, color: colors.inkSoft, fontWeight: '600' },

  summaryCard: {
    backgroundColor: colors.paper,
    borderRadius: 10,
    padding: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 4,
  },
  summaryLabel: { fontFamily: fonts.sansBold, fontWeight: '600', color: colors.ink },

  badgeGreen: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  badgeGreenText: { fontFamily: fonts.sansBold, color: '#065F46', fontWeight: '600', fontSize: 12 },

  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 24 },
  btnPrimary: {
    backgroundColor: colors.rose,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 8,
    marginLeft: 8,
  },
  btnPrimaryText: { fontFamily: fonts.sansBold, color: colors.white, fontWeight: '700' },
  btnOutline: {
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 8,
  },
  btnOutlineText: { fontFamily: fonts.sansBold, color: colors.ink, fontWeight: '600' },
});
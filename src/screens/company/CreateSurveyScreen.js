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
  ActivityIndicator,
} from 'react-native';
import StepProgress from '../../components/StepProgress';
import SurveyTypeCard from '../../components/SurveyTypeCard';
import QuestionBlock from '../../components/QuestionBlock';
import { colors, fonts } from '../../theme';
import { api, formatMoney } from '../../api/client';

const SURVEY_TYPES = [
  { key: 'multiple', icon: '☑', label: 'Multiple Choice' },
  { key: 'checkbox', icon: '📝', label: 'Checkbox' },
  { key: 'rating',   icon: '⭐', label: 'Rating' },
  { key: 'open',     icon: '💬', label: 'Open Ended' },
];

// The screen picks one type for the whole survey; the API stores a type on each question.
const TYPE_TO_API = { multiple: 'single', checkbox: 'multiple', rating: 'rating', open: 'text' };
const TYPE_FROM_API = { single: 'multiple', multiple: 'checkbox', rating: 'rating', text: 'open' };

const uid = () => Date.now().toString() + Math.random().toString(36).slice(2, 7);

const hasOptions = (type) => type === 'multiple' || type === 'checkbox';

const makeBlankQuestion = (type) => ({
  id: uid(),
  text: '',
  required: true,
  options: hasOptions(type)
    ? [{ id: uid(), text: '' }, { id: uid(), text: '' }]
    : [],
});

// '' -> null, '12' -> 12, 'abc' -> NaN (caught before sending)
const toNumber = (value) => {
  const trimmed = String(value ?? '').trim();
  return trimmed === '' ? null : Number(trimmed);
};

export default function CreateSurveyScreen({ route, navigation }) {
  const routeSurveyId = route?.params?.surveyId ?? null;

  const [surveyId, setSurveyId] = useState(routeSurveyId);
  const [currentStep, setCurrentStep] = useState(1);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState(null);
  const [categories, setCategories] = useState([]);
  const [surveyType, setSurveyType] = useState('multiple');
  const [target, setTarget] = useState('');
  const [reward, setReward] = useState('');
  const [questions, setQuestions] = useState([makeBlankQuestion('multiple')]);
  const [isDraft, setIsDraft] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Categories for the picker on step 1.
  useEffect(() => {
    api.get('/categories')
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  // ---------------------------------------------------------
  // LOAD DRAFT (when opened with route.params.surveyId)
  // ---------------------------------------------------------
  // Loaded once per surveyId (not on every focus), so unsaved edits are never overwritten.
  useEffect(() => {
    let isActive = true;

    if (!routeSurveyId) {
      // A brand-new survey: start from a blank form.
      setSurveyId(null);
      setCurrentStep(1);
      setTitle('');
      setDescription('');
      setCategoryId(null);
      setSurveyType('multiple');
      setTarget('');
      setReward('');
      setQuestions([makeBlankQuestion('multiple')]);
      setIsDraft(false);
      return () => {
        isActive = false;
      };
    }

    const loadDraft = async () => {
      setLoading(true);
      try {
        const saved = await api.get(`/company/surveys/${routeSurveyId}`);
        if (!isActive) return;
        if (saved.status !== 'draft') {
          Alert.alert('Not a Draft', 'Published surveys can no longer be edited. Duplicate it instead.');
          navigation.goBack();
          return;
        }

        const firstType = saved.questions[0]?.type;
        const type = TYPE_FROM_API[firstType] || 'multiple';

        setSurveyId(saved.id);
        setTitle(saved.title || '');
        setDescription(saved.description || '');
        setCategoryId(saved.category_id ?? null);
        setSurveyType(type);
        setTarget(saved.target_responses != null ? String(saved.target_responses) : '');
        setReward(saved.reward_per_response != null ? String(saved.reward_per_response) : '');
        setCurrentStep(saved.draft_step || 2);
        setIsDraft(true);

        const loadedQuestions = saved.questions.map((q) => ({
          id: uid(),
          text: q.text || '',
          required: q.is_required !== false,
          options: hasOptions(type)
            ? q.options.map((opt) => ({ id: uid(), text: opt.text || '' }))
            : [],
        }));
        setQuestions(loadedQuestions.length ? loadedQuestions : [makeBlankQuestion(type)]);
      } catch (err) {
        if (isActive) Alert.alert('Error', err.message || 'Could not load the draft.');
      } finally {
        if (isActive) setLoading(false);
      }
    };

    loadDraft();

    return () => {
      isActive = false;
    };
  }, [routeSurveyId]);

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
        options: hasOptions(newType)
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

  const toggleRequired = (id) =>
    setQuestions((q) =>
      q.map((item) => (item.id === id ? { ...item, required: item.required === false } : item))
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
  // Creates the draft the first time, then replaces it. Returns the survey id, or null on error.
  const saveToServer = async () => {
    if (!title.trim()) {
      Alert.alert('Missing Title', 'Please enter a survey title before saving.');
      return null;
    }
    const targetValue = toNumber(target);
    const rewardValue = toNumber(reward);
    if (Number.isNaN(targetValue) || Number.isNaN(rewardValue)) {
      Alert.alert('Invalid Number', 'Target responses and reward must be numbers.');
      return null;
    }

    const apiType = TYPE_TO_API[surveyType];
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      category_id: categoryId,
      target_responses: targetValue,
      reward_per_response: rewardValue,
      draft_step: currentStep,
      questions: questions.map((q) => ({
        type: apiType,
        text: q.text,
        is_required: q.required !== false,
        options: hasOptions(surveyType) ? q.options.map((o) => ({ text: o.text })) : [],
      })),
    };

    const saved = surveyId
      ? await api.put(`/company/surveys/${surveyId}`, payload)
      : await api.post('/company/surveys', payload);
    setSurveyId(saved.id);
    setIsDraft(true);
    return saved.id;
  };

  const saveDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const id = await saveToServer();
      if (id) Alert.alert('Saved', "Draft saved! Resume it from 'Draft Surveys'.");
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not save draft.');
    } finally {
      setSaving(false);
    }
  };

  const publishSurvey = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const id = await saveToServer();
      if (!id) return;
      await api.post(`/company/surveys/${id}/publish`);
      Alert.alert('Success 🎉', 'Survey Published Successfully!', [
        { text: 'OK', onPress: () => navigation.navigate('Dashboard') },
      ]);
    } catch (err) {
      // The survey stays saved as a draft, so the user can fix it and try again.
      Alert.alert('Could Not Publish', err.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const estimatedCost = (Number(target) || 0) * (Number(reward) || 0);

  // ---------------------------------------------------------
  // RENDER
  // ---------------------------------------------------------
  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.rose} />
      </SafeAreaView>
    );
  }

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

              <Text style={styles.label}>Category</Text>
              <View style={styles.categoryRow}>
                {categories.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[styles.categoryChip, selected && styles.categoryChipActive]}
                      onPress={() => setCategoryId(selected ? null : cat.id)}
                    >
                      <Text style={[styles.categoryChipText, selected && styles.categoryChipTextActive]}>
                        {cat.icon ? `${cat.icon} ` : ''}{cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {categories.length === 0 && (
                <Text style={styles.categoryHint}>Categories could not be loaded.</Text>
              )}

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
                  onToggleRequired={() => toggleRequired(q.id)}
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
                  <Text style={{ fontWeight: '700' }}>{formatMoney(estimatedCost)}</Text>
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
              <TouchableOpacity style={styles.btnOutline} onPress={saveDraft} disabled={saving}>
                <Text style={styles.btnOutlineText}>{saving ? 'Saving...' : 'Save as Draft'}</Text>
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
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.btnPrimaryText}>Publish Survey 🚀</Text>
                )}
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

  categoryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  categoryChip: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  categoryChipActive: { backgroundColor: colors.rose, borderColor: colors.rose },
  categoryChipText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink },
  categoryChipTextActive: { color: colors.white },
  categoryHint: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft },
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
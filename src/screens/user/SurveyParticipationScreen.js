import React, { useCallback, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, SafeAreaView,
  TouchableOpacity, TextInput, Alert, StatusBar, ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { fonts } from '../../theme';
import { api, formatMoney } from '../../api/client';

const STATUS_LABELS = {
  submitted: 'Submitted',
  under_review: 'Under Review',
  flagged: 'Under Review',
  approved: 'Approved',
  rejected: 'Rejected',
};

// Saved answers from the API -> local state keyed by question id.
// single: option id, multiple: [option ids], rating: number, text: string
function answersFromApi(questions, saved) {
  const local = {};
  const byId = {};
  questions.forEach((q) => { byId[q.id] = q; });
  (saved || []).forEach((a) => {
    const q = byId[a.question_id];
    if (!q) return;
    if (q.type === 'single') local[q.id] = a.option_ids[0];
    else if (q.type === 'multiple') local[q.id] = a.option_ids;
    else if (q.type === 'rating') local[q.id] = a.rating;
    else local[q.id] = a.text || '';
  });
  return local;
}

// One question's local answer -> the API's answer object (no value = clear it).
function answerToApi(q, value) {
  const out = { question_id: q.id };
  if (q.type === 'single') { if (value) out.option_ids = [value]; }
  else if (q.type === 'multiple') out.option_ids = value || [];
  else if (q.type === 'rating') { if (value) out.rating = value; }
  else if (value && value.trim()) out.text = value.trim();
  return out;
}

function hasAnswer(q, value) {
  if (q.type === 'multiple') return Array.isArray(value) && value.length > 0;
  if (q.type === 'text') return !!(value && value.trim());
  return !!value;
}

export default function SurveyParticipationScreen({ route, navigation }) {
  const surveyId = route?.params?.surveyId;

  const [survey, setSurvey] = useState(null);
  const [responseId, setResponseId] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null); // { status, reward, justSubmitted }
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // --- LOAD: fetch the survey and resume a saved response if there is one.
  // A new survey is only started when the person taps "Start Survey" on the intro card,
  // so just looking at a survey doesn't put it under "Ongoing". ---
  const load = useCallback(async () => {
    if (!surveyId) {
      setError('No survey selected.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await api.get(`/surveys/${surveyId}`);
      const mine = data.my_response;
      setSurvey(data);
      if (!mine) {
        setResponseId(null); // show the intro card
        setAnswers({});
        setResult(null);
        setCurrentQuestionIndex(0);
        return;
      }
      setResponseId(mine.id);
      if (mine.status !== 'in_progress') {
        setResult({ status: mine.status, reward: data.reward_per_response, justSubmitted: false });
      } else {
        const local = answersFromApi(data.questions, mine.answers);
        setAnswers(local);
        setResult(null);
        // Resume at the first unanswered question.
        const firstOpen = data.questions.findIndex((q) => !hasAnswer(q, local[q.id]));
        setCurrentQuestionIndex(firstOpen === -1 ? Math.max(0, data.questions.length - 1) : firstOpen);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [surveyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const questions = survey ? survey.questions : [];
  const question = questions[currentQuestionIndex];
  const totalQuestions = questions.length;
  const progressPercent = totalQuestions ? ((currentQuestionIndex + 1) / totalQuestions) * 100 : 0;

  const setAnswer = (value) => setAnswers({ ...answers, [question.id]: value });
  const handleSelectOption = (optionId) => setAnswer(optionId);
  const handleMultiSelect = (optionId) => {
    const currentSelection = answers[question.id] || [];
    if (currentSelection.includes(optionId)) {
      setAnswer(currentSelection.filter((item) => item !== optionId));
    } else {
      setAnswer([...currentSelection, optionId]);
    }
  };
  const handleTextChange = (text) => setAnswer(text);
  const handleRating = (rating) => setAnswer(rating);

  const handleStart = async () => {
    if (saving) return;
    try {
      setSaving(true);
      const started = await api.post(`/surveys/${surveyId}/start`);
      setResponseId(started.id);
      setAnswers({});
      setCurrentQuestionIndex(0);
    } catch (e) {
      Alert.alert('Could not start', e.message);
    } finally {
      setSaving(false);
    }
  };

  // Save the current question's answer on the server. Returns false if it failed.
  const saveCurrent = async () => {
    if (!question || !responseId) return true;
    try {
      setSaving(true);
      await api.put(`/my/responses/${responseId}/answers`, {
        answers: [answerToApi(question, answers[question.id])],
      });
      return true;
    } catch (e) {
      Alert.alert('Could not save', e.message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    try {
      setSaving(true);
      const res = await api.post(`/my/responses/${responseId}/submit`);
      setResult({ status: res.status, reward: res.reward_per_response, justSubmitted: true });
    } catch (e) {
      Alert.alert('Could not submit', e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleNext = async () => {
    if (saving) return;
    if (question.is_required && !hasAnswer(question, answers[question.id])) {
      Alert.alert('Wait!', 'Please provide an answer before proceeding.');
      return;
    }
    if (!(await saveCurrent())) return;
    if (currentQuestionIndex < totalQuestions - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      await handleSubmit();
    }
  };

  const handlePrev = async () => {
    if (saving || currentQuestionIndex === 0) return;
    if (!(await saveCurrent())) return;
    setCurrentQuestionIndex(currentQuestionIndex - 1);
  };

  const handleSaveAndExit = async () => {
    if (saving) return;
    if (await saveCurrent()) {
      Alert.alert('Progress saved', 'You can continue this survey later from My Surveys.');
      navigation.goBack();
    }
  };

  // --- LOADING / ERROR ---
  if (loading || error || !survey) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFF3F9" />
        <View style={styles.topHeader}>
          <Text style={styles.topHeaderTitle}>Survey</Text>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={{ fontSize: 24, color: '#7A5F6B' }}>×</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.successContainer}>
          {loading ? (
            <ActivityIndicator size="large" color="#A9235C" />
          ) : (
            <>
              <Text style={styles.successSub}>{error || 'Survey not found.'}</Text>
              <TouchableOpacity style={styles.finishBtn} onPress={() => navigation.goBack()}>
                <Text style={styles.finishBtnText}>Go Back</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  // --- SUCCESS / ALREADY SUBMITTED SCREEN ---
  if (result) {
    const approved = result.status === 'approved';
    const rejected = result.status === 'rejected';
    return (
      <SafeAreaView style={styles.successSafe}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFF3F9" />
        <View style={styles.successContainer}>
          <View style={styles.successIconCircle}>
            <Text style={styles.successIcon}>{rejected ? '📝' : '🎉'}</Text>
          </View>
          <Text style={styles.successTitle}>
            {result.justSubmitted ? 'Survey Submitted!' : `Survey ${STATUS_LABELS[result.status] || 'Submitted'}`}
          </Text>
          <Text style={styles.successSub}>
            {result.justSubmitted
              ? `Thank you for completing "${survey.title}". Your response has been recorded and is pending review.`
              : `You have already answered "${survey.title}".`}
          </Text>
          {!rejected && (
            <View style={styles.rewardCard}>
              <Text style={styles.rewardLabel}>{approved ? 'Reward Credited' : 'Reward Pending'}</Text>
              <Text style={styles.rewardAmount}>{formatMoney(result.reward)}</Text>
              <Text style={styles.rewardNote}>
                {approved ? 'Added to your wallet' : 'Will be credited after approval'}
              </Text>
            </View>
          )}
          <TouchableOpacity style={styles.finishBtn} onPress={() => navigation.navigate('UserDashboard')}>
            <Text style={styles.finishBtnText}>Back to Dashboard</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // --- INTRO CARD (not started yet) ---
  if (!responseId) {
    const details = [
      survey.company_name && `By ${survey.company_name}`,
      survey.estimated_minutes && `⏱ About ${survey.estimated_minutes} min`,
      `📝 ${totalQuestions} question${totalQuestions === 1 ? '' : 's'}`,
    ].filter(Boolean);
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFF3F9" />
        <View style={styles.topHeader}>
          <Text style={styles.topHeaderTitle}>Survey</Text>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={{ fontSize: 24, color: '#7A5F6B' }}>×</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.successContainer}>
          <Text style={styles.successTitle}>{survey.title}</Text>
          {!!survey.description && <Text style={styles.successSub}>{survey.description}</Text>}
          <View style={styles.rewardCard}>
            <Text style={styles.rewardLabel}>Reward</Text>
            <Text style={styles.rewardAmount}>{formatMoney(survey.reward_per_response)}</Text>
            <Text style={styles.rewardNote}>{details.join('  •  ')}</Text>
          </View>
          {survey.is_open && totalQuestions > 0 ? (
            <TouchableOpacity style={styles.finishBtn} onPress={handleStart} disabled={saving}>
              {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.finishBtnText}>Start Survey</Text>}
            </TouchableOpacity>
          ) : (
            <>
              <Text style={styles.successSub}>This survey is closed and no longer accepts responses.</Text>
              <TouchableOpacity style={styles.finishBtn} onPress={() => navigation.goBack()}>
                <Text style={styles.finishBtnText}>Go Back</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  if (!question) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.successContainer}>
          <Text style={styles.successSub}>This survey has no questions yet.</Text>
          <TouchableOpacity style={styles.finishBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.finishBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // --- ACTIVE SURVEY SCREEN ---
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF3F9" />
      
      <View style={styles.topHeader}>
        <Text style={styles.topHeaderTitle}>Survey</Text>
        <TouchableOpacity onPress={handleSaveAndExit}>
          <Text style={{ fontSize: 24, color: '#7A5F6B' }}>×</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        <Text style={styles.surveyTitle}>{survey.title}</Text>
        {!!survey.description && <Text style={styles.surveyDesc}>{survey.description}</Text>}

        <View style={styles.progressContainer}>
          <View style={styles.progressInfo}>
            <Text style={styles.progressLabel}>Question {currentQuestionIndex + 1} of {totalQuestions}</Text>
            <Text style={styles.progressPercent}>{Math.round(progressPercent)}%</Text>
          </View>
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
          </View>
        </View>

        <View style={styles.questionCard}>
          <Text style={styles.questionText}>
            <Text style={{ color: '#A9235C' }}>{currentQuestionIndex + 1}. </Text>
            {question.text}
            {!question.is_required && <Text style={styles.optionalText}> (optional)</Text>}
          </Text>

          {question.type === 'single' && (
            <View style={styles.optionsList}>
              {question.options.map((opt) => {
                const isSelected = answers[question.id] === opt.id;
                return (
                  <TouchableOpacity key={opt.id} style={[styles.optionBtn, isSelected && styles.optionBtnSelected]} onPress={() => handleSelectOption(opt.id)}>
                    <View style={[styles.radio, isSelected && styles.radioSelected]}>
                      {isSelected && <View style={styles.radioInner} />}
                    </View>
                    <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>{opt.text}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {question.type === 'multiple' && (
            <View style={styles.optionsList}>
              {question.options.map((opt) => {
                const isSelected = (answers[question.id] || []).includes(opt.id);
                return (
                  <TouchableOpacity key={opt.id} style={[styles.optionBtn, isSelected && styles.optionBtnSelected]} onPress={() => handleMultiSelect(opt.id)}>
                    <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                      {isSelected && <Text style={styles.checkMark}>✓</Text>}
                    </View>
                    <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>{opt.text}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {question.type === 'rating' && (
            <View style={styles.ratingContainer}>
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity key={star} onPress={() => handleRating(star)}>
                    <Text style={[styles.star, { color: answers[question.id] >= star ? '#F59E0B' : '#E5E7EB' }]}>★</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.ratingLabel}>{answers[question.id] ? `${answers[question.id]} out of 5` : 'Tap to rate'}</Text>
            </View>
          )}

          {question.type === 'text' && (
            <TextInput
              style={styles.textInput}
              placeholder="Type your answer here..."
              placeholderTextColor="#9CA3AF"
              multiline
              maxLength={5000}
              value={answers[question.id] || ''}
              onChangeText={handleTextChange}
            />
          )}
        </View>

        <TouchableOpacity style={styles.saveLaterBtn} onPress={handleSaveAndExit} disabled={saving}>
          <Text style={styles.saveLaterText}>💾 Save & continue later</Text>
        </TouchableOpacity>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={[styles.navBtn, (currentQuestionIndex === 0 || saving) && { opacity: 0.5 }]} onPress={handlePrev} disabled={currentQuestionIndex === 0 || saving}>
          <Text style={styles.navBtnText}>← Previous</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.nextBtn, saving && { opacity: 0.7 }]} onPress={handleNext} disabled={saving}>
          {saving ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.nextBtnText}>
              {currentQuestionIndex === totalQuestions - 1 ? 'Submit Survey' : 'Next Question →'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF3F9' },
  container: { padding: 20, paddingBottom: 100 },
  topHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10 },
  topHeaderTitle: { fontFamily: fonts.sansBold, fontSize: 16, color: '#3A2430' },
  surveyTitle: { fontFamily: fonts.serif, fontSize: 24, color: '#3A2430', fontWeight: '700', marginBottom: 8 },
  surveyDesc: { fontFamily: fonts.sans, fontSize: 13, color: '#7A5F6B', lineHeight: 20, marginBottom: 24 },
  progressContainer: { marginBottom: 24 },
  progressInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressLabel: { fontFamily: fonts.sansBold, fontSize: 12, color: '#3A2430' },
  progressPercent: { fontFamily: fonts.sansBold, fontSize: 12, color: '#A9235C' },
  progressBarBg: { height: 8, backgroundColor: '#FCE4EF', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#A9235C', borderRadius: 4 },
  questionCard: { backgroundColor: '#FFF', borderRadius: 20, padding: 24, borderWidth: 1, borderColor: '#FCE4EF' },
  questionText: { fontFamily: fonts.sansBold, fontSize: 18, color: '#3A2430', lineHeight: 26, marginBottom: 24 },
  optionsList: { gap: 12 },
  optionBtn: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, borderWidth: 1.5, borderColor: '#FCE4EF', backgroundColor: '#FFF' },
  optionBtnSelected: { borderColor: '#A9235C', backgroundColor: '#FFF3F9' },
  optionText: { fontFamily: fonts.sansMedium, fontSize: 14, color: '#7A5F6B', flex: 1 },
  optionTextSelected: { color: '#3A2430', fontFamily: fonts.sansBold },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  radioSelected: { borderColor: '#A9235C' },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#A9235C' },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  checkboxSelected: { backgroundColor: '#A9235C', borderColor: '#A9235C' },
  checkMark: { color: '#FFF', fontSize: 14, fontWeight: 'bold' },
  ratingContainer: { alignItems: 'center', paddingVertical: 20 },
  star: { fontSize: 48, marginBottom: 12 },
  ratingLabel: { fontFamily: fonts.sans, fontSize: 13, color: '#7A5F6B', marginTop: 8 },
  textInput: { backgroundColor: '#FFF3F9', borderWidth: 1.5, borderColor: '#FCE4EF', borderRadius: 12, padding: 16, fontFamily: fonts.sans, fontSize: 15, color: '#3A2430', minHeight: 120, textAlignVertical: 'top' },
  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', padding: 20, backgroundColor: '#FFF', borderTopWidth: 1, borderTopColor: '#FCE4EF', gap: 12 },
  navBtn: { flex: 1, paddingVertical: 16, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#FCE4EF', backgroundColor: '#FFF3F9' },
  navBtnText: { fontFamily: fonts.sansBold, fontSize: 15, color: '#7A5F6B' },
  nextBtn: { flex: 2, backgroundColor: '#A9235C', paddingVertical: 16, borderRadius: 12, alignItems: 'center' },
  nextBtnText: { fontFamily: fonts.sansBold, fontSize: 15, color: '#FFF' },
  successSafe: { flex: 1, backgroundColor: '#FFF3F9' },
  successContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
  successIconCircle: { width: 120, height: 120, borderRadius: 60, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  successIcon: { fontSize: 60 },
  successTitle: { fontFamily: fonts.serif, fontSize: 28, color: '#3A2430', fontWeight: '700', marginBottom: 12, textAlign: 'center' },
  successSub: { fontFamily: fonts.sans, fontSize: 15, color: '#7A5F6B', textAlign: 'center', lineHeight: 24, marginBottom: 30 },
  rewardCard: { backgroundColor: '#FFF', width: '100%', padding: 24, borderRadius: 20, alignItems: 'center', borderWidth: 1, borderColor: '#FCE4EF', marginBottom: 40 },
  rewardLabel: { fontFamily: fonts.sansBold, fontSize: 13, color: '#7A5F6B', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
  rewardAmount: { fontFamily: fonts.serif, fontSize: 36, color: '#16A34A', fontWeight: '700', marginBottom: 4 },
  rewardNote: { fontFamily: fonts.sans, fontSize: 12, color: '#9CA3AF' },
  finishBtn: { backgroundColor: '#A9235C', paddingVertical: 16, paddingHorizontal: 32, borderRadius: 30, width: '100%', alignItems: 'center' },
  finishBtnText: { fontFamily: fonts.sansBold, fontSize: 16, color: '#FFF' },
  optionalText: { fontFamily: fonts.sans, fontSize: 13, color: '#9CA3AF' },
  saveLaterBtn: { alignSelf: 'center', marginTop: 20, paddingVertical: 10, paddingHorizontal: 16 },
  saveLaterText: { fontFamily: fonts.sansBold, fontSize: 14, color: '#A9235C' },
});
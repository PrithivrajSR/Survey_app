import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, SafeAreaView,
  TouchableOpacity, TextInput, Alert, StatusBar
} from 'react-native';
import { fonts } from '../../theme';

const SURVEY = {
  title: 'Shopping Preferences 2026',
  description: 'Help us understand how you shop online and what features matter most to you.',
  questions: [
    { id: 1, type: 'single', question: 'How often do you shop online?', options: ['Daily', 'Weekly', 'Monthly', 'Rarely', 'Never'] },
    { id: 2, type: 'multi', question: 'Which platforms do you use for shopping? (Select all that apply)', options: ['Amazon', 'Flipkart', 'Myntra', 'Ajio', 'Local Stores'] },
    { id: 3, type: 'rating', question: 'How satisfied are you with your recent shopping experience?' },
    { id: 4, type: 'text', question: 'What is the one thing that would improve your online shopping experience?' },
    { id: 5, type: 'single', question: 'Would you recommend us to a friend?', options: ['Yes', 'No', 'Maybe'] },
  ],
};

export default function SurveyParticipationScreen({ route, navigation }) {
  const { surveyName, progress, status } = route.params || { surveyName: SURVEY.title, progress: 0, status: 'Pending' };

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [isSubmitted, setIsSubmitted] = useState(false);

  // --- ON LOAD: JUMP TO CORRECT QUESTION ---
  useEffect(() => {
    if (progress && progress > 0) {
      // Calculate which question index to jump to based on progress
      // Example: 60% of 5 questions = 3 questions answered. So jump to index 3 (Question 4).
      const totalQuestions = SURVEY.questions.length;
      const answeredCount = Math.floor((progress / 100) * totalQuestions);
      
      // Pre-fill dummy answers for the previous questions so it looks realistic
      const preFilledAnswers = {};
      for (let i = 0; i < answeredCount; i++) {
        const q = SURVEY.questions[i];
        if (q.type === 'multi') {
          preFilledAnswers[q.id] = [q.options[0]]; // Pick first option
        } else if (q.type === 'rating') {
          preFilledAnswers[q.id] = 4; // Give a 4-star rating
        } else {
          preFilledAnswers[q.id] = q.options ? q.options[0] : 'Sample answer';
        }
      }
      setAnswers(preFilledAnswers);
      
      // Set current question index (starts from 0, so index 3 is the 4th question)
      setCurrentQuestionIndex(answeredCount < totalQuestions ? answeredCount : totalQuestions - 1);
    }
  }, [progress]);

  const question = SURVEY.questions[currentQuestionIndex];
  const totalQuestions = SURVEY.questions.length;
  const progressPercent = ((currentQuestionIndex + 1) / totalQuestions) * 100;

  const handleSelectOption = (option) => setAnswers({ ...answers, [question.id]: option });
  
  const handleMultiSelect = (option) => {
    const currentSelection = answers[question.id] || [];
    if (currentSelection.includes(option)) {
      setAnswers({ ...answers, [question.id]: currentSelection.filter(item => item !== option) });
    } else {
      setAnswers({ ...answers, [question.id]: [...currentSelection, option] });
    }
  };

  const handleTextChange = (text) => setAnswers({ ...answers, [question.id]: text });
  const handleRating = (rating) => setAnswers({ ...answers, [question.id]: rating });

  const handleNext = () => {
    if (!answers[question.id] || (Array.isArray(answers[question.id]) && answers[question.id].length === 0)) {
      Alert.alert('Wait!', 'Please provide an answer before proceeding.');
      return;
    }

    if (currentQuestionIndex < totalQuestions - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      setIsSubmitted(true);
    }
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  // --- SUCCESS SCREEN ---
  if (isSubmitted) {
    return (
      <SafeAreaView style={styles.successSafe}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFF3F9" />
        <View style={styles.successContainer}>
          <View style={styles.successIconCircle}>
            <Text style={styles.successIcon}>🎉</Text>
          </View>
          <Text style={styles.successTitle}>Survey Submitted!</Text>
          <Text style={styles.successSub}>
            Thank you for completing "{surveyName}". Your response has been recorded and is pending review.
          </Text>
          <View style={styles.rewardCard}>
            <Text style={styles.rewardLabel}>Reward Pending</Text>
            <Text style={styles.rewardAmount}>₹20</Text>
            <Text style={styles.rewardNote}>Will be credited after approval</Text>
          </View>
          <TouchableOpacity style={styles.finishBtn} onPress={() => navigation.navigate('UserDashboard')}>
            <Text style={styles.finishBtnText}>Back to Dashboard</Text>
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
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={{ fontSize: 24, color: '#7A5F6B' }}>×</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        <Text style={styles.surveyTitle}>{surveyName}</Text>
        <Text style={styles.surveyDesc}>{SURVEY.description}</Text>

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
            {question.question}
          </Text>

          {question.type === 'single' && (
            <View style={styles.optionsList}>
              {question.options.map((opt, idx) => {
                const isSelected = answers[question.id] === opt;
                return (
                  <TouchableOpacity key={idx} style={[styles.optionBtn, isSelected && styles.optionBtnSelected]} onPress={() => handleSelectOption(opt)}>
                    <View style={[styles.radio, isSelected && styles.radioSelected]}>
                      {isSelected && <View style={styles.radioInner} />}
                    </View>
                    <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>{opt}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {question.type === 'multi' && (
            <View style={styles.optionsList}>
              {question.options.map((opt, idx) => {
                const isSelected = (answers[question.id] || []).includes(opt);
                return (
                  <TouchableOpacity key={idx} style={[styles.optionBtn, isSelected && styles.optionBtnSelected]} onPress={() => handleMultiSelect(opt)}>
                    <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                      {isSelected && <Text style={styles.checkMark}>✓</Text>}
                    </View>
                    <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>{opt}</Text>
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
              value={answers[question.id] || ''}
              onChangeText={handleTextChange}
            />
          )}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={[styles.navBtn, currentQuestionIndex === 0 && { opacity: 0.5 }]} onPress={handlePrev} disabled={currentQuestionIndex === 0}>
          <Text style={styles.navBtnText}>← Previous</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.nextBtn} onPress={handleNext}>
          <Text style={styles.nextBtnText}>
            {currentQuestionIndex === totalQuestions - 1 ? 'Submit Survey' : 'Next Question →'}
          </Text>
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
});
import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, SafeAreaView,
  TouchableOpacity, TextInput
} from 'react-native';
import { fonts } from '../../theme';

// --- MOCK DATA ---
// This would normally come from your database based on the survey ID
const MOCK_QUESTIONS = [
  { id: '1', question: 'How satisfied are you with our product?' },
  { id: '2', question: 'What is your favorite feature?' },
  { id: '3', question: 'How often do you use our service?' },
  { id: '4', question: 'Would you recommend us to a friend?' },
  { id: '5', question: 'Any additional feedback?' },
];

export default function SurveyQuestionsScreen({ route, navigation }) {
  // We get the survey details passed from the previous screen
  const { surveyId, surveyName, status, progress } = route.params;

  // Determine how many questions are already answered based on progress
  const answeredCount = Math.floor((progress / 100) * MOCK_QUESTIONS.length);

  const [answers, setAnswers] = useState(
    MOCK_QUESTIONS.map((q, index) => ({
      ...q,
      // If ongoing and index is less than answeredCount, pre-fill a mock answer
      // If completed, pre-fill all answers. Else, leave empty.
      answer: (status === 'Completed' || (status === 'Ongoing' && index < answeredCount)) 
        ? 'Sample previous answer...' 
        : '',
      isReadOnly: status === 'Completed' || (status === 'Ongoing' && index < answeredCount)
    }))
  );

  const handleAnswerChange = (text, index) => {
    const newAnswers = [...answers];
    newAnswers[index].answer = text;
    setAnswers(newAnswers);
  };

  const handleSubmit = () => {
    // Save to database here
    alert('Survey Submitted Successfully!');
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.surveyTitle}>{surveyName}</Text>
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>{status}</Text>
          </View>
        </View>

        {/* Questions List */}
        {answers.map((q, index) => (
          <View 
            key={q.id} 
            style={[
              styles.questionCard, 
              q.isReadOnly && styles.questionCardReadOnly,
              // Highlight the current question they need to answer
              !q.isReadOnly && index === answeredCount && styles.questionCardActive
            ]}
          >
            <Text style={styles.questionNumber}>Question {index + 1}</Text>
            <Text style={styles.questionText}>{q.question}</Text>

            {q.isReadOnly ? (
              // Completed or already answered: Show text
              <View style={styles.answerBox}>
                <Text style={styles.answerText}>{q.answer || 'No answer provided.'}</Text>
              </View>
            ) : (
              // Pending or ongoing (not yet answered): Show input
              <TextInput
                style={styles.input}
                placeholder="Type your answer here..."
                placeholderTextColor="#9CA3AF"
                value={q.answer}
                onChangeText={(text) => handleAnswerChange(text, index)}
                multiline
              />
            )}
          </View>
        ))}

      </ScrollView>

      {/* Footer Action (Hidden if Completed) */}
      {status !== 'Completed' && (
        <View style={styles.footer}>
          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
            <Text style={styles.submitBtnText}>
              {status === 'Ongoing' ? 'Save & Continue Later' : 'Submit Survey'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF3F9' },
  container: { padding: 20, paddingBottom: 100 },
  
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, marginTop: 10 },
  surveyTitle: { fontFamily: fonts.serif, fontSize: 24, color: '#3A2430', fontWeight: '700', flex: 1 },
  statusBadge: { backgroundColor: '#A9235C', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  statusText: { fontFamily: fonts.sansBold, fontSize: 12, color: '#FFF' },

  questionCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#FCE4EF' },
  questionCardReadOnly: { backgroundColor: '#FAFAFA', opacity: 0.8 },
  questionCardActive: { borderColor: '#A9235C', borderWidth: 2 },
  
  questionNumber: { fontFamily: fonts.sansBold, fontSize: 12, color: '#A9235C', marginBottom: 8 },
  questionText: { fontFamily: fonts.sansBold, fontSize: 16, color: '#3A2430', marginBottom: 16, lineHeight: 22 },
  
  input: { backgroundColor: '#FFF3F9', borderWidth: 1, borderColor: '#FCE4EF', borderRadius: 12, padding: 16, fontFamily: fonts.sans, fontSize: 14, color: '#3A2430', minHeight: 80, textAlignVertical: 'top' },
  
  answerBox: { backgroundColor: '#F3F4F6', padding: 16, borderRadius: 12 },
  answerText: { fontFamily: fonts.sans, fontSize: 14, color: '#7A5F6B', fontStyle: 'italic' },

  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 20, backgroundColor: '#FFF3F9', borderTopWidth: 1, borderTopColor: '#FCE4EF' },
  submitBtn: { backgroundColor: '#A9235C', paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  submitBtnText: { fontFamily: fonts.sansBold, fontSize: 16, color: '#FFF' },
});
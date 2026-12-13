import React, { useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { fonts } from '../../theme';

// This screen used to duplicate SurveyParticipationScreen with mock data.
// Taking a survey now happens in SurveyParticipation, so this one just forwards there
// (kept so any old navigation to 'SurveyQuestions' with { surveyId } still works).
export default function SurveyQuestionsScreen({ route, navigation }) {
  const surveyId = route?.params?.surveyId;

  useEffect(() => {
    if (surveyId) navigation.replace('SurveyParticipation', { surveyId });
  }, [surveyId, navigation]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        {surveyId ? (
          <ActivityIndicator size="large" color="#A9235C" />
        ) : (
          <>
            <Text style={styles.message}>No survey selected.</Text>
            <TouchableOpacity style={styles.btn} onPress={() => navigation.navigate('DiscoverSurveys')}>
              <Text style={styles.btnText}>Discover Surveys</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF3F9' },
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
  message: { fontFamily: fonts.sans, fontSize: 15, color: '#7A5F6B', marginBottom: 20, textAlign: 'center' },
  btn: { backgroundColor: '#A9235C', paddingVertical: 14, paddingHorizontal: 28, borderRadius: 16 },
  btnText: { fontFamily: fonts.sansBold, fontSize: 15, color: '#FFF' },
});

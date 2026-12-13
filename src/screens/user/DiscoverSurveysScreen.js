import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, ScrollView, StyleSheet, SafeAreaView, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { fonts } from '../../theme';
import UserTopSidebar from '../../components/UserTopSidebar';
import { api, formatMoney } from '../../api/client';

const ALL = { id: 'all', name: 'All' };

export default function DiscoverSurveysScreen({ navigation, route }) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState(route?.params?.category ? String(route.params.category) : 'all');
  const [categories, setCategories] = useState([ALL]);
  const [surveys, setSurveys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  // Opened from a dashboard category card.
  useEffect(() => {
    if (route?.params?.category) setActiveCategory(String(route.params.category));
  }, [route?.params?.category]);

  const loadSurveys = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const params = [];
      if (activeCategory !== 'all') params.push(`category=${encodeURIComponent(activeCategory)}`);
      if (search.trim()) params.push(`q=${encodeURIComponent(search.trim())}`);
      const data = await api.get(`/surveys${params.length ? `?${params.join('&')}` : ''}`);
      if (id === requestId.current) setSurveys(data);
    } catch (e) {
      if (id === requestId.current) setError(e.message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [activeCategory, search]);

  // Reload when the screen comes back into focus.
  useFocusEffect(
    useCallback(() => {
      api.get('/categories')
        .then((data) => setCategories([ALL, ...data]))
        .catch(() => {});
    }, [])
  );

  // Search waits for a short pause in typing; category changes reload straight away.
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(loadSurveys, search ? 300 : 0);
      return () => clearTimeout(timer);
    }, [loadSurveys])
  );

  return (
    <SafeAreaView style={styles.safe}>
      <UserTopSidebar navigation={navigation} activeRoute="DiscoverSurveys" />
      
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.headerTitle}>Discover Surveys</Text>
        
        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput style={styles.searchInput} placeholder="Search surveys..." value={search} onChangeText={setSearch} />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
          {categories.map((cat) => {
            const key = String(cat.id);
            const active = activeCategory === key;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.categoryChip, active && styles.categoryChipActive]}
                onPress={() => setActiveCategory(key)}
              >
                <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                  {cat.icon ? `${cat.icon} ` : ''}{cat.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading && <ActivityIndicator color="#A9235C" style={{ marginVertical: 20 }} />}
        {!loading && !!error && (
          <TouchableOpacity onPress={loadSurveys}>
            <Text style={styles.messageText}>{error} Tap to retry.</Text>
          </TouchableOpacity>
        )}
        {!loading && !error && surveys.length === 0 && (
          <Text style={styles.messageText}>No surveys found. Try another search or category.</Text>
        )}

        {!loading && surveys.map((survey) => (
          <View key={survey.id} style={styles.surveyCard}>
            <View style={styles.cardTopRow}>
              <Text style={{ fontSize: 28 }}>{survey.category?.icon || '📋'}</Text>
              <View style={styles.rewardBadge}><Text style={styles.rewardText}>{formatMoney(survey.reward_per_response)}</Text></View>
            </View>
            <Text style={styles.surveyTitle}>{survey.title}</Text>
            {!!survey.description && <Text style={styles.surveyDesc}>{survey.description}</Text>}
            <Text style={styles.companyText}>by {survey.company_name} • {survey.question_count} questions</Text>
            <View style={styles.cardBottomRow}>
              <Text style={styles.metaText}>⏱ {survey.estimated_minutes ? `${survey.estimated_minutes} min` : 'Quick'}</Text>
              <TouchableOpacity
                style={styles.startBtn}
                onPress={() => navigation.navigate('SurveyParticipation', { surveyId: survey.id })}
              >
                <Text style={styles.startBtnText}>Start Survey</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF3F9' },
  container: { padding: 20 },
  headerTitle: { fontFamily: fonts.serif, fontSize: 28, color: '#3A2430', fontWeight: '700', marginBottom: 20, marginTop: 10 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: '#FCE4EF', marginBottom: 20 },
  searchIcon: { fontSize: 18, marginRight: 10 },
  searchInput: { flex: 1, fontFamily: fonts.sans, fontSize: 15, color: '#3A2430' },
  categoryScroll: { gap: 10, paddingBottom: 20 },
  categoryChip: { backgroundColor: '#FFF', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#FCE4EF' },
  categoryChipActive: { backgroundColor: '#A9235C', borderColor: '#A9235C' },
  categoryText: { fontFamily: fonts.sansBold, fontSize: 13, color: '#7A5F6B' },
  categoryTextActive: { color: '#FFF' },
  surveyCard: { backgroundColor: '#FFF', borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#FCE4EF' },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  rewardBadge: { backgroundColor: '#FCE4EF', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  rewardText: { fontFamily: fonts.sansBold, fontSize: 14, color: '#A9235C' },
  surveyTitle: { fontFamily: fonts.serif, fontSize: 18, color: '#3A2430', fontWeight: '700', marginBottom: 8 },
  surveyDesc: { fontFamily: fonts.sans, fontSize: 13, color: '#7A5F6B', lineHeight: 20, marginBottom: 16 },
  cardBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#FFF3F9', paddingTop: 16 },
  metaText: { fontFamily: fonts.sans, fontSize: 12, color: '#7A5F6B' },
  startBtn: { backgroundColor: '#A9235C', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 },
  startBtnText: { color: '#FFF', fontFamily: fonts.sansBold, fontSize: 12 },
  companyText: { fontFamily: fonts.sans, fontSize: 12, color: '#9CA3AF', marginBottom: 16, marginTop: -8 },
  messageText: { fontFamily: fonts.sans, fontSize: 14, color: '#7A5F6B', textAlign: 'center', marginVertical: 20 },
});
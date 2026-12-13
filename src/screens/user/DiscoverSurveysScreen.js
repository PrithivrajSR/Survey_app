import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, StyleSheet, SafeAreaView, TouchableOpacity } from 'react-native';
import { fonts } from '../../theme';
import UserTopSidebar from '../../components/UserTopSidebar';

const CATEGORIES = [
  { id: 'all', label: 'All' }, { id: 'technology', label: 'Technology' },
  { id: 'shopping', label: 'Shopping' }, { id: 'lifestyle', label: 'Lifestyle' },
];

const SURVEYS = [
  { id: '1', title: 'Shopping Preferences', description: 'Tell us about your shopping habits.', category: 'shopping', time: '5 min', reward: '₹20', icon: '🛍️' },
  { id: '2', title: 'Tech Usage', description: 'How do you use tech daily?', category: 'technology', time: '8 min', reward: '₹30', icon: '💻' },
];

export default function DiscoverSurveysScreen({ navigation }) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');

  const filteredSurveys = SURVEYS.filter((survey) => {
    const matchesSearch = survey.title.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = activeCategory === 'all' || survey.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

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
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[styles.categoryChip, activeCategory === cat.id && styles.categoryChipActive]}
              onPress={() => setActiveCategory(cat.id)}
            >
              <Text style={[styles.categoryText, activeCategory === cat.id && styles.categoryTextActive]}>{cat.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {filteredSurveys.map((survey) => (
          <View key={survey.id} style={styles.surveyCard}>
            <View style={styles.cardTopRow}>
              <Text style={{ fontSize: 28 }}>{survey.icon}</Text>
              <View style={styles.rewardBadge}><Text style={styles.rewardText}>{survey.reward}</Text></View>
            </View>
            <Text style={styles.surveyTitle}>{survey.title}</Text>
            <Text style={styles.surveyDesc}>{survey.description}</Text>
            <View style={styles.cardBottomRow}>
              <Text style={styles.metaText}>⏱ {survey.time}</Text>
              <TouchableOpacity style={styles.startBtn}><Text style={styles.startBtnText}>Start Survey</Text></TouchableOpacity>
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
});
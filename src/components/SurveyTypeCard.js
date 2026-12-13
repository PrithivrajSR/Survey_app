import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';

export default function SurveyTypeCard({ icon, label, selected, onPress }) {
  return (
    <TouchableOpacity
      style={[styles.card, selected && styles.cardSelected]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text style={styles.icon}>{icon}</Text>
      <Text style={[styles.label, selected && { color: '#A9235C', fontWeight: '700' }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48%',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: '#FFF',
  },
  cardSelected: {
    borderColor: '#A9235C',
    backgroundColor: '#FCE5EE',
    borderWidth: 2,
  },
  icon: { fontSize: 24, marginBottom: 8 },
  label: { fontSize: 14, color: '#374151' },
});
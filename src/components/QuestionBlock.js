import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, fonts } from '../theme';

export default function QuestionBlock({
  index,
  question,
  questionType,
  onRemove,
  onChangeText,
  onAddOption,
  onUpdateOption,
  onRemoveOption,
}) {
  // Helper to render options for Multiple Choice / Checkbox
  const renderOptions = () => {
    return (
      <View>
        {question.options.map((opt) => (
          <View key={opt.id} style={styles.optionRow}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={opt.text}
              onChangeText={(t) => onUpdateOption(opt.id, t)}
              placeholder="Option text"
              placeholderTextColor={colors.inkSoft}
            />
            <TouchableOpacity
              style={styles.optRemove}
              onPress={() => onRemoveOption(opt.id)}
            >
              <Text style={styles.removeText}>✕</Text>
            </TouchableOpacity>
          </View>
        ))}
        <TouchableOpacity style={styles.addOption} onPress={onAddOption}>
          <Text style={styles.addOptionText}>+ Add Option</Text>
        </TouchableOpacity>
      </View>
    );
  };

  // Helper to render Rating UI
  const renderRating = () => (
    <View style={styles.ratingRow}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Text key={star} style={styles.star}>
          ⭐
        </Text>
      ))}
    </View>
  );

  // Helper to render Open Ended UI
  const renderOpenEnded = () => (
    <View style={styles.openEndedBox}>
      <Text style={styles.openEndedText}>Participant will type a text answer here...</Text>
    </View>
  );

  return (
    <View style={styles.block}>
      <View style={styles.header}>
        <Text style={styles.title}>Question {index + 1}</Text>
        <TouchableOpacity style={styles.removeBtn} onPress={onRemove}>
          <Text style={styles.removeText}>Remove</Text>
        </TouchableOpacity>
      </View>

      {/* Question Input */}
      <TextInput
        style={styles.input}
        value={question.text}
        onChangeText={onChangeText}
        placeholder="Enter your question here..."
        placeholderTextColor={colors.inkSoft}
      />

      {/* Dynamic Options Based on Type */}
      {questionType === 'multiple' && renderOptions()}
      {questionType === 'checkbox' && renderOptions()}
      {questionType === 'rating' && renderRating()}
      {questionType === 'open' && renderOpenEnded()}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingBottom: 8,
  },
  title: { fontWeight: '600', color: colors.ink, fontSize: 14 },
  removeBtn: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  removeText: { color: '#DC2626', fontWeight: '600', fontSize: 12 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    color: colors.ink,
    backgroundColor: colors.white,
  },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  optRemove: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 6,
    marginBottom: 10,
  },
  addOption: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.inkSoft,
    borderRadius: 6,
    padding: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  addOptionText: { color: colors.inkSoft, fontWeight: '600', fontSize: 13 },

  // Rating Styles
  ratingRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: 8,
    marginTop: 4,
  },
  star: { fontSize: 24 },

  // Open Ended Styles
  openEndedBox: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 6,
    padding: 12,
    marginTop: 4,
  },
  openEndedText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.inkSoft,
    fontStyle: 'italic',
  },
});
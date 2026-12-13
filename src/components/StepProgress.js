import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const STEPS = ['Create', 'Customize', 'Publish'];

export default function StepProgress({ currentStep }) {
  return (
    <View style={styles.wrap}>
      {STEPS.map((label, i) => {
        const num = i + 1;
        const active = num === currentStep;
        const done = num < currentStep;
        return (
          <View key={label} style={styles.item}>
            <View style={[styles.circle, active && styles.circleActive, done && styles.circleDone]}>
              <Text style={[styles.circleText, (active || done) && { color: '#FFF' }]}>
                {done ? '✓' : num}
              </Text>
            </View>
            <Text style={[styles.label, active && { color: '#A9235C', fontWeight: '700' }]}>
              {label}
            </Text>
            {i < STEPS.length - 1 && <View style={styles.line} />}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 20 },
  item: { alignItems: 'center', flex: 1, position: 'relative' },
  circle: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' },
  circleActive: { backgroundColor: '#A9235C' },
  circleDone: { backgroundColor: '#10B981' },
  circleText: { fontWeight: '700', color: '#6B7280' },
  label: { fontSize: 12, marginTop: 6, color: '#6B7280' },
  line: { position: 'absolute', top: 17, right: '-50%', width: '100%', height: 2, backgroundColor: '#E5E7EB', zIndex: -1 },
});
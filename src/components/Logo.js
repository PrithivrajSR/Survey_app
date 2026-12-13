import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, fonts } from '../theme';

export default function Logo({ size = 24 }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.text, { fontSize: size }]}>
        Bloom<Text style={styles.accent}>Survey</Text>
      </Text>
      <View style={styles.tick} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: {
    fontFamily: fonts.serif,
    color: colors.ink,
    letterSpacing: -0.5,
  },
  accent: { color: colors.rose, fontStyle: 'italic' },
  tick: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.blush,
    marginLeft: 3,
  },
});
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, fonts } from '../theme';

export default function RoleSelector({ options, selected, onSelect, twoCols }) {
  return (
    <View style={styles.row}>
      {options.map((opt) => {
        const active = selected === opt.value;
        return (
          <TouchableOpacity
            key={opt.value}
            onPress={() => onSelect(opt.value)}
            activeOpacity={0.8}
            style={[
              styles.box,
              twoCols ? styles.boxTwo : styles.boxThree,
              active && styles.activeBox,
            ]}
          >
            <Text style={styles.icon}>{opt.icon}</Text>
            <Text style={[styles.label, active && styles.activeLabel]}>
              {opt.label}
            </Text>
            {opt.hint && <Text style={styles.hint}>{opt.hint}</Text>}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, marginBottom: 18, flexWrap: 'wrap' },
  box: {
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: 'center',
  },
  boxThree: { flex: 1, minWidth: 90 },
  boxTwo: { flex: 1, minWidth: 130 },
  activeBox: {
    borderColor: colors.rose,
    backgroundColor: colors.roseSoft,
  },
  icon: { fontSize: 22, marginBottom: 4 },
  label: {
    fontFamily: fonts.grotesk,
    fontSize: 12,
    color: colors.inkSoft,
    textAlign: 'center',
  },
  activeLabel: { color: colors.rose },
  hint: {
    fontFamily: fonts.sans,
    fontSize: 10,
    color: colors.inkSoft,
    marginTop: 2,
    textAlign: 'center',
  },
});
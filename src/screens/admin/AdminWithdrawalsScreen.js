import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, fonts } from '../../theme';
import { api, formatDateTime, formatMoney } from '../../api/client';
import { clearSession } from '../../api/session';

const TABS = [
  { key: 'requested', label: 'To Pay' },
  { key: 'paid', label: 'Paid' },
  { key: 'failed', label: 'Failed' },
];

// Admin home: pay contributors' withdrawal requests by hand (e.g. a UPI transfer), then mark them here.
export default function AdminWithdrawalsScreen({ navigation }) {
  const [tab, setTab] = useState('requested');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [failing, setFailing] = useState(null); // withdrawal being marked failed
  const [reason, setReason] = useState('');

  const load = useCallback(async (which = tab) => {
    setError('');
    try {
      setItems(await api.get(`/admin/withdrawals?status=${which}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tab]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load(tab);
    }, [load, tab])
  );

  const changeTab = (key) => {
    if (key === tab) return;
    setItems([]);
    setLoading(true);
    setTab(key);
  };

  const markPaid = (w) => {
    Alert.alert(
      'Mark as Paid?',
      `Only do this after you have sent ${formatMoney(w.amount)} to ${w.upi_id}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Paid',
          onPress: async () => {
            setBusyId(w.id);
            try {
              await api.post(`/admin/withdrawals/${w.id}/paid`);
              await load(tab);
            } catch (err) {
              Alert.alert('Error', err.message);
            } finally {
              setBusyId(null);
            }
          },
        },
      ]
    );
  };

  const confirmFailed = async () => {
    const w = failing;
    setFailing(null);
    setBusyId(w.id);
    try {
      await api.post(`/admin/withdrawals/${w.id}/failed`, { reason: reason.trim() || null });
      setReason('');
      await load(tab);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setBusyId(null);
    }
  };

  const logout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await clearSession();
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        },
      },
    ]);
  };

  const total = items.reduce((sum, w) => sum + Number(w.amount || 0), 0);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Withdrawals</Text>
          <Text style={styles.subtitle}>Admin</Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tab, tab === t.key && styles.tabActive]}
            onPress={() => changeTab(t.key)}
          >
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(tab); }} />
        }
      >
        {loading ? (
          <ActivityIndicator size="large" color={colors.rose} style={{ marginTop: 40 }} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : items.length === 0 ? (
          <Text style={styles.empty}>
            {tab === 'requested' ? 'No withdrawals waiting. 🎉' : 'Nothing here yet.'}
          </Text>
        ) : (
          <>
            <Text style={styles.summary}>
              {items.length} withdrawal{items.length === 1 ? '' : 's'} • {formatMoney(total)}
            </Text>
            {items.map((w) => (
              <View key={w.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{w.contributor_name}</Text>
                    <Text style={styles.meta}>{w.contributor_email}</Text>
                  </View>
                  <Text style={styles.amount}>{formatMoney(w.amount)}</Text>
                </View>
                <Text style={styles.upi}>UPI: {w.upi_id}</Text>
                <Text style={styles.meta}>
                  Requested {formatDateTime(w.created_at)}
                  {w.processed_at ? `  •  ${tab === 'paid' ? 'Paid' : 'Failed'} ${formatDateTime(w.processed_at)}` : ''}
                </Text>
                {tab === 'requested' && (
                  <View style={styles.actions}>
                    {busyId === w.id ? (
                      <ActivityIndicator color={colors.rose} />
                    ) : (
                      <>
                        <TouchableOpacity style={styles.failBtn} onPress={() => setFailing(w)}>
                          <Text style={styles.failText}>Failed</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.paidBtn} onPress={() => markPaid(w)}>
                          <Text style={styles.paidText}>Mark Paid</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                )}
              </View>
            ))}
          </>
        )}
      </ScrollView>

      <Modal visible={!!failing} transparent animationType="fade" onRequestClose={() => setFailing(null)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Mark as Failed</Text>
            <Text style={styles.modalDesc}>
              {failing ? `${formatMoney(failing.amount)} goes back to ${failing.contributor_name}'s wallet, and they are told why.` : ''}
            </Text>
            <TextInput
              style={styles.input}
              value={reason}
              onChangeText={setReason}
              placeholder="Reason (e.g. UPI ID not found)"
              placeholderTextColor={colors.inkSoft}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setFailing(null)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.failBtnSolid} onPress={confirmFailed}>
                <Text style={styles.paidText}>Mark Failed</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  title: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink },
  subtitle: { fontFamily: fonts.grotesk, fontSize: 12, color: colors.rose, letterSpacing: 1 },
  logoutBtn: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  logoutText: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.inkSoft },
  tabs: { flexDirection: 'row', paddingHorizontal: 20, gap: 8, marginBottom: 8 },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  tabActive: { backgroundColor: colors.rose, borderColor: colors.rose },
  tabText: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.inkSoft },
  tabTextActive: { color: colors.white },
  list: { padding: 20, paddingTop: 8 },
  summary: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.inkSoft, marginBottom: 12 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    marginBottom: 12,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  name: { fontFamily: fonts.sansBold, fontSize: 15, color: colors.ink },
  meta: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  amount: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  upi: { fontFamily: fonts.grotesk, fontSize: 13, color: colors.ink, marginBottom: 2 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 12 },
  failBtn: { borderWidth: 1, borderColor: '#FECACA', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 9 },
  failText: { fontFamily: fonts.sansBold, fontSize: 13, color: '#DC2626' },
  paidBtn: { backgroundColor: colors.success, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 9 },
  paidText: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.white },
  empty: { fontFamily: fonts.sans, fontSize: 14, color: colors.inkSoft, textAlign: 'center', marginTop: 40 },
  error: { fontFamily: fonts.sans, fontSize: 14, color: colors.rose, textAlign: 'center', marginTop: 40 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  modal: { backgroundColor: colors.white, borderRadius: 16, padding: 20 },
  modalTitle: { fontFamily: fonts.serif, fontSize: 20, color: colors.ink, marginBottom: 8 },
  modalDesc: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft, marginBottom: 14, lineHeight: 19 },
  input: {
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.sans,
    color: colors.ink,
    marginBottom: 16,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 9 },
  cancelText: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.inkSoft },
  failBtnSolid: { backgroundColor: '#DC2626', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 9 },
});

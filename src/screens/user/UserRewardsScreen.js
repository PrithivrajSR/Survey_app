import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, SafeAreaView,
  TouchableOpacity, Modal, Alert, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { fonts } from '../../theme';
import UserTopSidebar from '../../components/UserTopSidebar';
import { api, formatDate, formatMoney, formatDateTime } from '../../api/client';

const HISTORY_PREVIEW = 5;

const WITHDRAWAL_BADGES = {
  requested: { label: 'Processing', bg: '#FEF3C7', color: '#B45309' },
  paid: { label: 'Paid', bg: '#DCFCE7', color: '#16A34A' },
  failed: { label: 'Failed · Refunded', bg: '#FEE2E2', color: '#DC2626' },
};

function toHistoryItem(t) {
  const amount = Number(t.amount);
  return {
    id: String(t.id),
    title: t.description,
    date: formatDateTime(t.created_at),
    amount: `${amount >= 0 ? '+' : '-'}${formatMoney(Math.abs(amount))}`,
    type: amount >= 0 ? 'earn' : 'redeem',
  };
}

export default function UserRewardsScreen({ navigation }) {
  // Balance State
  const [availableBalance, setAvailableBalance] = useState(0);
  const [totalEarned, setTotalEarned] = useState(0);
  const [surveysRewarded, setSurveysRewarded] = useState(0);
  const [historyData, setHistoryData] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  
  const [voucherModalVisible, setVoucherModalVisible] = useState(false);
  const [withdrawModalVisible, setWithdrawModalVisible] = useState(false);
  
  // Withdrawal State
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [upiId, setUpiId] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [wallet, voucherList] = await Promise.all([api.get('/my/wallet'), api.get('/vouchers')]);
      setAvailableBalance(Number(wallet.balance));
      setTotalEarned(Number(wallet.total_earned));
      setSurveysRewarded(wallet.surveys_rewarded);
      setHistoryData(wallet.transactions.map(toHistoryItem));
      setWithdrawals(wallet.withdrawals || []);
      setVouchers(voucherList);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleRedeem = async (voucher) => {
    if (availableBalance < Number(voucher.cost)) {
      Alert.alert('Insufficient Funds', 'You do not have enough balance to redeem this voucher.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.post(`/vouchers/${voucher.id}/redeem`);
      setVoucherModalVisible(false);
      await load();
      Alert.alert(
        'Redeem Successful! 🎉',
        `You have redeemed a ${result.voucher_name}. Your code is ${result.code}.`,
        [{ text: 'OK' }]
      );
    } catch (e) {
      Alert.alert('Redeem Failed', e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async () => {
    const amountNum = Number(withdrawAmount);
    
    // Quick checks here; the server checks everything again.
    if (!withdrawAmount || isNaN(amountNum)) {
      Alert.alert('Invalid Amount', 'Please enter a valid amount to withdraw.');
      return;
    }
    if (amountNum < 100) {
      Alert.alert('Minimum Limit', 'Minimum withdrawal amount is ₹100.');
      return;
    }
    if (amountNum > availableBalance) {
      Alert.alert('Insufficient Funds', 'You do not have enough available balance.');
      return;
    }
    if (!upiId.trim()) {
      Alert.alert('Missing Info', 'Please enter your UPI ID.');
      return;
    }

    setBusy(true);
    try {
      const result = await api.post('/my/wallet/withdraw', { amount: amountNum, upi_id: upiId.trim() });
      setWithdrawModalVisible(false);
      setWithdrawAmount('');
      setUpiId('');
      await load();
      Alert.alert(
        'Withdrawal Requested ✅',
        `Your request to withdraw ${formatMoney(result.amount)} to UPI ID ${result.upi_id} has been received. It will be processed within 24-48 hours.`
      );
    } catch (e) {
      Alert.alert('Withdrawal Failed', e.message);
    } finally {
      setBusy(false);
    }
  };

  const visibleHistory = showAllHistory ? historyData : historyData.slice(0, HISTORY_PREVIEW);

  return (
    <SafeAreaView style={styles.safe}>
      <UserTopSidebar navigation={navigation} activeRoute="UserRewards" />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        <View style={styles.header}>
          <Text style={styles.title}>My Rewards</Text>
          <Text style={styles.subtitle}>Manage your earnings and redeem vouchers.</Text>
        </View>

        {/* --- BALANCE CARDS --- */}
        <View style={styles.balanceContainer}>
          <View style={styles.mainBalanceCard}>
            <Text style={styles.balanceLabel}>Available Balance</Text>
            <Text style={styles.balanceValue}>{formatMoney(availableBalance)}</Text>
            
            <View style={styles.balanceActionRow}>
              <TouchableOpacity 
                style={styles.actionBtn} 
                onPress={() => setWithdrawModalVisible(true)}
              >
                <Text style={styles.actionBtnText}>💸 Withdraw</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.actionBtn, { backgroundColor: 'rgba(255,255,255,0.2)' }]} 
                onPress={() => setVoucherModalVisible(true)}
              >
                <Text style={styles.actionBtnText}>🎁 Redeem</Text>
              </TouchableOpacity>
            </View>
          </View>
          
          <View style={styles.totalEarnedCard}>
            <Text style={styles.totalEarnedLabel}>Total Earned</Text>
            <Text style={styles.totalEarnedValue}>{formatMoney(totalEarned)}</Text>
            <Text style={styles.totalEarnedSub}>Across {surveysRewarded} {surveysRewarded === 1 ? 'survey' : 'surveys'}</Text>
          </View>
        </View>

        {/* --- GIFT VOUCHERS --- */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>🎁 Redeem Vouchers</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.voucherScroll}>
          {vouchers.length === 0 && !loading && (
            <Text style={styles.historyDate}>No vouchers available right now.</Text>
          )}
          {vouchers.map((voucher) => (
            <TouchableOpacity key={voucher.id} style={styles.voucherCard} onPress={() => setVoucherModalVisible(true)}>
              <View style={styles.voucherIconBox}>
                <Text style={{ fontSize: 28 }}>{voucher.icon}</Text>
              </View>
              <Text style={styles.voucherName}>{voucher.name}</Text>
              <Text style={styles.voucherCost}>{formatMoney(voucher.cost)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* --- WITHDRAWAL STATUS (recent requests) --- */}
        {withdrawals.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>🏦 Withdrawals</Text>
            </View>
            <View style={[styles.historyCard, { marginBottom: 24 }]}>
              {withdrawals.slice(0, 5).map((w, index, shown) => {
                const badge = WITHDRAWAL_BADGES[w.status] || WITHDRAWAL_BADGES.requested;
                return (
                  <View
                    key={w.id}
                    style={[styles.withdrawalRow, index === shown.length - 1 && { borderBottomWidth: 0 }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.withdrawalAmount}>{formatMoney(w.amount)} to {w.upi_id}</Text>
                      <Text style={styles.historyDate}>{formatDate(w.created_at)}</Text>
                    </View>
                    <View style={[styles.withdrawalBadge, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.withdrawalBadgeText, { color: badge.color }]}>{badge.label}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {/* --- REWARD HISTORY --- */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>📜 Reward History</Text>
          {historyData.length > HISTORY_PREVIEW && (
            <TouchableOpacity onPress={() => setShowAllHistory(v => !v)}>
              <Text style={styles.seeAll}>{showAllHistory ? 'Show Less' : 'View All'}</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.historyCard}>
          {loading && <ActivityIndicator color="#A9235C" style={{ paddingVertical: 20 }} />}
          {!loading && !!error && (
            <View style={styles.historyItem}>
              <Text style={[styles.historyDate, { color: '#DC2626', flex: 1 }]}>{error}</Text>
              <TouchableOpacity onPress={load}><Text style={styles.seeAll}>Retry</Text></TouchableOpacity>
            </View>
          )}
          {!loading && !error && historyData.length === 0 && (
            <View style={styles.historyItem}>
              <Text style={styles.historyDate}>No transactions yet. Complete surveys to earn rewards.</Text>
            </View>
          )}
          {visibleHistory.map((item, index) => {
            const isLast = index === visibleHistory.length - 1;
            const isEarn = item.type === 'earn';
            return (
              <View key={item.id} style={[styles.historyItem, !isLast && styles.historyItemBorder]}>
                <View style={[styles.historyIconBox, { backgroundColor: isEarn ? '#DCFCE7' : '#FCE4EF' }]}>
                  <Text style={{ fontSize: 16 }}>{isEarn ? '↓' : '↑'}</Text>
                </View>
                <View style={styles.historyInfo}>
                  <Text style={styles.historyTitle}>{item.title}</Text>
                  <Text style={styles.historyDate}>{item.date}</Text>
                </View>
                <Text style={[styles.historyAmount, { color: isEarn ? '#16A34A' : '#A9235C' }]}>
                  {item.amount}
                </Text>
              </View>
            );
          })}
        </View>

      </ScrollView>

      {/* --- WITHDRAW MONEY MODAL --- */}
      <Modal visible={withdrawModalVisible} transparent animationType="slide" onRequestClose={() => setWithdrawModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Withdraw Money</Text>
              <TouchableOpacity onPress={() => setWithdrawModalVisible(false)}>
                <Text style={{ fontSize: 24, color: '#A9235C' }}>×</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalDesc}>
              Available to withdraw: <Text style={{ fontFamily: fonts.sansBold, color: '#16A34A' }}>{formatMoney(availableBalance)}</Text>
            </Text>

            <Text style={styles.label}>Amount (₹)</Text>
            <TextInput
              style={styles.input}
              placeholder="Min ₹100"
              keyboardType="numeric"
              value={withdrawAmount}
              onChangeText={setWithdrawAmount}
            />

            <View style={styles.upiInfoBox}>
              <Text style={{ fontSize: 20, marginRight: 10 }}>📱</Text>
              <Text style={styles.upiInfoText}>Withdrawals are sent to your UPI ID within 24-48 hours.</Text>
            </View>

            <Text style={styles.label}>UPI ID</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., jane@okhdfcbank"
              autoCapitalize="none"
              value={upiId}
              onChangeText={setUpiId}
            />

            <TouchableOpacity style={styles.submitBtn} onPress={handleWithdraw} disabled={busy}>
              {busy ? <ActivityIndicator color="#FFF" /> : <Text style={styles.submitBtnText}>Confirm Withdrawal</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* --- REDEEM VOUCHER MODAL --- */}
      <Modal visible={voucherModalVisible} transparent animationType="slide" onRequestClose={() => setVoucherModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Redeem Points</Text>
              <TouchableOpacity onPress={() => setVoucherModalVisible(false)}>
                <Text style={{ fontSize: 24, color: '#A9235C' }}>×</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalDesc}>
              Choose a voucher below to redeem using your available balance ({formatMoney(availableBalance)}).
            </Text>

            {busy && <ActivityIndicator color="#A9235C" style={{ marginBottom: 8 }} />}
            {vouchers.map((voucher) => (
              <TouchableOpacity 
                key={voucher.id} 
                style={styles.modalVoucherRow}
                disabled={busy}
                onPress={() => handleRedeem(voucher)}
              >
                <View style={styles.modalVoucherInfo}>
                  <Text style={{ fontSize: 24, marginRight: 12 }}>{voucher.icon}</Text>
                  <Text style={styles.modalVoucherName}>{voucher.name}</Text>
                </View>
                <Text style={styles.modalVoucherCost}>{formatMoney(voucher.cost)}</Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity style={styles.cancelBtn} onPress={() => setVoucherModalVisible(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF3F9' },
  container: { padding: 20, paddingBottom: 40 },
  header: { marginBottom: 20, marginTop: 10 },
  title: { fontFamily: fonts.serif, fontSize: 28, color: '#3A2430', fontWeight: '700' },
  subtitle: { fontFamily: fonts.sans, fontSize: 14, color: '#7A5F6B', marginTop: 4 },

  balanceContainer: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  mainBalanceCard: { flex: 1.5, backgroundColor: '#A9235C', borderRadius: 20, padding: 20, justifyContent: 'center' },
  balanceLabel: { fontFamily: fonts.sans, fontSize: 13, color: 'rgba(255,255,255,0.8)', marginBottom: 4 },
  balanceValue: { fontFamily: fonts.serif, fontSize: 32, color: '#FFF', fontWeight: '700', marginBottom: 16 },
  
  balanceActionRow: { flexDirection: 'row', gap: 8 },
  actionBtn: { backgroundColor: '#FFF', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, flex: 1, alignItems: 'center' },
  actionBtnText: { fontFamily: fonts.sansBold, fontSize: 12, color: '#A9235C' },

  totalEarnedCard: { flex: 1, backgroundColor: '#FFF', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#FCE4EF', justifyContent: 'center' },
  totalEarnedLabel: { fontFamily: fonts.sans, fontSize: 12, color: '#7A5F6B', marginBottom: 4 },
  totalEarnedValue: { fontFamily: fonts.serif, fontSize: 24, color: '#3A2430', fontWeight: '700', marginBottom: 4 },
  totalEarnedSub: { fontFamily: fonts.sans, fontSize: 11, color: '#16A34A', fontWeight: '600' },

  withdrawalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#FCE4EF',
  },
  withdrawalAmount: { fontFamily: fonts.sansBold, fontSize: 14, color: '#3A2430', marginBottom: 2 },
  withdrawalBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, marginLeft: 10 },
  withdrawalBadgeText: { fontFamily: fonts.sansBold, fontSize: 11 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sectionTitle: { fontFamily: fonts.sansBold, fontSize: 16, color: '#3A2430' },
  seeAll: { fontFamily: fonts.sansBold, fontSize: 13, color: '#A9235C' },

  voucherScroll: { gap: 12, paddingBottom: 24 },
  voucherCard: { width: 120, backgroundColor: '#FFF', borderRadius: 16, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#FCE4EF' },
  voucherIconBox: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#FFF3F9', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  voucherName: { fontFamily: fonts.sansBold, fontSize: 12, color: '#3A2430', textAlign: 'center', marginBottom: 4 },
  voucherCost: { fontFamily: fonts.sans, fontSize: 11, color: '#7A5F6B' },

  historyCard: { backgroundColor: '#FFF', borderRadius: 20, borderWidth: 1, borderColor: '#FCE4EF', paddingHorizontal: 20 },
  historyItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16 },
  historyItemBorder: { borderBottomWidth: 1, borderBottomColor: '#FFF3F9' },
  historyIconBox: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  historyInfo: { flex: 1 },
  historyTitle: { fontFamily: fonts.sansBold, fontSize: 14, color: '#3A2430', marginBottom: 2 },
  historyDate: { fontFamily: fonts.sans, fontSize: 12, color: '#7A5F6B' },
  historyAmount: { fontFamily: fonts.sansBold, fontSize: 15 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontFamily: fonts.serif, fontSize: 22, color: '#3A2430', fontWeight: '700' },
  modalDesc: { fontFamily: fonts.sans, fontSize: 14, color: '#7A5F6B', marginBottom: 20, lineHeight: 20 },
  
  label: { fontFamily: fonts.sansBold, fontSize: 13, color: '#3A2430', marginBottom: 8, marginTop: 10 },
  input: { backgroundColor: '#FFF3F9', borderWidth: 1, borderColor: '#FCE4EF', borderRadius: 12, padding: 14, fontFamily: fonts.sans, fontSize: 15, color: '#3A2430', marginBottom: 16 },
  
  upiInfoBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0FDF4', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#DCFCE7', marginBottom: 16 },
  upiInfoText: { fontFamily: fonts.sansMedium, fontSize: 13, color: '#16A34A', flex: 1 },

  submitBtn: { backgroundColor: '#A9235C', paddingVertical: 16, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  submitBtnText: { fontFamily: fonts.sansBold, fontSize: 15, color: '#FFF' },

  modalVoucherRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#FCE4EF' },
  modalVoucherInfo: { flexDirection: 'row', alignItems: 'center' },
  modalVoucherName: { fontFamily: fonts.sansBold, fontSize: 15, color: '#3A2430' },
  modalVoucherCost: { fontFamily: fonts.sansBold, fontSize: 14, color: '#A9235C' },
  cancelBtn: { marginTop: 24, backgroundColor: '#FFF3F9', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  cancelText: { fontFamily: fonts.sansBold, fontSize: 14, color: '#A9235C' },
});
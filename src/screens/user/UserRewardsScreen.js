import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, SafeAreaView,
  TouchableOpacity, Modal, Alert, TextInput, KeyboardAvoidingView, Platform
} from 'react-native';
import { fonts } from '../../theme';
import UserTopSidebar from '../../components/UserTopSidebar';

// --- MOCK DATA ---
const INITIAL_HISTORY = [
  { id: '1', title: 'Reward for Shopping Survey', date: 'Today, 2:30 PM', amount: '+₹20', type: 'earn' },
  { id: '2', title: 'Withdrawal to UPI', date: 'Yesterday, 10:15 AM', amount: '-₹200', type: 'redeem' },
  { id: '3', title: 'Reward for Tech Survey', date: '15 Nov 2026', amount: '+₹30', type: 'earn' },
  { id: '4', title: 'Reward for Food Survey', date: '12 Nov 2026', amount: '+₹15', type: 'earn' },
  { id: '5', title: 'Redeemed Amazon Voucher', date: '05 Nov 2026', amount: '-₹500', type: 'redeem' },
];

const VOUCHERS = [
  { id: '1', name: 'Amazon Gift Card', cost: 500, icon: '🛒' },
  { id: '2', name: 'Google Play Voucher', cost: 300, icon: '🎮' },
  { id: '3', name: 'Starbucks Coffee', cost: 200, icon: '☕' },
  { id: '4', name: 'Uber Ride Credit', cost: 400, icon: '🚗' },
];

export default function UserRewardsScreen({ navigation }) {
  // Balance State
  const [availableBalance, setAvailableBalance] = useState(1250);
  const [historyData, setHistoryData] = useState(INITIAL_HISTORY);
  
  const [voucherModalVisible, setVoucherModalVisible] = useState(false);
  const [withdrawModalVisible, setWithdrawModalVisible] = useState(false);
  
  // Withdrawal State
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [upiId, setUpiId] = useState('');

  const handleRedeem = (voucherName, cost) => {
    if (availableBalance < cost) {
      Alert.alert('Insufficient Funds', 'You do not have enough balance to redeem this voucher.');
      return;
    }

    // ✅ Deduct balance using functional state update
    setAvailableBalance(prev => {
      const newBalance = prev - cost;
      console.log("New Balance after Redeem:", newBalance);
      return newBalance;
    });

    // Add to history
    const newHistoryItem = {
      id: Date.now().toString(),
      title: `Redeemed ${voucherName}`,
      date: 'Just now',
      amount: `-₹${cost}`,
      type: 'redeem'
    };
    setHistoryData(prev => [newHistoryItem, ...prev]);

    setVoucherModalVisible(false);
    Alert.alert(
      'Redeem Successful! 🎉',
      `You have successfully redeemed a ${voucherName}. It has been sent to your email.`,
      [{ text: 'OK' }]
    );
  };

  const handleWithdraw = () => {
    const amountNum = Number(withdrawAmount);
    
    // Validation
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

    // ✅ Deduct balance using functional state update
    setAvailableBalance(prev => {
      const newBalance = prev - amountNum;
      console.log("New Balance after Withdrawal:", newBalance);
      return newBalance;
    });

    // Add to history
    const newHistoryItem = {
      id: Date.now().toString(),
      title: 'Withdrawal to UPI',
      date: 'Just now',
      amount: `-₹${amountNum}`,
      type: 'redeem'
    };
    setHistoryData(prev => [newHistoryItem, ...prev]);

    // Close Modal & Reset form
    setWithdrawModalVisible(false);
    setWithdrawAmount('');
    setUpiId('');
    
    Alert.alert(
      'Withdrawal Requested ✅',
      `Your request to withdraw ₹${amountNum} to UPI ID ${upiId} has been initiated. It will be processed within 24-48 hours.`
    );
  };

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
            <Text style={styles.balanceValue}>₹{availableBalance.toLocaleString('en-IN')}</Text>
            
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
            <Text style={styles.totalEarnedValue}>₹2,450</Text>
            <Text style={styles.totalEarnedSub}>Across 18 surveys</Text>
          </View>
        </View>

        {/* --- GIFT VOUCHERS --- */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>🎁 Redeem Vouchers</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.voucherScroll}>
          {VOUCHERS.map((voucher) => (
            <TouchableOpacity key={voucher.id} style={styles.voucherCard} onPress={() => setVoucherModalVisible(true)}>
              <View style={styles.voucherIconBox}>
                <Text style={{ fontSize: 28 }}>{voucher.icon}</Text>
              </View>
              <Text style={styles.voucherName}>{voucher.name}</Text>
              <Text style={styles.voucherCost}>{voucher.cost} pts</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* --- REWARD HISTORY --- */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>📜 Reward History</Text>
          <TouchableOpacity><Text style={styles.seeAll}>View All</Text></TouchableOpacity>
        </View>

        <View style={styles.historyCard}>
          {historyData.map((item, index) => {
            const isLast = index === historyData.length - 1;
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
              Available to withdraw: <Text style={{ fontFamily: fonts.sansBold, color: '#16A34A' }}>₹{availableBalance.toLocaleString('en-IN')}</Text>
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
              <Text style={styles.upiInfoText}>Withdrawals are processed instantly via UPI.</Text>
            </View>

            <Text style={styles.label}>UPI ID</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., jane@okhdfcbank"
              autoCapitalize="none"
              value={upiId}
              onChangeText={setUpiId}
            />

            <TouchableOpacity style={styles.submitBtn} onPress={handleWithdraw}>
              <Text style={styles.submitBtnText}>Confirm Withdrawal</Text>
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
              Choose a voucher below to redeem using your available balance (₹{availableBalance.toLocaleString('en-IN')}).
            </Text>

            {VOUCHERS.map((voucher) => (
              <TouchableOpacity 
                key={voucher.id} 
                style={styles.modalVoucherRow}
                onPress={() => handleRedeem(voucher.name, voucher.cost)}
              >
                <View style={styles.modalVoucherInfo}>
                  <Text style={{ fontSize: 24, marginRight: 12 }}>{voucher.icon}</Text>
                  <Text style={styles.modalVoucherName}>{voucher.name}</Text>
                </View>
                <Text style={styles.modalVoucherCost}>{voucher.cost} pts</Text>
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
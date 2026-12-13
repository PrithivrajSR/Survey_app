import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, SafeAreaView,
  TouchableOpacity, Modal,
} from 'react-native';
import { fonts } from '../../theme';
import UserTopSidebar from '../../components/UserTopSidebar';

// --- MOCK DATA ---
const ALL_RESPONSES = [
  { 
    id: '1', 
    survey: 'Shopping Preferences 2026', 
    date: '12 Jan 2025', 
    status: 'Approved', 
    rewardStatus: 'Credited',
    rewardAmount: '₹20', 
    feedback: 'Your response was highly detailed. Thank you!'
  },
  { 
    id: '2', 
    survey: 'Tech Usage Trends', 
    date: '10 Jan 2025', 
    status: 'Under Review', 
    rewardStatus: 'Pending',
    rewardAmount: '₹30', 
    feedback: 'Our team is currently reviewing your response for quality assurance.'
  },
  { 
    id: '3', 
    survey: 'Food Habits Survey', 
    date: '05 Jan 2025', 
    status: 'Submitted', 
    rewardStatus: 'Pending',
    rewardAmount: '₹15', 
    feedback: 'Response submitted successfully. Awaiting initial review.'
  },
  { 
    id: '4', 
    survey: 'Lifestyle Choices', 
    date: '02 Jan 2025', 
    status: 'Rejected', 
    rewardStatus: 'Not Eligible',
    rewardAmount: '₹0', 
    feedback: 'Response flagged as duplicate. You have already completed this survey with a different account.'
  },
];

const TABS = ['All', 'Submitted', 'Under Review', 'Approved', 'Rejected'];

export default function UserResponsesScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState('All');
  const [selectedResponse, setSelectedResponse] = useState(null);

  // Filter Logic
  const filteredResponses = ALL_RESPONSES.filter(res => {
    if (activeTab === 'All') return true;
    return res.status === activeTab;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Approved': return { bg: '#DCFCE7', text: '#16A34A' };
      case 'Under Review': return { bg: '#F3E8FF', text: '#7E22CE' };
      case 'Submitted': return { bg: '#E0F2FE', text: '#0284C7' };
      case 'Rejected': return { bg: '#FEE2E2', text: '#DC2626' };
      default: return { bg: '#F3F4F6', text: '#4B5563' };
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <UserTopSidebar navigation={navigation} activeRoute="UserResponses" />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        <View style={styles.header}>
          <Text style={styles.title}>My Responses</Text>
          <Text style={styles.subtitle}>Track the status of your submitted surveys.</Text>
        </View>

        {/* --- SCROLLABLE TABS --- */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabContainer}>
          {TABS.map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tabBtn, activeTab === tab && styles.tabBtnActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* --- RESPONSES LIST --- */}
        <View style={styles.tableCard}>
          {filteredResponses.length === 0 ? (
            <View style={{padding: 40, alignItems: 'center'}}>
              <Text style={{fontSize: 40, marginBottom: 12}}>📭</Text>
              <Text style={{fontFamily: fonts.sansBold, color: '#7A5F6B'}}>No {activeTab} Responses Found</Text>
            </View>
          ) : (
            filteredResponses.map((res, index) => {
              const isLast = index === filteredResponses.length - 1;
              const badge = getStatusBadge(res.status);
              return (
                <TouchableOpacity 
                  key={res.id} 
                  style={[styles.row, !isLast && styles.rowBorder]}
                  onPress={() => setSelectedResponse(res)}
                >
                  <View style={{flex: 1, paddingRight: 10}}>
                    <Text style={styles.surveyTitle}>{res.survey}</Text>
                    <Text style={styles.dateText}>Submitted: {res.date}</Text>
                  </View>
                  <View style={{alignItems: 'flex-end'}}>
                    <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.badgeText, { color: badge.text }]}>{res.status}</Text>
                    </View>
                    <Text style={[
                      styles.rewardText, 
                      { color: res.rewardStatus === 'Credited' ? '#16A34A' : res.rewardStatus === 'Not Eligible' ? '#DC2626' : '#7A5F6B' }
                    ]}>
                      {res.rewardStatus}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>

      </ScrollView>

      {/* --- DETAILS MODAL --- */}
      {selectedResponse && (
        <Modal visible={true} transparent animationType="slide" onRequestClose={() => setSelectedResponse(null)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Response Details</Text>
                <TouchableOpacity onPress={() => setSelectedResponse(null)}>
                  <Text style={{ fontSize: 24, color: '#A9235C' }}>×</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.modalSurvey}>{selectedResponse.survey}</Text>
              <Text style={styles.modalDate}>Submitted on {selectedResponse.date}</Text>

              <View style={{flexDirection: 'row', gap: 12, marginVertical: 16}}>
                <View style={[styles.badge, { backgroundColor: getStatusBadge(selectedResponse.status).bg }]}>
                  <Text style={[styles.badgeText, { color: getStatusBadge(selectedResponse.status).text }]}>
                    {selectedResponse.status}
                  </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: selectedResponse.rewardStatus === 'Credited' ? '#DCFCE7' : '#F3F4F6' }]}>
                  <Text style={[styles.badgeText, { color: selectedResponse.rewardStatus === 'Credited' ? '#16A34A' : '#4B5563' }]}>
                    Reward: {selectedResponse.rewardStatus}
                  </Text>
                </View>
              </View>

              <Text style={styles.label}>Reward Amount</Text>
              <Text style={[styles.modalReward, { color: selectedResponse.rewardStatus === 'Credited' ? '#16A34A' : '#7A5F6B' }]}>
                {selectedResponse.rewardAmount}
              </Text>

              <Text style={styles.label}>
                {selectedResponse.status === 'Rejected' ? 'Reason for Rejection' : 'Admin / Company Feedback'}
              </Text>
              
              <View style={[
                styles.feedbackBox, 
                selectedResponse.status === 'Rejected' && { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }
              ]}>
                <Text style={[
                  styles.feedbackText,
                  selectedResponse.status === 'Rejected' && { color: '#991B1B' }
                ]}>
                  {selectedResponse.feedback}
                </Text>
              </View>

              <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedResponse(null)}>
                <Text style={styles.closeBtnText}>Close</Text>
              </TouchableOpacity>

            </View>
          </View>
        </Modal>
      )}

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF3F9' },
  container: { padding: 20, paddingBottom: 40 },
  
  header: { marginBottom: 20, marginTop: 10 },
  title: { fontFamily: fonts.serif, fontSize: 28, color: '#3A2430', fontWeight: '700' },
  subtitle: { fontFamily: fonts.sans, fontSize: 14, color: '#7A5F6B', marginTop: 4 },

  // Tabs
  tabContainer: { gap: 10, paddingBottom: 20 },
  tabBtn: { backgroundColor: '#FFF', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#FCE4EF' },
  tabBtnActive: { backgroundColor: '#A9235C', borderColor: '#A9235C' },
  tabText: { fontFamily: fonts.sansBold, fontSize: 13, color: '#7A5F6B' },
  tabTextActive: { color: '#FFF' },

  // Table List
  tableCard: { backgroundColor: '#FFF', borderRadius: 20, borderWidth: 1, borderColor: '#FCE4EF', paddingHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#FFF3F9' },
  surveyTitle: { fontFamily: fonts.sansBold, fontSize: 15, color: '#3A2430', marginBottom: 4 },
  dateText: { fontFamily: fonts.sans, fontSize: 12, color: '#7A5F6B' },
  
  // Badges
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginBottom: 4 },
  badgeText: { fontFamily: fonts.sansBold, fontSize: 11 },
  rewardText: { fontFamily: fonts.sansBold, fontSize: 12 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontFamily: fonts.serif, fontSize: 22, color: '#3A2430', fontWeight: '700' },
  modalSurvey: { fontFamily: fonts.sansBold, fontSize: 18, color: '#3A2430' },
  modalDate: { fontFamily: fonts.sans, fontSize: 13, color: '#7A5F6B', marginTop: 4 },
  
  label: { fontFamily: fonts.sansBold, fontSize: 13, color: '#3A2430', marginTop: 16, marginBottom: 8 },
  modalReward: { fontFamily: fonts.serif, fontSize: 24, fontWeight: '700' },
  
  feedbackBox: { backgroundColor: '#FFF3F9', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#FCE4EF' },
  feedbackText: { fontFamily: fonts.sans, fontSize: 14, color: '#3A2430', lineHeight: 22 },

  closeBtn: { backgroundColor: '#A9235C', paddingVertical: 16, borderRadius: 12, alignItems: 'center', marginTop: 24 },
  closeBtnText: { fontFamily: fonts.sansBold, fontSize: 15, color: '#FFF' },
});
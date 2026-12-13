import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { fonts } from '../../theme';
import { api, formatDate } from '../../api/client';
import UserTopSidebar from '../../components/UserTopSidebar';

// --- MOCK DATA ---
const FAQS = [
  {
    id: '1',
    question: 'How do I earn rewards?',
    answer: 'You earn rewards by completing surveys. The reward amount is specified on each survey card. Once your response is approved, the amount is credited to your wallet.',
  },
  {
    id: '2',
    question: 'Why was my response rejected?',
    answer: 'Responses are typically rejected for providing inconsistent answers, speeding through the survey, or failing an attention check. Always answer honestly and thoughtfully.',
  },
  {
    id: '3',
    question: 'How long does approval take?',
    answer: 'Most responses are reviewed and approved within 24 to 48 hours. You will receive a notification once the status changes.',
  },
];

const TOPICS = ['Payment Issue', 'Survey Bug', 'Account Issue', 'Other'];

export default function UserHelpSupportScreen({ navigation }) {
  const [openFaqId, setOpenFaqId] = useState(null);
  const [activeModal, setActiveModal] = useState(null); // 'ticket' or 'issue'
  const [ticketTopic, setTicketTopic] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');

  const toggleFaq = (id) => {
    setOpenFaqId(prev => (prev === id ? null : id));
  };

  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [ticketsError, setTicketsError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadTickets = useCallback(async () => {
    setTicketsError('');
    try {
      setTickets(await api.get('/support/tickets'));
    } catch (e) {
      setTicketsError(e.message);
    } finally {
      setLoadingTickets(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTickets();
    }, [loadTickets])
  );

  const handleSubmitTicket = async () => {
    if (!ticketTopic || !ticketMessage.trim()) {
      Alert.alert('Missing Info', 'Please select a topic and describe your issue.');
      return;
    }
    setSubmitting(true);
    try {
      const ticket = await api.post('/support/tickets', { topic: ticketTopic, message: ticketMessage.trim() });
      setTickets(prev => [ticket, ...prev]);
      Alert.alert(
        'Success',
        `Your ticket ${ticket.code} has been submitted! Our support team will get back to you within 24 hours.`
      );
      setActiveModal(null);
      setTicketTopic('');
      setTicketMessage('');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* --- HORIZONTAL SIDEBAR --- */}
      <UserTopSidebar navigation={navigation} activeRoute="UserHelpSupport" />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        {/* --- HEADER --- */}
        <View style={styles.header}>
          <Text style={styles.title}>Help & Support</Text>
          <Text style={styles.subtitle}>We're here to help you.</Text>
        </View>

        {/* --- QUICK ACTIONS --- */}
        <View style={styles.actionRow}>
          <TouchableOpacity 
            style={[styles.actionCard, { backgroundColor: '#FCE4EF' }]}
            onPress={() => setActiveModal('ticket')}
          >
            <Text style={{ fontSize: 28, marginBottom: 8 }}>💬</Text>
            <Text style={styles.actionTitle}>Contact{'\n'}Support</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.actionCard, { backgroundColor: '#FEF3C7' }]}
            onPress={() => setActiveModal('issue')}
          >
            <Text style={{ fontSize: 28, marginBottom: 8 }}>⚠️</Text>
            <Text style={styles.actionTitle}>Report{'\n'}an Issue</Text>
          </TouchableOpacity>
        </View>

        {/* --- FAQs --- */}
        <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>
        <View style={styles.faqCard}>
          {FAQS.map((faq, index) => {
            const isOpen = openFaqId === faq.id;
            const isLast = index === FAQS.length - 1;
            return (
              <View key={faq.id} style={[styles.faqItem, !isLast && styles.faqBorder]}>
                <TouchableOpacity style={styles.faqQuestion} onPress={() => toggleFaq(faq.id)}>
                  <Text style={styles.faqQuestionText}>{faq.question}</Text>
                  <Text style={styles.faqIcon}>{isOpen ? '−' : '+'}</Text>
                </TouchableOpacity>
                {isOpen && (
                  <View style={styles.faqAnswer}>
                    <Text style={styles.faqAnswerText}>{faq.answer}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* --- MY TICKETS --- */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Support Tickets</Text>
        </View>
        <View style={styles.ticketCard}>
          {loadingTickets ? (
            <ActivityIndicator color="#A9235C" style={{ paddingVertical: 16 }} />
          ) : ticketsError ? (
            <View style={styles.ticketItem}>
              <Text style={[styles.ticketMeta, { flex: 1 }]}>{ticketsError}</Text>
              <TouchableOpacity onPress={loadTickets}>
                <Text style={styles.ticketSubject}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : tickets.length === 0 ? (
            <View style={styles.ticketItem}>
              <Text style={styles.ticketMeta}>You haven't raised any support tickets yet.</Text>
            </View>
          ) : (
            tickets.map((ticket, index) => {
              const isLast = index === tickets.length - 1;
              const isResolved = ticket.status === 'resolved';
              return (
                <View key={ticket.id} style={[styles.ticketItem, !isLast && styles.faqBorder]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.ticketSubject}>{ticket.topic}</Text>
                    <Text style={styles.ticketMeta} numberOfLines={1}>{ticket.message}</Text>
                    <Text style={styles.ticketMeta}>{ticket.code} • {formatDate(ticket.created_at)}</Text>
                  </View>
                  <View style={[styles.ticketBadge, { backgroundColor: isResolved ? '#DCFCE7' : '#FEF3C7' }]}>
                    <Text style={[styles.ticketBadgeText, { color: isResolved ? '#16A34A' : '#D97706' }]}>
                      {isResolved ? 'Resolved' : 'Pending'}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* --- LEGAL LINKS --- */}
        <View style={styles.legalRow}>
          <TouchableOpacity onPress={() => Alert.alert('Terms', 'Opening Terms & Conditions...')}>
            <Text style={styles.legalText}>Terms & Conditions</Text>
          </TouchableOpacity>
          <Text style={styles.legalDot}>•</Text>
          <TouchableOpacity onPress={() => Alert.alert('Privacy', 'Opening Privacy Policy...')}>
            <Text style={styles.legalText}>Privacy Policy</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>

      {/* --- TICKET MODAL --- */}
      <Modal visible={!!activeModal} transparent animationType="slide" onRequestClose={() => setActiveModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {activeModal === 'ticket' ? 'Contact Support' : 'Report an Issue'}
              </Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <Text style={{ fontSize: 24, color: '#A9235C' }}>×</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Topic</Text>
            <View style={styles.topicsWrap}>
              {TOPICS.map(topic => (
                <TouchableOpacity 
                  key={topic} 
                  style={[styles.topicChip, ticketTopic === topic && styles.topicChipActive]}
                  onPress={() => setTicketTopic(topic)}
                >
                  <Text style={[styles.topicText, ticketTopic === topic && styles.topicTextActive]}>
                    {topic}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Please describe your issue in detail..."
              placeholderTextColor="#9CA3AF"
              multiline
              value={ticketMessage}
              onChangeText={setTicketMessage}
            />

            <TouchableOpacity style={[styles.submitBtn, submitting && { opacity: 0.6 }]} onPress={handleSubmitTicket} disabled={submitting}>
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>Submit Ticket</Text>
              )}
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

  // Quick Actions
  actionRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  actionCard: { flex: 1, borderRadius: 20, padding: 20, alignItems: 'center', justifyContent: 'center' },
  actionTitle: { fontFamily: fonts.sansBold, fontSize: 14, color: '#3A2430', textAlign: 'center' },

  // Sections
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sectionTitle: { fontFamily: fonts.sansBold, fontSize: 18, color: '#3A2430', marginBottom: 16 },

  // FAQ
  faqCard: { backgroundColor: '#FFF', borderRadius: 20, paddingHorizontal: 20, borderWidth: 1, borderColor: '#FCE4EF', marginBottom: 24 },
  faqItem: { paddingVertical: 16 },
  faqBorder: { borderBottomWidth: 1, borderBottomColor: '#FFF3F9' },
  faqQuestion: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  faqQuestionText: { fontFamily: fonts.sansBold, fontSize: 14, color: '#3A2430', flex: 1, paddingRight: 10 },
  faqIcon: { fontSize: 20, color: '#A9235C', fontWeight: 'bold' },
  faqAnswer: { marginTop: 12 },
  faqAnswerText: { fontFamily: fonts.sans, fontSize: 13, color: '#7A5F6B', lineHeight: 20 },

  // My Tickets
  ticketCard: { backgroundColor: '#FFF', borderRadius: 20, paddingHorizontal: 20, borderWidth: 1, borderColor: '#FCE4EF', marginBottom: 24 },
  ticketItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16 },
  ticketSubject: { fontFamily: fonts.sansBold, fontSize: 14, color: '#3A2430', marginBottom: 4 },
  ticketMeta: { fontFamily: fonts.sans, fontSize: 12, color: '#7A5F6B' },
  ticketBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  ticketBadgeText: { fontFamily: fonts.sansBold, fontSize: 11 },

  // Legal
  legalRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 10 },
  legalText: { fontFamily: fonts.sansMedium, fontSize: 13, color: '#A9235C' },
  legalDot: { color: '#FCE4EF', fontSize: 16 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontFamily: fonts.serif, fontSize: 22, color: '#3A2430', fontWeight: '700' },
  
  label: { fontFamily: fonts.sansBold, fontSize: 13, color: '#3A2430', marginBottom: 10, marginTop: 10 },
  topicsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  topicChip: { backgroundColor: '#FFF3F9', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#FCE4EF' },
  topicChipActive: { backgroundColor: '#A9235C', borderColor: '#A9235C' },
  topicText: { fontFamily: fonts.sansMedium, fontSize: 12, color: '#7A5F6B' },
  topicTextActive: { color: '#FFF', fontFamily: fonts.sansBold },
  
  textInput: { backgroundColor: '#FFF3F9', borderWidth: 1, borderColor: '#FCE4EF', borderRadius: 12, padding: 16, fontFamily: fonts.sans, fontSize: 14, color: '#3A2430', minHeight: 100, textAlignVertical: 'top', marginBottom: 20 },
  
  submitBtn: { backgroundColor: '#A9235C', paddingVertical: 16, borderRadius: 12, alignItems: 'center' },
  submitBtnText: { fontFamily: fonts.sansBold, fontSize: 15, color: '#FFF' },
});
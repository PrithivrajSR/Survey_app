import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  Modal,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { colors, fonts } from '../../theme';
import { api } from '../../api/client';

// --- FAQ DATA ---
const FAQS = [
  {
    id: '1',
    question: 'How do I publish a survey?',
    answer:
      'Go to the "Create Survey" page, fill in all required details including the title, target responses, and reward amount. Once you are on Step 3, click the "Publish Survey" button to make it live.',
  },
  {
    id: '2',
    question: 'How do I get more responses?',
    answer:
      'Ensure your reward amount is competitive. You can also share your survey link directly with your target audience using the "Share Link" button on the Published Surveys page.',
  },
  {
    id: '3',
    question: 'Can I edit a survey after it is published?',
    answer:
      'No, you cannot edit questions once a survey is live to ensure data integrity. However, you can duplicate the survey, make changes, and publish it as a new version.',
  },
  {
    id: '4',
    question: 'How are participant rewards paid?',
    answer:
      'When you approve a participant\'s response, the reward is credited directly to their BloomSurvey wallet.',
  },
];

// --- TOPIC OPTIONS ---
const TOPICS = [
  { label: 'Technical Issue', value: 'technical' },
  { label: 'Billing & Rewards', value: 'billing' },
  { label: 'Survey Creation Help', value: 'survey' },
  { label: 'Other', value: 'other' },
];

export default function HelpSupportScreen({ navigation }) {
  const [openFaqId, setOpenFaqId] = useState(null);
  const [topic, setTopic] = useState(null);
  const [message, setMessage] = useState('');
  const [topicModalVisible, setTopicModalVisible] = useState(false);

  const toggleFaq = (id) => {
    setOpenFaqId(prev => (prev === id ? null : id));
  };

  const [submitting, setSubmitting] = useState(false);

  const submitTicket = async () => {
    if (!topic) {
      Alert.alert('Missing Info', 'Please select a topic before submitting.');
      return;
    }
    if (!message.trim()) {
      Alert.alert('Missing Info', 'Please describe your issue.');
      return;
    }

    setSubmitting(true);
    try {
      const label = TOPICS.find(t => t.value === topic)?.label || topic;
      const ticket = await api.post('/support/tickets', { topic: label, message: message.trim() });
      setTopic(null);
      setMessage('');
      Alert.alert(
        'Request Submitted',
        `Support ticket ${ticket.code} submitted successfully!\n\nOur team has received your request and will contact you at your registered email address shortly.`
      );
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedTopicLabel =
    TOPICS.find(t => t.value === topic)?.label || 'Select a topic...';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Page Header */}
        <View style={styles.pageHeader}>
          <Text style={styles.h1}>Help & Support</Text>
          <Text style={styles.subtitle}>
            We're here to help you get the most out of BloomSurvey.
          </Text>
        </View>

        {/* FAQ Section */}
        <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>

        <View style={styles.faqList}>
          {FAQS.map((faq, index) => {
            const isOpen = openFaqId === faq.id;
            const isLast = index === FAQS.length - 1;
            return (
              <View
                key={faq.id}
                style={[styles.faqItem, !isLast && styles.faqItemBorder]}
              >
                <TouchableOpacity
                  style={styles.faqQuestion}
                  onPress={() => toggleFaq(faq.id)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.faqQuestionText}>{faq.question}</Text>
                  <Text style={styles.faqIcon}>{isOpen ? '×' : '+'}</Text>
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

        {/* Quick Resources */}
        <Text style={styles.sectionTitle}>Quick Resources</Text>

        <TouchableOpacity
          style={styles.quickCard}
          onPress={() => Alert.alert('Download', 'Downloading User Guide PDF...')}
          activeOpacity={0.7}
        >
          <View style={[styles.quickIcon, { backgroundColor: colors.purpleBg }]}>
            <Text style={{ color: colors.purple, fontSize: 22 }}>📖</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.quickTitle}>User Guide</Text>
            <Text style={styles.quickDesc}>
              Download the full PDF manual for creators.
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickCard}
          onPress={() => Alert.alert('Status', 'Opening system status page...')}
          activeOpacity={0.7}
        >
          <View style={[styles.quickIcon, { backgroundColor: colors.successBg }]}>
            <Text style={{ color: colors.success, fontSize: 22 }}>⚙️</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.quickTitle}>System Status</Text>
            <Text style={styles.quickDesc}>
              Check if all BloomSurvey services are operational.
            </Text>
          </View>
        </TouchableOpacity>

        {/* Contact Support */}
        <Text style={styles.sectionTitle}>Contact Support</Text>

        <View style={styles.contactCard}>
          <Text style={styles.contactDesc}>
            Can't find what you're looking for? Fill out the form below and our
            team will get back to you within 24 hours.
          </Text>

          <Text style={styles.label}>Subject</Text>
          <TouchableOpacity
            style={styles.selectBox}
            onPress={() => setTopicModalVisible(true)}
          >
            <Text
              style={[
                styles.selectText,
                !topic && { color: colors.inkSoft },
              ]}
            >
              {selectedTopicLabel}
            </Text>
            <Text style={{ color: colors.inkSoft }}>▾</Text>
          </TouchableOpacity>

          <Text style={styles.label}>Message</Text>
          <TextInput
            style={[styles.input, styles.textarea]}
            value={message}
            onChangeText={setMessage}
            placeholder="Please describe your issue in detail..."
            placeholderTextColor={colors.inkSoft}
            multiline
          />

          <TouchableOpacity style={[styles.btnPrimary, submitting && { opacity: 0.6 }]} onPress={submitTicket} disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.btnPrimaryText}>Submit Request</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Illustration */}
        <View style={styles.illustration}>
          <Text style={{ fontSize: 70, marginBottom: 15 }}>👩‍💻</Text>
          <Text style={styles.illustrationTitle}>We're online!</Text>
          <Text style={styles.illustrationDesc}>
            Average response time: <Text style={{ fontWeight: '700' }}>2 hours</Text>
          </Text>
        </View>
      </ScrollView>

      {/* Topic Selection Modal */}
      <Modal
        visible={topicModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTopicModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setTopicModalVisible(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select a Topic</Text>
            {TOPICS.map((t, index) => {
              const selected = topic === t.value;
              const isLast = index === TOPICS.length - 1;
              return (
                <TouchableOpacity
                  key={t.value}
                  style={[
                    styles.topicRow,
                    !isLast && styles.topicRowBorder,
                    selected && { backgroundColor: colors.roseSoft },
                  ]}
                  onPress={() => {
                    setTopic(t.value);
                    setTopicModalVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.topicText,
                      selected && { color: colors.rose, fontWeight: '700' },
                    ]}
                  >
                    {t.label}
                  </Text>
                  {selected && <Text style={{ color: colors.rose }}>✓</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

// --- STYLES ---
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  container: { padding: 20, paddingBottom: 40 },

  pageHeader: { marginBottom: 24 },
  h1: {
    fontFamily: fonts.serif,
    fontSize: 26,
    color: colors.ink,
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.inkSoft,
  },

  sectionTitle: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: colors.ink,
    marginBottom: 14,
    marginTop: 8,
  },

  // FAQ
  faqList: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    marginBottom: 28,
    overflow: 'hidden',
  },
  faqItem: {},
  faqItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  faqQuestion: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  faqQuestionText: {
    flex: 1,
    fontFamily: fonts.sansBold,
    fontSize: 14,
    color: colors.ink,
    paddingRight: 12,
  },
  faqIcon: {
    fontSize: 22,
    color: colors.rose,
    fontWeight: '600',
  },
  faqAnswer: {
    paddingHorizontal: 18,
    paddingBottom: 16,
    backgroundColor: colors.paper,
  },
  faqAnswerText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.inkSoft,
    lineHeight: 20,
  },

  // Quick Resource Cards
  quickCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 18,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    marginBottom: 12,
  },
  quickIcon: {
    width: 50,
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 15,
    color: colors.ink,
    marginBottom: 4,
  },
  quickDesc: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.inkSoft,
    lineHeight: 17,
  },

  // Contact Form
  contactCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 18,
    marginBottom: 24,
  },
  contactDesc: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.inkSoft,
    lineHeight: 19,
    marginBottom: 16,
  },
  label: {
    fontFamily: fonts.sansBold,
    fontSize: 13,
    color: colors.ink,
    marginBottom: 6,
    marginTop: 6,
  },
  selectBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.white,
    marginBottom: 14,
  },
  selectText: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.ink,
  },
  input: {
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 8,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.ink,
    marginBottom: 14,
  },
  textarea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  btnPrimary: {
    backgroundColor: colors.rose,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 4,
  },
  btnPrimaryText: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
    color: colors.white,
  },

  // Illustration
  illustration: {
    backgroundColor: colors.roseSoft,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
  },
  illustrationTitle: {
    fontFamily: fonts.serif,
    fontSize: 20,
    color: colors.ink,
    marginBottom: 6,
  },
  illustrationDesc: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.inkSoft,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 30,
  },
  modalContent: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 20,
  },
  modalTitle: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: colors.ink,
    marginBottom: 12,
  },
  topicRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  topicRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  topicText: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.ink,
  },
});
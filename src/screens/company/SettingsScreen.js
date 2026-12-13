import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Switch,
  Alert,
  Platform,
  Modal,
} from 'react-native';
import { colors, fonts } from '../../theme';

// --- NOTIFICATION ITEMS ---
const RECOMMENDED_NOTIFICATIONS = [
  { key: 'surveyApproval', title: 'Survey Approval Alert', desc: 'Inform company when admin approves or rejects a survey.', default: true },
  { key: 'responseTarget', title: 'Response Target Alert', desc: 'Notify when 50%, 75%, or 100% of responses are collected.', default: true },
  { key: 'lowBudget', title: 'Low Reward Budget Alert', desc: 'Warn when the reward balance is insufficient.', default: true },
  { key: 'deadlineReminder', title: 'Deadline Reminder', desc: 'Remind company before survey expiry.', default: true },
  { key: 'newResponses', title: 'New Responses Alert', desc: 'Inform company about incoming responses.', default: false },
  { key: 'aiReport', title: 'AI Report Alert', desc: 'Notify when AI analysis is ready.', default: true },
  { key: 'paymentAlert', title: 'Payment Alert', desc: 'Show payment success or failure.', default: true },
  { key: 'verificationAlert', title: 'Verification Alert', desc: 'Inform company about account verification.', default: true },
];

// --- RULE TYPES ---
const RULE_TYPES = [
  { type: 'response_percent', label: 'Responses reach a percentage', placeholder: 'e.g., 80', unit: '%' },
  { type: 'budget_below', label: 'Reward budget falls below', placeholder: 'e.g., 500', unit: '₹' },
  { type: 'deadline_days', label: 'Days before deadline', placeholder: 'e.g., 2', unit: 'days' },
  { type: 'valid_responses', label: 'Survey receives X valid responses', placeholder: 'e.g., 100', unit: 'responses' },
];

// --- CUSTOM SETTING TYPES ---
const CUSTOM_SETTING_TYPES = [
  { type: 'text', label: 'Text Field', placeholder: 'e.g., Department name' },
  { type: 'number', label: 'Number Field', placeholder: 'e.g., Max responses per user' },
  { type: 'toggle', label: 'Toggle Switch', placeholder: 'e.g., Enable advanced analytics' },
];

export default function SettingsScreen({ navigation }) {
  // --- Company Profile State ---
  const [companyName, setCompanyName] = useState('ABC Foods Pvt Ltd');
  const [email, setEmail] = useState('admin@abcfoods.com');
  const [phone, setPhone] = useState('+91 98765 43210');
  const [website, setWebsite] = useState('https://www.abcfoods.com');
  const [address, setAddress] = useState('123 Food Street, Coimbatore, Tamil Nadu, 641001');

  // --- Password State ---
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');

  // --- Recommended Notifications State ---
  const initialToggles = RECOMMENDED_NOTIFICATIONS.reduce((acc, item) => {
    acc[item.key] = item.default;
    return acc;
  }, {});
  const [notifications, setNotifications] = useState(initialToggles);

  // --- Smart Rules State ---
  const [rules, setRules] = useState([]);
  const [ruleModalVisible, setRuleModalVisible] = useState(false);
  const [selectedRuleType, setSelectedRuleType] = useState(null);
  const [ruleValue, setRuleValue] = useState('');

  // --- Custom Settings State ---
  const [customSettings, setCustomSettings] = useState([]);
  const [customModalVisible, setCustomModalVisible] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customType, setCustomType] = useState('text');
  const [customValue, setCustomValue] = useState('');
  const [customBoolean, setCustomBoolean] = useState(false);

  // --- Handlers ---
  const saveProfile = () => {
    if (!companyName.trim() || !email.trim()) {
      Alert.alert('Error', 'Company name and email are required.');
      return;
    }
    Alert.alert('Success', 'Company profile updated successfully!');
  };

  const changePassword = () => {
    setPwdError('');
    if (!currentPwd || !newPwd || !confirmPwd) {
      setPwdError('Please fill in all password fields.');
      return;
    }
    if (newPwd.length < 8) {
      setPwdError('New password must be at least 8 characters.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('Passwords do not match.');
      return;
    }
    Alert.alert('Success', 'Password changed successfully!');
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
  };

  const toggleNotification = (key) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const addRule = () => {
    if (!selectedRuleType || !ruleValue.trim()) {
      Alert.alert('Missing Info', 'Please select a rule type and enter a value.');
      return;
    }
    const ruleType = RULE_TYPES.find(r => r.type === selectedRuleType);
    const newRule = {
      id: Date.now().toString(),
      type: selectedRuleType,
      label: ruleType.label,
      value: ruleValue,
      unit: ruleType.unit,
      summary: `${ruleType.label} ${ruleType.unit === '%' || ruleType.unit === '₹' || ruleType.unit === 'days' || ruleType.unit === 'responses' ? ruleType.unit : ''} ${ruleValue}`.trim(),
    };
    setRules([...rules, newRule]);
    setRuleModalVisible(false);
    setSelectedRuleType(null);
    setRuleValue('');
  };

  const deleteRule = (id) => {
    setRules(rules.filter(r => r.id !== id));
  };

  // --- Custom Setting Handlers ---
  const addCustomSetting = () => {
    if (!customName.trim()) {
      Alert.alert('Missing Info', 'Please enter a name for your custom setting.');
      return;
    }
    if (customType !== 'toggle' && !customValue.trim()) {
      Alert.alert('Missing Info', 'Please enter a value for your custom setting.');
      return;
    }

    const newSetting = {
      id: Date.now().toString(),
      name: customName,
      type: customType,
      value: customType === 'toggle' ? customBoolean : customValue,
    };

    setCustomSettings([...customSettings, newSetting]);
    setCustomModalVisible(false);
    setCustomName('');
    setCustomType('text');
    setCustomValue('');
    setCustomBoolean(false);
  };

  const deleteCustomSetting = (id) => {
    setCustomSettings(customSettings.filter(s => s.id !== id));
  };

  const toggleCustomSetting = (id) => {
    setCustomSettings(prev =>
      prev.map(s => s.id === id ? { ...s, value: !s.value } : s)
    );
  };

  const confirmDelete = () => {
    if (Platform.OS === 'ios') {
      Alert.prompt('Delete Account', "Type 'DELETE' to confirm.", [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: (text) => {
            if (text === 'DELETE') {
              Alert.alert('Account Deleted', 'Your account has been scheduled for deletion.', [
                { text: 'OK', onPress: () => navigation.navigate('Login') },
              ]);
            } else {
              Alert.alert('Cancelled', 'Account was not deleted.');
            }
          },
        },
      ], 'plain-text');
    } else {
      Alert.alert('Delete Account', 'Are you absolutely sure? All data will be permanently removed.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Account Deleted', 'Your account has been scheduled for deletion.', [
              { text: 'OK', onPress: () => navigation.navigate('Login') },
            ]);
          },
        },
      ]);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        
        <View style={styles.pageHeader}>
          <Text style={styles.h1}>Settings</Text>
          <Text style={styles.subtitle}>Manage your company profile, security, and notification preferences.</Text>
        </View>

        {/* 1. COMPANY PROFILE */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Company Profile</Text>
          <View style={styles.logoRow}>
            <View style={styles.logoPreview}><Text style={styles.logoLetter}>A</Text></View>
            <View style={{ flex: 1 }}>
              <TouchableOpacity style={styles.btnOutline} onPress={() => Alert.alert('Upload', 'File browser would open here.')}>
                <Text style={styles.btnOutlineText}>Upload New Logo</Text>
              </TouchableOpacity>
              <Text style={styles.helperText}>PNG, JPG max 2MB</Text>
            </View>
          </View>
          <Text style={styles.label}>Company Name</Text>
          <TextInput style={styles.input} value={companyName} onChangeText={setCompanyName} />
          <Text style={styles.label}>Contact Email</Text>
          <TextInput style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
          <Text style={styles.label}>Phone Number</Text>
          <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <Text style={styles.label}>Website</Text>
          <TextInput style={styles.input} value={website} onChangeText={setWebsite} keyboardType="url" autoCapitalize="none" />
          <Text style={styles.label}>Company Address</Text>
          <TextInput style={[styles.input, styles.textarea]} value={address} onChangeText={setAddress} multiline />
          <TouchableOpacity style={styles.btnPrimary} onPress={saveProfile}>
            <Text style={styles.btnPrimaryText}>Save Profile</Text>
          </TouchableOpacity>
        </View>

        {/* 2. CHANGE PASSWORD */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Change Password</Text>
          <Text style={styles.label}>Current Password</Text>
          <View style={styles.pwdWrapper}>
            <TextInput style={[styles.input, { paddingRight: 60 }]} value={currentPwd} onChangeText={setCurrentPwd} secureTextEntry={!showCurrentPwd} placeholder="Enter current password" placeholderTextColor={colors.inkSoft} />
            <TouchableOpacity style={styles.togglePwd} onPress={() => setShowCurrentPwd(v => !v)}>
              <Text style={styles.togglePwdText}>{showCurrentPwd ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.label}>New Password</Text>
          <View style={styles.pwdWrapper}>
            <TextInput style={[styles.input, { paddingRight: 60 }]} value={newPwd} onChangeText={setNewPwd} secureTextEntry={!showNewPwd} placeholder="Min 8 characters" placeholderTextColor={colors.inkSoft} />
            <TouchableOpacity style={styles.togglePwd} onPress={() => setShowNewPwd(v => !v)}>
              <Text style={styles.togglePwdText}>{showNewPwd ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.label}>Confirm New Password</Text>
          <View style={styles.pwdWrapper}>
            <TextInput style={[styles.input, { paddingRight: 60 }]} value={confirmPwd} onChangeText={setConfirmPwd} secureTextEntry={!showConfirmPwd} placeholder="Re-enter new password" placeholderTextColor={colors.inkSoft} />
            <TouchableOpacity style={styles.togglePwd} onPress={() => setShowConfirmPwd(v => !v)}>
              <Text style={styles.togglePwdText}>{showConfirmPwd ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>
          {!!pwdError && <Text style={styles.errorText}>{pwdError}</Text>}
          <TouchableOpacity style={styles.btnPrimary} onPress={changePassword}>
            <Text style={styles.btnPrimaryText}>Update Password</Text>
          </TouchableOpacity>
        </View>

        {/* 3. NOTIFICATIONS */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Notification Preferences</Text>
          {RECOMMENDED_NOTIFICATIONS.map((item, index) => (
            <View key={item.key} style={[styles.notifRow, index !== RECOMMENDED_NOTIFICATIONS.length - 1 && styles.notifRowBorder]}>
              <View style={{ flex: 1, paddingRight: 16 }}>
                <Text style={styles.notifTitle}>{item.title}</Text>
                <Text style={styles.notifDesc}>{item.desc}</Text>
              </View>
              <Switch
                value={notifications[item.key]}
                onValueChange={() => toggleNotification(item.key)}
                trackColor={{ false: colors.line, true: colors.rose }}
                thumbColor={Platform.OS === 'android' ? colors.white : undefined}
                ios_backgroundColor={colors.line}
              />
            </View>
          ))}
        </View>

        {/* 4. SMART NOTIFICATION RULES */}
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={[styles.sectionTitle, { borderBottomWidth: 0, marginBottom: 0, paddingBottom: 0 }]}>Smart Notification Rules</Text>
            <TouchableOpacity onPress={() => setRuleModalVisible(true)}>
              <Text style={styles.linkText}>+ Add Rule</Text>
            </TouchableOpacity>
          </View>
          <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft, marginBottom: 16 }}>
            Set custom conditions to trigger specific alerts.
          </Text>
          {rules.length === 0 ? (
            <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft, textAlign: 'center', paddingVertical: 20 }}>No custom rules added yet.</Text>
          ) : (
            rules.map(rule => (
              <View key={rule.id} style={styles.ruleItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ruleText}>{rule.label}</Text>
                  <Text style={styles.ruleValue}>
                    When: {rule.unit === '₹' ? `₹${rule.value}` : rule.unit === '%' ? `${rule.value}%` : rule.unit === 'days' ? `${rule.value} days` : `${rule.value} responses`}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => deleteRule(rule.id)} style={styles.ruleDelete}>
                  <Text style={{ color: '#DC2626', fontSize: 16 }}>✕</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {/* 5. CUSTOM SETTINGS */}
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={[styles.sectionTitle, { borderBottomWidth: 0, marginBottom: 0, paddingBottom: 0 }]}>Custom Settings</Text>
            <TouchableOpacity onPress={() => setCustomModalVisible(true)}>
              <Text style={styles.linkText}>+ Add Custom</Text>
            </TouchableOpacity>
          </View>
          <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft, marginBottom: 16 }}>
            Create your own configuration fields and toggles.
          </Text>
          {customSettings.length === 0 ? (
            <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft, textAlign: 'center', paddingVertical: 20 }}>No custom settings added yet.</Text>
          ) : (
            customSettings.map(setting => (
              <View key={setting.id} style={styles.customItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ruleText}>{setting.name}</Text>
                  {setting.type === 'toggle' ? (
                    <Switch
                      value={setting.value}
                      onValueChange={() => toggleCustomSetting(setting.id)}
                      trackColor={{ false: colors.line, true: colors.rose }}
                      style={{ marginTop: 8 }}
                    />
                  ) : (
                    <Text style={styles.ruleValue}>
                      Value: {setting.value}
                    </Text>
                  )}
                </View>
                <TouchableOpacity onPress={() => deleteCustomSetting(setting.id)} style={styles.ruleDelete}>
                  <Text style={{ color: '#DC2626', fontSize: 16 }}>✕</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {/* 6. DANGER ZONE */}
        <View style={[styles.card, styles.dangerCard]}>
          <Text style={styles.dangerTitle}>Danger Zone</Text>
          <Text style={styles.dangerDesc}>
            Once you delete your account, there is no going back. All your surveys, responses, and data will be permanently removed.
          </Text>
          <TouchableOpacity style={styles.btnDanger} onPress={confirmDelete}>
            <Text style={styles.btnDangerText}>Delete Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* --- ADD RULE MODAL --- */}
      <Modal visible={ruleModalVisible} transparent animationType="slide" onRequestClose={() => setRuleModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Smart Rule</Text>
            <Text style={styles.label}>Condition Type</Text>
            {RULE_TYPES.map(type => (
              <TouchableOpacity
                key={type.type}
                style={[styles.ruleOption, selectedRuleType === type.type && styles.ruleOptionSelected]}
                onPress={() => setSelectedRuleType(type.type)}
              >
                <Text style={[styles.ruleOptionText, selectedRuleType === type.type && { color: colors.rose, fontWeight: 'bold' }]}>
                  {type.label}
                </Text>
              </TouchableOpacity>
            ))}
            <Text style={styles.label}>Value</Text>
            <TextInput
              style={styles.input}
              value={ruleValue}
              onChangeText={setRuleValue}
              placeholder={RULE_TYPES.find(r => r.type === selectedRuleType)?.placeholder || 'Enter value'}
              placeholderTextColor={colors.inkSoft}
              keyboardType="numeric"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.btnOutline, { flex: 1, alignItems: 'center', marginRight: 8 }]} onPress={() => setRuleModalVisible(false)}>
                <Text style={styles.btnOutlineText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnPrimary, { flex: 1, alignItems: 'center', marginTop: 0 }]} onPress={addRule}>
                <Text style={styles.btnPrimaryText}>Add Rule</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* --- ADD CUSTOM SETTING MODAL --- */}
      <Modal visible={customModalVisible} transparent animationType="slide" onRequestClose={() => setCustomModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Custom Setting</Text>
            
            <Text style={styles.label}>Setting Name</Text>
            <TextInput
              style={styles.input}
              value={customName}
              onChangeText={setCustomName}
              placeholder="e.g., Department, Max Responses, etc."
              placeholderTextColor={colors.inkSoft}
            />

            <Text style={styles.label}>Field Type</Text>
            {CUSTOM_SETTING_TYPES.map(type => (
              <TouchableOpacity
                key={type.type}
                style={[styles.ruleOption, customType === type.type && styles.ruleOptionSelected]}
                onPress={() => setCustomType(type.type)}
              >
                <Text style={[styles.ruleOptionText, customType === type.type && { color: colors.rose, fontWeight: 'bold' }]}>
                  {type.label}
                </Text>
              </TouchableOpacity>
            ))}

            {customType !== 'toggle' && (
              <>
                <Text style={styles.label}>Value</Text>
                <TextInput
                  style={styles.input}
                  value={customValue}
                  onChangeText={setCustomValue}
                  placeholder={CUSTOM_SETTING_TYPES.find(t => t.type === customType)?.placeholder || 'Enter value'}
                  placeholderTextColor={colors.inkSoft}
                  keyboardType={customType === 'number' ? 'numeric' : 'default'}
                />
              </>
            )}

            {customType === 'toggle' && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 16 }}>
                <Text style={styles.label}>Default State</Text>
                <Switch
                  value={customBoolean}
                  onValueChange={setCustomBoolean}
                  trackColor={{ false: colors.line, true: colors.rose }}
                />
              </View>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={[styles.btnOutline, { flex: 1, alignItems: 'center', marginRight: 8 }]} 
                onPress={() => setCustomModalVisible(false)}
              >
                <Text style={styles.btnOutlineText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.btnPrimary, { flex: 1, alignItems: 'center', marginTop: 0 }]} 
                onPress={addCustomSetting}
              >
                <Text style={styles.btnPrimaryText}>Add Setting</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// --- STYLES ---
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  container: { padding: 20, paddingBottom: 40 },

  pageHeader: { marginBottom: 20 },
  h1: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink, marginBottom: 4 },
  subtitle: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },

  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 20, marginBottom: 20 },
  sectionTitle: { fontFamily: fonts.serif, fontSize: 18, color: colors.ink, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.line, marginBottom: 16 },

  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 20 },
  logoPreview: { width: 80, height: 80, borderRadius: 12, backgroundColor: colors.roseSoft, borderWidth: 2, borderColor: colors.rose, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  logoLetter: { fontSize: 32, fontWeight: '700', color: colors.rose },
  helperText: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft, marginTop: 8 },

  label: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.ink, marginBottom: 6, marginTop: 8 },
  input: { borderWidth: 1.5, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.white, paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.sans, fontSize: 14, color: colors.ink, marginBottom: 12 },
  textarea: { minHeight: 80, textAlignVertical: 'top' },

  btnPrimary: { backgroundColor: colors.rose, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  btnPrimaryText: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.white },
  btnOutline: { borderWidth: 1, borderColor: colors.line, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 8, alignItems: 'center' },
  btnOutlineText: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.ink },
  linkText: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.rose },

  pwdWrapper: { position: 'relative' },
  togglePwd: { position: 'absolute', right: 14, top: 12 },
  togglePwdText: { fontFamily: fonts.sansBold, fontSize: 12, color: colors.rose },
  errorText: { fontFamily: fonts.sans, fontSize: 13, color: '#DC2626', marginBottom: 10 },

  notifRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
  notifRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  notifTitle: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.ink, marginBottom: 4 },
  notifDesc: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft, lineHeight: 17 },

  ruleItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  ruleText: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.ink },
  ruleValue: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  ruleDelete: { padding: 8 },

  customItem: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },

  dangerCard: { borderColor: '#FECACA', backgroundColor: '#FEF2F2' },
  dangerTitle: { fontFamily: fonts.serif, fontSize: 18, color: '#DC2626', paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#FECACA', marginBottom: 12 },
  dangerDesc: { fontFamily: fonts.sans, fontSize: 13, color: '#991B1B', lineHeight: 19, marginBottom: 16 },
  btnDanger: { backgroundColor: '#DC2626', paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  btnDangerText: { fontFamily: fonts.sansBold, fontSize: 14, color: '#FFFFFF' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: colors.white, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 24, maxHeight: '80%' },
  modalTitle: { fontFamily: fonts.serif, fontSize: 20, color: colors.ink, marginBottom: 16 },
  ruleOption: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.line, marginBottom: 8 },
  ruleOptionSelected: { borderColor: colors.rose, backgroundColor: colors.roseSoft },
  ruleOptionText: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
  
  // FIXED: Aligns buttons perfectly side-by-side
  modalActions: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    marginTop: 20 
  },
});
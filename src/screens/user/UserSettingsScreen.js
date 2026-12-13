import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Switch,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { fonts } from '../../theme';
import UserTopSidebar from '../../components/UserTopSidebar';
import { api } from '../../api/client';
import { clearSession } from '../../api/session';

// --- LEGAL TEXT DATA ---
const TERMS_TEXT = `1. Acceptance of Terms
By accessing and using BloomSurvey, you accept and agree to be bound by the terms and provision of this agreement.

2. Reward System
Rewards are credited upon successful completion and approval of surveys. BloomSurvey reserves the right to withhold rewards if fraudulent activity is detected.

3. Withdrawals
Withdrawals are processed via UPI. Minimum withdrawal amount is ₹100. Processing may take up to 48 hours.

4. User Conduct
You agree to provide accurate information and complete surveys honestly. Any attempt to manipulate the system will result in account termination.`;

const PRIVACY_TEXT = `1. Data Collection
We collect personal information such as your name, email, and demographic data to match you with relevant surveys.

2. Data Usage
Your responses are shared anonymously with Survey Givers. We do not sell your personal data to third parties.

3. Security
We use industry-standard encryption to protect your data. However, no method of transmission over the internet is 100% secure.

4. Contact
If you have questions about this Privacy Policy, please contact support@bloomsurvey.com.`;

export default function UserSettingsScreen({ navigation }) {
  const [loading, setLoading] = useState(true);

  // Toggle States (defaults until the server's values arrive)
  const [notifications, setNotifications] = useState({
    push: true,
    email: false,
    sms: true,
  });

  const [privacy, setPrivacy] = useState({
    publicProfile: true,
    dataSharing: false,
  });

  // Modal State for Password
  const [pwdModalVisible, setPwdModalVisible] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  // Modal State for Delete Account
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deletePwd, setDeletePwd] = useState('');
  const [deleting, setDeleting] = useState(false);

  // Modal State for Legal
  const [legalModalVisible, setLegalModalVisible] = useState(false);
  const [legalType, setLegalType] = useState('terms'); // 'terms' or 'privacy'

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const prefs = await api.get('/me/preferences');
          if (!active) return;
          setNotifications(prefs.notification_prefs);
          setPrivacy(prefs.privacy_prefs);
        } catch (e) {
          if (active) Alert.alert('Error', e.message);
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => { active = false; };
    }, [])
  );

  // Toggles are saved straight away; on failure the switch flips back.
  const savePrefs = async (field, previous, next, setter) => {
    setter(next);
    try {
      const prefs = await api.put('/me/preferences', { [field]: next });
      setter(prefs[field]);
    } catch (e) {
      setter(previous);
      Alert.alert('Error', e.message);
    }
  };

  const toggleNotification = (key) =>
    savePrefs('notification_prefs', notifications, { ...notifications, [key]: !notifications[key] }, setNotifications);
  const togglePrivacy = (key) =>
    savePrefs('privacy_prefs', privacy, { ...privacy, [key]: !privacy[key] }, setPrivacy);

  const handleChangePassword = async () => {
    if (!currentPwd || !newPwd) {
      Alert.alert('Error', 'Please fill in both fields.');
      return;
    }
    if (newPwd.length < 6) {
      Alert.alert('Error', 'New password must be at least 6 characters.');
      return;
    }
    setSavingPwd(true);
    try {
      await api.post('/auth/change-password', { current_password: currentPwd, new_password: newPwd });
      Alert.alert('Success', 'Password changed successfully!');
      setPwdModalVisible(false);
      setCurrentPwd('');
      setNewPwd('');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSavingPwd(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await clearSession();
            navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
          },
        },
      ]
    );
  };

  const handleDeleteAccount = async () => {
    if (!deletePwd) {
      Alert.alert('Password Required', 'Enter your password to confirm.');
      return;
    }
    setDeleting(true);
    try {
      await api.delete('/auth/me', { password: deletePwd });
      setDeleteModalVisible(false);
      await clearSession();
      Alert.alert('Account Deleted', 'Your account has been permanently deleted.');
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setDeleting(false);
      setDeletePwd('');
    }
  };

  const openLegal = (type) => {
    setLegalType(type);
    setLegalModalVisible(true);
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* --- HORIZONTAL SIDEBAR --- */}
      <UserTopSidebar navigation={navigation} activeRoute="UserSettings" />

      {loading ? (
        <ActivityIndicator size="large" color="#A9235C" style={{ marginTop: 60 }} />
      ) : (
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        
        <View style={styles.header}>
          <Text style={styles.title}>Settings</Text>
          <Text style={styles.subtitle}>Manage your app preferences and account.</Text>
        </View>

        {/* --- 1. ACCOUNT SECURITY --- */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Account Security</Text>
          
          <TouchableOpacity 
            style={styles.settingRow} 
            onPress={() => setPwdModalVisible(true)}
          >
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Change Password</Text>
              <Text style={styles.settingDesc}>Update your login password</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
          
        </View>

        {/* --- 2. NOTIFICATION PREFERENCES --- */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Notification Preferences</Text>
          
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Push Notifications</Text>
              <Text style={styles.settingDesc}>New surveys, rewards, and alerts</Text>
            </View>
            <Switch
              value={notifications.push}
              onValueChange={() => toggleNotification('push')}
              trackColor={{ false: '#E5E7EB', true: '#A9235C' }}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Email Notifications</Text>
              <Text style={styles.settingDesc}>Weekly summaries and reports</Text>
            </View>
            <Switch
              value={notifications.email}
              onValueChange={() => toggleNotification('email')}
              trackColor={{ false: '#E5E7EB', true: '#A9235C' }}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>SMS Notifications</Text>
              <Text style={styles.settingDesc}>Urgent deadline reminders</Text>
            </View>
            <Switch
              value={notifications.sms}
              onValueChange={() => toggleNotification('sms')}
              trackColor={{ false: '#E5E7EB', true: '#A9235C' }}
            />
          </View>
        </View>

        {/* --- 3. PRIVACY SETTINGS --- */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Privacy Settings</Text>
          
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Public Profile</Text>
              <Text style={styles.settingDesc}>Allow others to see your profile</Text>
            </View>
            <Switch
              value={privacy.publicProfile}
              onValueChange={() => togglePrivacy('publicProfile')}
              trackColor={{ false: '#E5E7EB', true: '#A9235C' }}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Data Sharing</Text>
              <Text style={styles.settingDesc}>Share anonymous data with partners</Text>
            </View>
            <Switch
              value={privacy.dataSharing}
              onValueChange={() => togglePrivacy('dataSharing')}
              trackColor={{ false: '#E5E7EB', true: '#A9235C' }}
            />
          </View>
        </View>

        {/* --- 4. ABOUT & LEGAL --- */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>About App</Text>
          
          <TouchableOpacity 
            style={[styles.settingRow, styles.settingBorder]}
            onPress={() => openLegal('terms')}
          >
            <Text style={styles.settingTitle}>Terms & Conditions</Text>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.settingRow, styles.settingBorder]}
            onPress={() => openLegal('privacy')}
          >
            <Text style={styles.settingTitle}>Privacy Policy</Text>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
          
          <View style={styles.settingRow}>
            <Text style={styles.settingTitle}>App Version</Text>
            <Text style={styles.versionText}>v1.0.0</Text>
          </View>
        </View>

        {/* --- 5. LOGOUT & DELETE --- */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.deleteBtn} onPress={() => setDeleteModalVisible(true)}>
          <Text style={styles.deleteText}>Delete Account</Text>
        </TouchableOpacity>

      </ScrollView>
      )}

      {/* --- DELETE ACCOUNT MODAL --- */}
      <Modal visible={deleteModalVisible} transparent animationType="slide" onRequestClose={() => setDeleteModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Delete Account</Text>
              <TouchableOpacity onPress={() => { setDeleteModalVisible(false); setDeletePwd(''); }}>
                <Text style={{ fontSize: 24, color: '#A9235C' }}>×</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.settingDesc}>
              This action cannot be undone. All your data, responses, and rewards will be permanently removed.
            </Text>

            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your password to confirm"
              secureTextEntry
              value={deletePwd}
              onChangeText={setDeletePwd}
            />

            <TouchableOpacity style={[styles.saveBtn, { backgroundColor: '#DC2626' }, deleting && { opacity: 0.6 }]} onPress={handleDeleteAccount} disabled={deleting}>
              {deleting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveBtnText}>Delete Forever</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* --- CHANGE PASSWORD MODAL --- */}
      <Modal visible={pwdModalVisible} transparent animationType="slide" onRequestClose={() => setPwdModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Change Password</Text>
              <TouchableOpacity onPress={() => setPwdModalVisible(false)}>
                <Text style={{ fontSize: 24, color: '#A9235C' }}>×</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Current Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter current password"
              secureTextEntry
              value={currentPwd}
              onChangeText={setCurrentPwd}
            />

            <Text style={styles.label}>New Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter new password"
              secureTextEntry
              value={newPwd}
              onChangeText={setNewPwd}
            />

            <TouchableOpacity style={[styles.saveBtn, savingPwd && { opacity: 0.6 }]} onPress={handleChangePassword} disabled={savingPwd}>
              {savingPwd ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveBtnText}>Update Password</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* --- LEGAL MODAL (TERMS & PRIVACY) --- */}
      <Modal visible={legalModalVisible} transparent animationType="slide" onRequestClose={() => setLegalModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {legalType === 'terms' ? 'Terms & Conditions' : 'Privacy Policy'}
              </Text>
              <TouchableOpacity onPress={() => setLegalModalVisible(false)}>
                <Text style={{ fontSize: 24, color: '#A9235C' }}>×</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ marginBottom: 20 }}>
              <Text style={styles.legalBodyText}>
                {legalType === 'terms' ? TERMS_TEXT : PRIVACY_TEXT}
              </Text>
            </ScrollView>

            <TouchableOpacity style={styles.saveBtn} onPress={() => setLegalModalVisible(false)}>
              <Text style={styles.saveBtnText}>I Understand</Text>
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

  // Cards
  card: { backgroundColor: '#FFF', borderRadius: 20, paddingHorizontal: 20, paddingVertical: 10, marginBottom: 16, borderWidth: 1, borderColor: '#FCE4EF' },
  sectionTitle: { fontFamily: fonts.sansBold, fontSize: 15, color: '#A9235C', marginVertical: 12 },
  
  // Rows
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14 },
  settingBorder: { borderBottomWidth: 1, borderBottomColor: '#FFF3F9' },
  settingInfo: { flex: 1, paddingRight: 16 },
  settingTitle: { fontFamily: fonts.sansMedium, fontSize: 15, color: '#3A2430', marginBottom: 2 },
  settingDesc: { fontFamily: fonts.sans, fontSize: 12, color: '#7A5F6B' },
  chevron: { fontSize: 22, color: '#9CA3AF' },
  versionText: { fontFamily: fonts.sans, fontSize: 13, color: '#7A5F6B' },

  // Buttons
  logoutBtn: { backgroundColor: '#FFF', borderRadius: 16, padding: 18, alignItems: 'center', marginBottom: 12, borderWidth: 1, borderColor: '#FCE4EF' },
  logoutText: { fontFamily: fonts.sansBold, fontSize: 15, color: '#3A2430' },
  deleteBtn: { backgroundColor: '#FEF2F2', borderRadius: 16, padding: 18, alignItems: 'center', borderWidth: 1, borderColor: '#FECACA' },
  deleteText: { fontFamily: fonts.sansBold, fontSize: 15, color: '#DC2626' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontFamily: fonts.serif, fontSize: 22, color: '#3A2430', fontWeight: '700' },
  
  label: { fontFamily: fonts.sansBold, fontSize: 13, color: '#3A2430', marginBottom: 8, marginTop: 12 },
  input: { backgroundColor: '#FFF3F9', borderWidth: 1, borderColor: '#FCE4EF', borderRadius: 12, padding: 14, fontFamily: fonts.sans, fontSize: 14, color: '#3A2430' },
  
  saveBtn: { backgroundColor: '#A9235C', paddingVertical: 16, borderRadius: 12, alignItems: 'center', marginTop: 24 },
  saveBtnText: { fontFamily: fonts.sansBold, fontSize: 15, color: '#FFF' },

  legalBodyText: { fontFamily: fonts.sans, fontSize: 14, color: '#3A2430', lineHeight: 22 },
});
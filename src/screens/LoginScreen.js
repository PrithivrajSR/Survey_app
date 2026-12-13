import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Logo from '../components/Logo';
import Button from '../components/Button';
import RoleSelector from '../components/RoleSelector';
import PasswordInput from '../components/PasswordInput';
import { colors, fonts } from '../theme';

const ROLE_OPTIONS = [
  { value: 'user', icon: '👩', label: 'Insight Makers' },
  { value: 'company', icon: '🏢', label: 'Insight Contributors' },
  { value: 'admin', icon: '🛡️', label: 'Admin' },
];

export default function LoginScreen({ navigation }) {
  const [role, setRole] = useState('user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  
  // Forgot Password State
  const [forgotModalVisible, setForgotModalVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  const handleSubmit = () => {
    if (!email || !password) {
      setMessage('Please fill in all fields.');
      return;
    }

    setMessage(''); // Clear errors

    if (role === 'company') {
  navigation.navigate('Dashboard'); 
} else {
  navigation.navigate('UserDashboard'); // <--- Changed this!
}
  };

  const handleResetPassword = () => {
    if (!resetEmail.trim()) {
      Alert.alert('Error', 'Please enter your email address.');
      return;
    }

    // Simulate API call
    Alert.alert(
      'Reset Link Sent',
      `A password reset link has been sent to ${resetEmail}. Please check your inbox.`,
      [
        {
          text: 'OK',
          onPress: () => {
            setForgotModalVisible(false);
            setResetEmail('');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          {/* Welcome section */}
          <View style={styles.welcome}>
            <Logo size={26} />
            <Text style={styles.tagline}>WORK • GROW • THRIVE</Text>
            <Text style={styles.welcomeTitle}>Welcome Back!</Text>
            <Text style={styles.welcomeDesc}>
              Find flexible opportunities and build your future with BloomSurvey.
            </Text>
            <Text style={styles.bottomText}>
              Every Voice Matters. Every Opinion Creates Impact
            </Text>
          </View>

          {/* Form section */}
          <View style={styles.form}>
            <Text style={styles.formTitle}>Login to Your Account</Text>
            <Text style={styles.subtitle}>Welcome back! Please enter your details.</Text>

            <Text style={styles.fieldLabel}>Select Your Role</Text>
            <RoleSelector
              options={ROLE_OPTIONS}
              selected={role}
              onSelect={setRole}
            />

            <Text style={styles.fieldLabel}>Email Address</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="Enter your email"
              placeholderTextColor={colors.inkSoft}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={styles.fieldLabel}>Password</Text>
            <PasswordInput
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
            />

            <View style={styles.options}>
              <Text style={styles.remember}>Remember me</Text>
              <TouchableOpacity onPress={() => setForgotModalVisible(true)}>
                <Text style={styles.forgot}>Forgot Password?</Text>
              </TouchableOpacity>
            </View>

            <Button title="Login" onPress={handleSubmit} style={{ marginTop: 8 }} />

            {!!message && <Text style={styles.message}>{message}</Text>}

            <View style={styles.pageLink}>
              <Text style={styles.linkText}>Don't have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                <Text style={styles.link}>Register Now</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* --- FORGOT PASSWORD MODAL --- */}
      <Modal
        visible={forgotModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setForgotModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setForgotModalVisible(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Reset Password</Text>
            <Text style={styles.modalDesc}>
              Enter your registered email address and we'll send you a link to reset your password.
            </Text>

            <Text style={styles.fieldLabel}>Email Address</Text>
            <TextInput
              style={styles.input}
              value={resetEmail}
              onChangeText={setResetEmail}
              placeholder="Enter your email"
              placeholderTextColor={colors.inkSoft}
              keyboardType="email-address"
              autoCapitalize="none"
              autoFocus={true}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.btnOutline}
                onPress={() => setForgotModalVisible(false)}
              >
                <Text style={styles.btnOutlineText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={handleResetPassword}
              >
                <Text style={styles.btnPrimaryText}>Send Link</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  container: { padding: 24 },
  welcome: {
    alignItems: 'center',
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderColor: colors.line,
    marginBottom: 24,
  },
  tagline: {
    fontFamily: fonts.grotesk,
    fontSize: 10,
    color: colors.rose,
    letterSpacing: 2,
    marginTop: 8,
    marginBottom: 20,
  },
  welcomeTitle: {
    fontFamily: fonts.serif,
    fontSize: 26,
    color: colors.ink,
    marginBottom: 8,
  },
  welcomeDesc: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.inkSoft,
    textAlign: 'center',
    marginBottom: 16,
  },
  bottomText: {
    fontFamily: fonts.serifItalic,
    fontSize: 12,
    color: colors.rose,
    textAlign: 'center',
  },
  form: {},
  formTitle: {
    fontFamily: fonts.serif,
    fontSize: 24,
    color: colors.ink,
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.inkSoft,
    marginBottom: 24,
  },
  fieldLabel: {
    fontFamily: fonts.grotesk,
    fontSize: 12,
    color: colors.ink,
    marginBottom: 8,
    marginTop: 4,
    letterSpacing: 0.3,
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
    marginBottom: 16,
  },
  options: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    marginTop: 4,
  },
  remember: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  forgot: { fontFamily: fonts.grotesk, fontSize: 12, color: colors.rose },
  message: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.rose,
    marginTop: 14,
    textAlign: 'center',
  },
  pageLink: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  linkText: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  link: { fontFamily: fonts.grotesk, fontSize: 13, color: colors.rose },

  // --- MODAL STYLES ---
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 24,
    width: '100%',
  },
  modalTitle: {
    fontFamily: fonts.serif,
    fontSize: 22,
    color: colors.ink,
    marginBottom: 8,
  },
  modalDesc: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.inkSoft,
    lineHeight: 20,
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 8,
  },
  btnOutline: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
  },
  btnOutlineText: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
    color: colors.inkSoft,
  },
  btnPrimary: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: colors.rose,
  },
  btnPrimaryText: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
    color: colors.white,
  },
});
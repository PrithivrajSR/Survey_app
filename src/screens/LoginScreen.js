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
import PasswordInput from '../components/PasswordInput';
import { colors, fonts } from '../theme';
import { api } from '../api/client';
import { homeRouteFor, saveSession } from '../api/session';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  
  // Forgot Password State
  const [forgotModalVisible, setForgotModalVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      setMessage('Please fill in all fields.');
      return;
    }
    setMessage('');
    setLoading(true);
    try {
      // The server knows whether this is a company or a contributor account.
      const session = await api.post('/auth/login', { email: email.trim(), password }, { auth: false });
      if (session.user.role === 'admin') {
        setMessage('Admin accounts are not supported in the app yet.');
        return;
      }
      await saveSession(session);
      navigation.reset({ index: 0, routes: [{ name: homeRouteFor(session.user.role) }] });
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!resetEmail.trim()) {
      Alert.alert('Error', 'Please enter your email address.');
      return;
    }

    let reply;
    try {
      reply = await api.post('/auth/forgot-password', { email: resetEmail.trim() }, { auth: false });
    } catch (err) {
      Alert.alert('Error', err.message);
      return;
    }
    Alert.alert(
      'Check Your Inbox',
      reply.message,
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

            <Button
              title={loading ? 'Logging in…' : 'Login'}
              onPress={handleSubmit}
              disabled={loading}
              style={{ marginTop: 8 }}
            />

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
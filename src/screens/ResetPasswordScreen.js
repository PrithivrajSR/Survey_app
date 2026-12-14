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
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Logo from '../components/Logo';
import Button from '../components/Button';
import PasswordInput from '../components/PasswordInput';
import { colors, fonts } from '../theme';
import { api } from '../api/client';

// Second half of "Forgot Password": enter the 6-digit code from the email and a new password.
export default function ResetPasswordScreen({ route, navigation }) {
  const [email, setEmail] = useState(route?.params?.email || '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const handleReset = async () => {
    if (!email.trim()) return setMessage('Please enter your email address.');
    if (!/^\d{6}$/.test(code.trim())) return setMessage('Please enter the 6-digit code from the email.');
    if (password.length < 6) return setMessage('Password must be at least 6 characters.');
    if (password !== confirm) return setMessage('Passwords do not match!');

    setMessage('');
    setLoading(true);
    try {
      const reply = await api.post(
        '/auth/reset-password',
        { email: email.trim(), code: code.trim(), new_password: password },
        { auth: false }
      );
      Alert.alert('Password Reset', reply.message, [
        { text: 'Log In', onPress: () => navigation.reset({ index: 0, routes: [{ name: 'Login' }] }) },
      ]);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) return setMessage('Please enter your email address.');
    setResending(true);
    try {
      const reply = await api.post('/auth/forgot-password', { email: email.trim() }, { auth: false });
      setMessage('');
      Alert.alert('Check Your Inbox', reply.message);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.welcome}>
            <Logo size={26} />
            <Text style={styles.welcomeTitle}>Reset Password</Text>
            <Text style={styles.welcomeDesc}>
              Enter the 6-digit code we emailed you and choose a new password. The code expires in 15 minutes.
            </Text>
          </View>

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

          <Text style={styles.fieldLabel}>6-Digit Code</Text>
          <TextInput
            style={[styles.input, styles.codeInput]}
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
            placeholder="123456"
            placeholderTextColor={colors.inkSoft}
            keyboardType="number-pad"
            maxLength={6}
          />

          <Text style={styles.fieldLabel}>New Password</Text>
          <PasswordInput value={password} onChangeText={setPassword} placeholder="Create a new password" />

          <Text style={styles.fieldLabel}>Confirm New Password</Text>
          <PasswordInput value={confirm} onChangeText={setConfirm} placeholder="Repeat the new password" />

          <Button
            title={loading ? 'Resetting…' : 'Reset Password'}
            onPress={handleReset}
            disabled={loading}
            style={{ marginTop: 8 }}
          />

          {!!message && <Text style={styles.message}>{message}</Text>}

          <View style={styles.pageLink}>
            <Text style={styles.linkText}>Didn't get a code? </Text>
            <TouchableOpacity onPress={handleResend} disabled={resending}>
              <Text style={styles.link}>{resending ? 'Sending…' : 'Send it again'}</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.pageLink}>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.link}>Back to Login</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  welcomeTitle: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink, marginTop: 16, marginBottom: 8 },
  welcomeDesc: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.inkSoft,
    textAlign: 'center',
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
  codeInput: { fontFamily: fonts.groteskBold, fontSize: 22, letterSpacing: 8, textAlign: 'center' },
  message: { fontFamily: fonts.sans, fontSize: 13, color: colors.rose, marginTop: 14, textAlign: 'center' },
  pageLink: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
  linkText: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  link: { fontFamily: fonts.grotesk, fontSize: 13, color: colors.rose },
});

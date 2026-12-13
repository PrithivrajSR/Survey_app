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
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker'; // For file upload
import Logo from '../components/Logo';
import Button from '../components/Button';
import RoleSelector from '../components/RoleSelector';
import PasswordInput from '../components/PasswordInput';
import { colors, fonts } from '../theme';
import { api, filePart } from '../api/client';
import { homeRouteFor, saveSession } from '../api/session';

const ROLE_OPTIONS = [
  { value: 'contributor', icon: '👥', label: 'Insight Contributor', hint: 'Take surveys & earn' },
  { value: 'maker', icon: '🏢', label: 'Insight Maker', hint: 'Create surveys' },
];

export default function RegisterScreen({ navigation }) {
  const [role, setRole] = useState('contributor');
  
  // Fields for Contributor
  const [fullName, setFullName] = useState('');
  
  // Fields for Maker
  const [companyName, setCompanyName] = useState('');
  const [gstFile, setGstFile] = useState(null);

  // Common Fields
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [terms, setTerms] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Function to pick a document for GST
  const pickGstDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'], // Allow PDFs and images
      });
      
      if (!result.canceled) {
        setGstFile(result.assets[0]);
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to pick document');
    }
  };

  const handleSubmit = async () => {
    // Validation
    if (role === 'maker' && !companyName.trim()) {
      setMessage('Please enter your Company Name.');
      return;
    }
    if (role === 'contributor' && !fullName.trim()) {
      setMessage('Please enter your Full Name.');
      return;
    }
    if (!email.trim()) {
      setMessage('Please enter your email address.');
      return;
    }
    if (phone.length !== 10) {
      setMessage('Phone number must be 10 digits.');
      return;
    }
    if (password.length < 6) {
      setMessage('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setMessage('Passwords do not match!');
      return;
    }
    if (!terms) {
      setMessage('Please accept the Terms and Conditions.');
      return;
    }

    setMessage('');
    const form = new FormData();
    form.append('role', role); // 'contributor' or 'maker'
    form.append('email', email.trim());
    form.append('phone', phone);
    form.append('password', password);
    if (role === 'maker') {
      form.append('company_name', companyName.trim());
      if (gstFile) form.append('gst_file', filePart(gstFile, 'gst-document'));
    } else {
      form.append('full_name', fullName.trim());
    }

    setLoading(true);
    try {
      const session = await api.upload('/auth/register', form, { auth: false });
      await saveSession(session);
      navigation.reset({ index: 0, routes: [{ name: homeRouteFor(session.user.role) }] });
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={[styles.container, { flexGrow: 1 }]}>
        
        {/* Welcome section */}
        <View style={styles.welcome}>
          <Logo size={26} />
          <Text style={styles.tagline}>WORK • GROW • THRIVE</Text>
          <Text style={styles.welcomeTitle}>Join Our Community!</Text>
          <Text style={styles.welcomeDesc}>
            Create your account and discover flexible part-time job opportunities.
          </Text>
        </View>

        {/* Form section */}
        <View>
          <Text style={styles.formTitle}>Create Your Account</Text>
          <Text style={styles.subtitle}>Fill in your details to get started.</Text>

          <Text style={styles.fieldLabel}>Register As</Text>
          <RoleSelector
            options={ROLE_OPTIONS}
            selected={role}
            onSelect={setRole}
            twoCols
          />

          {/* CONDITIONAL FIELDS: If Maker (Company) -> Show Company Name & GST */}
          {role === 'maker' ? (
            <>
              <Text style={styles.fieldLabel}>Company Name</Text>
              <TextInput
                style={styles.input}
                value={companyName}
                onChangeText={setCompanyName}
                placeholder="Enter your company name"
                placeholderTextColor={colors.inkSoft}
              />

              <Text style={styles.fieldLabel}>GST Document</Text>
              <TouchableOpacity style={styles.uploadBtn} onPress={pickGstDocument}>
                <Text style={styles.uploadBtnText}>
                  {gstFile ? `✅ ${gstFile.name}` : '📄 Upload GST Document (PDF/Image)'}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            /* If Contributor -> Show Full Name */
            <>
              <Text style={styles.fieldLabel}>Full Name</Text>
              <TextInput
                style={styles.input}
                value={fullName}
                onChangeText={setFullName}
                placeholder="Enter your full name"
                placeholderTextColor={colors.inkSoft}
                autoCapitalize="words"
              />
            </>
          )}

          {/* COMMON FIELDS */}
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

          <Text style={styles.fieldLabel}>Phone Number</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={(t) => setPhone(t.replace(/[^0-9]/g, '').slice(0, 10))}
            placeholder="Enter your phone number"
            placeholderTextColor={colors.inkSoft}
            keyboardType="number-pad"
            maxLength={10}
          />

          <Text style={styles.fieldLabel}>Password</Text>
          <PasswordInput
            value={password}
            onChangeText={setPassword}
            placeholder="Create a password"
          />

          <Text style={styles.fieldLabel}>Confirm Password</Text>
          <PasswordInput
            value={confirm}
            onChangeText={setConfirm}
            placeholder="Confirm your password"
          />

          {/* TERMS */}
          <TouchableOpacity
            style={styles.termsRow}
            onPress={() => setTerms(!terms)}
            activeOpacity={0.7}
          >
            <View style={[styles.checkbox, terms && styles.checkboxActive]}>
              {terms && <Text style={styles.checkmark}>✓</Text>}
            </View>
            <Text style={styles.termsText}>I agree to the Terms and Conditions</Text>
          </TouchableOpacity>

          <Button
            title={loading ? 'Creating account…' : 'Create Account'}
            onPress={handleSubmit}
            disabled={loading}
            style={{ marginTop: 8 }}
          />

          {!!message && <Text style={styles.message}>{message}</Text>}

          <View style={styles.pageLink}>
            <Text style={styles.linkText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.link}>Login Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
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
  },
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
  uploadBtn: {
    borderWidth: 1.5,
    borderColor: colors.rose,
    borderStyle: 'dashed',
    borderRadius: 8,
    backgroundColor: colors.roseSoft,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 16,
  },
  uploadBtnText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.rose,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 20,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  checkboxActive: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  checkmark: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  termsText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.inkSoft,
    flex: 1,
  },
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
});
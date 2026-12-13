import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { colors, fonts } from '../../theme';
import { api, fileUrl, filePart } from '../../api/client';
import { updateSessionUser } from '../../api/session';

const avatarFallback = (name) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'Company')}&background=FCE5EE&color=A9235C`;

export default function CompanyProfileScreen({ navigation }) {
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [address, setAddress] = useState('');
  const [bio, setBio] = useState('');
  const [logoUrl, setLogoUrl] = useState(null);
  const [verification, setVerification] = useState('pending');
  const [stats, setStats] = useState({ surveys: '–', responses: '–' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const applyProfile = (p) => {
    setCompanyName(p.company_name || '');
    setIndustry(p.industry || '');
    setEmail(p.email || '');
    setPhone(p.phone || '');
    setWebsite(p.website || '');
    setAddress(p.address || '');
    setBio(p.bio || '');
    setLogoUrl(p.logo_url);
    setVerification(p.verification_status);
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const profile = await api.get('/company/profile');
          if (active) applyProfile(profile);
        } catch (e) {
          if (active) Alert.alert('Error', e.message);
        } finally {
          if (active) setLoading(false);
        }
        // Header figures are a nice-to-have: ignore errors here.
        try {
          const dash = await api.get('/company/dashboard');
          if (active) setStats({ surveys: dash.counts?.total ?? 0, responses: dash.total_responses ?? 0 });
        } catch (e) {
          // leave the placeholders
        }
      })();
      return () => { active = false; };
    }, [])
  );

  const pickImage = async () => {
    let result;
    try {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
    } catch (error) {
      Alert.alert('Error', 'Could not open image library.');
      return;
    }
    if (result.canceled) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', filePart(result.assets[0], 'logo.jpg'));
      const profile = await api.upload('/company/profile/logo', form);
      setLogoUrl(profile.logo_url);
    } catch (e) {
      Alert.alert('Upload failed', e.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!companyName.trim()) {
      Alert.alert('Error', 'Company name is required.');
      return;
    }
    setSaving(true);
    try {
      const profile = await api.put('/company/profile', {
        company_name: companyName,
        industry,
        phone,
        website,
        address,
        bio,
      });
      applyProfile(profile);
      await updateSessionUser({ name: profile.company_name, phone: profile.phone });
      Alert.alert('Success', 'Company profile updated successfully!');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.rose} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        
        {/* Header Section */}
        <View style={styles.headerCard}>
          <View style={styles.avatarWrapper}>
            <Image source={{ uri: fileUrl(logoUrl) || avatarFallback(companyName) }} style={styles.avatar} />
            <TouchableOpacity style={styles.editBadge} onPress={pickImage} disabled={uploading}>
              {uploading ? (
                <ActivityIndicator size="small" color={colors.rose} />
              ) : (
                <Text style={styles.editBadgeText}>✏️</Text>
              )}
            </TouchableOpacity>
          </View>
          <View style={styles.headerInfo}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.companyName}>{companyName}</Text>
              {verification === 'verified' && <Text style={styles.verifiedBadge}>✔</Text>}
            </View>
            <Text style={styles.industry}>
              {industry || 'Industry not set'}
              {verification !== 'verified' ? ` · Verification ${verification}` : ''}
            </Text>
            <View style={styles.statRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{stats.surveys}</Text>
                <Text style={styles.statLabel}>Surveys</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{stats.responses}</Text>
                <Text style={styles.statLabel}>Responses</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Profile Form */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Company Information</Text>

          <Text style={styles.label}>Company Name</Text>
          <TextInput style={styles.input} value={companyName} onChangeText={setCompanyName} />

          <Text style={styles.label}>Industry</Text>
          <TextInput style={styles.input} value={industry} onChangeText={setIndustry} />

          <Text style={styles.label}>Contact Email</Text>
          <TextInput style={[styles.input, { opacity: 0.6 }]} value={email} editable={false} />

          <Text style={styles.label}>Phone Number</Text>
          <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="10-digit number" placeholderTextColor={colors.inkSoft} />

          <Text style={styles.label}>Website</Text>
          <TextInput style={styles.input} value={website} onChangeText={setWebsite} keyboardType="url" autoCapitalize="none" />

          <Text style={styles.label}>Company Address</Text>
          <TextInput style={[styles.input, styles.textarea]} value={address} onChangeText={setAddress} multiline />

          <Text style={styles.label}>About the Company</Text>
          <TextInput style={[styles.input, styles.textarea]} value={bio} onChangeText={setBio} multiline />

          <TouchableOpacity style={[styles.btnPrimary, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving}>
            {saving ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.btnPrimaryText}>Save Changes</Text>
            )}
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  container: { padding: 20, paddingBottom: 40 },

  // Header
  headerCard: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    alignItems: 'center',
  },
  avatarWrapper: { position: 'relative', marginRight: 20 },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: colors.roseSoft,
    backgroundColor: colors.white,
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: colors.rose,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
  },
  editBadgeText: { fontSize: 12 },
  headerInfo: { flex: 1 },
  companyName: { fontFamily: fonts.serif, fontSize: 20, color: colors.ink, marginRight: 6 },
  verifiedBadge: { color: '#3B82F6', fontSize: 14 },
  industry: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft, marginTop: 4, marginBottom: 12 },
  
  statRow: { flexDirection: 'row', gap: 16 },
  statBox: { alignItems: 'center' },
  statValue: { fontFamily: fonts.sansBold, fontSize: 16, color: colors.rose },
  statLabel: { fontFamily: fonts.sans, fontSize: 11, color: colors.inkSoft, marginTop: 2 },

  // Form
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 20,
  },
  sectionTitle: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: colors.ink,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    marginBottom: 16,
  },
  label: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.ink, marginBottom: 6, marginTop: 8 },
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
    marginBottom: 12,
  },
  textarea: { minHeight: 80, textAlignVertical: 'top' },

  btnPrimary: {
    backgroundColor: colors.rose,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  btnPrimaryText: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.white },
});
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Image,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { fonts } from '../../theme';
import UserTopSidebar from '../../components/UserTopSidebar';
import { api, fileUrl, filePart, formatDate, formatMoney } from '../../api/client';
import { updateSessionUser } from '../../api/session';

const EMPTY_PROFILE = {
  name: '',
  email: '',
  phone: '',
  dob: '', // YYYY-MM-DD while editing
  gender: '',
  location: '',
  education: '',
  occupation: '',
  interests: '', // comma separated while editing
};

const toForm = (p) => ({
  name: p.full_name || '',
  email: p.email || '',
  phone: p.phone || '',
  dob: p.dob || '',
  gender: p.gender || '',
  location: p.location || '',
  education: p.education || '',
  occupation: p.occupation || '',
  interests: (p.interests || []).join(', '),
});

const avatarFallback = (name) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'User')}&background=FCE5EE&color=A9235C&size=128`;

export default function UserProfileScreen({ navigation }) {
  const [isEditing, setIsEditing] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [saved, setSaved] = useState(EMPTY_PROFILE); // last saved values, restored on cancel
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const applyProfile = (p) => {
    const form = toForm(p);
    setProfile(form);
    setSaved(form);
    setAvatarUrl(p.avatar_url);
    setWalletBalance(p.wallet_balance);
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const p = await api.get('/me/profile');
          if (active) {
            applyProfile(p);
            setIsEditing(false);
          }
        } catch (e) {
          if (active) Alert.alert('Error', e.message);
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => { active = false; };
    }, [])
  );

  const handleChange = (key, value) => {
    setProfile({ ...profile, [key]: value });
  };

  const handleSave = async () => {
    if (!profile.name.trim()) {
      Alert.alert('Error', 'Full name is required.');
      return;
    }
    const dob = profile.dob.trim();
    if (dob && !/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
      Alert.alert('Error', 'Enter your date of birth as YYYY-MM-DD.');
      return;
    }
    setSaving(true);
    try {
      const p = await api.put('/me/profile', {
        full_name: profile.name,
        phone: profile.phone,
        dob: dob || null,
        gender: profile.gender,
        location: profile.location,
        education: profile.education,
        occupation: profile.occupation,
        interests: profile.interests.split(',').map(s => s.trim()).filter(Boolean),
      });
      applyProfile(p);
      await updateSessionUser({ name: p.full_name, phone: p.phone });
      setIsEditing(false);
      Alert.alert('Success', 'Profile updated successfully!');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    setProfile(saved);
    setIsEditing(false);
  };

  // --- IMAGE PICKER LOGIC ---
  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Sorry, we need camera roll permissions to upload a photo.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1], // Square crop
      quality: 0.8,
    });
    if (result.canceled) return;

    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', filePart(result.assets[0], 'avatar.jpg'));
      const p = await api.upload('/me/profile/avatar', form);
      setAvatarUrl(p.avatar_url);
    } catch (e) {
      Alert.alert('Upload failed', e.message);
    } finally {
      setUploading(false);
    }
  };

  // Calculate profile completion
  const filledFields = Object.values(profile).filter(val => val.trim() !== '').length;
  const totalFields = Object.keys(profile).length;
  const completionPercentage = Math.round((filledFields / totalFields) * 100);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <UserTopSidebar navigation={navigation} activeRoute="UserProfile" />
        <ActivityIndicator size="large" color="#A9235C" style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* --- HORIZONTAL SIDEBAR --- */}
      <UserTopSidebar navigation={navigation} activeRoute="UserProfile" />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        
        {/* --- HEADER --- */}
        <View style={styles.header}>
          <Text style={styles.title}>My Profile</Text>
          <Text style={styles.subtitle}>Manage your personal information.</Text>
        </View>

        {/* --- PROFILE CARD --- */}
        <View style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            <Image
              source={{ uri: fileUrl(avatarUrl) || avatarFallback(saved.name) }}
              style={styles.avatar}
            />
            {/* Show camera icon in edit mode to upload */}
            {isEditing && (
              <TouchableOpacity style={styles.editBadge} onPress={pickImage} disabled={uploading}>
                {uploading ? <ActivityIndicator size="small" color="#A9235C" /> : <Text style={{ fontSize: 14 }}>📷</Text>}
              </TouchableOpacity>
            )}
          </View>
          
          <Text style={styles.nameText}>{saved.name}</Text>
          <Text style={styles.roleText}>Insight Contributor · Wallet {formatMoney(walletBalance)}</Text>

          {/* Profile Completion */}
          <View style={styles.completionSection}>
            <View style={styles.completionHeader}>
              <Text style={styles.completionLabel}>Profile Completion</Text>
              <Text style={styles.completionValue}>{completionPercentage}%</Text>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${completionPercentage}%` }]} />
            </View>
          </View>

          <TouchableOpacity 
            style={[styles.editBtn, isEditing && styles.saveBtn, saving && { opacity: 0.6 }]} 
            onPress={() => isEditing ? handleSave() : setIsEditing(true)}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={[styles.editBtnText, isEditing && { color: '#FFF' }]}>
                {isEditing ? 'Save Changes' : 'Edit Profile'}
              </Text>
            )}
          </TouchableOpacity>
          {isEditing && !saving && (
            <TouchableOpacity onPress={cancelEdit} style={{ marginTop: 10 }}>
              <Text style={[styles.editBtnText, { textAlign: 'center' }]}>Cancel</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* --- DETAILS FORM --- */}
        <View style={styles.formCard}>
          
          <ProfileField 
            label="Full Name" 
            value={profile.name} 
            isEditing={isEditing} 
            onChange={(text) => handleChange('name', text)} 
          />
          
          <ProfileField 
            label="Email Address" 
            value={profile.email} 
            isEditing={false} 
          />
          
          <ProfileField 
            label="Phone Number" 
            value={profile.phone} 
            isEditing={isEditing} 
            onChange={(text) => handleChange('phone', text)} 
            keyboardType="phone-pad"
            placeholder="10-digit number"
          />
          
          <ProfileField 
            label="Date of Birth" 
            value={isEditing ? profile.dob : formatDate(profile.dob)} 
            isEditing={isEditing} 
            onChange={(text) => handleChange('dob', text)} 
            placeholder="YYYY-MM-DD"
          />
          
          <ProfileField 
            label="Gender (Optional)" 
            value={profile.gender} 
            isEditing={isEditing} 
            onChange={(text) => handleChange('gender', text)} 
          />
          
          <ProfileField 
            label="Location" 
            value={profile.location} 
            isEditing={isEditing} 
            onChange={(text) => handleChange('location', text)} 
          />
          
          <ProfileField 
            label="Education" 
            value={profile.education} 
            isEditing={isEditing} 
            onChange={(text) => handleChange('education', text)} 
          />
          
          <ProfileField 
            label="Occupation" 
            value={profile.occupation} 
            isEditing={isEditing} 
            onChange={(text) => handleChange('occupation', text)} 
          />
          
          <ProfileField 
            label="Interests" 
            value={profile.interests} 
            isEditing={isEditing} 
            onChange={(text) => handleChange('interests', text)} 
            multiline
            placeholder="e.g. Technology, Food, Travel"
            isLast
          />

        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

// --- REUSABLE FIELD COMPONENT ---
const ProfileField = ({ label, value, isEditing, onChange, keyboardType, multiline, placeholder, isLast }) => (
  <View style={[styles.fieldContainer, !isLast && styles.fieldBorder]}>
    <Text style={styles.fieldLabel}>{label}</Text>
    {isEditing ? (
      <TextInput
        style={[styles.input, multiline && { height: 80, textAlignVertical: 'top' }]}
        value={value}
        onChangeText={onChange}
        keyboardType={keyboardType}
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        autoCapitalize={keyboardType ? 'none' : 'sentences'}
      />
    ) : (
      <Text style={styles.fieldValue}>{value || 'Not provided'}</Text>
    )}
  </View>
);


const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF3F9' },
  container: { padding: 20, paddingBottom: 40 },

  header: { marginBottom: 20, marginTop: 10 },
  title: { fontFamily: fonts.serif, fontSize: 28, color: '#3A2430', fontWeight: '700' },
  subtitle: { fontFamily: fonts.sans, fontSize: 14, color: '#7A5F6B', marginTop: 4 },

  // Profile Card
  profileCard: { backgroundColor: '#FFF', borderRadius: 20, padding: 24, alignItems: 'center', marginBottom: 20, borderWidth: 1, borderColor: '#FCE4EF' },
  avatarContainer: { position: 'relative', marginBottom: 16 },
  avatar: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: '#FFF3F9' },
  editBadge: { position: 'absolute', bottom: 0, right: 0, backgroundColor: '#A9235C', width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFF' },
  nameText: { fontFamily: fonts.serif, fontSize: 24, color: '#3A2430', fontWeight: '700', marginBottom: 4 },
  roleText: { fontFamily: fonts.sans, fontSize: 14, color: '#7A5F6B', marginBottom: 20 },

  completionSection: { width: '100%', marginBottom: 20 },
  completionHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  completionLabel: { fontFamily: fonts.sans, fontSize: 12, color: '#7A5F6B' },
  completionValue: { fontFamily: fonts.sansBold, fontSize: 12, color: '#A9235C' },
  progressBarBg: { height: 8, backgroundColor: '#FFF3F9', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#A9235C', borderRadius: 4 },

  editBtn: { backgroundColor: '#FFF3F9', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 20, width: '100%', alignItems: 'center', borderWidth: 1, borderColor: '#A9235C' },
  saveBtn: { backgroundColor: '#A9235C' },
  editBtnText: { fontFamily: fonts.sansBold, fontSize: 14, color: '#A9235C' },

  // Form Card
  formCard: { backgroundColor: '#FFF', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#FCE4EF' },
  fieldContainer: { paddingVertical: 14 },
  fieldBorder: { borderBottomWidth: 1, borderBottomColor: '#FFF3F9' },
  fieldLabel: { fontFamily: fonts.sans, fontSize: 12, color: '#7A5F6B', marginBottom: 6 },
  fieldValue: { fontFamily: fonts.sansBold, fontSize: 15, color: '#3A2430' },
  input: { backgroundColor: '#FFF3F9', borderWidth: 1, borderColor: '#FCE4EF', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.sans, fontSize: 15, color: '#3A2430' },
});
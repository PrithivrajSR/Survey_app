import React, { useState } from 'react';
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
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { colors, fonts } from '../../theme';

export default function CompanyProfileScreen({ navigation }) {
  const [companyName, setCompanyName] = useState('ABC Foods Pvt Ltd');
  const [industry, setIndustry] = useState('Food & Beverage');
  const [email, setEmail] = useState('admin@abcfoods.com');
  const [phone, setPhone] = useState('+91 98765 43210');
  const [website, setWebsite] = useState('https://www.abcfoods.com');
  const [address, setAddress] = useState('123 Food Street, Coimbatore, Tamil Nadu, 641001');
  const [bio, setBio] = useState('We create delightful food experiences and value customer feedback to improve our products.');
  const [logoUri, setLogoUri] = useState('https://ui-avatars.com/api/?name=ABC+Foods&background=FCE5EE&color=A9235C');

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled) {
        setLogoUri(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Could not open image library.');
    }
  };

  const handleSave = () => {
    Alert.alert('Success', 'Company profile updated successfully!');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        
        {/* Header Section */}
        <View style={styles.headerCard}>
          <View style={styles.avatarWrapper}>
            <Image source={{ uri: logoUri }} style={styles.avatar} />
            <TouchableOpacity style={styles.editBadge} onPress={pickImage}>
              <Text style={styles.editBadgeText}>✏️</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.headerInfo}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.companyName}>{companyName}</Text>
              <Text style={styles.verifiedBadge}>✔</Text>
            </View>
            <Text style={styles.industry}>{industry}</Text>
            <View style={styles.statRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>18</Text>
                <Text style={styles.statLabel}>Surveys</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>850</Text>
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
          <TextInput style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />

          <Text style={styles.label}>Phone Number</Text>
          <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

          <Text style={styles.label}>Website</Text>
          <TextInput style={styles.input} value={website} onChangeText={setWebsite} keyboardType="url" autoCapitalize="none" />

          <Text style={styles.label}>Company Address</Text>
          <TextInput style={[styles.input, styles.textarea]} value={address} onChangeText={setAddress} multiline />

          <Text style={styles.label}>About the Company</Text>
          <TextInput style={[styles.input, styles.textarea]} value={bio} onChangeText={setBio} multiline />

          <TouchableOpacity style={styles.btnPrimary} onPress={handleSave}>
            <Text style={styles.btnPrimaryText}>Save Changes</Text>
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
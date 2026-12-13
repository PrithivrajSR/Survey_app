import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
} from 'react-native';
import Logo from '../components/Logo';
import Button from '../components/Button';
import { colors, fonts } from '../theme';

const SURVEYS = [
  { title: 'Shopping Preferences', meta: 'Consumer Research · 5 min', pay: '₹20' },
  { title: 'Technology Usage', meta: 'Technology · 8 min', pay: '₹30' },
  { title: 'Food Habits Survey', meta: 'Food & Lifestyle · 4 min', pay: '₹15' },
];

const ROLES = [
  {
    tag: 'FOR CREATORS',
    icon: '🏢',
    title: 'Insight Makers',
    desc: 'Businesses, companies and organizations that want to conduct surveys and collect public opinions.',
    items: [
      'Create and manage surveys',
      'Set response targets and rewards',
      'Monitor survey participation',
      'View analytics and reports',
    ],
  },
  {
    tag: 'FOR PARTICIPANTS',
    icon: '👥',
    title: 'Insight Contributors',
    desc: 'Students, professionals and individuals who want to share opinions and participate in surveys.',
    items: [
      'Explore available surveys',
      'Receive survey recommendations',
      'Submit survey responses',
      'Track earnings and rewards',
    ],
  },
];

const FEATURES = [
  { icon: '🤖', title: 'AI Recommendations', desc: 'Recommend relevant surveys based on participant interests and profile information.' },
  { icon: '💰', title: 'Reward Management', desc: 'Track participant rewards, earnings and withdrawal requests in one clean dashboard.' },
  { icon: '📊', title: 'Survey Analytics', desc: 'Understand survey responses through clear charts, summaries and reports.' },
  { icon: '🛡️', title: 'Fraud Detection', desc: 'Identify duplicate or suspicious submissions for further review before they skew results.' },
  { icon: '📝', title: 'Survey Management', desc: 'Create surveys, add questions, set deadlines and manage response targets with ease.' },
  { icon: '📈', title: 'Insight Reports', desc: 'Help organizations understand customer preferences and feedback trends over time.' },
];

const STEPS = [
  { num: '01', title: 'Create an account', desc: 'Register as an Insight Maker or Insight Contributor and set up your profile in a minute.' },
  { num: '02', title: 'Participate or create', desc: 'Create surveys to collect feedback, or explore available surveys and submit your responses.' },
  { num: '03', title: 'Earn or analyze', desc: 'Participants earn rewards for valid responses. Creators view responses, analytics and insights.' },
];

export default function HomeScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header */}
        <View style={styles.navbar}>
          <Logo size={22} />
          <View style={styles.navActions}>
            <Button
              title="Log in"
              variant="outline"
              onPress={() => navigation.navigate('Login')}
              style={styles.navBtn}
            />
            <Button
              title="Get Started"
              onPress={() => navigation.navigate('Register')}
              style={styles.navBtn}
            />
          </View>
        </View>

        {/* Hero */}
        <View style={styles.hero}>
          <Text style={styles.label}>YOUR OPINION MATTERS</Text>
          <Text style={styles.h1}>
            Share your ideas.{'\n'}Make an <Text style={styles.italic}>impact.</Text>
          </Text>
          <Text style={styles.heroDesc}>
            BloomSurvey connects survey creators with people who love sharing their
            opinions. Participate in surveys, contribute valuable insights, and earn
            rewards for valid responses — all in one thoughtful place.
          </Text>

          <View style={styles.heroActions}>
            <Button
              title="Join BloomSurvey →"
              onPress={() => navigation.navigate('Register')}
            />
            <Button title="Explore how it works" variant="outline" />
          </View>
        </View>

        {/* Survey preview card */}
        <View style={styles.aside}>
          <View style={styles.asideHead}>
            <Text style={styles.asideTitle}>Discover surveys</Text>
            <Text style={styles.asideCount}>● LIVE</Text>
          </View>
          {SURVEYS.map((s, i) => (
            <View
              key={i}
              style={[
                styles.surveyRow,
                i === SURVEYS.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.surveyTitle}>{s.title}</Text>
                <Text style={styles.surveyMeta}>{s.meta}</Text>
              </View>
              <Text style={styles.pay}>{s.pay}</Text>
            </View>
          ))}
          <Text style={styles.note}>
            Sample survey previews. Actual availability and rewards depend on approved surveys.
          </Text>
        </View>

        {/* Marquee strip */}
        <View style={styles.marquee}>
          <Text style={styles.marqueeText}>
            Share opinions ✦ Discover insights ✦ Earn rewards ✦ Shape decisions
          </Text>
        </View>

        {/* About */}
        <View style={styles.section}>
          <Text style={styles.label}>ABOUT BLOOMSURVEY</Text>
          <Text style={styles.sectionTitle}>
            Turning opinions into meaningful insights.
          </Text>
          <Text style={styles.body}>
            BloomSurvey is an online survey platform designed to connect organizations
            that need feedback with individuals who are willing to share their opinions.
          </Text>
          <Text style={styles.pull}>
            "Every response is a small act of{' '}
            <Text style={{ color: colors.rose }}>shaping something better.</Text>"
          </Text>
          <Text style={styles.body}>
            Survey creators can publish surveys and understand people's preferences,
            while participants can answer surveys and earn rewards for valid responses.
          </Text>
        </View>

        {/* How it works */}
        <View style={styles.section}>
          <Text style={styles.label}>HOW IT WORKS</Text>
          <Text style={styles.sectionTitle}>Get started in three simple steps.</Text>
          {STEPS.map((s, i) => (
            <View key={i} style={styles.stepCard}>
              <Text style={styles.stepNum}>{s.num}</Text>
              <Text style={styles.stepTitle}>{s.title}</Text>
              <Text style={styles.stepDesc}>{s.desc}</Text>
            </View>
          ))}
        </View>

        {/* Roles */}
        <View style={styles.section}>
          <Text style={styles.label}>WHO CAN JOIN</Text>
          <Text style={styles.sectionTitle}>Two main roles. One connected platform.</Text>
          {ROLES.map((r, i) => (
            <View key={i} style={styles.roleCard}>
              <Text style={styles.roleTag}>{r.tag}</Text>
              <Text style={styles.roleIcon}>{r.icon}</Text>
              <Text style={styles.roleTitle}>{r.title}</Text>
              <Text style={styles.roleDesc}>{r.desc}</Text>
              {r.items.map((item, j) => (
                <Text key={j} style={styles.roleItem}>
                  →  {item}
                </Text>
              ))}
            </View>
          ))}
        </View>

        {/* Features */}
        <View style={styles.section}>
          <Text style={styles.label}>PLATFORM FEATURES</Text>
          <Text style={styles.sectionTitle}>Useful tools, thoughtfully designed.</Text>
          {FEATURES.map((f, i) => (
            <View key={i} style={styles.featCard}>
              <Text style={styles.featIcon}>{f.icon}</Text>
              <Text style={styles.featTitle}>{f.title}</Text>
              <Text style={styles.featDesc}>{f.desc}</Text>
            </View>
          ))}
        </View>

        {/* CTA */}
        <View style={styles.cta}>
          <Text style={styles.ctaLabel}>JOIN THE CONVERSATION</Text>
          <Text style={styles.ctaTitle}>
            Your opinion can make a <Text style={{ fontStyle: 'italic' }}>difference.</Text>
          </Text>
          <Text style={styles.ctaDesc}>
            Join BloomSurvey and become part of a platform where every opinion has value.
          </Text>
          <Button
            title="Create your free account →"
            variant="white"
            onPress={() => navigation.navigate('Register')}
          />
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Logo size={20} />
          <Text style={styles.footerText}>© 2026 BloomSurvey. All Rights Reserved.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  scroll: { flex: 1, paddingHorizontal: 20 },
  navbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  navActions: { flexDirection: 'row', gap: 8 },
  navBtn: { paddingVertical: 8, paddingHorizontal: 14 },
  hero: { paddingTop: 32, paddingBottom: 20 },
  label: {
    fontFamily: fonts.grotesk,
    fontSize: 10,
    color: colors.rose,
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  h1: {
    fontFamily: fonts.serif,
    fontSize: 38,
    lineHeight: 44,
    color: colors.ink,
    letterSpacing: -1,
    marginBottom: 16,
  },
  italic: { fontStyle: 'italic', color: colors.rose },
  heroDesc: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 24,
    color: colors.inkSoft,
    marginBottom: 22,
  },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  aside: {
    backgroundColor: colors.paper2,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 6,
    padding: 20,
    marginTop: 24,
  },
  asideHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.line,
    marginBottom: 6,
  },
  asideTitle: { fontFamily: fonts.serif, fontSize: 17, color: colors.ink },
  asideCount: {
    fontFamily: fonts.grotesk,
    fontSize: 10,
    color: colors.rose,
    backgroundColor: colors.roseSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  surveyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: colors.line,
    gap: 12,
  },
  surveyTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
    color: colors.ink,
    marginBottom: 2,
  },
  surveyMeta: { fontFamily: fonts.sans, fontSize: 11, color: colors.inkSoft },
  pay: {
    fontFamily: fonts.groteskBold,
    fontSize: 13,
    color: colors.rose,
    backgroundColor: colors.roseSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
  },
  note: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: '#b09aa5',
    marginTop: 12,
    lineHeight: 16,
  },
  marquee: {
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: colors.rose,
    backgroundColor: colors.paper2,
    paddingVertical: 12,
    marginTop: 30,
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  marqueeText: {
    fontFamily: fonts.serifItalic,
    fontSize: 14,
    color: colors.ink,
    textAlign: 'center',
  },
  section: { paddingTop: 40, paddingBottom: 10 },
  sectionTitle: {
    fontFamily: fonts.serif,
    fontSize: 24,
    lineHeight: 30,
    color: colors.ink,
    marginBottom: 16,
  },
  body: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 22,
    color: colors.inkSoft,
    marginBottom: 12,
  },
  pull: {
    fontFamily: fonts.serifItalic,
    fontSize: 17,
    lineHeight: 24,
    color: colors.ink,
    textAlign: 'center',
    paddingVertical: 18,
    marginVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  stepCard: {
    borderWidth: 1.5,
    borderColor: colors.rose,
    borderRadius: 6,
    padding: 20,
    marginBottom: 12,
    backgroundColor: colors.white,
  },
  stepNum: {
    fontFamily: fonts.serifItalic,
    fontSize: 32,
    color: colors.rose,
    marginBottom: 8,
  },
  stepTitle: {
    fontFamily: fonts.grotesk,
    fontSize: 16,
    color: colors.ink,
    marginBottom: 6,
  },
  stepDesc: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 20,
    color: colors.inkSoft,
  },
  roleCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 6,
    padding: 22,
    marginBottom: 14,
  },
  roleTag: {
    fontFamily: fonts.grotesk,
    fontSize: 9,
    color: colors.rose,
    backgroundColor: colors.roseSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
    marginBottom: 12,
    letterSpacing: 1,
  },
  roleIcon: { fontSize: 26, marginBottom: 8 },
  roleTitle: {
    fontFamily: fonts.serif,
    fontSize: 22,
    color: colors.ink,
    marginBottom: 8,
  },
  roleDesc: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 20,
    color: colors.inkSoft,
    marginBottom: 14,
  },
  roleItem: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.inkSoft,
    paddingVertical: 7,
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  featCard: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.rose,
    borderRadius: 6,
    padding: 18,
    marginBottom: 10,
  },
  featIcon: {
    fontSize: 22,
    marginBottom: 10,
    backgroundColor: colors.roseSoft,
    width: 40,
    height: 40,
    borderRadius: 4,
    textAlign: 'center',
    lineHeight: 40,
  },
  featTitle: {
    fontFamily: fonts.grotesk,
    fontSize: 15,
    color: colors.ink,
    marginBottom: 6,
  },
  featDesc: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 20,
    color: colors.inkSoft,
  },
  cta: {
    backgroundColor: colors.rose,
    borderRadius: 8,
    padding: 32,
    marginTop: 30,
    alignItems: 'center',
  },
  ctaLabel: {
    fontFamily: fonts.grotesk,
    fontSize: 10,
    color: colors.blush,
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  ctaTitle: {
    fontFamily: fonts.serif,
    fontSize: 26,
    lineHeight: 32,
    color: colors.white,
    textAlign: 'center',
    marginBottom: 12,
  },
  ctaDesc: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.roseSoft,
    textAlign: 'center',
    marginBottom: 20,
  },
  footer: {
    borderTopWidth: 1.5,
    borderColor: colors.rose,
    paddingTop: 20,
    marginTop: 40,
    alignItems: 'center',
    gap: 10,
  },
  footerText: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: colors.inkSoft,
  },
});
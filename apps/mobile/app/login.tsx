import React, { useMemo, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserPlus,
} from 'lucide-react-native';
import { colors, radius, spacing } from '@holstein/design-tokens';
import { mobileApiClient } from '../src/lib/api';
import { toFriendlyError } from '../src/lib/errors';
import { useMobileAuthStore } from '../src/store/mobileAuthStore';
import {
  brandTheme,
  ErrorBanner,
  PrimaryButton,
} from '../src/components/AppUI';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STAFF_PERSONA_TAGS = [
  'Farm Manager',
  'Milk Collector',
  'Sales Officer',
  'Sales Manager',
  'Veterinary Officer',
  'HR / Admin',
];

export default function MobileLoginScreen() {
  const router = useRouter();
  const setSession = useMobileAuthStore((s) => s.setSession);

  const [portal, setPortal] = useState<'CUSTOMER' | 'EMPLOYEE'>('CUSTOMER');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const trimmedEmail = email.trim();
  const emailError = useMemo(() => {
    if (!touched && !trimmedEmail) return '';
    if (!trimmedEmail) return 'Email address is required.';
    if (!EMAIL_RE.test(trimmedEmail)) return 'Enter a valid email address.';
    return '';
  }, [trimmedEmail, touched]);

  const passwordError = useMemo(() => {
    if (!touched && !password) return '';
    if (!password) return 'Password is required.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    return '';
  }, [password, touched]);

  const canSubmit =
    Boolean(trimmedEmail) &&
    EMAIL_RE.test(trimmedEmail) &&
    password.length >= 6 &&
    !loading;

  const handleLogin = async () => {
    setTouched(true);
    setError('');
    if (!canSubmit) return;

    setLoading(true);
    try {
      const response = await mobileApiClient.auth.login({
        email: trimmedEmail.toLowerCase(),
        password,
        portal,
      });
      await setSession(response.data);
      // Verify live profile & role permissions from backend
      await useMobileAuthStore.getState().refreshUser().catch(() => null);
      router.replace('/(tabs)');
    } catch (err) {
      setError(
        toFriendlyError(
          err,
          'Invalid email or password. Please verify your credentials and try again.',
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Enterprise Brand Hero Banner */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.logoFrame}>
                <Image
                  source={require('../assets/logo.png')}
                  style={styles.logo}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.heroTextCol}>
                <View style={styles.heroBadge}>
                  <Sparkles size={11} color="#F6D58E" />
                  <Text style={styles.heroBadgeText}>HOLSTEIN NUTRITION</Text>
                </View>
                <Text style={styles.heroTitle}>Dairy & Feed Platform</Text>
                <Text style={styles.heroSub}>
                  Science-backed nutrition, herd operations, milk & field sales in one app.
                </Text>
              </View>
            </View>

            <View style={styles.heroPills}>
              {['Verified Feeds', 'Live Herd & Vet', 'Milk & Field Ops'].map((item) => (
                <View key={item} style={styles.heroPill}>
                  <CheckCircle2 size={11} color="#A7F3D0" />
                  <Text style={styles.heroPillText}>{item}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Portal Selector */}
          <View style={styles.portalWrap}>
            <Text style={styles.sectionKicker}>SELECT ACCESS PORTAL</Text>
            <View style={styles.portalSwitch}>
              <Pressable
                onPress={() => {
                  setPortal('CUSTOMER');
                  setError('');
                }}
                style={[
                  styles.portalTab,
                  portal === 'CUSTOMER' && styles.portalTabActive,
                ]}
              >
                <ShoppingBag
                  size={16}
                  color={portal === 'CUSTOMER' ? '#FFFFFF' : colors.primary}
                />
                <View>
                  <Text
                    style={[
                      styles.portalTabText,
                      portal === 'CUSTOMER' && styles.portalTabTextActive,
                    ]}
                  >
                    Customer & Shop
                  </Text>
                  <Text
                    style={[
                      styles.portalTabHint,
                      portal === 'CUSTOMER' && styles.portalTabHintActive,
                    ]}
                  >
                    Buy feeds & orders
                  </Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => {
                  setPortal('EMPLOYEE');
                  setError('');
                }}
                style={[
                  styles.portalTab,
                  portal === 'EMPLOYEE' && styles.portalTabActive,
                ]}
              >
                <ShieldCheck
                  size={16}
                  color={portal === 'EMPLOYEE' ? '#FFFFFF' : colors.primary}
                />
                <View>
                  <Text
                    style={[
                      styles.portalTabText,
                      portal === 'EMPLOYEE' && styles.portalTabTextActive,
                    ]}
                  >
                    Staff & Operations
                  </Text>
                  <Text
                    style={[
                      styles.portalTabHint,
                      portal === 'EMPLOYEE' && styles.portalTabHintActive,
                    ]}
                  >
                    Field, vet & milk roles
                  </Text>
                </View>
              </Pressable>
            </View>
          </View>

          {/* Sign In Card */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardHeaderIcon}>
                {portal === 'CUSTOMER' ? (
                  <ShoppingBag size={18} color={colors.primary} />
                ) : (
                  <ShieldCheck size={18} color={colors.primary} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>
                  {portal === 'CUSTOMER'
                    ? 'Customer Store Sign In'
                    : 'Staff & Field Operations Sign In'}
                </Text>
                <Text style={styles.cardDesc}>
                  {portal === 'CUSTOMER'
                    ? 'Use the same account from the Holstein Nutrition website.'
                    : 'Access your role-based operational workspace.'}
                </Text>
              </View>
            </View>

            {error ? (
              <View style={{ marginBottom: 14 }}>
                <ErrorBanner message={error} />
              </View>
            ) : null}

            {/* Email Input */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                Email Address <Text style={styles.requiredMark}>*</Text>
              </Text>
              <View style={[styles.inputBox, emailError ? styles.inputBoxError : null]}>
                <Mail size={17} color={colors.textMuted} />
                <TextInput
                  style={styles.textInput}
                  value={email}
                  onChangeText={(v) => {
                    setEmail(v);
                    if (error) setError('');
                  }}
                  placeholder={
                    portal === 'CUSTOMER'
                      ? 'customer@example.com'
                      : 'name@holstein.in'
                  }
                  placeholderTextColor={colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {emailError ? <Text style={styles.fieldError}>{emailError}</Text> : null}
            </View>

            {/* Password Input */}
            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.fieldLabel}>
                  Password <Text style={styles.requiredMark}>*</Text>
                </Text>
                <Link href="/forgot-password" asChild>
                  <Pressable hitSlop={8}>
                    <Text style={styles.forgotLink}>Forgot Password?</Text>
                  </Pressable>
                </Link>
              </View>
              <View style={[styles.inputBox, passwordError ? styles.inputBoxError : null]}>
                <Lock size={17} color={colors.textMuted} />
                <TextInput
                  style={styles.textInput}
                  value={password}
                  onChangeText={(v) => {
                    setPassword(v);
                    if (error) setError('');
                  }}
                  placeholder="Enter your password"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                >
                  {showPassword ? (
                    <EyeOff size={18} color={colors.textMuted} />
                  ) : (
                    <Eye size={18} color={colors.textMuted} />
                  )}
                </Pressable>
              </View>
              {passwordError ? (
                <Text style={styles.fieldError}>{passwordError}</Text>
              ) : null}
            </View>

            <PrimaryButton
              label={portal === 'CUSTOMER' ? 'Sign In & Shop' : 'Sign In to Workspace'}
              onPress={handleLogin}
              disabled={!canSubmit}
              loading={loading}
              style={{ marginTop: 6 }}
            />
          </View>

          {/* Bottom Contextual Card */}
          {portal === 'CUSTOMER' ? (
            <Link href="/register" asChild>
              <Pressable style={styles.registerBanner}>
                <View style={styles.registerIconWrap}>
                  <UserPlus size={18} color={colors.secondaryHover} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.registerBannerTitle}>
                    New to Holstein Nutrition?
                  </Text>
                  <Text style={styles.registerBannerSub}>
                    Create a customer account for fast reorders & GST invoices
                  </Text>
                </View>
                <ArrowRight size={17} color={colors.primary} />
              </Pressable>
            </Link>
          ) : (
            <View style={styles.rolesInfoCard}>
              <Text style={styles.rolesInfoTitle}>
                Supported Operations Personas
              </Text>
              <View style={styles.rolesChipWrap}>
                {STAFF_PERSONA_TAGS.map((role) => (
                  <View key={role} style={styles.roleChip}>
                    <Text style={styles.roleChipText}>{role}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.staffNote}>
                Module visibility and permissions are managed centrally from the Holstein Admin Panel.
              </Text>
            </View>
          )}

          {/* Footer Security Line */}
          <View style={styles.footerBar}>
            <Lock size={12} color={colors.textMuted} />
            <Text style={styles.footerText}>
              Encrypted Session • Unified Web & Mobile RBAC
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
    gap: 14,
  },
  heroCard: {
    backgroundColor: '#123922',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2B5B3E',
    gap: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  logoFrame: {
    width: 68,
    height: 68,
    borderRadius: 16,
    backgroundColor: '#0F291A',
    borderWidth: 1.5,
    borderColor: '#C89F4E',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logo: {
    width: 62,
    height: 62,
  },
  heroTextCol: {
    flex: 1,
    gap: 3,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#F6D58E',
    letterSpacing: 1.1,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroSub: {
    fontSize: 12,
    color: '#D1E4D7',
    lineHeight: 16,
  },
  heroPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ECFDF5',
  },
  portalWrap: {
    gap: 6,
  },
  sectionKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: colors.textMuted,
    marginLeft: 4,
  },
  portalSwitch: {
    flexDirection: 'row',
    backgroundColor: brandTheme.goldSoft,
    borderRadius: 16,
    padding: 5,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  portalTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  portalTabActive: {
    backgroundColor: colors.primary,
  },
  portalTabText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  portalTabTextActive: {
    color: '#FFFFFF',
  },
  portalTabHint: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
  },
  portalTabHintActive: {
    color: '#D1FAE5',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 16,
  },
  cardHeaderIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: brandTheme.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  cardDesc: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },
  requiredMark: {
    color: colors.error,
  },
  forgotLink: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 12,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FCFBF8',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    height: 48,
  },
  inputBoxError: {
    borderColor: colors.error,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
    paddingVertical: 8,
  },
  fieldError: {
    marginTop: 4,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.error,
  },
  registerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: brandTheme.goldSoft,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  registerIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  registerBannerTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.text,
  },
  registerBannerSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 2,
  },
  rolesInfoCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  rolesInfoTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.text,
  },
  rolesChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  roleChip: {
    backgroundColor: brandTheme.greenSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  staffNote: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 15,
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 2,
  },
  footerText: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600',
  },
});

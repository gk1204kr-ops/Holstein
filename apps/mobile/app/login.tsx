import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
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
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingBag,
  UserPlus,
} from 'lucide-react-native';
import { colors, radius, spacing } from '@holstein/design-tokens';
import {
  EMAIL_DOMAIN_ERROR_MESSAGE,
  isValidVerifiedDomainEmail,
} from '@holstein/shared-validation';
import { mobileApiClient } from '../src/lib/api';
import { toFriendlyError } from '../src/lib/errors';
import { useMobileAuthStore } from '../src/store/mobileAuthStore';
import {
  ErrorBanner,
  PrimaryButton,
} from '../src/components/AppUI';

export default function MobileLoginScreen() {
  const router = useRouter();
  const setSession = useMobileAuthStore((s) => s.setSession);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 360, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 70, friction: 10, useNativeDriver: true }),
    ]).start();
  }, [fadeAnim, slideAnim]);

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
    if (!isValidVerifiedDomainEmail(trimmedEmail)) return EMAIL_DOMAIN_ERROR_MESSAGE;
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
    isValidVerifiedDomainEmail(trimmedEmail) &&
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
      await useMobileAuthStore.getState().refreshUser().catch(() => null);
      router.replace('/(tabs)');
    } catch (err) {
      setError(
        toFriendlyError(
          err,
          'Invalid email or password. Please verify your details and try again.',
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
          {/* Minimal, Eye-Catching Brand Header */}
          <Animated.View
            style={[
              styles.brandHeader,
              { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
            ]}
          >
            <View style={styles.logoFrame}>
              <Image
                source={require('../assets/logo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.brandTitle}>Holstein Nutrition</Text>
            <Text style={styles.brandTagline}>
              Feed The Future • Trusted Dairy Nutrition &amp; Operations
            </Text>
          </Animated.View>

          {/* Clean Portal Toggle Pill */}
          <Animated.View
            style={[
              styles.card,
              { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
            ]}
          >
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
                <Text
                  style={[
                    styles.portalTabText,
                    portal === 'CUSTOMER' && styles.portalTabTextActive,
                  ]}
                >
                  Customer
                </Text>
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
                <Text
                  style={[
                    styles.portalTabText,
                    portal === 'EMPLOYEE' && styles.portalTabTextActive,
                  ]}
                >
                  Staff &amp; Team
                </Text>
              </Pressable>
            </View>

            <Text style={styles.formHeading}>
              {portal === 'CUSTOMER' ? 'Welcome back!' : 'Team Member Sign In'}
            </Text>
            <Text style={styles.formSub}>
              {portal === 'CUSTOMER'
                ? 'Sign in with your verified email to shop feeds & track orders.'
                : 'Sign in with your assigned work email and password.'}
            </Text>

            {error ? (
              <View style={{ marginBottom: 12 }}>
                <ErrorBanner message={error} />
              </View>
            ) : null}

            {/* Email Input */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                Email Address <Text style={styles.req}>*</Text>
              </Text>
              <View style={[styles.inputBox, emailError ? styles.inputError : null]}>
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
                      ? 'name@gmail.com'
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
                  Password <Text style={styles.req}>*</Text>
                </Text>
                <Link href="/forgot-password" asChild>
                  <Pressable hitSlop={8}>
                    <Text style={styles.forgotLink}>Forgot Password?</Text>
                  </Pressable>
                </Link>
              </View>
              <View style={[styles.inputBox, passwordError ? styles.inputError : null]}>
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
                <Pressable onPress={() => setShowPassword((p) => !p)} hitSlop={10}>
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
              label={portal === 'CUSTOMER' ? 'Sign In & Explore Store' : 'Sign In to Dashboard'}
              onPress={handleLogin}
              disabled={!canSubmit}
              loading={loading}
              style={styles.submitBtn}
            />
          </Animated.View>

          {/* Clean Single Bottom Action */}
          {portal === 'CUSTOMER' ? (
            <Link href="/register" asChild>
              <Pressable style={styles.registerBanner}>
                <View style={styles.registerIcon}>
                  <UserPlus size={18} color="#9E742B" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.registerTitle}>New to Holstein Nutrition?</Text>
                  <Text style={styles.registerSub}>
                    Create your customer account in 30 seconds
                  </Text>
                </View>
                <ArrowRight size={17} color={colors.primary} />
              </Pressable>
            </Link>
          ) : (
            <Text style={styles.staffHelper}>
              Permissions &amp; workspace modules sync automatically from your Admin account.
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F7F2E5',
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    justifyContent: 'center',
    gap: 18,
  },
  brandHeader: {
    alignItems: 'center',
    gap: 6,
  },
  logoFrame: {
    width: 82,
    height: 82,
    borderRadius: 24,
    backgroundColor: '#123922',
    borderWidth: 2,
    borderColor: '#C89F4E',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F291A',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  logo: {
    width: 68,
    height: 68,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F291A',
    marginTop: 4,
  },
  brandTagline: {
    fontSize: 12.5,
    color: '#6B7280',
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#EAE1CE',
    shadowColor: '#0F291A',
    shadowOpacity: 0.09,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  portalSwitch: {
    flexDirection: 'row',
    backgroundColor: '#F5EFE0',
    borderRadius: 14,
    padding: 4,
    gap: 4,
    marginBottom: 16,
  },
  portalTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: 11,
  },
  portalTabActive: {
    backgroundColor: colors.primary,
    shadowColor: '#0F291A',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  portalTabText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.primary,
  },
  portalTabTextActive: {
    color: '#FFFFFF',
  },
  formHeading: {
    fontSize: 19,
    fontWeight: '800',
    color: '#111827',
  },
  formSub: {
    fontSize: 12.5,
    color: '#6B7280',
    marginTop: 3,
    marginBottom: 16,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 6,
  },
  req: {
    color: '#DC2626',
  },
  forgotLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF8F3',
    borderWidth: 1.2,
    borderColor: '#E6DEC8',
    borderRadius: 14,
    paddingHorizontal: 13,
    height: 48,
    gap: 10,
  },
  inputError: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    color: '#111827',
  },
  fieldError: {
    fontSize: 11.5,
    color: '#DC2626',
    fontWeight: '600',
    marginTop: 5,
  },
  submitBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 4,
  },
  registerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#EAE1CE',
    shadowColor: '#0F291A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  registerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FBF5E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  registerTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#111827',
  },
  registerSub: {
    fontSize: 11.5,
    color: '#6B7280',
    marginTop: 1,
  },
  staffHelper: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    paddingHorizontal: 16,
  },
});

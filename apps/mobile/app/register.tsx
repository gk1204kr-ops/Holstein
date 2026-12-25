import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react-native';
import { colors, radius, spacing } from '@holstein/design-tokens';
import {
  EMAIL_DOMAIN_ERROR_MESSAGE,
  isValidAuthenticPhoneNumber,
  isValidVerifiedDomainEmail,
  PHONE_VALIDATION_ERROR_MESSAGE,
} from '@holstein/shared-validation';
import { mobileApiClient } from '../src/lib/api';
import { toFriendlyError } from '../src/lib/errors';
import { useMobileAuthStore } from '../src/store/mobileAuthStore';
import {
  ErrorBanner,
  LabeledInput,
  PrimaryButton,
  ScreenHeader,
} from '../src/components/AppUI';

const USERNAME_RE = /^[a-zA-Z0-9._-]+$/;
const STRONG_PW_LETTER = /[a-zA-Z]/;
const STRONG_PW_DIGIT = /[0-9]/;
const STRONG_PW_SPECIAL = /[^a-zA-Z0-9]/;

export default function MobileRegisterScreen() {
  const router = useRouter();
  const setSession = useMobileAuthStore((s) => s.setSession);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, [fadeAnim]);

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const pwChecks = {
    length: password.length >= 8,
    letter: STRONG_PW_LETTER.test(password),
    digit: STRONG_PW_DIGIT.test(password),
    special: STRONG_PW_SPECIAL.test(password),
  };

  const errors = useMemo(() => {
    const out: Record<string, string> = {};
    if (!name.trim() || name.trim().length < 6) {
      out.name = 'Full name / farm name must be at least 6 characters.';
    }
    if (!username.trim() || username.trim().length < 6) {
      out.username = 'Username must contain at least 6 characters.';
    } else if (!USERNAME_RE.test(username.trim())) {
      out.username = 'Use only letters, numbers, dots, underscores, or hyphens.';
    }
    if (!isValidVerifiedDomainEmail(email.trim())) {
      out.email = EMAIL_DOMAIN_ERROR_MESSAGE;
    }
    if (!isValidAuthenticPhoneNumber(phone.trim())) {
      out.phone = PHONE_VALIDATION_ERROR_MESSAGE;
    }
    if (!pwChecks.length || !pwChecks.letter || !pwChecks.digit || !pwChecks.special) {
      out.password =
        'Password needs 8+ chars with a letter, a number, and a special character.';
    }
    if (confirmPassword !== password) {
      out.confirmPassword = 'Passwords do not match.';
    }
    return out;
  }, [name, username, email, phone, password, confirmPassword, pwChecks.length, pwChecks.letter, pwChecks.digit, pwChecks.special]);

  const isValid = Object.keys(errors).length === 0;

  const handleRegister = async () => {
    setTouched(true);
    setError('');
    if (!isValid) return;

    setLoading(true);
    try {
      await mobileApiClient.auth.verifyEmailDomain(email.trim().toLowerCase());
      const response = await mobileApiClient.auth.registerCustomer({
        name: name.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
      });
      await setSession(response.data);
      router.replace('/(tabs)');
    } catch (err) {
      setError(
        toFriendlyError(
          err,
          'Could not create your account. Please verify your details.',
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScreenHeader
        title="Create Customer Account"
        subtitle="Verified account for Website & Mobile App"
        onBack={() => router.back()}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[styles.card, { opacity: fadeAnim }]}>
            <View style={styles.verifiedBadge}>
              <ShieldCheck size={15} color={colors.primary} />
              <Text style={styles.verifiedText}>
                Real email domain &amp; 10-digit mobile verification enabled
              </Text>
            </View>

            {error ? (
              <View style={{ marginBottom: 12 }}>
                <ErrorBanner message={error} />
              </View>
            ) : null}

            <LabeledInput
              label="Full Name / Dairy Farm Name (min 6 chars)"
              required
              value={name}
              onChangeText={setName}
              placeholder="e.g. Sukhdev Dairy Farm"
              error={touched || name.length > 0 ? errors.name : undefined}
            />

            <LabeledInput
              label="Username (min 6 chars)"
              required
              value={username}
              onChangeText={setUsername}
              placeholder="e.g. sukhdev_dairy"
              error={touched || username.length > 0 ? errors.username : undefined}
            />

            <LabeledInput
              label="Verified Email Address"
              required
              value={email}
              onChangeText={setEmail}
              placeholder="name@gmail.com"
              keyboardType="email-address"
              error={touched || email.length > 3 ? errors.email : undefined}
            />

            <LabeledInput
              label="Mobile Number (10 digits)"
              required
              value={phone}
              onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))}
              placeholder="e.g. 9815012345"
              keyboardType="phone-pad"
              error={touched || phone.length > 0 ? errors.phone : undefined}
            />

            <LabeledInput
              label="Password"
              required
              value={password}
              onChangeText={setPassword}
              placeholder="Create a strong password"
              secureTextEntry={!showPassword}
              error={touched ? errors.password : undefined}
              rightAccessory={
                <Pressable onPress={() => setShowPassword((p) => !p)} hitSlop={10}>
                  {showPassword ? (
                    <EyeOff size={18} color={colors.textMuted} />
                  ) : (
                    <Eye size={18} color={colors.textMuted} />
                  )}
                </Pressable>
              }
            />

            {/* Password Checklist */}
            <View style={styles.pwRulesRow}>
              {[
                { ok: pwChecks.length, label: '8+ chars' },
                { ok: pwChecks.letter, label: 'Letter' },
                { ok: pwChecks.digit, label: 'Number' },
                { ok: pwChecks.special, label: 'Symbol' },
              ].map((r) => (
                <View key={r.label} style={[styles.pwPill, r.ok && styles.pwPillOk]}>
                  <CheckCircle2 size={11} color={r.ok ? '#15803D' : '#9CA3AF'} />
                  <Text style={[styles.pwPillText, r.ok && styles.pwPillTextOk]}>
                    {r.label}
                  </Text>
                </View>
              ))}
            </View>

            <LabeledInput
              label="Confirm Password"
              required
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter password"
              secureTextEntry={!showConfirm}
              error={touched || confirmPassword.length > 0 ? errors.confirmPassword : undefined}
              rightAccessory={
                <Pressable onPress={() => setShowConfirm((p) => !p)} hitSlop={10}>
                  {showConfirm ? (
                    <EyeOff size={18} color={colors.textMuted} />
                  ) : (
                    <Eye size={18} color={colors.textMuted} />
                  )}
                </Pressable>
              }
            />

            <PrimaryButton
              label="Register & Start Shopping"
              onPress={handleRegister}
              loading={loading}
              style={{ marginTop: 8, paddingVertical: 14, borderRadius: 14 }}
            />

            <Pressable onPress={() => router.back()} style={styles.backLink}>
              <Text style={styles.backLinkText}>
                Already registered? Sign In
              </Text>
            </Pressable>
          </Animated.View>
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
    padding: spacing.md,
    paddingBottom: 36,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: '#EAE1CE',
    shadowColor: '#0F291A',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EAF4ED',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    marginBottom: 14,
  },
  verifiedText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  pwRulesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
    marginTop: -4,
  },
  pwPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  pwPillOk: {
    backgroundColor: '#DCFCE7',
  },
  pwPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#6B7280',
  },
  pwPillTextOk: {
    color: '#15803D',
  },
  backLink: {
    alignItems: 'center',
    marginTop: 16,
  },
  backLinkText: {
    color: colors.primary,
    fontWeight: '800',
    fontSize: 13.5,
  },
});

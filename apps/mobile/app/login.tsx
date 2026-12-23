import React, { useMemo, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Eye, EyeOff, ShieldCheck, ShoppingBag } from 'lucide-react-native';
import { colors, radius, spacing } from '@holstein/design-tokens';
import { mobileApiClient } from '../src/lib/api';
import { toFriendlyError } from '../src/lib/errors';
import { useMobileAuthStore } from '../src/store/mobileAuthStore';
import {
  brandTheme,
  ErrorBanner,
  LabeledInput,
  PrimaryButton,
} from '../src/components/AppUI';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
        >
          <View style={styles.heroHeader}>
            <Image
              source={require('../assets/logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.brand}>Holstein Nutrition</Text>
            <Text style={styles.subtitle}>
              Enterprise Dairy Nutrition, Farm Operations & Field Platform
            </Text>
          </View>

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
                Customer & Shop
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
                Staff & Operations
              </Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {portal === 'CUSTOMER'
                ? 'Customer Sign In'
                : 'Staff & Field Operations Sign In'}
            </Text>
            <Text style={styles.cardDesc}>
              {portal === 'CUSTOMER'
                ? 'Sign in with your Holstein Nutrition website or store account.'
                : 'For Farm Managers, Milk Collectors, Sales Team & Veterinary Officers.'}
            </Text>

            {error ? (
              <View style={{ marginBottom: 12 }}>
                <ErrorBanner message={error} />
              </View>
            ) : null}

            <LabeledInput
              label="Email Address"
              required
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (error) setError('');
              }}
              placeholder="you@example.com"
              keyboardType="email-address"
              error={emailError}
            />

            <LabeledInput
              label="Password"
              required
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                if (error) setError('');
              }}
              placeholder="Enter your password"
              secureTextEntry={!showPassword}
              error={passwordError}
              rightAccessory={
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
              }
            />

            <View style={styles.forgotRow}>
              <Link href="/forgot-password" asChild>
                <Pressable hitSlop={8}>
                  <Text style={styles.linkText}>Forgot Password?</Text>
                </Pressable>
              </Link>
            </View>

            <PrimaryButton
              label={portal === 'CUSTOMER' ? 'Sign In & Shop' : 'Sign In to Workspace'}
              onPress={handleLogin}
              disabled={!canSubmit}
              loading={loading}
              style={{ marginTop: 6 }}
            />

            {portal === 'CUSTOMER' ? (
              <View style={styles.registerRow}>
                <Text style={styles.registerHint}>New dairy customer? </Text>
                <Link href="/register" asChild>
                  <Pressable hitSlop={8}>
                    <Text style={styles.linkText}>Create Account</Text>
                  </Pressable>
                </Link>
              </View>
            ) : (
              <Text style={styles.staffNote}>
                Roles and module access are controlled centrally by your Administrator.
              </Text>
            )}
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
    padding: spacing.lg,
    justifyContent: 'center',
    gap: 16,
  },
  heroHeader: {
    alignItems: 'center',
  },
  logo: {
    width: 82,
    height: 82,
    borderRadius: 18,
    marginBottom: 12,
  },
  brand: {
    fontSize: 24,
    fontWeight: '800',
    color: brandTheme.forest,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  portalSwitch: {
    flexDirection: 'row',
    backgroundColor: brandTheme.goldSoft,
    borderRadius: radius.md,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  portalTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: radius.sm,
  },
  portalTabActive: {
    backgroundColor: colors.primary,
  },
  portalTabText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  portalTabTextActive: {
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  cardDesc: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 18,
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginBottom: 12,
  },
  linkText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
  },
  registerHint: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  staffNote: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 14,
    lineHeight: 17,
  },
});

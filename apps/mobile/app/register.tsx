import React, { useMemo, useState } from 'react';
import {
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
import { Eye, EyeOff } from 'lucide-react-native';
import { colors, radius, spacing } from '@holstein/design-tokens';
import { mobileApiClient } from '../src/lib/api';
import { toFriendlyError } from '../src/lib/errors';
import { useMobileAuthStore } from '../src/store/mobileAuthStore';
import {
  ErrorBanner,
  LabeledInput,
  PrimaryButton,
  ScreenHeader,
} from '../src/components/AppUI';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9._-]+$/;
const STRONG_PW_LETTER = /[a-zA-Z]/;
const STRONG_PW_DIGIT = /[0-9]/;
const STRONG_PW_SPECIAL = /[^a-zA-Z0-9]/;

export default function MobileRegisterScreen() {
  const router = useRouter();
  const setSession = useMobileAuthStore((s) => s.setSession);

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

  const errors = useMemo(() => {
    const out: Record<string, string> = {};
    if (!name.trim() || name.trim().length < 2) {
      out.name = 'Full name or dairy farm name is required (min 2 chars).';
    }
    if (username.trim()) {
      if (username.trim().length < 6) {
        out.username = 'Username must contain at least 6 characters.';
      } else if (!USERNAME_RE.test(username.trim())) {
        out.username = 'Use only letters, numbers, dots, underscores, or hyphens.';
      }
    }
    if (!EMAIL_RE.test(email.trim())) {
      out.email = 'Enter a valid email address.';
    }
    if (!/^[0-9+\-\s]{10,15}$/.test(phone.trim())) {
      out.phone = 'Enter a valid 10–15 digit phone number.';
    }
    if (
      password.length < 8 ||
      !STRONG_PW_LETTER.test(password) ||
      !STRONG_PW_DIGIT.test(password) ||
      !STRONG_PW_SPECIAL.test(password)
    ) {
      out.password =
        'Password needs 8+ characters with a letter, a number, and a special character.';
    }
    if (confirmPassword !== password) {
      out.confirmPassword = 'Passwords do not match.';
    }
    return out;
  }, [name, username, email, phone, password, confirmPassword]);

  const isValid = Object.keys(errors).length === 0;

  const handleRegister = async () => {
    setTouched(true);
    setError('');
    if (!isValid) return;

    setLoading(true);
    try {
      const response = await mobileApiClient.auth.registerCustomer({
        name: name.trim(),
        username: username.trim() || undefined,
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
        subtitle="Use the same account across web & Android"
        onBack={() => router.back()}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            {error ? (
              <View style={{ marginBottom: 12 }}>
                <ErrorBanner message={error} />
              </View>
            ) : null}

            <LabeledInput
              label="Full Name / Dairy Farm Name"
              required
              value={name}
              onChangeText={setName}
              placeholder="e.g. Sukhdev Dairy Farm"
              error={touched ? errors.name : undefined}
            />

            <LabeledInput
              label="Username (optional, min 6 chars)"
              value={username}
              onChangeText={setUsername}
              placeholder="e.g. sukhdev_dairy"
              error={touched ? errors.username : undefined}
            />

            <LabeledInput
              label="Email Address"
              required
              value={email}
              onChangeText={setEmail}
              placeholder="farmer@example.com"
              keyboardType="email-address"
              error={touched ? errors.email : undefined}
            />

            <LabeledInput
              label="Mobile Number"
              required
              value={phone}
              onChangeText={setPhone}
              placeholder="10-digit mobile number"
              keyboardType="phone-pad"
              error={touched ? errors.phone : undefined}
            />

            <LabeledInput
              label="Password"
              required
              value={password}
              onChangeText={setPassword}
              placeholder="Letters, numbers & special character"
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

            <LabeledInput
              label="Confirm Password"
              required
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter password"
              secureTextEntry={!showConfirm}
              error={touched ? errors.confirmPassword : undefined}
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
              label="Register & Continue"
              onPress={handleRegister}
              loading={loading}
              style={{ marginTop: 6 }}
            />

            <Pressable onPress={() => router.back()} style={styles.backLink}>
              <Text style={styles.backLinkText}>
                Already registered? Sign In
              </Text>
            </Pressable>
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
    padding: spacing.md,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backLink: {
    alignItems: 'center',
    marginTop: 16,
  },
  backLinkText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },
});

import React, { useState } from 'react';
import {
  Alert,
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
import {
  EMAIL_DOMAIN_ERROR_MESSAGE,
  isValidVerifiedDomainEmail,
} from '@holstein/shared-validation';
import { mobileApiClient } from '../src/lib/api';
import { toFriendlyError } from '../src/lib/errors';
import {
  AppCard,
  ErrorBanner,
  LabeledInput,
  OutlineButton,
  PrimaryButton,
  ScreenHeader,
} from '../src/components/AppUI';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [step, setStep] = useState<'REQUEST' | 'RESET'>('REQUEST');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const handleRequest = async () => {
    setError('');
    setInfoMessage('');
    if (!isValidVerifiedDomainEmail(email.trim())) {
      setError(EMAIL_DOMAIN_ERROR_MESSAGE);
      return;
    }
    setLoading(true);
    try {
      const res = await mobileApiClient.auth.forgotPassword(email.trim().toLowerCase());
      setInfoMessage(
        res.message ||
          'If your email is registered, a password reset link/token has been sent to your inbox.',
      );
      setStep('RESET');
    } catch (err) {
      setError(toFriendlyError(err, 'Unable to request password reset.'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    setError('');
    if (token.trim().length < 6) {
      setError('Enter the reset token from your email.');
      return;
    }
    if (
      newPassword.length < 8 ||
      !/[a-zA-Z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^a-zA-Z0-9]/.test(newPassword)
    ) {
      setError(
        'New password must be 8+ characters with a letter, a number, and a special character.',
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await mobileApiClient.auth.resetPassword({
        token: token.trim(),
        newPassword,
      });
      Alert.alert(
        'Password Updated',
        'Your password has been reset. Please sign in with your new password.',
        [{ text: 'Go to Sign In', onPress: () => router.replace('/login') }],
      );
    } catch (err) {
      setError(toFriendlyError(err, 'Invalid or expired reset token.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScreenHeader
        title="Recover Password"
        subtitle="Reset your Holstein Nutrition password"
        onBack={() => router.back()}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <AppCard style={styles.card}>
            {error ? (
              <View style={{ marginBottom: 12 }}>
                <ErrorBanner message={error} />
              </View>
            ) : null}

            {infoMessage ? (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>{infoMessage}</Text>
              </View>
            ) : null}

            {step === 'REQUEST' ? (
              <>
                <Text style={styles.desc}>
                  Enter your registered email address and we will send a password reset token to your inbox.
                </Text>
                <LabeledInput
                  label="Registered Email Address"
                  required
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                />
                <PrimaryButton
                  label="Send Reset Email"
                  onPress={handleRequest}
                  loading={loading}
                />
                <OutlineButton
                  label="I Already Have a Reset Token"
                  onPress={() => setStep('RESET')}
                  style={{ marginTop: 10 }}
                />
              </>
            ) : (
              <>
                <Text style={styles.desc}>
                  Paste the reset token received via email and choose a strong new password.
                </Text>
                <LabeledInput
                  label="Reset Token"
                  required
                  value={token}
                  onChangeText={setToken}
                  placeholder="Paste reset token"
                />
                <LabeledInput
                  label="New Password"
                  required
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="8+ chars, letter, number & special char"
                  secureTextEntry={!showPw}
                  rightAccessory={
                    <Pressable onPress={() => setShowPw((p) => !p)} hitSlop={10}>
                      {showPw ? (
                        <EyeOff size={18} color={colors.textMuted} />
                      ) : (
                        <Eye size={18} color={colors.textMuted} />
                      )}
                    </Pressable>
                  }
                />
                <LabeledInput
                  label="Confirm New Password"
                  required
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Re-enter new password"
                  secureTextEntry={!showPw}
                />
                <PrimaryButton
                  label="Update Password"
                  onPress={handleReset}
                  loading={loading}
                />
                <OutlineButton
                  label="Back to Request Email"
                  onPress={() => setStep('REQUEST')}
                  style={{ marginTop: 10 }}
                />
              </>
            )}
          </AppCard>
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
  },
  card: {
    padding: spacing.lg,
    borderRadius: radius.lg,
  },
  desc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
    marginBottom: 14,
  },
  infoBox: {
    backgroundColor: '#EAF4ED',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: 12,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 13,
    color: colors.success,
    fontWeight: '600',
    lineHeight: 18,
  },
});

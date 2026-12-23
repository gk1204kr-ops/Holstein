import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Button, Card, TextInput } from 'react-native-paper';
import { colors } from '@holstein/design-tokens';
import { mobileApiClient } from '../src/lib/api';
import { registerForPushNotificationsAsync } from '../src/lib/notifications';
import { useMobileAuthStore } from '../src/store/mobileAuthStore';

export default function MobileLoginScreen() {
  const router = useRouter();
  const setSession = useMobileAuthStore((s) => s.setSession);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const fcmToken = await registerForPushNotificationsAsync();
      const res = await mobileApiClient.auth.login({
        email: email.trim(),
        password,
        fcmToken,
      });
      await setSession(res.data);
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.brandHeader}>
        <Image
          source={require('../assets/logo.png')}
          style={styles.logoImage}
          resizeMode="contain"
        />
        <Text style={styles.title}>Holstein Nutrition</Text>
        <Text style={styles.subtitle}>
          Unified App for Customers, Farms, Veterinary, Milk Collectors, Sales & Dealers
        </Text>
      </View>

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TextInput
            label="Email Address"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            mode="outlined"
          />

          <TextInput
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            mode="outlined"
          />

          <Button
            mode="contained"
            onPress={handleLogin}
            loading={loading}
            disabled={loading || !email || !password}
            buttonColor={colors.primary}
            style={styles.button}
          >
            Sign In
          </Button>

          <View style={styles.footerRow}>
            <Text style={styles.hint}>New dairy customer? </Text>
            <Link href="/register" style={styles.link}>
              Create Account
            </Link>
          </View>
        </Card.Content>
      </Card>

      <View style={styles.roleHints}>
        <Text style={styles.roleHintTitle}>Unified Role Accounts (Password: Password@123):</Text>
        <Text style={styles.roleHintItem}>• CRM Manager: crm@holstein.in</Text>
        <Text style={styles.roleHintItem}>• Salesman: salesman@holstein.in</Text>
        <Text style={styles.roleHintItem}>• HR Manager: hr@holstein.in</Text>
        <Text style={styles.roleHintItem}>• Customer: customer@holstein.in</Text>
        <Text style={styles.roleHintItem}>• Milk Collector: collector@holstein.in</Text>
        <Text style={styles.roleHintItem}>• Veterinary Officer: vet@holstein.in</Text>
        <Text style={styles.roleHintItem}>• Dealer: dealer@holstein.in</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 20, backgroundColor: colors.background },
  brandHeader: { alignItems: 'center', marginBottom: 24 },
  logoImage: {
    width: 78,
    height: 78,
    borderRadius: 18,
    marginBottom: 12,
  },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 12, color: colors.textMuted, textAlign: 'center', marginTop: 4 },
  card: { borderRadius: 16, backgroundColor: '#fff' },
  cardContent: { gap: 14 },
  button: { marginTop: 6, borderRadius: 10, paddingVertical: 4 },
  errorText: { color: colors.error, fontSize: 13, fontWeight: '600' },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 6 },
  hint: { fontSize: 13, color: colors.textSecondary },
  link: { fontSize: 13, color: colors.primary, fontWeight: '700' },
  roleHints: { marginTop: 20, padding: 14, borderRadius: 12, backgroundColor: colors.erpBackground },
  roleHintTitle: { fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 4 },
  roleHintItem: { fontSize: 11, color: colors.textSecondary },
});

import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Button, Card, TextInput } from 'react-native-paper';
import { colors } from '@holstein/design-tokens';
import { mobileApiClient } from '../src/lib/api';
import { useMobileAuthStore } from '../src/store/mobileAuthStore';

export default function MobileRegisterScreen() {
  const router = useRouter();
  const setSession = useMobileAuthStore((s) => s.setSession);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await mobileApiClient.auth.registerCustomer(form);
      await setSession(res.data);
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Create Customer Account</Text>
      <Text style={styles.subtitle}>Direct Holstein feed ordering & order tracking</Text>

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          <TextInput label="Full Name / Farm Name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} mode="outlined" />
          <TextInput label="Email" value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} autoCapitalize="none" keyboardType="email-address" mode="outlined" />
          <TextInput label="10-digit Mobile" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} keyboardType="phone-pad" mode="outlined" />
          <TextInput label="Password (min 8 chars)" value={form.password} onChangeText={(v) => setForm({ ...form, password: v })} secureTextEntry mode="outlined" />
          <Button mode="contained" buttonColor={colors.primary} loading={loading} onPress={handleRegister}>
            Sign Up
          </Button>
          <View style={styles.footerRow}>
            <Text>Already registered? </Text>
            <Link href="/login" style={styles.link}>Login</Link>
          </View>
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 20, backgroundColor: colors.background },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, textAlign: 'center' },
  subtitle: { fontSize: 13, color: colors.textMuted, textAlign: 'center', marginBottom: 20 },
  card: { borderRadius: 16, backgroundColor: '#fff' },
  cardContent: { gap: 12 },
  errorText: { color: colors.error, fontSize: 13 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 8 },
  link: { color: colors.primary, fontWeight: '700' },
});

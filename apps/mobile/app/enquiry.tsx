import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { colors } from '@holstein/design-tokens';
import { mobileApiClient } from '../src/lib/api';
import { toFriendlyError } from '../src/lib/errors';
import { useMobileAuthStore } from '../src/store/mobileAuthStore';
import {
  AppCard,
  ErrorBanner,
  FilterChips,
  LabeledInput,
  PrimaryButton,
  ScreenContainer,
} from '../src/components/AppUI';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function MobileEnquiryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string }>();
  const user = useMobileAuthStore((s) => s.user);

  const [type, setType] = useState<'DEALERSHIP' | 'VETERINARY' | 'GENERAL'>(
    params.type === 'VETERINARY'
      ? 'VETERINARY'
      : params.type === 'GENERAL'
        ? 'GENERAL'
        : 'DEALERSHIP',
  );
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [companyOrFarm, setCompanyOrFarm] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Punjab');
  const [message, setMessage] = useState('');
  const [touched, setTouched] = useState(false);

  const errors = useMemo(() => {
    const out: Record<string, string> = {};
    if (name.trim().length < 2) out.name = 'Name is required.';
    if (!EMAIL_RE.test(email.trim())) out.email = 'Valid email address required.';
    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      out.phone = 'Valid 10-digit Indian mobile number required.';
    }
    if (message.trim().length < 10) {
      out.message = 'Please enter at least 10 characters describing your requirement.';
    }
    return out;
  }, [name, email, phone, message]);

  const submitMut = useMutation({
    mutationFn: () =>
      mobileApiClient.erp.submitEnquiry({
        type,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        companyOrFarm: companyOrFarm.trim() || undefined,
        city: city.trim() || undefined,
        state: stateName.trim() || undefined,
        message: message.trim(),
      }),
    onSuccess: () => {
      Alert.alert(
        'Enquiry Submitted',
        'Our regional Holstein Nutrition team has received your enquiry and will reach out shortly.',
        [{ text: 'OK', onPress: () => router.back() }],
      );
    },
  });

  return (
    <ScreenContainer
      title="Dealership & Support"
      subtitle="Connect directly with Holstein India CRM"
      onBack={() => router.back()}
    >
      <FilterChips
        selected={type}
        onSelect={(v) => setType(v as 'DEALERSHIP' | 'VETERINARY' | 'GENERAL')}
        options={[
          { label: 'Dealership', value: 'DEALERSHIP' },
          { label: 'Veterinary Care', value: 'VETERINARY' },
          { label: 'General Support', value: 'GENERAL' },
        ]}
      />

      <AppCard>
        {submitMut.isError ? (
          <View style={{ marginBottom: 10 }}>
            <ErrorBanner message={toFriendlyError(submitMut.error)} />
          </View>
        ) : null}

        <LabeledInput
          label="Full Name"
          required
          value={name}
          onChangeText={setName}
          error={touched ? errors.name : undefined}
        />
        <LabeledInput
          label="Email Address"
          required
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          error={touched ? errors.email : undefined}
        />
        <LabeledInput
          label="Mobile Number (10 digits)"
          required
          value={phone}
          onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))}
          keyboardType="phone-pad"
          error={touched ? errors.phone : undefined}
        />
        <LabeledInput
          label="Farm / Business Name"
          value={companyOrFarm}
          onChangeText={setCompanyOrFarm}
        />
        <LabeledInput label="City / Tehsil" value={city} onChangeText={setCity} />
        <LabeledInput label="State" value={stateName} onChangeText={setStateName} />
        <LabeledInput
          label="Requirement Details"
          required
          multiline
          value={message}
          onChangeText={setMessage}
          placeholder="Tell us about your herd size, tonnage or query..."
          error={touched ? errors.message : undefined}
        />

        <PrimaryButton
          label="Submit Enquiry"
          loading={submitMut.isPending}
          onPress={() => {
            setTouched(true);
            if (Object.keys(errors).length > 0) return;
            submitMut.mutate();
          }}
        />
      </AppCard>

      <AppCard style={{ backgroundColor: '#FAF6ED' }}>
        <Text style={styles.supportTitle}>Direct Helpline</Text>
        <Text style={styles.supportText}>
          Toll-Free: 1800-296-5555 / 1800-296-5510{'\n'}
          Mon – Sat: 9:00 AM – 6:00 PM IST • support@holstein.in
        </Text>
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  supportTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  supportText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 19,
  },
});

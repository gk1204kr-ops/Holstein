import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin } from 'lucide-react-native';
import { colors } from '@holstein/design-tokens';
import type { AddressDTO } from '@holstein/shared-types';
import { mobileApiClient } from '../src/lib/api';
import { toFriendlyError } from '../src/lib/errors';
import {
  AppCard,
  EmptyState,
  ErrorBanner,
  FormModal,
  LabeledInput,
  LoadingState,
  OutlineButton,
  PrimaryButton,
  ScreenContainer,
  StatusBadge,
} from '../src/components/AppUI';

export default function AddressesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AddressDTO | null>(null);
  const [label, setLabel] = useState('Dairy Farm');
  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');

  const { data: addresses, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['mobile-addresses'],
    queryFn: () => mobileApiClient.commerce.getAddresses().then((r) => r.data),
  });

  const openCreate = () => {
    setEditing(null);
    setLabel('Dairy Farm');
    setRecipientName('');
    setPhone('');
    setLine1('');
    setLine2('');
    setCity('');
    setStateName('');
    setPincode('');
    setModalOpen(true);
  };

  const openEdit = (addr: AddressDTO) => {
    setEditing(addr);
    setLabel(addr.label);
    setRecipientName(addr.recipientName);
    setPhone(addr.phone);
    setLine1(addr.line1);
    setLine2(addr.line2 || '');
    setCity(addr.city);
    setStateName(addr.state);
    setPincode(addr.pincode);
    setModalOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        label: label.trim() || 'Farm',
        recipientName: recipientName.trim(),
        phone: phone.trim(),
        line1: line1.trim(),
        line2: line2.trim() || undefined,
        city: city.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
        country: 'India',
      };
      return editing
        ? mobileApiClient.commerce.updateAddress(editing._id, payload)
        : mobileApiClient.commerce.createAddress({ ...payload, isDefault: !(addresses?.length) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-addresses'] });
      setModalOpen(false);
    },
    onError: (err) => Alert.alert('Address Error', toFriendlyError(err)),
  });

  const defaultMut = useMutation({
    mutationFn: (id: string) =>
      mobileApiClient.commerce.updateAddress(id, { isDefault: true }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mobile-addresses'] }),
    onError: (err) => Alert.alert('Error', toFriendlyError(err)),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => mobileApiClient.commerce.deleteAddress(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mobile-addresses'] }),
    onError: (err) => Alert.alert('Error', toFriendlyError(err)),
  });

  return (
    <ScreenContainer
      title="Saved Addresses"
      subtitle="Manage delivery locations"
      onBack={() => router.back()}
      refreshing={isRefetching}
      onRefresh={refetch}
      headerRight={
        <PrimaryButton
          label="+ Add"
          onPress={openCreate}
          style={{ paddingVertical: 8, paddingHorizontal: 12 }}
        />
      }
    >
      {isError ? <ErrorBanner message={toFriendlyError(error)} onRetry={refetch} /> : null}
      {isLoading ? (
        <LoadingState message="Loading addresses..." />
      ) : !addresses?.length ? (
        <EmptyState
          title="No saved addresses"
          message="Add your farm or store address for faster checkout."
          icon={<MapPin size={32} color={colors.primary} />}
          actionLabel="Add Address"
          onAction={openCreate}
        />
      ) : (
        addresses.map((addr) => (
          <AppCard key={addr._id}>
            <View style={styles.topRow}>
              <Text style={styles.label}>{addr.label}</Text>
              {addr.isDefault ? <StatusBadge label="DEFAULT" tone="success" /> : null}
            </View>
            <Text style={styles.recipient}>
              {addr.recipientName} • {addr.phone}
            </Text>
            <Text style={styles.addrText}>
              {addr.line1}
              {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} - {addr.pincode}
            </Text>
            <View style={styles.btnRow}>
              <OutlineButton
                label="Edit"
                onPress={() => openEdit(addr)}
                style={{ flex: 1, paddingVertical: 8 }}
              />
              {!addr.isDefault ? (
                <OutlineButton
                  label="Set Default"
                  onPress={() => defaultMut.mutate(addr._id)}
                  style={{ flex: 1, paddingVertical: 8 }}
                />
              ) : null}
              <OutlineButton
                label="Delete"
                danger
                onPress={() =>
                  Alert.alert('Delete Address', 'Remove this saved address?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => deleteMut.mutate(addr._id) },
                  ])
                }
                style={{ paddingVertical: 8, paddingHorizontal: 12 }}
              />
            </View>
          </AppCard>
        ))
      )}

      <FormModal
        visible={modalOpen}
        title={editing ? 'Edit Address' : 'New Address'}
        onClose={() => setModalOpen(false)}
        submitLabel="Save Address"
        submitting={saveMut.isPending}
        onSubmit={() => {
          if (!recipientName.trim() || !phone.trim() || !line1.trim() || !city.trim() || !stateName.trim() || !pincode.trim()) {
            Alert.alert('Validation', 'Please fill in all required address fields.');
            return;
          }
          saveMut.mutate();
        }}
      >
        <LabeledInput label="Address Label" required value={label} onChangeText={setLabel} />
        <LabeledInput label="Recipient Name" required value={recipientName} onChangeText={setRecipientName} />
        <LabeledInput label="Phone" required value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <LabeledInput label="Address Line 1" required value={line1} onChangeText={setLine1} />
        <LabeledInput label="Address Line 2" value={line2} onChangeText={setLine2} />
        <LabeledInput label="City" required value={city} onChangeText={setCity} />
        <LabeledInput label="State" required value={stateName} onChangeText={setStateName} />
        <LabeledInput label="Pincode" required value={pincode} onChangeText={setPincode} keyboardType="numeric" />
      </FormModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  recipient: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: 5,
  },
  addrText: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 3,
    lineHeight: 18,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
});

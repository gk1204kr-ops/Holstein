import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Users } from 'lucide-react-native';
import { colors } from '@holstein/design-tokens';
import { mobileApiClient } from '../../src/lib/api';
import { toFriendlyError } from '../../src/lib/errors';
import { ACTIONS, canAccessModule, MODULE_CODES } from '../../src/lib/rbac';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';
import {
  AccessDeniedCard,
  AppCard,
  EmptyState,
  ErrorBanner,
  FilterChips,
  FormModal,
  LabeledInput,
  LoadingState,
  PaginationBar,
  PickerField,
  PrimaryButton,
  ScreenContainer,
  SearchBar,
  StatusBadge,
} from '../../src/components/AppUI';

const PAGE_SIZE = 10;

export default function FarmersScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);

  const canView = canAccessModule(user, MODULE_CODES.FARMS);
  const canCreate = canAccessModule(user, MODULE_CODES.FARMS, ACTIONS.CREATE);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [village, setVillage] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('Punjab');
  const [formStatus, setFormStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  const farmersQuery = useQuery({
    queryKey: ['mobile-farmers'],
    queryFn: () => mobileApiClient.erp.getFarmers({ limit: 150 }).then((r) => r.data),
    enabled: canView,
  });

  const farmsQuery = useQuery({
    queryKey: ['mobile-farms-for-farmer-search'],
    queryFn: () => mobileApiClient.erp.getFarms({ limit: 150 }).then((r) => r.data),
    enabled: canView,
  });

  const farmNamesByFarmer = useMemo(() => {
    const map = new Map<string, string[]>();
    (farmsQuery.data || []).forEach((f) => {
      const key = f.farmerId ? String(f.farmerId) : f.ownerName.toLowerCase();
      const arr = map.get(key) || [];
      arr.push(f.name);
      map.set(key, arr);
    });
    return map;
  }, [farmsQuery.data]);

  const createMut = useMutation({
    mutationFn: () =>
      mobileApiClient.erp.createFarmer({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        village: village.trim() || undefined,
        city: city.trim(),
        district: district.trim(),
        state: stateName.trim(),
        status: formStatus,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-farmers'] });
      setModalOpen(false);
      setName('');
      setPhone('');
      setEmail('');
      setVillage('');
      setCity('');
      setDistrict('');
      Alert.alert('Farmer Added', 'New farmer profile saved.');
    },
    onError: (err) => Alert.alert('Failed to Add Farmer', toFriendlyError(err)),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (farmersQuery.data || []).filter((f) => {
      if (status !== 'ALL' && f.status !== status) return false;
      if (q) {
        const linkedFarms = [
          ...(farmNamesByFarmer.get(f._id) || []),
          ...(farmNamesByFarmer.get(f.name.toLowerCase()) || []),
        ].join(' ');
        const hay = `${f.name} ${f.farmerCode} ${f.phone} ${f.city} ${f.district} ${linkedFarms}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [farmersQuery.data, farmNamesByFarmer, search, status]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (!canView) {
    return (
      <ScreenContainer title="Farmers" onBack={() => router.back()}>
        <AccessDeniedCard onBack={() => router.back()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      title="Farmers Directory"
      subtitle={`${filtered.length} farmer profile(s)`}
      onBack={() => router.back()}
      refreshing={farmersQuery.isRefetching}
      onRefresh={farmersQuery.refetch}
      headerRight={
        canCreate ? (
          <PrimaryButton
            label="+ Farmer"
            onPress={() => setModalOpen(true)}
            style={{ paddingVertical: 8, paddingHorizontal: 12 }}
          />
        ) : undefined
      }
    >
      <SearchBar
        value={search}
        onChangeText={(v) => {
          setSearch(v);
          setPage(1);
        }}
        placeholder="Search name, phone, city, farm..."
      />

      <FilterChips
        selected={status}
        onSelect={(v) => {
          setStatus(v as 'ALL' | 'ACTIVE' | 'INACTIVE');
          setPage(1);
        }}
        options={[
          { label: 'All', value: 'ALL' },
          { label: 'Active', value: 'ACTIVE' },
          { label: 'Inactive', value: 'INACTIVE' },
        ]}
      />

      {farmersQuery.isError ? (
        <ErrorBanner
          message={toFriendlyError(farmersQuery.error)}
          onRetry={farmersQuery.refetch}
        />
      ) : null}

      {farmersQuery.isLoading ? (
        <LoadingState message="Loading farmers..." />
      ) : paged.length === 0 ? (
        <EmptyState
          title="No farmers found"
          message="No farmers match your current search or filter."
          icon={<Users size={32} color={colors.primary} />}
          actionLabel={canCreate ? 'Add Farmer' : undefined}
          onAction={canCreate ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <>
          {paged.map((farmer) => (
            <AppCard
              key={farmer._id}
              onPress={() => router.push(`/ops/farmer/${farmer._id}`)}
            >
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.code}>{farmer.farmerCode}</Text>
                  <Text style={styles.name}>{farmer.name}</Text>
                </View>
                <StatusBadge label={farmer.status} />
              </View>
              <Text style={styles.meta}>
                {farmer.phone} • {farmer.village ? `${farmer.village}, ` : ''}
                {farmer.city}, {farmer.district}, {farmer.state}
              </Text>
              <View style={styles.statsRow}>
                <Text style={styles.statText}>
                  Farms: {farmer.totalFarms ?? 0}
                </Text>
                <Text style={styles.statText}>
                  Assigned Staff: {farmer.assignedUserIds?.length ?? 0}
                </Text>
              </View>
            </AppCard>
          ))}

          <PaginationBar
            page={page}
            totalPages={totalPages}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </>
      )}

      <FormModal
        visible={modalOpen}
        title="Add New Farmer"
        onClose={() => setModalOpen(false)}
        submitLabel="Save Farmer"
        submitting={createMut.isPending}
        onSubmit={() => {
          if (!name.trim() || !/^[6-9]\d{9}$/.test(phone.trim()) || !city.trim() || !district.trim()) {
            Alert.alert(
              'Validation Error',
              'Enter name, valid 10-digit Indian mobile number, city, and district.',
            );
            return;
          }
          createMut.mutate();
        }}
      >
        <LabeledInput label="Farmer Name" required value={name} onChangeText={setName} />
        <LabeledInput
          label="Phone Number (10 digits)"
          required
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <LabeledInput
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
        />
        <LabeledInput label="Village" value={village} onChangeText={setVillage} />
        <LabeledInput label="City / Town" required value={city} onChangeText={setCity} />
        <LabeledInput label="District" required value={district} onChangeText={setDistrict} />
        <LabeledInput label="State" required value={stateName} onChangeText={setStateName} />
        <PickerField
          label="Status"
          value={formStatus}
          options={[
            { label: 'Active', value: 'ACTIVE' },
            { label: 'Inactive', value: 'INACTIVE' },
          ]}
          onSelect={(v) => setFormStatus(v as 'ACTIVE' | 'INACTIVE')}
        />
      </FormModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  code: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondary,
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginTop: 2,
  },
  meta: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 6,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 8,
  },
  statText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
});

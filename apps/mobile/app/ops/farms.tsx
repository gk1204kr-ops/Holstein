import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Tractor } from 'lucide-react-native';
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

export default function FarmsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);

  const canView = canAccessModule(user, MODULE_CODES.FARMS);
  const canCreate = canAccessModule(user, MODULE_CODES.FARMS, ACTIONS.CREATE);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [farmerId, setFarmerId] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('Punjab');
  const [capacity, setCapacity] = useState('100');

  const farmsQuery = useQuery({
    queryKey: ['mobile-farms'],
    queryFn: () => mobileApiClient.erp.getFarms({ limit: 150 }).then((r) => r.data),
    enabled: canView,
  });

  const farmersQuery = useQuery({
    queryKey: ['mobile-farmers-picker'],
    queryFn: () => mobileApiClient.erp.getFarmers({ limit: 150 }).then((r) => r.data),
    enabled: canView && modalOpen,
  });

  const createMut = useMutation({
    mutationFn: () =>
      mobileApiClient.erp.createFarm({
        farmerId: farmerId || undefined,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        village: village.trim(),
        district: district.trim(),
        state: stateName.trim(),
        capacity: Number(capacity) || 100,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-farms'] });
      setModalOpen(false);
      setCode('');
      setName('');
      setOwnerName('');
      setPhone('');
      setVillage('');
      setDistrict('');
      Alert.alert('Dairy Farm Created', 'New farm added cleanly.');
    },
    onError: (err) => Alert.alert('Create Farm Failed', toFriendlyError(err)),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (farmsQuery.data || []).filter((f) => {
      if (statusFilter === 'ACTIVE' && !f.isActive) return false;
      if (statusFilter === 'INACTIVE' && f.isActive) return false;
      if (q) {
        const hay = `${f.name} ${f.code} ${f.ownerName} ${f.village} ${f.district} ${f.state}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [farmsQuery.data, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (!canView) {
    return (
      <ScreenContainer title="Dairy Farms" onBack={() => router.back()}>
        <AccessDeniedCard onBack={() => router.back()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      title="Dairy Farms"
      subtitle={`${filtered.length} farm(s)`}
      onBack={() => router.back()}
      refreshing={farmsQuery.isRefetching}
      onRefresh={farmsQuery.refetch}
      headerRight={
        canCreate ? (
          <PrimaryButton
            label="+ Farm"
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
        placeholder="Search farm name, code, owner, village..."
      />

      <FilterChips
        selected={statusFilter}
        onSelect={(v) => {
          setStatusFilter(v as 'ALL' | 'ACTIVE' | 'INACTIVE');
          setPage(1);
        }}
        options={[
          { label: 'All Farms', value: 'ALL' },
          { label: 'Active', value: 'ACTIVE' },
          { label: 'Inactive', value: 'INACTIVE' },
        ]}
      />

      {farmsQuery.isError ? (
        <ErrorBanner message={toFriendlyError(farmsQuery.error)} onRetry={farmsQuery.refetch} />
      ) : null}

      {farmsQuery.isLoading ? (
        <LoadingState message="Loading farms..." />
      ) : paged.length === 0 ? (
        <EmptyState
          title="No dairy farms found"
          message="Adjust your search or add a new farm."
          icon={<Tractor size={32} color={colors.primary} />}
          actionLabel={canCreate ? 'Add Dairy Farm' : undefined}
          onAction={canCreate ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <>
          {paged.map((farm) => (
            <AppCard
              key={farm._id}
              onPress={() => router.push(`/ops/farm/${farm._id}`)}
            >
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.code}>{farm.code}</Text>
                  <Text style={styles.name}>{farm.name}</Text>
                </View>
                <StatusBadge label={farm.isActive ? 'ACTIVE' : 'INACTIVE'} />
              </View>
              <Text style={styles.meta}>
                Owner: {farm.ownerName} • {farm.phone}
              </Text>
              <Text style={styles.sub}>
                {farm.village}, {farm.district}, {farm.state} • Capacity: {farm.capacity}
                {farm.totalAnimals !== undefined ? ` • Animals: ${farm.totalAnimals}` : ''}
              </Text>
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
        title="Add Dairy Farm"
        onClose={() => setModalOpen(false)}
        submitLabel="Save Farm"
        submitting={createMut.isPending}
        onSubmit={() => {
          if (
            !code.trim() ||
            !name.trim() ||
            !ownerName.trim() ||
            !/^[6-9]\d{9}$/.test(phone.trim()) ||
            !village.trim() ||
            !district.trim()
          ) {
            Alert.alert(
              'Validation Error',
              'Enter code, farm name, owner, valid 10-digit phone, village, and district.',
            );
            return;
          }
          createMut.mutate();
        }}
      >
        <PickerField
          label="Link Existing Farmer (Optional)"
          value={farmerId}
          options={[
            { label: 'Manual Owner Entry', value: '' },
            ...(farmersQuery.data || []).map((f) => ({
              label: `${f.name} (${f.farmerCode})`,
              value: f._id,
              subtitle: `${f.city}, ${f.district}`,
            })),
          ]}
          onSelect={(idVal) => {
            setFarmerId(idVal);
            const match = (farmersQuery.data || []).find((f) => f._id === idVal);
            if (match) {
              setOwnerName(match.name);
              setPhone(match.phone);
              setVillage(match.village || match.city);
              setDistrict(match.district);
              setStateName(match.state);
            }
          }}
        />
        <LabeledInput label="Farm Code" required value={code} onChangeText={setCode} placeholder="e.g. PB-FRM-09" />
        <LabeledInput label="Farm Name" required value={name} onChangeText={setName} />
        <LabeledInput label="Owner Name" required value={ownerName} onChangeText={setOwnerName} />
        <LabeledInput label="Mobile (10 digits)" required value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <LabeledInput label="Village" required value={village} onChangeText={setVillage} />
        <LabeledInput label="District" required value={district} onChangeText={setDistrict} />
        <LabeledInput label="State" required value={stateName} onChangeText={setStateName} />
        <LabeledInput label="Herd Capacity" value={capacity} onChangeText={setCapacity} keyboardType="numeric" />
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
    marginTop: 5,
  },
  sub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 3,
  },
});

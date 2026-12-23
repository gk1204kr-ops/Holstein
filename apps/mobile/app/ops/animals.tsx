import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PawPrint } from 'lucide-react-native';
import { colors } from '@holstein/design-tokens';
import { ANIMAL_CATEGORIES, ANIMAL_HEALTH_STATUSES } from '@holstein/constants';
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

export default function AnimalsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ farmId?: string; openCreate?: string }>();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);

  const canView = canAccessModule(user, MODULE_CODES.ANIMALS);
  const canCreate = canAccessModule(user, MODULE_CODES.ANIMALS, ACTIONS.CREATE);

  const [search, setSearch] = useState('');
  const [healthFilter, setHealthFilter] = useState('ALL');
  const [farmFilter, setFarmFilter] = useState(params.farmId || 'ALL');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(params.openCreate === '1' && canCreate);
  const [farmId, setFarmId] = useState(params.farmId || '');
  const [animalCode, setAnimalCode] = useState('');
  const [earTag, setEarTag] = useState('');
  const [name, setName] = useState('');
  const [breed, setBreed] = useState('Holstein Friesian');
  const [category, setCategory] = useState<string>('LACTATING_COW');
  const [gender, setGender] = useState<'FEMALE' | 'MALE'>('FEMALE');
  const [dob, setDob] = useState('2023-05-01');
  const [weightKg, setWeightKg] = useState('420');
  const [healthStatus, setHealthStatus] = useState<string>('HEALTHY');
  const [avgMilk, setAvgMilk] = useState('18');

  const animalsQuery = useQuery({
    queryKey: ['mobile-animals'],
    queryFn: () => mobileApiClient.erp.getAnimals({ limit: 150 }).then((r) => r.data),
    enabled: canView,
  });

  const farmsQuery = useQuery({
    queryKey: ['mobile-farms-for-animals'],
    queryFn: () => mobileApiClient.erp.getFarms({ limit: 150 }).then((r) => r.data),
    enabled: canView,
  });

  const createMut = useMutation({
    mutationFn: () =>
      mobileApiClient.erp.createAnimal({
        farmId,
        animalCode: animalCode.trim().toUpperCase(),
        earTag: earTag.trim(),
        name: name.trim(),
        breed: breed.trim(),
        category,
        gender,
        dateOfBirth: dob,
        weightKg: Number(weightKg) || 400,
        healthStatus,
        avgDailyMilkLitres: Number(avgMilk) || 0,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-animals'] });
      setModalOpen(false);
      setAnimalCode('');
      setEarTag('');
      setName('');
      Alert.alert('Animal Added', 'Animal profile created successfully.');
    },
    onError: (err) => Alert.alert('Create Animal Failed', toFriendlyError(err)),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (animalsQuery.data || []).filter((a) => {
      if (farmFilter !== 'ALL' && a.farmId !== farmFilter) return false;
      if (healthFilter !== 'ALL' && a.healthStatus !== healthFilter) return false;
      if (q) {
        const hay = `${a.name} ${a.animalCode} ${a.earTag} ${a.breed} ${a.farmName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [animalsQuery.data, farmFilter, healthFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (!canView) {
    return (
      <ScreenContainer title="Animals" onBack={() => router.back()}>
        <AccessDeniedCard onBack={() => router.back()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      title="Animals Registry"
      subtitle={`${filtered.length} animal(s)`}
      onBack={() => router.back()}
      refreshing={animalsQuery.isRefetching}
      onRefresh={animalsQuery.refetch}
      headerRight={
        canCreate ? (
          <PrimaryButton
            label="+ Animal"
            onPress={() => {
              if (!farmId && farmsQuery.data?.[0]) setFarmId(farmsQuery.data[0]._id);
              setModalOpen(true);
            }}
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
        placeholder="Search name, code, ear tag, breed..."
      />

      <FilterChips
        selected={healthFilter}
        onSelect={(v) => {
          setHealthFilter(v);
          setPage(1);
        }}
        options={[
          { label: 'All Health', value: 'ALL' },
          ...ANIMAL_HEALTH_STATUSES.map((s) => ({
            label: s.replace(/_/g, ' '),
            value: s,
          })),
        ]}
      />

      {(farmsQuery.data?.length || 0) > 0 ? (
        <FilterChips
          selected={farmFilter}
          onSelect={(v) => {
            setFarmFilter(v);
            setPage(1);
          }}
          options={[
            { label: 'All Farms', value: 'ALL' },
            ...(farmsQuery.data || []).map((f) => ({ label: f.name, value: f._id })),
          ]}
        />
      ) : null}

      {animalsQuery.isError ? (
        <ErrorBanner
          message={toFriendlyError(animalsQuery.error)}
          onRetry={animalsQuery.refetch}
        />
      ) : null}

      {animalsQuery.isLoading ? (
        <LoadingState message="Loading animals..." />
      ) : paged.length === 0 ? (
        <EmptyState
          title="No animals found"
          message="Try adjusting your search or health filter."
          icon={<PawPrint size={32} color={colors.primary} />}
          actionLabel={canCreate ? 'Add Animal' : undefined}
          onAction={canCreate ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <>
          {paged.map((a) => (
            <AppCard
              key={a._id}
              onPress={() => router.push(`/ops/animal/${a._id}`)}
            >
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.code}>
                    {a.animalCode} • Tag: {a.earTag}
                  </Text>
                  <Text style={styles.name}>{a.name}</Text>
                </View>
                <StatusBadge label={a.healthStatus} />
              </View>
              <Text style={styles.meta}>
                {a.breed} • {a.category.replace(/_/g, ' ')} • {a.weightKg} kg
              </Text>
              <Text style={styles.sub}>
                Farm: {a.farmName || 'Assigned Farm'}
                {a.avgDailyMilkLitres ? ` • Avg Yield: ${a.avgDailyMilkLitres} L/day` : ''}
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
        title="Register Animal"
        onClose={() => setModalOpen(false)}
        submitLabel="Save Animal"
        submitting={createMut.isPending}
        onSubmit={() => {
          if (!farmId || !animalCode.trim() || !earTag.trim() || !name.trim() || !breed.trim()) {
            Alert.alert('Validation', 'Farm, animal code, ear tag, name, and breed are required.');
            return;
          }
          createMut.mutate();
        }}
      >
        <PickerField
          label="Dairy Farm"
          required
          value={farmId}
          options={(farmsQuery.data || []).map((f) => ({
            label: `${f.name} (${f.code})`,
            value: f._id,
          }))}
          onSelect={setFarmId}
        />
        <LabeledInput label="Animal Code" required value={animalCode} onChangeText={setAnimalCode} placeholder="e.g. ANM-099" />
        <LabeledInput label="Ear Tag" required value={earTag} onChangeText={setEarTag} placeholder="e.g. TAG-8821" />
        <LabeledInput label="Animal Name" required value={name} onChangeText={setName} />
        <LabeledInput label="Breed" required value={breed} onChangeText={setBreed} />
        <PickerField
          label="Category"
          value={category}
          options={ANIMAL_CATEGORIES.map((c) => ({ label: c.replace(/_/g, ' '), value: c }))}
          onSelect={setCategory}
        />
        <PickerField
          label="Gender"
          value={gender}
          options={[
            { label: 'Female', value: 'FEMALE' },
            { label: 'Male', value: 'MALE' },
          ]}
          onSelect={(v) => setGender(v as 'FEMALE' | 'MALE')}
        />
        <LabeledInput label="Date of Birth (YYYY-MM-DD)" required value={dob} onChangeText={setDob} />
        <LabeledInput label="Weight (kg)" required value={weightKg} onChangeText={setWeightKg} keyboardType="decimal-pad" />
        <PickerField
          label="Health Status"
          value={healthStatus}
          options={ANIMAL_HEALTH_STATUSES.map((s) => ({ label: s.replace(/_/g, ' '), value: s }))}
          onSelect={setHealthStatus}
        />
        <LabeledInput label="Avg Daily Milk (Litres)" value={avgMilk} onChangeText={setAvgMilk} keyboardType="decimal-pad" />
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

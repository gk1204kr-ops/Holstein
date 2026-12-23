import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { colors } from '@holstein/design-tokens';
import { ANIMAL_CATEGORIES, ANIMAL_HEALTH_STATUSES } from '@holstein/constants';
import { formatDate } from '@holstein/shared-utils';
import { mobileApiClient } from '../../../src/lib/api';
import { toFriendlyError } from '../../../src/lib/errors';
import { ACTIONS, canAccessModule, MODULE_CODES } from '../../../src/lib/rbac';
import { useMobileAuthStore } from '../../../src/store/mobileAuthStore';
import {
  AccessDeniedCard,
  AppCard,
  ErrorBanner,
  FormModal,
  LabeledInput,
  LoadingState,
  OutlineButton,
  PickerField,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../../../src/components/AppUI';

export default function AnimalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);

  const canView = canAccessModule(user, MODULE_CODES.ANIMALS);
  const canEdit = canAccessModule(user, MODULE_CODES.ANIMALS, ACTIONS.UPDATE);
  const canVet = canAccessModule(user, MODULE_CODES.VETERINARY);

  const [editModal, setEditModal] = useState(false);
  const [name, setName] = useState('');
  const [breed, setBreed] = useState('');
  const [category, setCategory] = useState('LACTATING_COW');
  const [healthStatus, setHealthStatus] = useState('HEALTHY');
  const [weightKg, setWeightKg] = useState('');
  const [lactationStage, setLactationStage] = useState('');
  const [avgMilk, setAvgMilk] = useState('');

  const animalQuery = useQuery({
    queryKey: ['mobile-animal-detail', id],
    queryFn: () => mobileApiClient.erp.getAnimalById(String(id)).then((r) => r.data),
    enabled: Boolean(id && canView),
  });

  const vetQuery = useQuery({
    queryKey: ['mobile-animal-vet', id],
    queryFn: () =>
      mobileApiClient.erp.getVeterinaryRecords({ animalId: id }).then((r) => r.data),
    enabled: Boolean(id && canView && canVet),
  });

  const lifecycleQuery = useQuery({
    queryKey: ['mobile-animal-lifecycle', id],
    queryFn: () => mobileApiClient.erp.getDairyReports().then((r) => r.data),
    enabled: Boolean(id && canView),
  });

  const updateMut = useMutation({
    mutationFn: () =>
      mobileApiClient.erp.updateAnimal(String(id), {
        name: name.trim(),
        breed: breed.trim(),
        category,
        healthStatus,
        weightKg: Number(weightKg) || animalQuery.data?.weightKg,
        lactationStage: lactationStage.trim() || undefined,
        avgDailyMilkLitres: avgMilk ? Number(avgMilk) : undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-animal-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['mobile-animals'] });
      setEditModal(false);
      Alert.alert('Updated', 'Animal profile updated.');
    },
    onError: (err) => Alert.alert('Update Failed', toFriendlyError(err)),
  });

  const breedingEvents = useMemo(() => {
    return (lifecycleQuery.data?.breedingRecords || []).filter(
      (b) => String(b.animalId) === String(id),
    );
  }, [lifecycleQuery.data?.breedingRecords, id]);

  const pedigree = useMemo(() => {
    return (lifecycleQuery.data?.pedigreeRecords || []).find(
      (p) => String(p.animalId) === String(id),
    );
  }, [lifecycleQuery.data?.pedigreeRecords, id]);

  if (!canView) {
    return (
      <ScreenContainer title="Animal Profile" onBack={() => router.back()}>
        <AccessDeniedCard onBack={() => router.back()} />
      </ScreenContainer>
    );
  }

  if (animalQuery.isLoading) {
    return (
      <ScreenContainer title="Animal Profile" onBack={() => router.back()}>
        <LoadingState message="Loading animal details..." />
      </ScreenContainer>
    );
  }

  if (animalQuery.isError || !animalQuery.data) {
    return (
      <ScreenContainer title="Animal Profile" onBack={() => router.back()}>
        <ErrorBanner
          message={toFriendlyError(animalQuery.error)}
          onRetry={animalQuery.refetch}
        />
      </ScreenContainer>
    );
  }

  const a = animalQuery.data;

  return (
    <ScreenContainer
      title={a.name}
      subtitle={`${a.animalCode} • Tag ${a.earTag}`}
      onBack={() => router.back()}
      refreshing={animalQuery.isRefetching}
      onRefresh={animalQuery.refetch}
    >
      <AppCard>
        <View style={styles.topRow}>
          <Text style={styles.heading}>Animal Summary</Text>
          <StatusBadge label={a.healthStatus} />
        </View>
        <Text style={styles.meta}>Breed: {a.breed} ({a.gender})</Text>
        <Text style={styles.meta}>Category: {a.category.replace(/_/g, ' ')}</Text>
        <Text style={styles.meta}>DOB: {formatDate(a.dateOfBirth)}</Text>
        <Text style={styles.meta}>Weight: {a.weightKg} kg</Text>
        {a.lactationStage ? (
          <Text style={styles.meta}>Lactation Stage: {a.lactationStage}</Text>
        ) : null}
        {a.avgDailyMilkLitres !== undefined ? (
          <Text style={styles.meta}>
            Avg Daily Milk: {a.avgDailyMilkLitres} L/day
          </Text>
        ) : null}

        {canEdit ? (
          <OutlineButton
            label="Edit Animal Details"
            onPress={() => {
              setName(a.name);
              setBreed(a.breed);
              setCategory(a.category);
              setHealthStatus(a.healthStatus);
              setWeightKg(String(a.weightKg));
              setLactationStage(a.lactationStage || '');
              setAvgMilk(a.avgDailyMilkLitres !== undefined ? String(a.avgDailyMilkLitres) : '');
              setEditModal(true);
            }}
            style={{ marginTop: 12, paddingVertical: 8 }}
          />
        ) : null}
      </AppCard>

      {/* Lifecycle & Pedigree */}
      <SectionHeader title="Pedigree & Breeding Lifecycle" />
      <AppCard>
        {pedigree ? (
          <>
            <Text style={styles.meta}>Sire (Father): {String(pedigree.sireName || pedigree.sireCode || 'Recorded')}</Text>
            <Text style={styles.meta}>Dam (Mother): {String(pedigree.damName || pedigree.damCode || 'Recorded')}</Text>
            {pedigree.generation ? (
              <Text style={styles.meta}>Generation: {String(pedigree.generation)}</Text>
            ) : null}
          </>
        ) : (
          <Text style={styles.muted}>No pedigree lineage recorded for this animal.</Text>
        )}

        {breedingEvents.length > 0 ? (
          <View style={{ marginTop: 10, gap: 6 }}>
            <Text style={styles.subTitle}>Breeding Events ({breedingEvents.length})</Text>
            {breedingEvents.map((ev, i) => (
              <Text key={i} style={styles.meta}>
                • {String(ev.eventType || 'Insemination')} — {String(ev.status || 'Scheduled')} ({ev.eventDate ? formatDate(String(ev.eventDate)) : '—'})
              </Text>
            ))}
          </View>
        ) : null}
      </AppCard>

      {/* Veterinary Records */}
      {canVet ? (
        <>
          <SectionHeader
            title={`Veterinary Visits (${vetQuery.data?.length || 0})`}
            actionLabel="Log Visit"
            onAction={() =>
              router.push({
                pathname: '/ops/veterinary',
                params: { animalId: a._id, farmId: a.farmId, openCreate: '1' },
              })
            }
          />
          {!vetQuery.data?.length ? (
            <AppCard>
              <Text style={styles.muted}>No veterinary visits logged for this animal.</Text>
            </AppCard>
          ) : (
            vetQuery.data.map((v) => (
              <AppCard key={v._id}>
                <View style={styles.topRow}>
                  <Text style={styles.subTitle}>
                    {v.caseType} — {v.issue}
                  </Text>
                  <StatusBadge label={v.status} />
                </View>
                <Text style={styles.meta}>
                  Severity: {v.severity} • Date: {formatDate(v.visitDate)}
                </Text>
                {v.diagnosis ? <Text style={styles.meta}>Diagnosis: {v.diagnosis}</Text> : null}
                {v.treatmentGiven ? (
                  <Text style={styles.meta}>Treatment: {v.treatmentGiven}</Text>
                ) : null}
              </AppCard>
            ))
          )}
        </>
      ) : null}

      <FormModal
        visible={editModal}
        title="Edit Animal Profile"
        onClose={() => setEditModal(false)}
        submitLabel="Save Changes"
        submitting={updateMut.isPending}
        onSubmit={() => updateMut.mutate()}
      >
        <LabeledInput label="Name" required value={name} onChangeText={setName} />
        <LabeledInput label="Breed" required value={breed} onChangeText={setBreed} />
        <PickerField
          label="Category"
          value={category}
          options={ANIMAL_CATEGORIES.map((c) => ({ label: c.replace(/_/g, ' '), value: c }))}
          onSelect={setCategory}
        />
        <PickerField
          label="Health Status"
          value={healthStatus}
          options={ANIMAL_HEALTH_STATUSES.map((s) => ({ label: s.replace(/_/g, ' '), value: s }))}
          onSelect={setHealthStatus}
        />
        <LabeledInput label="Weight (kg)" value={weightKg} onChangeText={setWeightKg} keyboardType="decimal-pad" />
        <LabeledInput label="Lactation Stage" value={lactationStage} onChangeText={setLactationStage} />
        <LabeledInput label="Avg Daily Milk (L)" value={avgMilk} onChangeText={setAvgMilk} keyboardType="decimal-pad" />
      </FormModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  heading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  subTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
  },
  meta: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 5,
  },
  muted: {
    fontSize: 13,
    color: colors.textMuted,
  },
});

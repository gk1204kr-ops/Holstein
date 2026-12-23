import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { colors } from '@holstein/design-tokens';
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
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../../../src/components/AppUI';

export default function FarmDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);

  const canViewFarm = canAccessModule(user, MODULE_CODES.FARMS);
  const canUpdateFarm = canAccessModule(user, MODULE_CODES.FARMS, ACTIONS.UPDATE);
  const canViewAnimals = canAccessModule(user, MODULE_CODES.ANIMALS);
  const canCreateAnimal = canAccessModule(user, MODULE_CODES.ANIMALS, ACTIONS.CREATE);
  const canReadUsers = canAccessModule(user, MODULE_CODES.USERS);

  const [animalsPanelVisible, setAnimalsPanelVisible] = useState(canViewAnimals);
  const [editModal, setEditModal] = useState(false);
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [capacity, setCapacity] = useState('100');

  const [assignModal, setAssignModal] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  const detailQuery = useQuery({
    queryKey: ['mobile-farm-detail', id],
    queryFn: () => mobileApiClient.erp.getFarmById(String(id)).then((r) => r.data),
    enabled: Boolean(id && canViewFarm),
  });

  const usersQuery = useQuery({
    queryKey: ['mobile-staff-users'],
    queryFn: () => mobileApiClient.erp.getUsers().then((r) => r.data),
    enabled: canReadUsers && assignModal,
  });

  const updateMut = useMutation({
    mutationFn: () =>
      mobileApiClient.erp.updateFarm(String(id), {
        name: name.trim(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        village: village.trim(),
        district: district.trim(),
        state: stateName.trim(),
        capacity: Number(capacity) || 100,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-farm-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['mobile-farms'] });
      setEditModal(false);
      Alert.alert('Saved', 'Dairy farm updated.');
    },
    onError: (err) => Alert.alert('Update Failed', toFriendlyError(err)),
  });

  const assignMut = useMutation({
    mutationFn: () =>
      mobileApiClient.erp.assignFarmUsers(String(id), selectedUserIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-farm-detail', id] });
      setAssignModal(false);
      Alert.alert('Updated', 'Staff users assigned to farm.');
    },
    onError: (err) => Alert.alert('Assignment Failed', toFriendlyError(err)),
  });

  if (!canViewFarm) {
    return (
      <ScreenContainer title="Farm Details" onBack={() => router.back()}>
        <AccessDeniedCard onBack={() => router.back()} />
      </ScreenContainer>
    );
  }

  if (detailQuery.isLoading) {
    return (
      <ScreenContainer title="Farm Details" onBack={() => router.back()}>
        <LoadingState message="Loading farm details..." />
      </ScreenContainer>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ScreenContainer title="Farm Details" onBack={() => router.back()}>
        <ErrorBanner
          message={toFriendlyError(detailQuery.error)}
          onRetry={detailQuery.refetch}
        />
      </ScreenContainer>
    );
  }

  const farm = detailQuery.data;
  const animalsRestricted = Boolean(farm.animalsRestricted || !canViewAnimals);

  return (
    <ScreenContainer
      title={farm.name}
      subtitle={farm.code}
      onBack={() => router.back()}
      refreshing={detailQuery.isRefetching}
      onRefresh={detailQuery.refetch}
    >
      <AppCard>
        <View style={styles.topRow}>
          <Text style={styles.heading}>Farm Information</Text>
          <StatusBadge label={farm.isActive ? 'ACTIVE' : 'INACTIVE'} />
        </View>
        <Text style={styles.meta}>Owner / Farmer: {farm.ownerName}</Text>
        <Text style={styles.meta}>Phone: {farm.phone}</Text>
        <Text style={styles.meta}>
          Address: {farm.village}, {farm.district}, {farm.state}
        </Text>
        <Text style={styles.meta}>Capacity: {farm.capacity} animals</Text>
        <Text style={styles.meta}>
          Assigned Staff:{' '}
          {farm.assignedUsers?.length
            ? farm.assignedUsers.map((u) => u.name).join(', ')
            : 'None assigned'}
        </Text>

        {canUpdateFarm ? (
          <View style={styles.actionRow}>
            <OutlineButton
              label="Edit Farm"
              onPress={() => {
                setName(farm.name);
                setOwnerName(farm.ownerName);
                setPhone(farm.phone);
                setVillage(farm.village);
                setDistrict(farm.district);
                setStateName(farm.state);
                setCapacity(String(farm.capacity));
                setEditModal(true);
              }}
              style={{ flex: 1, paddingVertical: 8 }}
            />
            {canReadUsers ? (
              <OutlineButton
                label="Assign Users"
                onPress={() => {
                  setSelectedUserIds(farm.assignedUserIds || []);
                  setAssignModal(true);
                }}
                style={{ flex: 1, paddingVertical: 8 }}
              />
            ) : null}
          </View>
        ) : null}
      </AppCard>

      {farm.farmerId ? (
        <OutlineButton
          label="Open Linked Farmer Profile"
          onPress={() => router.push(`/ops/farmer/${farm.farmerId}`)}
        />
      ) : null}

      {/* Animal View Action — explicitly checks RBAC */}
      <SectionHeader
        title="Herd & Animals"
        actionLabel={canCreateAnimal ? '+ Add Animal' : undefined}
        onAction={
          canCreateAnimal
            ? () =>
                router.push({
                  pathname: '/ops/animals',
                  params: { farmId: farm._id, openCreate: '1' },
                })
            : undefined
        }
      />

      {!animalsPanelVisible ? (
        <PrimaryButton
          label="View Farm Animals"
          onPress={() => setAnimalsPanelVisible(true)}
        />
      ) : animalsRestricted ? (
        <AccessDeniedCard
          title="Permission Denied — Animal View"
          message="Your role is not authorized to view animal profiles for this dairy farm."
        />
      ) : farm.animals.length === 0 ? (
        <AppCard>
          <Text style={styles.muted}>No animals registered on this farm yet.</Text>
        </AppCard>
      ) : (
        farm.animals.map((animal) => (
          <AppCard
            key={animal._id}
            onPress={() => router.push(`/ops/animal/${animal._id}`)}
          >
            <View style={styles.topRow}>
              <Text style={styles.animalName}>
                {animal.name} ({animal.animalCode})
              </Text>
              <StatusBadge label={animal.healthStatus} />
            </View>
            <Text style={styles.meta}>
              Tag: {animal.earTag} • {animal.breed} • {animal.category.replace(/_/g, ' ')}
            </Text>
          </AppCard>
        ))
      )}

      <FormModal
        visible={editModal}
        title="Edit Dairy Farm"
        onClose={() => setEditModal(false)}
        submitLabel="Update Farm"
        submitting={updateMut.isPending}
        onSubmit={() => updateMut.mutate()}
      >
        <LabeledInput label="Farm Name" required value={name} onChangeText={setName} />
        <LabeledInput label="Owner Name" required value={ownerName} onChangeText={setOwnerName} />
        <LabeledInput label="Phone" required value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <LabeledInput label="Village" required value={village} onChangeText={setVillage} />
        <LabeledInput label="District" required value={district} onChangeText={setDistrict} />
        <LabeledInput label="State" required value={stateName} onChangeText={setStateName} />
        <LabeledInput label="Capacity" value={capacity} onChangeText={setCapacity} keyboardType="numeric" />
      </FormModal>

      <FormModal
        visible={assignModal}
        title="Assign Staff to Farm"
        onClose={() => setAssignModal(false)}
        submitLabel="Save Assignment"
        submitting={assignMut.isPending}
        onSubmit={() => assignMut.mutate()}
      >
        <View style={{ gap: 8 }}>
          {(usersQuery.data || []).map((u) => {
            const active = selectedUserIds.includes(u._id);
            return (
              <OutlineButton
                key={u._id}
                label={`${active ? '✓ ' : ''}${u.name} (${u.roleCode.replace(/_/g, ' ')})`}
                onPress={() =>
                  setSelectedUserIds((prev) =>
                    prev.includes(u._id)
                      ? prev.filter((x) => x !== u._id)
                      : [...prev, u._id],
                  )
                }
                style={active ? { backgroundColor: '#EAF4ED' } : undefined}
              />
            );
          })}
        </View>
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
  animalName: {
    fontSize: 15,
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
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
});

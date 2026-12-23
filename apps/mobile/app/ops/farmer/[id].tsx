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
  PickerField,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../../../src/components/AppUI';

export default function FarmerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);

  const canView = canAccessModule(user, MODULE_CODES.FARMS);
  const canUpdate = canAccessModule(user, MODULE_CODES.FARMS, ACTIONS.UPDATE);
  const canCreate = canAccessModule(user, MODULE_CODES.FARMS, ACTIONS.CREATE);
  const canReadUsers = canAccessModule(user, MODULE_CODES.USERS);

  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  const [farmModal, setFarmModal] = useState(false);
  const [farmCode, setFarmCode] = useState('');
  const [farmName, setFarmName] = useState('');
  const [farmVillage, setFarmVillage] = useState('');
  const [farmCapacity, setFarmCapacity] = useState('100');

  const [assignModal, setAssignModal] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  const detailQuery = useQuery({
    queryKey: ['mobile-farmer-detail', id],
    queryFn: () => mobileApiClient.erp.getFarmerById(String(id)).then((r) => r.data),
    enabled: Boolean(id && canView),
  });

  const usersQuery = useQuery({
    queryKey: ['mobile-staff-users'],
    queryFn: () => mobileApiClient.erp.getUsers().then((r) => r.data),
    enabled: canReadUsers && (assignModal || editOpen),
  });

  const updateMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      mobileApiClient.erp.updateFarmer(String(id), body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-farmer-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['mobile-farmers'] });
      setEditOpen(false);
      setAssignModal(false);
      Alert.alert('Saved', 'Farmer record updated.');
    },
    onError: (err) => Alert.alert('Update Failed', toFriendlyError(err)),
  });

  const createFarmMut = useMutation({
    mutationFn: () => {
      const f = detailQuery.data!.farmer;
      return mobileApiClient.erp.createFarm({
        farmerId: f._id,
        code: farmCode.trim().toUpperCase(),
        name: farmName.trim(),
        ownerName: f.name,
        phone: f.phone,
        village: farmVillage.trim() || f.village || f.city,
        district: f.district,
        state: f.state,
        capacity: Number(farmCapacity) || 100,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-farmer-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['mobile-farms'] });
      setFarmModal(false);
      setFarmCode('');
      setFarmName('');
      Alert.alert('Farm Created', 'Dairy farm linked to this farmer.');
    },
    onError: (err) => Alert.alert('Failed to Add Farm', toFriendlyError(err)),
  });

  if (!canView) {
    return (
      <ScreenContainer title="Farmer Profile" onBack={() => router.back()}>
        <AccessDeniedCard onBack={() => router.back()} />
      </ScreenContainer>
    );
  }

  if (detailQuery.isLoading) {
    return (
      <ScreenContainer title="Farmer Profile" onBack={() => router.back()}>
        <LoadingState message="Loading farmer profile..." />
      </ScreenContainer>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ScreenContainer title="Farmer Profile" onBack={() => router.back()}>
        <ErrorBanner
          message={toFriendlyError(detailQuery.error)}
          onRetry={detailQuery.refetch}
        />
      </ScreenContainer>
    );
  }

  const { farmer, farms, animals, animalsRestricted } = detailQuery.data;

  return (
    <ScreenContainer
      title={farmer.name}
      subtitle={farmer.farmerCode}
      onBack={() => router.back()}
      refreshing={detailQuery.isRefetching}
      onRefresh={detailQuery.refetch}
    >
      <AppCard>
        <View style={styles.topRow}>
          <Text style={styles.cardHeading}>Farmer Overview</Text>
          <StatusBadge label={farmer.status} />
        </View>
        <Text style={styles.meta}>Phone: {farmer.phone}</Text>
        {farmer.email ? <Text style={styles.meta}>Email: {farmer.email}</Text> : null}
        <Text style={styles.meta}>
          Location: {farmer.village ? `${farmer.village}, ` : ''}
          {farmer.city}, {farmer.district}, {farmer.state}
        </Text>
        <Text style={styles.meta}>
          Assigned Team Members:{' '}
          {farmer.assignedUsers?.length
            ? farmer.assignedUsers.map((u) => u.name).join(', ')
            : 'None assigned'}
        </Text>

        {canUpdate ? (
          <View style={styles.actionRow}>
            <OutlineButton
              label="Edit Farmer"
              onPress={() => {
                setName(farmer.name);
                setPhone(farmer.phone);
                setEmail(farmer.email || '');
                setCity(farmer.city);
                setDistrict(farmer.district);
                setStateName(farmer.state);
                setStatus(farmer.status);
                setEditOpen(true);
              }}
              style={{ flex: 1, paddingVertical: 8 }}
            />
            {canReadUsers ? (
              <OutlineButton
                label="Assign Users"
                onPress={() => {
                  setSelectedUserIds(farmer.assignedUserIds || []);
                  setAssignModal(true);
                }}
                style={{ flex: 1, paddingVertical: 8 }}
              />
            ) : null}
          </View>
        ) : null}
      </AppCard>

      <SectionHeader
        title={`Linked Dairy Farms (${farms.length})`}
        actionLabel={canCreate ? '+ Add Farm' : undefined}
        onAction={canCreate ? () => setFarmModal(true) : undefined}
      />

      {farms.length === 0 ? (
        <AppCard>
          <Text style={styles.muted}>No dairy farms linked to this farmer yet.</Text>
        </AppCard>
      ) : (
        farms.map((farm) => (
          <AppCard
            key={farm._id}
            onPress={() => router.push(`/ops/farm/${farm._id}`)}
          >
            <View style={styles.topRow}>
              <Text style={styles.farmName}>{farm.name}</Text>
              <StatusBadge label={farm.code} tone="gold" />
            </View>
            <Text style={styles.meta}>
              {farm.village}, {farm.district} • Capacity: {farm.capacity}
            </Text>
          </AppCard>
        ))
      )}

      <SectionHeader title="Associated Animals" />
      {animalsRestricted ? (
        <AccessDeniedCard
          title="Animals Access Restricted"
          message="Your role does not have permission to view individual animal records for this farmer."
        />
      ) : animals.length === 0 ? (
        <AppCard>
          <Text style={styles.muted}>No animals recorded on linked farms.</Text>
        </AppCard>
      ) : (
        animals.map((a) => (
          <AppCard
            key={a._id}
            onPress={() => router.push(`/ops/animal/${a._id}`)}
          >
            <View style={styles.topRow}>
              <Text style={styles.farmName}>
                {a.name} ({a.animalCode})
              </Text>
              <StatusBadge label={a.healthStatus} />
            </View>
            <Text style={styles.meta}>
              Tag: {a.earTag} • {a.breed} • {a.category.replace(/_/g, ' ')}
            </Text>
          </AppCard>
        ))
      )}

      {/* Edit Farmer Modal */}
      <FormModal
        visible={editOpen}
        title="Edit Farmer Profile"
        onClose={() => setEditOpen(false)}
        submitLabel="Update"
        submitting={updateMut.isPending}
        onSubmit={() =>
          updateMut.mutate({
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim() || undefined,
            city: city.trim(),
            district: district.trim(),
            state: stateName.trim(),
            status,
          })
        }
      >
        <LabeledInput label="Name" required value={name} onChangeText={setName} />
        <LabeledInput label="Phone" required value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <LabeledInput label="Email" value={email} onChangeText={setEmail} />
        <LabeledInput label="City" required value={city} onChangeText={setCity} />
        <LabeledInput label="District" required value={district} onChangeText={setDistrict} />
        <LabeledInput label="State" required value={stateName} onChangeText={setStateName} />
        <PickerField
          label="Status"
          value={status}
          options={[
            { label: 'Active', value: 'ACTIVE' },
            { label: 'Inactive', value: 'INACTIVE' },
          ]}
          onSelect={(v) => setStatus(v as 'ACTIVE' | 'INACTIVE')}
        />
      </FormModal>

      {/* Add Farm Under Farmer Modal */}
      <FormModal
        visible={farmModal}
        title="Add Dairy Farm"
        onClose={() => setFarmModal(false)}
        submitLabel="Create Farm"
        submitting={createFarmMut.isPending}
        onSubmit={() => {
          if (!farmCode.trim() || !farmName.trim()) {
            Alert.alert('Validation', 'Enter farm code and name.');
            return;
          }
          createFarmMut.mutate();
        }}
      >
        <LabeledInput label="Farm Code" required value={farmCode} onChangeText={setFarmCode} placeholder="e.g. HN-FARM-08" />
        <LabeledInput label="Farm Name" required value={farmName} onChangeText={setFarmName} placeholder="Dairy Farm Name" />
        <LabeledInput label="Village" value={farmVillage} onChangeText={setFarmVillage} />
        <LabeledInput label="Herd Capacity" value={farmCapacity} onChangeText={setFarmCapacity} keyboardType="numeric" />
      </FormModal>

      {/* Assign Users Modal */}
      <FormModal
        visible={assignModal}
        title="Assign Staff Users"
        onClose={() => setAssignModal(false)}
        submitLabel="Save Assignment"
        submitting={updateMut.isPending}
        onSubmit={() => updateMut.mutate({ assignedUserIds: selectedUserIds })}
      >
        <Text style={styles.muted}>Select staff users assigned to oversee this farmer:</Text>
        <View style={{ gap: 8, marginTop: 10 }}>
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
  cardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  farmName: {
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

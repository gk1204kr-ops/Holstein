import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import { Droplets } from 'lucide-react-native';
import { colors } from '@holstein/design-tokens';
import { MILK_SHIFTS } from '@holstein/constants';
import { formatDate, generateIdempotencyKey } from '@holstein/shared-utils';
import type {
  CollectionCenterDTO,
  MilkCollectionDTO,
  MilkQualityRecordDTO,
} from '@holstein/shared-types';
import { mobileApiClient } from '../../src/lib/api';
import { toFriendlyError } from '../../src/lib/errors';
import { enqueueMilkCollection } from '../../src/lib/offlineQueue';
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
  OutlineButton,
  PaginationBar,
  PickerField,
  PrimaryButton,
  ScreenContainer,
  SearchBar,
  StatusBadge,
} from '../../src/components/AppUI';

type MilkTab = 'COLLECTION' | 'PRODUCTION' | 'QUALITY' | 'CENTERS';
const PAGE_SIZE = 10;

export default function MilkOperationsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);

  const canCollection = canAccessModule(user, MODULE_CODES.MILK_COLLECTION);
  const canCollectionCreate = canAccessModule(user, MODULE_CODES.MILK_COLLECTION, ACTIONS.CREATE);
  const canCollectionUpdate = canAccessModule(user, MODULE_CODES.MILK_COLLECTION, ACTIONS.UPDATE);
  const canQuality = canAccessModule(user, MODULE_CODES.MILK_QUALITY);
  const canQualityCreate = canAccessModule(user, MODULE_CODES.MILK_QUALITY, ACTIONS.CREATE);
  const canQualityUpdate = canAccessModule(user, MODULE_CODES.MILK_QUALITY, ACTIONS.UPDATE);
  const canProduction = canAccessModule(user, MODULE_CODES.ANIMALS) && canCollection;

  const [tab, setTab] = useState<MilkTab>(
    (params.tab as MilkTab) || 'COLLECTION',
  );
  const [search, setSearch] = useState('');
  const [shiftFilter, setShiftFilter] = useState('ALL');
  const [qualityFilter, setQualityFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  // Collection Modal State
  const [colModal, setColModal] = useState(false);
  const [editingCol, setEditingCol] = useState<MilkCollectionDTO | null>(null);
  const [farmId, setFarmId] = useState('');
  const [centerName, setCenterName] = useState('');
  const [shift, setShift] = useState<'MORNING' | 'EVENING'>('MORNING');
  const [qtyLitres, setQtyLitres] = useState('');
  const [fatPct, setFatPct] = useState('');
  const [snfPct, setSnfPct] = useState('');
  const [proteinPct, setProteinPct] = useState('');

  // Quality Modal State
  const [qualModal, setQualModal] = useState(false);
  const [editingQual, setEditingQual] = useState<MilkQualityRecordDTO | null>(null);
  const [qFarmId, setQFarmId] = useState('');
  const [qFat, setQFat] = useState('4.2');
  const [qSnf, setQSnf] = useState('8.5');
  const [qProtein, setQProtein] = useState('3.3');
  const [qTemp, setQTemp] = useState('4.0');
  const [qResult, setQResult] = useState<'PASSED' | 'RETEST_REQUIRED' | 'FAILED'>('PASSED');
  const [qAdulterationFree, setQAdulterationFree] = useState<'YES' | 'NO'>('YES');
  const [qNotes, setQNotes] = useState('');

  // Collection Center Modal State
  const [centerModal, setCenterModal] = useState(false);
  const [editingCenter, setEditingCenter] = useState<CollectionCenterDTO | null>(null);
  const [cCode, setCCode] = useState('');
  const [cName, setCName] = useState('');
  const [cCity, setCCity] = useState('');
  const [cState, setCState] = useState('Punjab');
  const [cPhone, setCPhone] = useState('');
  const [cCapacity, setCCapacity] = useState('1000');

  const farmsQuery = useQuery({
    queryKey: ['mobile-farms'],
    queryFn: () => mobileApiClient.erp.getFarms({ limit: 150 }).then((r) => r.data),
    enabled: canCollection || canQuality,
  });

  const collectionsQuery = useQuery({
    queryKey: ['mobile-milk-collections'],
    queryFn: () => mobileApiClient.erp.getMilkCollections({ limit: 150 }).then((r) => r.data),
    enabled: canCollection,
  });

  const qualityQuery = useQuery({
    queryKey: ['mobile-milk-quality'],
    queryFn: () => mobileApiClient.erp.getMilkQualityRecords({ limit: 150 }).then((r) => r.data),
    enabled: canQuality,
  });

  const centersQuery = useQuery({
    queryKey: ['mobile-collection-centers'],
    queryFn: () => mobileApiClient.erp.getCollectionCenters().then((r) => r.data),
    enabled: canCollection,
  });

  const saveCollectionMut = useMutation({
    mutationFn: async () => {
      const payload = {
        farmId: farmId || undefined,
        collectionCenterName: centerName.trim() || undefined,
        sourceType: farmId ? 'FARM' : 'CENTER',
        shift,
        quantityLitres: Number(qtyLitres),
        fatPercent: fatPct ? Number(fatPct) : undefined,
        snfPercent: snfPct ? Number(snfPct) : undefined,
        proteinPercent: proteinPct ? Number(proteinPct) : undefined,
        clientRequestId: editingCol ? undefined : generateIdempotencyKey('milk'),
      };

      if (editingCol) {
        return mobileApiClient.erp.updateMilkCollection(editingCol._id, payload);
      }
      const net = await NetInfo.fetch();
      if (!net.isConnected) {
        await enqueueMilkCollection({
          farmId: farmId || undefined,
          collectionCenterName: centerName.trim() || undefined,
          sourceType: farmId ? 'FARM' : 'CENTER',
          shift,
          quantityLitres: Number(qtyLitres),
          fatPercent: fatPct ? Number(fatPct) : undefined,
          snfPercent: snfPct ? Number(snfPct) : undefined,
          proteinPercent: proteinPct ? Number(proteinPct) : undefined,
        });
        return { offlineQueued: true };
      }
      return mobileApiClient.erp.createMilkCollection(payload);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['mobile-milk-collections'] });
      setColModal(false);
      Alert.alert(
        'Saved',
        (res as { offlineQueued?: boolean })?.offlineQueued
          ? 'Saved offline — will sync when online.'
          : 'Milk collection entry saved.',
      );
    },
    onError: (err) => Alert.alert('Error', toFriendlyError(err)),
  });

  const saveQualityMut = useMutation({
    mutationFn: () => {
      const payload = {
        farmId: qFarmId,
        fatPercent: Number(qFat),
        snfPercent: Number(qSnf),
        proteinPercent: Number(qProtein),
        temperatureC: qTemp ? Number(qTemp) : undefined,
        adulterationFree: qAdulterationFree === 'YES',
        result: qResult,
        notes: qNotes.trim() || undefined,
      };
      return editingQual
        ? mobileApiClient.erp.updateMilkQualityRecord(editingQual._id, payload)
        : mobileApiClient.erp.createMilkQualityRecord(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-milk-quality'] });
      setQualModal(false);
      Alert.alert('Saved', 'Quality test recorded.');
    },
    onError: (err) => Alert.alert('Error', toFriendlyError(err)),
  });

  const saveCenterMut = useMutation({
    mutationFn: () => {
      const payload = {
        code: cCode.trim().toUpperCase(),
        name: cName.trim(),
        city: cCity.trim(),
        state: cState.trim(),
        phone: cPhone.trim() || undefined,
        capacityLitres: Number(cCapacity) || 1000,
      };
      return editingCenter
        ? mobileApiClient.erp.updateCollectionCenter(editingCenter._id, payload)
        : mobileApiClient.erp.createCollectionCenter(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-collection-centers'] });
      setCenterModal(false);
      Alert.alert('Saved', 'Collection center saved.');
    },
    onError: (err) => Alert.alert('Error', toFriendlyError(err)),
  });

  const filteredCollections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (collectionsQuery.data || []).filter((m) => {
      if (shiftFilter !== 'ALL' && m.shift !== shiftFilter) return false;
      if (q) {
        const hay = `${m.farmName || ''} ${m.collectionCenterName || ''} ${m.shift}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [collectionsQuery.data, shiftFilter, search]);

  const filteredQuality = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (qualityQuery.data || []).filter((r) => {
      if (qualityFilter !== 'ALL' && r.result !== qualityFilter) return false;
      if (q) {
        const hay = `${r.farmName || ''} ${r.testedBy} ${r.result}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [qualityQuery.data, qualityFilter, search]);

  const filteredCenters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (centersQuery.data || []).filter((c) => {
      if (!q) return true;
      return `${c.name} ${c.code} ${c.city} ${c.state}`.toLowerCase().includes(q);
    });
  }, [centersQuery.data, search]);

  const openAddAction = () => {
    if (tab === 'COLLECTION') {
      setEditingCol(null);
      setFarmId(farmsQuery.data?.[0]?._id || '');
      setCenterName('');
      setShift('MORNING');
      setQtyLitres('');
      setFatPct('');
      setSnfPct('');
      setProteinPct('');
      setColModal(true);
    } else if (tab === 'QUALITY') {
      setEditingQual(null);
      setQFarmId(farmsQuery.data?.[0]?._id || '');
      setQFat('4.2');
      setQSnf('8.5');
      setQProtein('3.3');
      setQResult('PASSED');
      setQNotes('');
      setQualModal(true);
    } else if (tab === 'CENTERS') {
      setEditingCenter(null);
      setCCode('');
      setCName('');
      setCCity('');
      setCState('Punjab');
      setCPhone('');
      setCCapacity('1000');
      setCenterModal(true);
    }
  };

  const canShowAdd =
    (tab === 'COLLECTION' && canCollectionCreate) ||
    (tab === 'QUALITY' && canQualityCreate) ||
    (tab === 'CENTERS' && canCollectionCreate);

  return (
    <ScreenContainer
      title="Milk Operations"
      subtitle="Collection, Quality Tests & Centers"
      onBack={() => router.back()}
      refreshing={
        collectionsQuery.isRefetching ||
        qualityQuery.isRefetching ||
        centersQuery.isRefetching
      }
      onRefresh={() => {
        collectionsQuery.refetch();
        qualityQuery.refetch();
        centersQuery.refetch();
      }}
      headerRight={
        canShowAdd ? (
          <PrimaryButton
            label="+ Record"
            onPress={openAddAction}
            style={{ paddingVertical: 8, paddingHorizontal: 12 }}
          />
        ) : undefined
      }
    >
      <FilterChips
        selected={tab}
        onSelect={(v) => {
          setTab(v as MilkTab);
          setPage(1);
        }}
        options={[
          { label: 'Milk Collection', value: 'COLLECTION' },
          { label: 'Milk Production', value: 'PRODUCTION' },
          { label: 'Quality Tests', value: 'QUALITY' },
          { label: 'Collection Centers', value: 'CENTERS' },
        ]}
      />

      {tab !== 'PRODUCTION' ? (
        <SearchBar
          value={search}
          onChangeText={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search farm, center, tester..."
        />
      ) : null}

      {/* TAB 1: MILK COLLECTION */}
      {tab === 'COLLECTION' ? (
        !canCollection ? (
          <AccessDeniedCard />
        ) : (
          <>
            <FilterChips
              selected={shiftFilter}
              onSelect={(v) => {
                setShiftFilter(v);
                setPage(1);
              }}
              options={[
                { label: 'All Shifts', value: 'ALL' },
                ...MILK_SHIFTS.map((s) => ({ label: s, value: s })),
              ]}
            />
            {collectionsQuery.isError ? (
              <ErrorBanner
                message={toFriendlyError(collectionsQuery.error)}
                onRetry={collectionsQuery.refetch}
              />
            ) : null}
            {collectionsQuery.isLoading ? (
              <LoadingState message="Loading milk collections..." />
            ) : filteredCollections.length === 0 ? (
              <EmptyState
                title="No milk entries"
                message="Record morning or evening milk intake."
                icon={<Droplets size={32} color={colors.primary} />}
              />
            ) : (
              <>
                {filteredCollections
                  .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                  .map((m) => (
                    <AppCard key={m._id}>
                      <View style={styles.topRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.title}>
                            {m.farmName || m.collectionCenterName || 'Dairy Intake'}
                          </Text>
                          <Text style={styles.meta}>
                            {formatDate(m.collectionDate)} • {m.shift} Shift
                          </Text>
                        </View>
                        <Text style={styles.litres}>{m.quantityLitres} L</Text>
                      </View>
                      <View style={styles.badgeRow}>
                        <StatusBadge label={m.status} />
                        {m.fatPercent !== undefined ? (
                          <StatusBadge label={`Fat ${m.fatPercent}%`} tone="gold" />
                        ) : null}
                        {m.snfPercent !== undefined ? (
                          <StatusBadge label={`SNF ${m.snfPercent}%`} tone="info" />
                        ) : null}
                      </View>
                      {canCollectionUpdate ? (
                        <OutlineButton
                          label="Edit Entry"
                          onPress={() => {
                            setEditingCol(m);
                            setFarmId(m.farmId || '');
                            setCenterName(m.collectionCenterName || '');
                            setShift(m.shift);
                            setQtyLitres(String(m.quantityLitres));
                            setFatPct(m.fatPercent !== undefined ? String(m.fatPercent) : '');
                            setSnfPct(m.snfPercent !== undefined ? String(m.snfPercent) : '');
                            setProteinPct(
                              m.proteinPercent !== undefined ? String(m.proteinPercent) : '',
                            );
                            setColModal(true);
                          }}
                          style={{ marginTop: 10, paddingVertical: 7 }}
                        />
                      ) : null}
                    </AppCard>
                  ))}
                <PaginationBar
                  page={page}
                  totalPages={Math.max(1, Math.ceil(filteredCollections.length / PAGE_SIZE))}
                  totalItems={filteredCollections.length}
                  onPageChange={setPage}
                />
              </>
            )}
          </>
        )
      ) : null}

      {/* TAB 2: MILK PRODUCTION */}
      {tab === 'PRODUCTION' ? (
        !canProduction ? (
          <AccessDeniedCard
            title="Milk Production Restricted"
            message="Animal-level daily milk production records are restricted for your role and require Animal & Farm permissions."
          />
        ) : (
          <AppCard>
            <Text style={styles.title}>Farm Milk Collection Aggregate</Text>
            <Text style={styles.meta}>
              Total Collected Logs: {collectionsQuery.data?.length || 0} • Total Volume:{' '}
              {(collectionsQuery.data || [])
                .reduce((acc, c) => acc + c.quantityLitres, 0)
                .toFixed(1)}{' '}
              Litres
            </Text>
            <OutlineButton
              label="Open Animals Registry for Yield Details"
              onPress={() => router.push('/ops/animals')}
              style={{ marginTop: 12 }}
            />
          </AppCard>
        )
      ) : null}

      {/* TAB 3: QUALITY TESTS */}
      {tab === 'QUALITY' ? (
        !canQuality ? (
          <AccessDeniedCard />
        ) : (
          <>
            <FilterChips
              selected={qualityFilter}
              onSelect={(v) => {
                setQualityFilter(v);
                setPage(1);
              }}
              options={[
                { label: 'All Results', value: 'ALL' },
                { label: 'Passed', value: 'PASSED' },
                { label: 'Retest', value: 'RETEST_REQUIRED' },
                { label: 'Failed', value: 'FAILED' },
              ]}
            />
            {qualityQuery.isError ? (
              <ErrorBanner
                message={toFriendlyError(qualityQuery.error)}
                onRetry={qualityQuery.refetch}
              />
            ) : null}
            {qualityQuery.isLoading ? (
              <LoadingState message="Loading quality tests..." />
            ) : filteredQuality.length === 0 ? (
              <EmptyState
                title="No quality test records"
                message="Record lab Fat, SNF, Protein & adulteration checks."
              />
            ) : (
              <>
                {filteredQuality
                  .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                  .map((r) => (
                    <AppCard key={r._id}>
                      <View style={styles.topRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.title}>{r.farmName || 'Dairy Farm Test'}</Text>
                          <Text style={styles.meta}>
                            Tested by {r.testedBy} • {formatDate(r.testedAt, true)}
                          </Text>
                        </View>
                        <StatusBadge label={r.result} />
                      </View>
                      <Text style={styles.meta}>
                        Fat: {r.fatPercent}% • SNF: {r.snfPercent}% • Protein: {r.proteinPercent}%
                        {r.temperatureC !== undefined ? ` • ${r.temperatureC}°C` : ''}
                      </Text>
                      <Text style={styles.sub}>
                        Adulteration Free: {r.adulterationFree ? 'Yes' : 'Detected'}
                        {r.notes ? ` • ${r.notes}` : ''}
                      </Text>
                      {canQualityUpdate ? (
                        <OutlineButton
                          label="Edit Test"
                          onPress={() => {
                            setEditingQual(r);
                            setQFarmId(r.farmId);
                            setQFat(String(r.fatPercent));
                            setQSnf(String(r.snfPercent));
                            setQProtein(String(r.proteinPercent));
                            setQTemp(r.temperatureC !== undefined ? String(r.temperatureC) : '');
                            setQResult(r.result);
                            setQAdulterationFree(r.adulterationFree ? 'YES' : 'NO');
                            setQNotes(r.notes || '');
                            setQualModal(true);
                          }}
                          style={{ marginTop: 10, paddingVertical: 7 }}
                        />
                      ) : null}
                    </AppCard>
                  ))}
                <PaginationBar
                  page={page}
                  totalPages={Math.max(1, Math.ceil(filteredQuality.length / PAGE_SIZE))}
                  totalItems={filteredQuality.length}
                  onPageChange={setPage}
                />
              </>
            )}
          </>
        )
      ) : null}

      {/* TAB 4: COLLECTION CENTERS */}
      {tab === 'CENTERS' ? (
        !canCollection ? (
          <AccessDeniedCard />
        ) : centersQuery.isLoading ? (
          <LoadingState message="Loading collection centers..." />
        ) : filteredCenters.length === 0 ? (
          <EmptyState
            title="No collection centers"
            message="Add a dairy milk collection center."
          />
        ) : (
          filteredCenters.map((c) => (
            <AppCard key={c._id}>
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.code}>{c.code}</Text>
                  <Text style={styles.title}>{c.name}</Text>
                </View>
                <StatusBadge label={c.isActive ? 'ACTIVE' : 'INACTIVE'} />
              </View>
              <Text style={styles.meta}>
                {c.city}, {c.state} • Capacity: {c.capacityLitres} L/day
              </Text>
              {c.phone ? <Text style={styles.sub}>Phone: {c.phone}</Text> : null}
              {canCollectionUpdate ? (
                <OutlineButton
                  label="Edit Center"
                  onPress={() => {
                    setEditingCenter(c);
                    setCCode(c.code);
                    setCName(c.name);
                    setCCity(c.city);
                    setCState(c.state);
                    setCPhone(c.phone || '');
                    setCCapacity(String(c.capacityLitres));
                    setCenterModal(true);
                  }}
                  style={{ marginTop: 10, paddingVertical: 7 }}
                />
              ) : null}
            </AppCard>
          ))
        )
      ) : null}

      {/* Milk Collection Modal */}
      <FormModal
        visible={colModal}
        title={editingCol ? 'Edit Milk Collection' : 'Record Milk Collection'}
        onClose={() => setColModal(false)}
        submitLabel="Save Collection"
        submitting={saveCollectionMut.isPending}
        onSubmit={() => {
          if (!qtyLitres || Number(qtyLitres) <= 0) {
            Alert.alert('Validation', 'Enter valid quantity in litres.');
            return;
          }
          if (!farmId && !centerName.trim()) {
            Alert.alert('Validation', 'Select a farm or enter collection center name.');
            return;
          }
          saveCollectionMut.mutate();
        }}
      >
        <PickerField
          label="Source Farm"
          value={farmId}
          options={[
            { label: '-- Collection Center Entry --', value: '' },
            ...(farmsQuery.data || []).map((f) => ({ label: f.name, value: f._id })),
          ]}
          onSelect={setFarmId}
        />
        {!farmId ? (
          <LabeledInput label="Collection Center Name" value={centerName} onChangeText={setCenterName} />
        ) : null}
        <PickerField
          label="Shift"
          value={shift}
          options={MILK_SHIFTS.map((s) => ({ label: s, value: s }))}
          onSelect={(v) => setShift(v as 'MORNING' | 'EVENING')}
        />
        <LabeledInput label="Quantity (Litres)" required value={qtyLitres} onChangeText={setQtyLitres} keyboardType="decimal-pad" />
        <LabeledInput label="Fat %" value={fatPct} onChangeText={setFatPct} keyboardType="decimal-pad" />
        <LabeledInput label="SNF %" value={snfPct} onChangeText={setSnfPct} keyboardType="decimal-pad" />
        <LabeledInput label="Protein %" value={proteinPct} onChangeText={setProteinPct} keyboardType="decimal-pad" />
      </FormModal>

      {/* Quality Test Modal */}
      <FormModal
        visible={qualModal}
        title={editingQual ? 'Edit Quality Test' : 'Add Milk Quality Test'}
        onClose={() => setQualModal(false)}
        submitLabel="Save Test"
        submitting={saveQualityMut.isPending}
        onSubmit={() => {
          if (!qFarmId || !qFat || !qSnf || !qProtein) {
            Alert.alert('Validation', 'Select farm and enter Fat, SNF, and Protein percentages.');
            return;
          }
          saveQualityMut.mutate();
        }}
      >
        <PickerField
          label="Dairy Farm"
          required
          value={qFarmId}
          options={(farmsQuery.data || []).map((f) => ({ label: f.name, value: f._id }))}
          onSelect={setQFarmId}
        />
        <LabeledInput label="Fat %" required value={qFat} onChangeText={setQFat} keyboardType="decimal-pad" />
        <LabeledInput label="SNF %" required value={qSnf} onChangeText={setQSnf} keyboardType="decimal-pad" />
        <LabeledInput label="Protein %" required value={qProtein} onChangeText={setQProtein} keyboardType="decimal-pad" />
        <LabeledInput label="Temperature (°C)" value={qTemp} onChangeText={setQTemp} keyboardType="decimal-pad" />
        <PickerField
          label="Adulteration Free"
          value={qAdulterationFree}
          options={[
            { label: 'Yes (Clean)', value: 'YES' },
            { label: 'No (Adulteration Detected)', value: 'NO' },
          ]}
          onSelect={(v) => setQAdulterationFree(v as 'YES' | 'NO')}
        />
        <PickerField
          label="Test Result"
          value={qResult}
          options={[
            { label: 'Passed', value: 'PASSED' },
            { label: 'Retest Required', value: 'RETEST_REQUIRED' },
            { label: 'Failed', value: 'FAILED' },
          ]}
          onSelect={(v) => setQResult(v as 'PASSED' | 'RETEST_REQUIRED' | 'FAILED')}
        />
        <LabeledInput label="Remarks" multiline value={qNotes} onChangeText={setQNotes} />
      </FormModal>

      {/* Collection Center Modal */}
      <FormModal
        visible={centerModal}
        title={editingCenter ? 'Edit Collection Center' : 'Add Collection Center'}
        onClose={() => setCenterModal(false)}
        submitLabel="Save Center"
        submitting={saveCenterMut.isPending}
        onSubmit={() => {
          if (!cCode.trim() || !cName.trim() || !cCity.trim()) {
            Alert.alert('Validation', 'Code, name, and city are required.');
            return;
          }
          saveCenterMut.mutate();
        }}
      >
        <LabeledInput label="Center Code" required value={cCode} onChangeText={setCCode} />
        <LabeledInput label="Center Name" required value={cName} onChangeText={setCName} />
        <LabeledInput label="City" required value={cCity} onChangeText={setCCity} />
        <LabeledInput label="State" required value={cState} onChangeText={setCState} />
        <LabeledInput label="Phone" value={cPhone} onChangeText={setCPhone} keyboardType="phone-pad" />
        <LabeledInput label="Capacity (Litres)" value={cCapacity} onChangeText={setCCapacity} keyboardType="numeric" />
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
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  litres: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },
  meta: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
  },
  sub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 3,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
});

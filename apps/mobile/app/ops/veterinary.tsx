import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stethoscope } from 'lucide-react-native';
import { colors } from '@holstein/design-tokens';
import { CASE_SEVERITIES } from '@holstein/constants';
import { formatDate } from '@holstein/shared-utils';
import type { VeterinaryRecordDTO } from '@holstein/shared-types';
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
  OutlineButton,
  PaginationBar,
  PickerField,
  PrimaryButton,
  ScreenContainer,
  SearchBar,
  StatusBadge,
} from '../../src/components/AppUI';

const PAGE_SIZE = 10;
const CASE_TYPES = ['CHECKUP', 'DISEASE', 'VACCINATION', 'TREATMENT', 'FOLLOW_UP'];
const VET_STATUSES = [
  'IN_REVIEW',
  'UNDER_TREATMENT',
  'TREATMENT_STARTED',
  'ISOLATION',
  'RECOVERED',
  'CLOSED',
];

export default function VeterinaryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ animalId?: string; farmId?: string; openCreate?: string }>();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);

  const canView = canAccessModule(user, MODULE_CODES.VETERINARY);
  const canCreate = canAccessModule(user, MODULE_CODES.VETERINARY, ACTIONS.CREATE);
  const canUpdate = canAccessModule(user, MODULE_CODES.VETERINARY, ACTIONS.UPDATE);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(params.openCreate === '1' && canCreate);
  const [editing, setEditing] = useState<VeterinaryRecordDTO | null>(null);
  const [animalId, setAnimalId] = useState(params.animalId || '');
  const [farmId, setFarmId] = useState(params.farmId || '');
  const [caseType, setCaseType] = useState('CHECKUP');
  const [issue, setIssue] = useState('');
  const [severity, setSeverity] = useState('MEDIUM');
  const [diagnosis, setDiagnosis] = useState('');
  const [treatmentGiven, setTreatmentGiven] = useState('');
  const [medicineId, setMedicineId] = useState('');
  const [dosage, setDosage] = useState('');
  const [status, setStatus] = useState('UNDER_TREATMENT');
  const [followUpDate, setFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');

  const vetQuery = useQuery({
    queryKey: ['mobile-vet-records'],
    queryFn: () => mobileApiClient.erp.getVeterinaryRecords({ limit: 150 }).then((r) => r.data),
    enabled: canView,
  });

  const animalsQuery = useQuery({
    queryKey: ['mobile-animals'],
    queryFn: () => mobileApiClient.erp.getAnimals({ limit: 150 }).then((r) => r.data),
    enabled: canView,
  });

  const medicinesQuery = useQuery({
    queryKey: ['mobile-medicines'],
    queryFn: () => mobileApiClient.erp.getMedicines().then((r) => r.data),
    enabled: canView && canAccessModule(user, MODULE_CODES.MEDICINES),
  });

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        animalId,
        farmId,
        caseType,
        issue: issue.trim(),
        severity,
        diagnosis: diagnosis.trim() || undefined,
        treatmentGiven: treatmentGiven.trim() || undefined,
        medicineId: medicineId || undefined,
        dosage: dosage.trim() || undefined,
        status,
        followUpDate: followUpDate.trim() || undefined,
        notes: notes.trim() || undefined,
      };
      return editing
        ? mobileApiClient.erp.updateVeterinaryRecord(editing._id, payload)
        : mobileApiClient.erp.createVeterinaryRecord(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-vet-records'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-animals'] });
      setModalOpen(false);
      Alert.alert('Saved', editing ? 'Veterinary visit updated.' : 'Veterinary visit logged.');
    },
    onError: (err) => Alert.alert('Error', toFriendlyError(err)),
  });

  const openCreate = () => {
    setEditing(null);
    const defaultAnimal = animalsQuery.data?.[0];
    setAnimalId(params.animalId || defaultAnimal?._id || '');
    setFarmId(params.farmId || defaultAnimal?.farmId || '');
    setCaseType('CHECKUP');
    setIssue('');
    setSeverity('MEDIUM');
    setDiagnosis('');
    setTreatmentGiven('');
    setMedicineId('');
    setDosage('');
    setStatus('UNDER_TREATMENT');
    setFollowUpDate('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (v: VeterinaryRecordDTO) => {
    setEditing(v);
    setAnimalId(v.animalId);
    setFarmId(v.farmId);
    setCaseType(v.caseType);
    setIssue(v.issue);
    setSeverity(v.severity);
    setDiagnosis(v.diagnosis || '');
    setTreatmentGiven(v.treatmentGiven || '');
    setMedicineId(v.medicineId || '');
    setDosage(v.dosage || '');
    setStatus(v.status);
    setFollowUpDate(v.followUpDate ? String(v.followUpDate).slice(0, 10) : '');
    setNotes(v.notes || '');
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (vetQuery.data || []).filter((v) => {
      if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      if (q) {
        const hay = `${v.animalName || ''} ${v.animalCode || ''} ${v.issue} ${v.diagnosis || ''} ${v.treatmentGiven || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vetQuery.data, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (!canView) {
    return (
      <ScreenContainer title="Veterinary Care" onBack={() => router.back()}>
        <AccessDeniedCard onBack={() => router.back()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      title="Veterinary Care"
      subtitle={`${filtered.length} visit record(s)`}
      onBack={() => router.back()}
      refreshing={vetQuery.isRefetching}
      onRefresh={vetQuery.refetch}
      headerRight={
        canCreate ? (
          <PrimaryButton
            label="+ Visit"
            onPress={openCreate}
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
        placeholder="Search animal, issue, diagnosis..."
      />

      <FilterChips
        selected={statusFilter}
        onSelect={(v) => {
          setStatusFilter(v);
          setPage(1);
        }}
        options={[
          { label: 'All Visits', value: 'ALL' },
          ...VET_STATUSES.map((s) => ({ label: s.replace(/_/g, ' '), value: s })),
        ]}
      />

      {vetQuery.isError ? (
        <ErrorBanner message={toFriendlyError(vetQuery.error)} onRetry={vetQuery.refetch} />
      ) : null}

      {vetQuery.isLoading ? (
        <LoadingState message="Loading veterinary records..." />
      ) : paged.length === 0 ? (
        <EmptyState
          title="No veterinary visits found"
          message="Log animal checkups, vaccinations, or clinical treatments."
          icon={<Stethoscope size={32} color={colors.primary} />}
          actionLabel={canCreate ? 'Log Veterinary Visit' : undefined}
          onAction={canCreate ? openCreate : undefined}
        />
      ) : (
        <>
          {paged.map((v) => (
            <AppCard key={v._id}>
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.code}>
                    {v.caseType} • {v.animalName || 'Animal'} ({v.animalCode || ''})
                  </Text>
                  <Text style={styles.title}>{v.issue}</Text>
                </View>
                <StatusBadge label={v.status} />
              </View>
              <View style={styles.badgeRow}>
                <StatusBadge label={`Severity: ${v.severity}`} />
                <Text style={styles.meta}>Visit: {formatDate(v.visitDate)}</Text>
                {v.followUpDate ? (
                  <Text style={styles.meta}>Follow-up: {formatDate(v.followUpDate)}</Text>
                ) : null}
              </View>
              {v.diagnosis ? <Text style={styles.meta}>Diagnosis: {v.diagnosis}</Text> : null}
              {v.treatmentGiven ? (
                <Text style={styles.meta}>
                  Treatment: {v.treatmentGiven}
                  {v.medicineName ? ` (${v.medicineName}${v.dosage ? ` - ${v.dosage}` : ''})` : ''}
                </Text>
              ) : null}
              {canUpdate ? (
                <OutlineButton
                  label="Edit / Update Outcome"
                  onPress={() => openEdit(v)}
                  style={{ marginTop: 10, paddingVertical: 7 }}
                />
              ) : null}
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
        title={editing ? 'Update Veterinary Visit' : 'Log Veterinary Visit'}
        onClose={() => setModalOpen(false)}
        submitLabel="Save Visit"
        submitting={saveMut.isPending}
        onSubmit={() => {
          if (!animalId || !farmId || !issue.trim()) {
            Alert.alert('Validation', 'Select animal and enter the clinical issue.');
            return;
          }
          saveMut.mutate();
        }}
      >
        <PickerField
          label="Animal"
          required
          value={animalId}
          options={(animalsQuery.data || []).map((a) => ({
            label: `${a.name} (${a.animalCode})`,
            value: a._id,
            subtitle: `${a.breed} • Tag ${a.earTag}`,
          }))}
          onSelect={(idVal) => {
            setAnimalId(idVal);
            const match = (animalsQuery.data || []).find((a) => a._id === idVal);
            if (match) setFarmId(match.farmId);
          }}
        />
        <PickerField
          label="Case Type"
          value={caseType}
          options={CASE_TYPES.map((t) => ({ label: t.replace(/_/g, ' '), value: t }))}
          onSelect={setCaseType}
        />
        <LabeledInput label="Clinical Issue / Symptoms" required value={issue} onChangeText={setIssue} />
        <PickerField
          label="Severity"
          value={severity}
          options={CASE_SEVERITIES.map((s) => ({ label: s, value: s }))}
          onSelect={setSeverity}
        />
        <LabeledInput label="Diagnosis" multiline value={diagnosis} onChangeText={setDiagnosis} />
        <LabeledInput label="Treatment Given" multiline value={treatmentGiven} onChangeText={setTreatmentGiven} />
        {(medicinesQuery.data?.length || 0) > 0 ? (
          <PickerField
            label="Medicine (Optional)"
            value={medicineId}
            options={[
              { label: '-- None --', value: '' },
              ...(medicinesQuery.data || []).map((m) => ({
                label: `${m.name} (${m.stockQuantity} ${m.unit})`,
                value: m._id,
              })),
            ]}
            onSelect={setMedicineId}
          />
        ) : null}
        <LabeledInput label="Dosage" value={dosage} onChangeText={setDosage} placeholder="e.g. 20ml BID x 3 days" />
        <PickerField
          label="Case Status"
          value={status}
          options={VET_STATUSES.map((s) => ({ label: s.replace(/_/g, ' '), value: s }))}
          onSelect={setStatus}
        />
        <LabeledInput label="Follow-up Date (YYYY-MM-DD)" value={followUpDate} onChangeText={setFollowUpDate} />
        <LabeledInput label="Clinical Notes" multiline value={notes} onChangeText={setNotes} />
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
    fontWeight: '800',
    color: colors.text,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  meta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
});

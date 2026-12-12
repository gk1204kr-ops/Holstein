import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Chip, SegmentedButtons, TextInput } from 'react-native-paper';
import { ROLES } from '@holstein/constants';
import { colors } from '@holstein/design-tokens';
import { formatDate, generateIdempotencyKey } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';
import { enqueueMilkCollection, getOfflineQueue, syncOfflineQueue } from '../../src/lib/offlineQueue';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';

export default function FieldOperationsScreen() {
  const user = useMobileAuthStore((s) => s.user);
  const role = user?.roleCode;
  const queryClient = useQueryClient();

  // Milk Collector state
  const [shift, setShift] = useState<'MORNING' | 'EVENING'>('MORNING');
  const [qty, setQty] = useState('');
  const [fat, setFat] = useState('4.2');
  const [snf, setSnf] = useState('8.7');
  const [queuedCount, setQueuedCount] = useState(0);
  const [feedback, setFeedback] = useState('');

  // Vet state
  const [vetIssue, setVetIssue] = useState('');
  const [vetTreatment, setVetTreatment] = useState('');

  // Sales state
  const [visitCustomer, setVisitCustomer] = useState('');
  const [visitOutcome, setVisitOutcome] = useState('');

  const refreshQueueCount = async () => {
    const q = await getOfflineQueue();
    setQueuedCount(q.length);
  };

  useEffect(() => {
    refreshQueueCount();
  }, []);

  const { data: farms = [] } = useQuery({
    queryKey: ['mobile-farms'],
    queryFn: async () => (await mobileApiClient.erp.getFarms()).data,
  });

  const { data: animals = [] } = useQuery({
    queryKey: ['mobile-animals'],
    queryFn: async () => (await mobileApiClient.erp.getAnimals({ limit: 40 })).data,
    enabled: role === ROLES.VETERINARY_OFFICER || role === ROLES.FARM_OWNER || role === ROLES.FARM_MANAGER || role === ROLES.ADMIN || role === ROLES.SUPER_ADMIN,
  });

  const { data: collections = [] } = useQuery({
    queryKey: ['mobile-milk-collections'],
    queryFn: async () => (await mobileApiClient.erp.getMilkCollections({ limit: 15 })).data,
    enabled: role === ROLES.MILK_COLLECTOR,
  });

  const { data: leads = [] } = useQuery({
    queryKey: ['mobile-leads'],
    queryFn: async () => (await mobileApiClient.erp.getLeads({ limit: 20 })).data,
    enabled: role === ROLES.SALES_OFFICER,
  });

  const submitMilk = async () => {
    setFeedback('');
    const payload = {
      farmId: farms[0]?._id,
      sourceType: 'FARM' as const,
      shift,
      quantityLitres: Number(qty),
      fatPercent: Number(fat),
      snfPercent: Number(snf),
    };
    try {
      await mobileApiClient.erp.createMilkCollection({
        ...payload,
        clientRequestId: generateIdempotencyKey('mob_milk'),
      });
      queryClient.invalidateQueries({ queryKey: ['mobile-milk-collections'] });
      setQty('');
      setFeedback('Milk collection saved directly to backend.');
    } catch {
      await enqueueMilkCollection(payload);
      await refreshQueueCount();
      setQty('');
      setFeedback('Backend unreachable: queued locally with unique request ID.');
    }
  };

  const handleSyncQueue = async () => {
    const res = await syncOfflineQueue();
    await refreshQueueCount();
    queryClient.invalidateQueries({ queryKey: ['mobile-milk-collections'] });
    setFeedback(`Synced ${res.synced} entry(ies). Remaining in queue: ${res.remaining}.`);
  };

  const vetMutation = useMutation({
    mutationFn: () =>
      mobileApiClient.erp.createVeterinaryRecord({
        animalId: animals[0]?._id,
        farmId: farms[0]?._id,
        caseType: 'TREATMENT',
        issue: vetIssue,
        treatmentGiven: vetTreatment,
        severity: 'MEDIUM',
        status: 'UNDER_TREATMENT',
      }),
    onSuccess: () => {
      setVetIssue('');
      setVetTreatment('');
      setFeedback('Veterinary treatment record logged.');
    },
  });

  const visitMutation = useMutation({
    mutationFn: () =>
      mobileApiClient.request('/sales-visits', {
        method: 'POST',
        body: JSON.stringify({
          customerName: visitCustomer,
          location: 'Field Territory',
          purpose: 'Feed Follow-up',
          outcome: visitOutcome,
        }),
      }),
    onSuccess: () => {
      setVisitCustomer('');
      setVisitOutcome('');
      setFeedback('Customer visit logged.');
    },
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {feedback ? (
        <Card style={styles.noticeCard}>
          <Card.Content>
            <Text style={styles.noticeText}>{feedback}</Text>
          </Card.Content>
        </Card>
      ) : null}

      {role === ROLES.MILK_COLLECTOR && (
        <View style={styles.section}>
          <Card style={styles.card}>
            <Card.Title title="Milk Collection Entry" subtitle={farms[0]?.name || 'Assigned Farm'} />
            <Card.Content style={{ gap: 10 }}>
              <SegmentedButtons
                value={shift}
                onValueChange={(v) => setShift(v as 'MORNING' | 'EVENING')}
                buttons={[
                  { value: 'MORNING', label: 'Morning Shift' },
                  { value: 'EVENING', label: 'Evening Shift' },
                ]}
              />
              <TextInput label="Quantity (Litres)" value={qty} onChangeText={setQty} keyboardType="numeric" mode="outlined" />
              <View style={styles.row}>
                <TextInput label="FAT %" value={fat} onChangeText={setFat} keyboardType="numeric" mode="outlined" style={{ flex: 1 }} />
                <TextInput label="SNF %" value={snf} onChangeText={setSnf} keyboardType="numeric" mode="outlined" style={{ flex: 1 }} />
              </View>
              <Button mode="contained" buttonColor={colors.primary} disabled={!qty} onPress={submitMilk}>
                Record Milk Collection
              </Button>
              {queuedCount > 0 && (
                <Button mode="outlined" textColor={colors.warning} onPress={handleSyncQueue}>
                  Sync {queuedCount} Queued Entry(ies)
                </Button>
              )}
            </Card.Content>
          </Card>

          <Text style={styles.sectionTitle}>Recent Collections</Text>
          {collections.map((c) => (
            <Card key={c._id} style={styles.card}>
              <Card.Content style={styles.rowBetween}>
                <View>
                  <Text style={styles.itemTitle}>{c.farmName || 'Collection Center'}</Text>
                  <Text style={styles.itemSub}>{c.shift} • {formatDate(c.collectionDate)}</Text>
                </View>
                <Text style={styles.metric}>{c.quantityLitres} L</Text>
              </Card.Content>
            </Card>
          ))}
        </View>
      )}

      {role === ROLES.VETERINARY_OFFICER && (
        <View style={styles.section}>
          <Card style={styles.card}>
            <Card.Title title="Log Veterinary Treatment" subtitle={animals[0] ? `${animals[0].animalCode} (${animals[0].name})` : 'Assigned Herd'} />
            <Card.Content style={{ gap: 10 }}>
              <TextInput label="Health Issue / Diagnosis" value={vetIssue} onChangeText={setVetIssue} mode="outlined" />
              <TextInput label="Treatment & Medicine" value={vetTreatment} onChangeText={setVetTreatment} mode="outlined" />
              <Button mode="contained" buttonColor={colors.primary} disabled={!vetIssue} onPress={() => vetMutation.mutate()}>
                Save Veterinary Log
              </Button>
            </Card.Content>
          </Card>
          <Text style={styles.sectionTitle}>Assigned Animals ({animals.length})</Text>
          {animals.map((a) => (
            <Card key={a._id} style={styles.card}>
              <Card.Content style={styles.rowBetween}>
                <View>
                  <Text style={styles.itemTitle}>{a.animalCode} — {a.name}</Text>
                  <Text style={styles.itemSub}>{a.breed} • Tag: {a.earTag}</Text>
                </View>
                <Chip compact>{a.healthStatus}</Chip>
              </Card.Content>
            </Card>
          ))}
        </View>
      )}

      {role === ROLES.SALES_OFFICER && (
        <View style={styles.section}>
          <Card style={styles.card}>
            <Card.Title title="Log Customer / Dealer Visit" />
            <Card.Content style={{ gap: 10 }}>
              <TextInput label="Customer / Farm Name" value={visitCustomer} onChangeText={setVisitCustomer} mode="outlined" />
              <TextInput label="Visit Outcome / Notes" value={visitOutcome} onChangeText={setVisitOutcome} mode="outlined" />
              <Button mode="contained" buttonColor={colors.primary} disabled={!visitCustomer || !visitOutcome} onPress={() => visitMutation.mutate()}>
                Log Field Visit
              </Button>
            </Card.Content>
          </Card>
          <Text style={styles.sectionTitle}>Assigned Leads ({leads.length})</Text>
          {leads.map((l) => (
            <Card key={l._id} style={styles.card}>
              <Card.Content style={styles.rowBetween}>
                <View>
                  <Text style={styles.itemTitle}>{l.name}</Text>
                  <Text style={styles.itemSub}>{l.phone} • {l.city}</Text>
                </View>
                <Chip compact>{l.stage}</Chip>
              </Card.Content>
            </Card>
          ))}
        </View>
      )}

      {(role === ROLES.FARM_OWNER || role === ROLES.FARM_MANAGER || role === ROLES.ADMIN || role === ROLES.SUPER_ADMIN) && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Assigned Farms ({farms.length})</Text>
          {farms.map((f) => (
            <Card key={f._id} style={styles.card}>
              <Card.Content>
                <Text style={styles.itemTitle}>{f.name} ({f.code})</Text>
                <Text style={styles.itemSub}>{f.village}, {f.district} • Animals: {f.totalAnimals ?? 0}</Text>
              </Card.Content>
            </Card>
          ))}
          <Text style={styles.sectionTitle}>Animal Registry ({animals.length})</Text>
          {animals.map((a) => (
            <Card key={a._id} style={styles.card}>
              <Card.Content style={styles.rowBetween}>
                <View>
                  <Text style={styles.itemTitle}>{a.animalCode} — {a.name}</Text>
                  <Text style={styles.itemSub}>{a.breed} • {a.weightKg} kg</Text>
                </View>
                <Chip compact>{a.healthStatus}</Chip>
              </Card.Content>
            </Card>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 32 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 8 },
  card: { backgroundColor: '#fff', borderRadius: 14 },
  noticeCard: { backgroundColor: '#DCFCE7', borderRadius: 12, marginBottom: 12 },
  noticeText: { color: '#15803D', fontWeight: '600', fontSize: 12 },
  row: { flexDirection: 'row', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  itemSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  metric: { fontSize: 16, fontWeight: '800', color: colors.primary },
});

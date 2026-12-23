import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Chip, SegmentedButtons, TextInput } from 'react-native-paper';
import { ROLES } from '@holstein/constants';
import { colors } from '@holstein/design-tokens';
import { formatDate, generateIdempotencyKey } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';
import { enqueueMilkCollection, getOfflineQueue, syncOfflineQueue } from '../../src/lib/offlineQueue';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';

const SALES_ROLES = new Set<string>([
  ROLES.SALESMAN,
  ROLES.SALES_OFFICER,
  ROLES.SALES_MANAGER,
  ROLES.CRM_MANAGER,
  ROLES.AREA_MANAGER,
  ROLES.TERRITORY_MANAGER,
  ROLES.NATIONAL_SALES_MANAGER,
  ROLES.REGIONAL_MANAGER,
]);

export default function FieldOperationsScreen() {
  const router = useRouter();
  const user = useMobileAuthStore((s) => s.user);
  const role = user?.roleCode || '';
  const queryClient = useQueryClient();

  const isSalesRole = SALES_ROLES.has(role);
  const isHrOnlyRole = role === ROLES.HR_MANAGER || role === ROLES.HR_EXECUTIVE || role === ROLES.EMPLOYEE;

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

  // Sales CRM state
  const [crmSubTab, setCrmSubTab] = useState<'LEADS' | 'TASKS' | 'VISITS'>('LEADS');
  const [visitCustomer, setVisitCustomer] = useState('');
  const [visitLocation, setVisitLocation] = useState('');
  const [visitOutcome, setVisitOutcome] = useState('');
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('');
  const [newLeadCity, setNewLeadCity] = useState('');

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
    enabled: !isSalesRole && !isHrOnlyRole,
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
    queryFn: async () => (await mobileApiClient.crm.getLeads({ limit: 40 })).data,
    enabled: isSalesRole,
  });

  const { data: myTasks = [] } = useQuery({
    queryKey: ['mobile-crm-tasks'],
    queryFn: async () => (await mobileApiClient.crm.getTasks({ scope: 'MY' })).data,
    enabled: isSalesRole,
  });

  const { data: myVisits = [] } = useQuery({
    queryKey: ['mobile-crm-visits'],
    queryFn: async () => (await mobileApiClient.crm.getVisits()).data,
    enabled: isSalesRole,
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

  const createLeadMutation = useMutation({
    mutationFn: () =>
      mobileApiClient.crm.createLead({
        name: newLeadName,
        phone: newLeadPhone,
        city: newLeadCity,
        region: newLeadCity,
        source: 'ANDROID',
      }),
    onSuccess: (res) => {
      setNewLeadName('');
      setNewLeadPhone('');
      setNewLeadCity('');
      setFeedback(`Lead ${res.data.leadNumber || res.data.name} saved!`);
      queryClient.invalidateQueries({ queryKey: ['mobile-leads'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-dash'] });
    },
  });

  const advanceLeadStage = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      mobileApiClient.crm.updateLead(id, { stage }),
    onSuccess: () => {
      setFeedback('Lead stage updated.');
      queryClient.invalidateQueries({ queryKey: ['mobile-leads'] });
    },
  });

  const completeTaskMutation = useMutation({
    mutationFn: (id: string) => mobileApiClient.crm.updateTask(id, { status: 'COMPLETED' }),
    onSuccess: () => {
      setFeedback('Task marked completed.');
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-dash'] });
    },
  });

  const visitMutation = useMutation({
    mutationFn: () =>
      mobileApiClient.crm.createVisit({
        customerName: visitCustomer,
        location: visitLocation || 'Field Territory',
        purpose: 'Feed Follow-up',
        outcome: visitOutcome,
        status: 'COMPLETED',
      }),
    onSuccess: () => {
      setVisitCustomer('');
      setVisitLocation('');
      setVisitOutcome('');
      setFeedback('Field visit synced to CRM.');
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-visits'] });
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

      {isHrOnlyRole && (
        <View style={styles.section}>
          <Card style={styles.card}>
            <Card.Title title="Employee Attendance & Leave" subtitle="Check-in, Check-out, Leave & Holidays" />
            <Card.Content>
              <Button mode="contained" buttonColor={colors.primary} onPress={() => router.push('/hrm')}>
                Open Attendance &amp; Leaves
              </Button>
            </Card.Content>
          </Card>
        </View>
      )}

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

      {isSalesRole && (
        <View style={styles.section}>
          <SegmentedButtons
            value={crmSubTab}
            onValueChange={(v) => setCrmSubTab(v as typeof crmSubTab)}
            buttons={[
              { value: 'LEADS', label: `Leads (${leads.length})` },
              { value: 'TASKS', label: `Tasks (${myTasks.length})` },
              { value: 'VISITS', label: `Visits (${myVisits.length})` },
            ]}
          />

          {crmSubTab === 'LEADS' && (
            <>
              <Card style={styles.card}>
                <Card.Title title="Quick Lead Capture" subtitle="Syncs to Admin CRM & Round-Robin" />
                <Card.Content style={{ gap: 8 }}>
                  <TextInput label="Prospect / Farmer Name" value={newLeadName} onChangeText={setNewLeadName} mode="outlined" />
                  <TextInput label="Mobile Number" value={newLeadPhone} onChangeText={setNewLeadPhone} keyboardType="phone-pad" mode="outlined" />
                  <TextInput label="City / Territory" value={newLeadCity} onChangeText={setNewLeadCity} mode="outlined" />
                  <Button mode="contained" buttonColor={colors.primary} disabled={!newLeadName || !newLeadPhone} onPress={() => createLeadMutation.mutate()}>
                    Save Lead
                  </Button>
                </Card.Content>
              </Card>

              <Text style={styles.sectionTitle}>Assigned Leads ({leads.length})</Text>
              {leads.map((l) => (
                <Card key={l._id} style={styles.card}>
                  <Card.Content style={{ gap: 6 }}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle}>
                          {l.leadNumber ? `${l.leadNumber} • ` : ''}{l.name}
                        </Text>
                        <Text style={styles.itemSub}>
                          {l.phone} • {[l.city, l.region].filter(Boolean).join(', ') || 'Territory'}
                        </Text>
                      </View>
                      <Chip compact>{l.stage}</Chip>
                    </View>
                    {l.stage !== 'WON' && (
                      <View style={styles.row}>
                        <Button
                          mode="outlined"
                          compact
                          onPress={() => advanceLeadStage.mutate({ id: l._id, stage: 'CONTACTED' })}
                        >
                          Mark Contacted
                        </Button>
                        <Button
                          mode="outlined"
                          compact
                          onPress={() => advanceLeadStage.mutate({ id: l._id, stage: 'FOLLOW_UP_REQUIRED' })}
                        >
                          Follow-Up
                        </Button>
                      </View>
                    )}
                  </Card.Content>
                </Card>
              ))}
            </>
          )}

          {crmSubTab === 'TASKS' && (
            <>
              <Text style={styles.sectionTitle}>My Assigned Tasks ({myTasks.length})</Text>
              {myTasks.map((t) => (
                <Card key={t._id} style={styles.card}>
                  <Card.Content style={{ gap: 6 }}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle}>{t.taskNumber} — {t.title}</Text>
                        <Text style={styles.itemSub}>Due: {formatDate(t.dueDate)} • {t.priority}</Text>
                      </View>
                      <Chip compact>{t.status}</Chip>
                    </View>
                    {t.status !== 'COMPLETED' && (
                      <Button mode="contained" compact buttonColor={colors.primary} onPress={() => completeTaskMutation.mutate(t._id)}>
                        Mark Completed
                      </Button>
                    )}
                  </Card.Content>
                </Card>
              ))}
            </>
          )}

          {crmSubTab === 'VISITS' && (
            <>
              <Card style={styles.card}>
                <Card.Title title="Log Customer / Dealer Visit" />
                <Card.Content style={{ gap: 8 }}>
                  <TextInput label="Customer / Farm Name" value={visitCustomer} onChangeText={setVisitCustomer} mode="outlined" />
                  <TextInput label="Location / Village" value={visitLocation} onChangeText={setVisitLocation} mode="outlined" />
                  <TextInput label="Visit Outcome / Notes" value={visitOutcome} onChangeText={setVisitOutcome} mode="outlined" />
                  <Button mode="contained" buttonColor={colors.primary} disabled={!visitCustomer || !visitOutcome} onPress={() => visitMutation.mutate()}>
                    Log Field Visit
                  </Button>
                </Card.Content>
              </Card>
              {myVisits.slice(0, 10).map((v) => (
                <Card key={v._id} style={styles.card}>
                  <Card.Content>
                    <Text style={styles.itemTitle}>{v.customerName} ({v.status})</Text>
                    <Text style={styles.itemSub}>{v.location} • {formatDate(v.visitDate, true)}</Text>
                    <Text style={{ fontSize: 12, marginTop: 4 }}>{v.outcome}</Text>
                  </Card.Content>
                </Card>
              ))}
            </>
          )}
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

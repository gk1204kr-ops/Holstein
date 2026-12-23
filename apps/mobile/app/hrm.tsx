import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Chip, SegmentedButtons, TextInput } from 'react-native-paper';
import { colors } from '@holstein/design-tokens';
import { formatDate } from '@holstein/shared-utils';
import { mobileApiClient } from '../src/lib/api';

export default function MobileHrmScreen() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'ATTENDANCE' | 'LEAVES' | 'HOLIDAYS'>('ATTENDANCE');
  const [leaveType, setLeaveType] = useState('CL');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState('');

  const { data: hrmDash } = useQuery({
    queryKey: ['mobile-hrm-dash'],
    queryFn: async () => (await mobileApiClient.hrm.getDashboard()).data,
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ['mobile-hrm-att'],
    queryFn: async () => (await mobileApiClient.hrm.getAttendance()).data,
  });

  const { data: myLeaves = [] } = useQuery({
    queryKey: ['mobile-hrm-leaves'],
    queryFn: async () => (await mobileApiClient.hrm.getLeaves({ mine: 'true' })).data,
  });

  const { data: holidays = [] } = useQuery({
    queryKey: ['mobile-hrm-holidays'],
    queryFn: async () => (await mobileApiClient.hrm.getHolidays()).data,
  });

  const punchMutation = useMutation({
    mutationFn: (isPunchedIn: boolean) =>
      isPunchedIn
        ? mobileApiClient.hrm.checkOut({ source: 'Mobile App' })
        : mobileApiClient.hrm.checkIn({ source: 'Mobile App' }),
    onSuccess: (res) => {
      setFeedback(res.message);
      queryClient.invalidateQueries({ queryKey: ['mobile-hrm-dash'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-hrm-att'] });
    },
  });

  const applyLeaveMutation = useMutation({
    mutationFn: () =>
      mobileApiClient.hrm.applyLeave({
        leaveTypeCode: leaveType,
        startDate,
        endDate,
        dayMode: 'FULL_DAY',
        reason,
      }),
    onSuccess: () => {
      setReason('');
      setFeedback('Leave request submitted!');
      queryClient.invalidateQueries({ queryKey: ['mobile-hrm-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-hrm-dash'] });
    },
    onError: (e: Error) => setFeedback(e.message),
  });

  const myAtt = hrmDash?.myTodayAttendance;
  const isPunchedIn = Boolean(myAtt?.checkInTime && !myAtt?.checkOutTime);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {feedback ? (
        <Card style={styles.noticeCard}>
          <Card.Content>
            <Text style={styles.noticeText}>{feedback}</Text>
          </Card.Content>
        </Card>
      ) : null}

      <SegmentedButtons
        value={tab}
        onValueChange={(v) => setTab(v as typeof tab)}
        buttons={[
          { value: 'ATTENDANCE', label: 'Attendance' },
          { value: 'LEAVES', label: 'Leaves' },
          { value: 'HOLIDAYS', label: 'Holidays' },
        ]}
      />

      {tab === 'ATTENDANCE' && (
        <View style={styles.section}>
          <Card style={styles.card}>
            <Card.Title
              title={isPunchedIn ? `Checked In at ${myAtt?.inFormatted}` : 'Daily Attendance Punch'}
              subtitle={myAtt?.durationFormatted ? `Duration: ${myAtt.durationFormatted}` : 'India Standard Time'}
            />
            <Card.Content>
              <Button
                mode="contained"
                buttonColor={isPunchedIn ? colors.error : colors.primary}
                loading={punchMutation.isPending}
                onPress={() => punchMutation.mutate(isPunchedIn)}
              >
                {isPunchedIn ? 'Check Out (Mobile App)' : 'Check In (Mobile App)'}
              </Button>
            </Card.Content>
          </Card>

          <Text style={styles.sectionTitle}>Attendance History ({attendance.length})</Text>
          {attendance.slice(0, 20).map((a) => (
            <Card key={a._id} style={styles.card}>
              <Card.Content style={styles.rowBetween}>
                <View>
                  <Text style={styles.itemTitle}>{a.displayDate || a.date}</Text>
                  <Text style={styles.itemSub}>
                    In: {a.inFormatted || '—'} • Out: {a.outFormatted || '—'} ({a.durationFormatted})
                  </Text>
                </View>
                <Chip compact>{a.status}</Chip>
              </Card.Content>
            </Card>
          ))}
        </View>
      )}

      {tab === 'LEAVES' && (
        <View style={styles.section}>
          {hrmDash?.myLeaveSummary && (
            <Card style={styles.card}>
              <Card.Content>
                <Text style={styles.itemTitle}>
                  Available: {hrmDash.myLeaveSummary.available} / {hrmDash.myLeaveSummary.totalLeaves} days
                </Text>
                <Text style={styles.itemSub}>
                  Taken: {hrmDash.myLeaveSummary.taken} • Pending: {hrmDash.myLeaveSummary.pending}
                </Text>
              </Card.Content>
            </Card>
          )}

          <Card style={styles.card}>
            <Card.Title title="Apply for Leave" />
            <Card.Content style={{ gap: 8 }}>
              <SegmentedButtons
                value={leaveType}
                onValueChange={setLeaveType}
                buttons={[
                  { value: 'CL', label: 'Casual' },
                  { value: 'SL', label: 'Sick' },
                  { value: 'EL', label: 'Earned' },
                ]}
              />
              <TextInput label="Start Date (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} mode="outlined" />
              <TextInput label="End Date (YYYY-MM-DD)" value={endDate} onChangeText={setEndDate} mode="outlined" />
              <TextInput label="Reason *" value={reason} onChangeText={setReason} mode="outlined" multiline />
              <Button
                mode="contained"
                buttonColor={colors.secondary}
                disabled={reason.trim().length < 3 || applyLeaveMutation.isPending}
                onPress={() => applyLeaveMutation.mutate()}
              >
                Submit Leave Request
              </Button>
            </Card.Content>
          </Card>

          <Text style={styles.sectionTitle}>My Leave Requests ({myLeaves.length})</Text>
          {myLeaves.map((l) => (
            <Card key={l._id} style={styles.card}>
              <Card.Content style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{l.leaveNumber} • {l.leaveTypeName}</Text>
                  <Text style={styles.itemSub}>
                    {formatDate(l.startDate)} → {formatDate(l.endDate)} ({l.daysCount}d)
                  </Text>
                </View>
                <Chip compact>{l.status}</Chip>
              </Card.Content>
            </Card>
          ))}
        </View>
      )}

      {tab === 'HOLIDAYS' && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Company &amp; Regional Holidays ({holidays.length})</Text>
          {holidays.length === 0 ? (
            <Text style={styles.itemSub}>No upcoming holidays scheduled.</Text>
          ) : (
            holidays.map((h) => (
              <Card key={h._id} style={styles.card}>
                <Card.Content style={styles.rowBetween}>
                  <View>
                    <Text style={styles.itemTitle}>{h.name}</Text>
                    <Text style={styles.itemSub}>{h.holidayType} {h.applicableRegion ? `• ${h.applicableRegion}` : ''}</Text>
                  </View>
                  <Chip compact>{h.date}</Chip>
                </Card.Content>
              </Card>
            ))
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 32, gap: 12 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 4 },
  card: { backgroundColor: '#fff', borderRadius: 14 },
  noticeCard: { backgroundColor: '#DCFCE7', borderRadius: 12 },
  noticeText: { color: '#15803D', fontWeight: '600', fontSize: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  itemTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  itemSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
});

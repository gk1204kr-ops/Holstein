import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, Chip } from 'react-native-paper';
import { colors } from '@holstein/design-tokens';
import { formatDate } from '@holstein/shared-utils';
import { mobileApiBaseUrl, mobileApiClient } from '../../src/lib/api';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';

export default function MobileProfileScreen() {
  const router = useRouter();
  const { user, logout } = useMobileAuthStore();

  const { data: notifications = [] } = useQuery({
    queryKey: ['mobile-notifications', user?._id],
    queryFn: async () => (await mobileApiClient.erp.getNotifications()).data,
    enabled: Boolean(user),
  });

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <Card.Content style={{ gap: 6 }}>
          <Chip style={styles.chip} textStyle={{ color: '#fff', fontSize: 11 }}>
            {user?.roleCode}
          </Chip>
          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.meta}>{user?.email}</Text>
          {user?.phone ? <Text style={styles.meta}>{user.phone}</Text> : null}
          <Text style={styles.apiInfo}>API: {mobileApiBaseUrl}</Text>
        </Card.Content>
      </Card>

      <Text style={styles.sectionTitle}>Notifications ({notifications.length})</Text>
      {notifications.length === 0 ? (
        <Text style={styles.empty}>No recent notifications.</Text>
      ) : (
        notifications.slice(0, 6).map((n) => (
          <Card key={n._id} style={styles.card}>
            <Card.Content>
              <Text style={styles.notifTitle}>{n.title}</Text>
              <Text style={styles.meta}>{n.message}</Text>
              <Text style={styles.date}>{formatDate(n.createdAt, true)}</Text>
            </Card.Content>
          </Card>
        ))
      )}

      {user?.roleCode !== 'CUSTOMER' && user?.roleCode !== 'DEALER' ? (
        <Button
          mode="contained-tonal"
          style={{ marginTop: 12 }}
          onPress={() => router.push('/hrm')}
        >
          Attendance, Leave & Holidays
        </Button>
      ) : null}

      <Button
        mode="outlined"
        textColor={colors.error}
        style={styles.logoutBtn}
        onPress={handleLogout}
      >
        Logout
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, gap: 10 },
  card: { backgroundColor: '#fff', borderRadius: 14 },
  chip: { alignSelf: 'flex-start', backgroundColor: colors.secondary },
  name: { fontSize: 20, fontWeight: '800', color: colors.text },
  meta: { fontSize: 13, color: colors.textSecondary },
  apiInfo: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginTop: 8, color: colors.text },
  notifTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  date: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  empty: { fontSize: 13, color: colors.textMuted },
  logoutBtn: { marginTop: 16, borderColor: colors.error, borderRadius: 12 },
});

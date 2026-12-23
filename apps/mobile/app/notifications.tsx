import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react-native';
import { colors } from '@holstein/design-tokens';
import { formatDate } from '@holstein/shared-utils';
import { mobileApiClient } from '../src/lib/api';
import { toFriendlyError } from '../src/lib/errors';
import {
  AppCard,
  brandTheme,
  EmptyState,
  ErrorBanner,
  FilterChips,
  LoadingState,
  ScreenContainer,
  StatusBadge,
} from '../src/components/AppUI';

export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['mobile-notifications'],
    queryFn: () => mobileApiClient.erp.getNotifications().then((r) => r.data),
  });

  const markReadMut = useMutation({
    mutationFn: (id: string) => mobileApiClient.erp.markNotificationRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-notifications-badge'] });
    },
  });

  const items = useMemo(() => {
    const list = data || [];
    return filter === 'UNREAD' ? list.filter((n) => !n.isRead) : list;
  }, [data, filter]);

  return (
    <ScreenContainer
      title="Notifications"
      subtitle="Order updates, follow-ups & farm alerts"
      onBack={() => router.back()}
      refreshing={isRefetching}
      onRefresh={refetch}
    >
      <FilterChips
        selected={filter}
        onSelect={(v) => setFilter(v as 'ALL' | 'UNREAD')}
        options={[
          { label: `All (${data?.length || 0})`, value: 'ALL' },
          {
            label: `Unread (${(data || []).filter((n) => !n.isRead).length})`,
            value: 'UNREAD',
          },
        ]}
      />

      {isError ? <ErrorBanner message={toFriendlyError(error)} onRetry={refetch} /> : null}
      {isLoading ? (
        <LoadingState message="Loading notifications..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="You're all caught up"
          message="No notifications match the selected view."
          icon={<Bell size={32} color={colors.primary} />}
        />
      ) : (
        items.map((n) => (
          <AppCard
            key={n._id}
            onPress={() => {
              if (!n.isRead) markReadMut.mutate(n._id);
            }}
            style={!n.isRead ? { backgroundColor: brandTheme.greenSoft } : undefined}
          >
            <View style={styles.topRow}>
              <StatusBadge label={n.category} tone="gold" />
              {!n.isRead ? <StatusBadge label="NEW" tone="info" /> : null}
            </View>
            <Text style={styles.title}>{n.title}</Text>
            <Text style={styles.msg}>{n.message}</Text>
            <Text style={styles.time}>{formatDate(n.createdAt, true)}</Text>
          </AppCard>
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  msg: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },
  time: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 6,
  },
});

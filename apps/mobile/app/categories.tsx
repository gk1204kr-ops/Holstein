import React, { useMemo, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { colors, radius } from '@holstein/design-tokens';
import { mobileApiClient } from '../src/lib/api';
import { toFriendlyError } from '../src/lib/errors';
import {
  AppCard,
  brandTheme,
  EmptyState,
  ErrorBanner,
  LoadingState,
  ScreenContainer,
  SearchBar,
} from '../src/components/AppUI';

export default function CategoriesScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['mobile-categories-page'],
    queryFn: () => mobileApiClient.catalog.getCategories().then((r) => r.data),
  });

  const categories = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (data || []).filter((c) => c.isActive);
    if (!q) return list;
    return list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q)),
    );
  }, [data, search]);

  return (
    <ScreenContainer
      title="Product Categories"
      subtitle="Browse cattle nutrition by stage & formula"
      onBack={() => router.back()}
      refreshing={isRefetching}
      onRefresh={refetch}
    >
      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="Search categories..."
      />

      {isError ? <ErrorBanner message={toFriendlyError(error)} onRetry={refetch} /> : null}
      {isLoading ? (
        <LoadingState message="Loading categories..." />
      ) : categories.length === 0 ? (
        <EmptyState
          title="No categories found"
          message="Try clearing your search filter."
        />
      ) : (
        <View style={styles.grid}>
          {categories.map((cat) => (
            <AppCard
              key={cat._id}
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/catalog',
                  params: { categoryId: cat._id, categoryName: cat.name },
                })
              }
              style={styles.card}
            >
              {cat.imageUrl ? (
                <Image source={{ uri: cat.imageUrl }} style={styles.img} />
              ) : (
                <View style={styles.placeholder}>
                  <Text style={styles.initial}>{cat.name[0]}</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{cat.name}</Text>
                {cat.description ? (
                  <Text style={styles.desc} numberOfLines={2}>
                    {cat.description}
                  </Text>
                ) : null}
              </View>
            </AppCard>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  img: {
    width: 60,
    height: 60,
    borderRadius: radius.sm,
  },
  placeholder: {
    width: 60,
    height: 60,
    borderRadius: radius.sm,
    backgroundColor: brandTheme.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  desc: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 3,
    lineHeight: 17,
  },
});

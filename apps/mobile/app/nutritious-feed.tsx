import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { colors, radius } from '@holstein/design-tokens';
import { mobileApiClient } from '../src/lib/api';
import {
  AppCard,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../src/components/AppUI';

const FEED_PROGRAMS = [
  {
    title: 'High-Yield Lactation Ration',
    subtitle: 'Peak Milk Synthesis',
    desc: 'Balanced bypass protein, energy density & chelated minerals for high-producing cows.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-1.png',
  },
  {
    title: 'Chelated Mineral & Rumen Buffer',
    subtitle: 'Metabolic Stability',
    desc: 'Bioavailable trace minerals & yeast cultures supporting rumen pH and fertility.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-2.png',
  },
  {
    title: 'Calf Starter & Heifer Growth',
    subtitle: 'Early Rumen Development',
    desc: 'Highly digestible pelleted starter for strong weaning weights and vigor.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-4.png',
  },
  {
    title: 'Transition & Dry Cow Care',
    subtitle: 'Calving Readiness',
    desc: 'Controlled DCAD & antioxidants to prevent milk fever and metabolic stress.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-6.png',
  },
  {
    title: 'Buffalo & Rich Fat Formula',
    subtitle: 'Higher Fat & SNF',
    desc: 'Energy-fiber balance engineered to boost butterfat and SNF milk percentages.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-7.png',
  },
  {
    title: 'Summer Heat Stress Defense',
    subtitle: 'Electrolyte Support',
    desc: 'Maintains feed intake and milk solids during peak summer heat waves.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-10.png',
  },
];

export default function MobileNutritiousFeedScreen() {
  const router = useRouter();
  const { data } = useQuery({
    queryKey: ['mobile-storefront-public'],
    queryFn: () => mobileApiClient.cms.getPublicSiteData().then((r) => r.data),
  });

  const cmsSection = data?.sections?.NUTRITIOUS_FEED;
  const cmsItems =
    (cmsSection?.items as Array<{
      title?: string;
      subtitle?: string;
      desc?: string;
      description?: string;
      imageUrl?: string;
      isEnabled?: boolean;
    }>) || [];

  const programs =
    cmsItems.filter((i) => i.isEnabled !== false && i.title).length > 0
      ? cmsItems
          .filter((i) => i.isEnabled !== false && i.title)
          .map((it, idx) => ({
            title: it.title || FEED_PROGRAMS[idx % FEED_PROGRAMS.length].title,
            subtitle: it.subtitle || 'Balanced Ration',
            desc: it.desc || it.description || '',
            imageUrl:
              it.imageUrl || FEED_PROGRAMS[idx % FEED_PROGRAMS.length].imageUrl,
          }))
      : FEED_PROGRAMS;

  return (
    <ScreenContainer
      title="Nutritious Feed Programs"
      subtitle="Lifecycle-specific cattle & buffalo rations"
      onBack={() => router.back()}
    >
      <AppCard style={styles.heroCard}>
        <Text style={styles.eyebrow}>BALANCED RATION PROGRAMS</Text>
        <Text style={styles.heroTitle}>
          {cmsSection?.title || 'Nutritious Feed - Healthy Cattle'}
        </Text>
        <Text style={styles.heroDesc}>
          Every Holstein ration is lab-formulated for optimal rumen digestibility, higher butterfat &amp; SNF, and sustained metabolic herd health.
        </Text>
        <PrimaryButton
          label="Shop Cattle Feeds →"
          onPress={() => router.push('/(tabs)/catalog')}
          style={{ marginTop: 12 }}
        />
      </AppCard>

      <SectionHeader title="Ration Programs" />
      {programs.map((item, idx) => (
        <AppCard
          key={`${item.title}-${idx}`}
          onPress={() => router.push('/(tabs)/catalog')}
        >
          <View style={styles.row}>
            <Image source={{ uri: item.imageUrl }} style={styles.img} resizeMode="cover" />
            <View style={{ flex: 1 }}>
              <StatusBadge label={item.subtitle} tone="gold" />
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardDesc}>{item.desc}</Text>
            </View>
          </View>
        </AppCard>
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.differenceBand,
    letterSpacing: 0.8,
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
  },
  heroDesc: {
    fontSize: 13,
    color: '#E5E7EB',
    marginTop: 6,
    lineHeight: 19,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  img: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 2,
    borderColor: colors.border,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    marginTop: 5,
  },
  cardDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
});

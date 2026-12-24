import React from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Play } from 'lucide-react-native';
import { colors, radius } from '@holstein/design-tokens';
import { mobileApiClient } from '../src/lib/api';
import {
  AppCard,
  brandTheme,
  KpiCard,
  OutlineButton,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
} from '../src/components/AppUI';

function extractYoutubeId(url?: string): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

export default function MobileAboutScreen() {
  const router = useRouter();
  const { data, isRefetching, refetch } = useQuery({
    queryKey: ['mobile-storefront-public'],
    queryFn: () => mobileApiClient.cms.getPublicSiteData().then((r) => r.data),
  });

  const sec = data?.sections?.ABOUT_HOLSTEIN;
  const meta = (sec?.metadata || {}) as Record<string, string>;
  const heroBannerUrl = meta.heroBannerUrl || 'https://hihello-iota.vercel.app/ab3.png';
  const missionImageUrl = meta.missionImageUrl || 'https://hihello-iota.vercel.app/m.png';
  const visionImageUrl = meta.visionImageUrl || 'https://hihello-iota.vercel.app/v.png';
  const futureImageUrl = meta.futureImageUrl || 'https://hihello-iota.vercel.app/a.png';
  const aboutBody =
    sec?.body ||
    'Holstein India is a trusted livestock feed and dairy solutions provider under the Mahajan Molasses Company (MMC Group). Focused on genetic excellence, scientifically balanced ruminant nutrition, advanced technology, and farmer welfare across Punjab, Haryana, and all of North India.';
  const testimonials = data?.testimonials || [];

  return (
    <ScreenContainer
      title="About Holstein India"
      subtitle="MMC Group Sister Concern • Est. 2001"
      onBack={() => router.back()}
      refreshing={isRefetching}
      onRefresh={refetch}
    >
      {/* Hero Banner matching website /about */}
      <AppCard style={{ padding: 0, overflow: 'hidden' }}>
        <Image
          source={{ uri: heroBannerUrl }}
          style={styles.heroImg}
          resizeMode="cover"
        />
        <View style={styles.heroBody}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>MMC GROUP SISTER CONCERN • EST. 2001</Text>
          </View>
          <Text style={styles.heroTitle}>About Holstein India</Text>
          <Text style={styles.bodyText}>{aboutBody}</Text>
          <View style={styles.ctaRow}>
            <PrimaryButton
              label="Our Services"
              onPress={() => router.push('/breed')}
              style={{ flex: 1 }}
            />
            <OutlineButton
              label="Shop Feeds"
              onPress={() => router.push('/(tabs)/catalog')}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </AppCard>

      {/* Our Mission */}
      <SectionHeader
        title="Our Mission & Vision"
        subtitle="DRIVING INDIA'S DAIRY TRANSFORMATION"
      />
      <AppCard style={styles.creamCard}>
        <View style={styles.portraitWrap}>
          <Image
            source={{ uri: missionImageUrl }}
            style={styles.portraitImg}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.eyebrow}>COMMITTED TO FARMER WELFARE</Text>
        <Text style={styles.bigHeading}>Our Mission</Text>
        <View style={styles.goldBar} />
        <Text style={styles.greenSub}>
          Empowering Every Dairy Farmer with Science-Backed Nutrition
        </Text>
        <Text style={styles.bodyText}>
          Deliver pure, mycotoxin-safe, lifecycle-specific cattle and buffalo feeds formulated with ethically sourced grains, bypass proteins, and chelated minerals backed by veterinary advisory.
        </Text>
        <View style={styles.pillGrid}>
          <View style={styles.pillBox}>
            <Text style={styles.pillTitle}>100% Pure Rations</Text>
            <Text style={styles.pillSub}>Lab-tested &amp; mycotoxin-safe</Text>
          </View>
          <View style={styles.pillBox}>
            <Text style={styles.pillTitle}>Vet Guidance</Text>
            <Text style={styles.pillSub}>Stage-wise herd nutrition</Text>
          </View>
          <View style={styles.pillBox}>
            <Text style={styles.pillTitle}>Higher Milk Solids</Text>
            <Text style={styles.pillSub}>Sustained fat &amp; SNF yield</Text>
          </View>
        </View>
      </AppCard>

      {/* Our Vision */}
      <AppCard style={styles.creamCard}>
        <View style={styles.portraitWrap}>
          <Image
            source={{ uri: visionImageUrl }}
            style={styles.portraitImg}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.eyebrow}>SHAPING MODERN DAIRY INDIA</Text>
        <Text style={styles.bigHeading}>Our Vision</Text>
        <View style={styles.goldBar} />
        <Text style={styles.greenSub}>
          Building Sustainable, High-Yield Dairy Enterprises
        </Text>
        <Text style={styles.bodyText}>
          Combine world-class Holstein genetics, precision ration balancing, and unified digital dairy operations to elevate farm profitability and herd longevity across India.
        </Text>
        <View style={styles.pillGrid}>
          <View style={styles.pillBox}>
            <Text style={styles.pillTitle}>Proven Genetics</Text>
            <Text style={styles.pillSub}>Pedigree-backed herds</Text>
          </View>
          <View style={styles.pillBox}>
            <Text style={styles.pillTitle}>Connected Ops</Text>
            <Text style={styles.pillSub}>Farm &amp; vet intelligence</Text>
          </View>
          <View style={styles.pillBox}>
            <Text style={styles.pillTitle}>Farmer Prosperity</Text>
            <Text style={styles.pillSub}>Sustainable daily margins</Text>
          </View>
        </View>
      </AppCard>

      {/* Building the Future of Dairy in India */}
      <AppCard style={styles.creamCard}>
        <Image
          source={{ uri: futureImageUrl }}
          style={styles.futureImg}
          resizeMode="contain"
        />
        <Text style={styles.bigHeading}>Building the Future of Dairy in India</Text>
        <Text style={[styles.bodyText, { marginTop: 6 }]}>
          Through integrated feed manufacturing, field veterinary consultation, and connected dairy management tools, Holstein supports commercial farms across North India.
        </Text>
        <View style={styles.statsRow}>
          <KpiCard label="Partner Farms" value="200+" tone="gold" style={{ flex: 1 }} />
          <KpiCard label="Animals Fed" value="50,000+" tone="green" style={{ flex: 1 }} />
          <KpiCard label="Years" value="10+" tone="blue" style={{ flex: 1 }} />
        </View>
      </AppCard>

      {/* Our Values */}
      <SectionHeader title="Our Core Values" />
      {[
        {
          title: 'Innovation',
          desc: 'Research-driven bypass protein, probiotics, and chelated mineral rations.',
        },
        {
          title: 'Sustainability',
          desc: 'Ethically sourced raw materials and higher feed-to-milk conversion efficiency.',
        },
        {
          title: 'Partnership',
          desc: 'Long-term collaboration with partner farms, veterinarians, and authorized dealers.',
        },
      ].map((v) => (
        <AppCard key={v.title}>
          <Text style={styles.valueTitle}>{v.title}</Text>
          <Text style={styles.bodyText}>{v.desc}</Text>
        </AppCard>
      ))}

      {/* Testimonials */}
      {testimonials.length > 0 ? (
        <View>
          <SectionHeader title="Trusted Voices of Dairy Success" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10 }}
          >
            {testimonials.map((t) => {
              const ytId = extractYoutubeId(t.videoUrl);
              return (
                <Pressable
                  key={t._id}
                  onPress={() => t.videoUrl && Linking.openURL(t.videoUrl)}
                  style={styles.videoCard}
                >
                  <View style={styles.thumbWrap}>
                    <Image
                      source={{
                        uri: ytId
                          ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
                          : heroBannerUrl,
                      }}
                      style={styles.thumbImg}
                    />
                    <View style={styles.playOverlay}>
                      <Play size={22} color="#FFFFFF" fill="#FFFFFF" />
                    </View>
                  </View>
                  <View style={{ padding: 10 }}>
                    <Text style={styles.videoTitle} numberOfLines={2}>
                      {t.authorName}
                    </Text>
                    <Text style={styles.pillSub} numberOfLines={1}>
                      {t.authorRole}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      <PrimaryButton
        label="Join Our Journey — Dealership Enquiry →"
        onPress={() => router.push('/enquiry')}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroImg: {
    width: '100%',
    height: 190,
    backgroundColor: '#FAF6ED',
  },
  heroBody: {
    padding: 16,
    gap: 10,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: brandTheme.goldSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.secondary,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  bodyText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  creamCard: {
    backgroundColor: '#FAF6ED',
    gap: 8,
  },
  portraitWrap: {
    width: '100%',
    height: 260,
    borderRadius: radius.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: 6,
  },
  portraitImg: {
    width: '100%',
    height: '100%',
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 0.8,
  },
  bigHeading: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  goldBar: {
    width: 48,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#C99C4D',
    marginBottom: 4,
  },
  greenSub: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  pillGrid: {
    gap: 8,
    marginTop: 6,
  },
  pillBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 10,
  },
  pillTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.secondary,
  },
  pillSub: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  futureImg: {
    width: '100%',
    height: 210,
    borderRadius: radius.md,
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  valueTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.secondary,
    marginBottom: 4,
  },
  videoCard: {
    width: 220,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  thumbWrap: {
    position: 'relative',
    width: '100%',
    height: 124,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  playOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginTop: -20,
    marginLeft: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(220, 38, 38, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
});

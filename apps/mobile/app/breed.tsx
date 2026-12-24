import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Award, Dna, FileSpreadsheet, HeartHandshake, TrendingUp } from 'lucide-react-native';
import { colors, radius } from '@holstein/design-tokens';
import {
  AppCard,
  KpiCard,
  OutlineButton,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
} from '../src/components/AppUI';

const BREED_PILLARS = [
  {
    title: 'Breed Characteristics',
    desc: 'Distinctive black-and-white markings, robust skeletal frame, and superior milk synthesis capacity.',
    icon: Award,
  },
  {
    title: 'Pedigree Records',
    desc: 'Documented lineage tracing generations of high-producing dams and proven genetic transmitting bulls.',
    icon: FileSpreadsheet,
  },
  {
    title: 'Proven Genetics',
    desc: 'Genomic indexes tailored for high solids-not-fat (SNF), butterfat retention, and heat tolerance.',
    icon: Dna,
  },
  {
    title: 'Breeding Strategy',
    desc: 'Precision artificial insemination and sexed semen protocols minimizing calving intervals.',
    icon: HeartHandshake,
  },
  {
    title: 'Animal Performance',
    desc: 'Proven ability to achieve 8,000 to 12,000+ litres per 305-day lactation cycle with optimal feeding.',
    icon: TrendingUp,
  },
];

export default function MobileBreedScreen() {
  const router = useRouter();

  return (
    <ScreenContainer
      title="Holstein Breed & Services"
      subtitle="Superior genetics & dairy performance"
      onBack={() => router.back()}
    >
      <AppCard style={{ padding: 0, overflow: 'hidden', backgroundColor: '#E2B86B' }}>
        <Image
          source={{ uri: 'https://hihello-iota.vercel.app/d.png' }}
          style={styles.banner}
          resizeMode="contain"
        />
        <View style={styles.heroBody}>
          <Text style={styles.heroTitle}>The Holstein Difference</Text>
          <Text style={styles.heroDesc}>
            Superior genetics, better productivity, and scientifically balanced rations built for commercial Indian dairy herds.
          </Text>
        </View>
      </AppCard>

      <View style={styles.statsRow}>
        <KpiCard label="305-Day Yield" value="8k–12k+ L" tone="green" style={{ flex: 1 }} />
        <KpiCard label="Partner Herds" value="50,000+" tone="gold" style={{ flex: 1 }} />
      </View>

      <SectionHeader title="Five Pillars of Breed Excellence" />
      {BREED_PILLARS.map((p) => {
        const Icon = p.icon;
        return (
          <AppCard key={p.title}>
            <View style={styles.row}>
              <View style={styles.iconBox}>
                <Icon size={20} color={colors.secondary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{p.title}</Text>
                <Text style={styles.desc}>{p.desc}</Text>
              </View>
            </View>
          </AppCard>
        );
      })}

      <PrimaryButton
        label="Explore Balanced Ration Feeds →"
        onPress={() => router.push('/nutritious-feed')}
      />
      <OutlineButton
        label="Request Veterinary / Breeding Support"
        onPress={() => router.push('/enquiry')}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  banner: {
    width: '100%',
    height: 220,
    backgroundColor: '#FFFFFF',
  },
  heroBody: {
    padding: 16,
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#2D210E',
  },
  heroDesc: {
    fontSize: 13,
    color: '#3B290F',
    marginTop: 5,
    lineHeight: 19,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FAF6ED',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  desc: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
});

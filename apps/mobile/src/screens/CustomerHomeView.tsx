import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Dimensions,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  Bell,
  ChevronRight,
  Dna,
  FileSpreadsheet,
  HeartHandshake,
  PackageCheck,
  PhoneCall,
  Play,
  Search,
  ShieldCheck,
  Tag,
  TrendingUp,
  Truck,
  X,
} from 'lucide-react-native';
import { colors, radius, spacing } from '@holstein/design-tokens';
import { formatCurrency } from '@holstein/shared-utils';
import type { CmsSectionDTO, PromotionDTO, TestimonialDTO } from '@holstein/shared-types';
import { mobileApiClient } from '../lib/api';
import { toFriendlyError } from '../lib/errors';
import { useMobileAuthStore } from '../store/mobileAuthStore';
import { useMobileUiStore } from '../store/mobileUiStore';
import {
  AppCard,
  brandTheme,
  ErrorBanner,
  LoadingState,
  OutlineButton,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
} from '../components/AppUI';
import { MobileProductCard } from '../components/MobileProductCard';

const SCREEN_WIDTH = Dimensions.get('window').width;
const BANNER_WIDTH = SCREEN_WIDTH - spacing.md * 2;

const FALLBACK_HERO_SLIDES = [
  {
    id: 'hb1',
    imageUrl: 'https://hihello-iota.vercel.app/hb1.png',
    badge: 'MMC GROUP SISTER CONCERN • EST. 2001',
    title: 'Feed The Future — Precision Dairy Nutrition',
    subtitle:
      'Science-backed cattle feeds, bypass protein formulations, and dairy excellence across North India.',
    ctaLabel: 'Explore Holstein India',
    ctaHref: '/about',
  },
  {
    id: 'hb2',
    imageUrl: 'https://hihello-iota.vercel.app/hb2.png',
    badge: 'PEAK LACTATION SERIES',
    title: 'Maximize Milk Yield, Fat & SNF Naturally',
    subtitle: 'Balanced energy, chelated trace minerals, and rumen buffers for commercial farms.',
    ctaLabel: 'Explore Feed Programs',
    ctaHref: '/nutritious-feed',
  },
  {
    id: 'hb3',
    imageUrl: 'https://hihello-iota.vercel.app/hb3.png',
    badge: 'CALF & HEIFER DEVELOPMENT',
    title: 'Stronger Calves. Productive Future Herds.',
    subtitle: 'Early rumen-developing starter rations built for vigor and healthy growth.',
    ctaLabel: 'Explore Breed Standards',
    ctaHref: '/breed',
  },
];

const FALLBACK_TESTIMONIALS: TestimonialDTO[] = [
  {
    _id: 'yt-1',
    authorName: 'Best Cattle Feed Company in Punjab India | Know About Holstein Feeds',
    authorRole: 'Holstein Nutrition Overview',
    rating: 5,
    videoUrl: 'https://youtu.be/ay6Cvy_Xj1k',
    isFeatured: true,
    isActive: true,
  },
  {
    _id: 'yt-2',
    authorName: 'Holstein Feeds का असली अनुभव, सुनिए Dr. Amrit Chaudhary से!',
    authorRole: 'Dr. Amrit Chaudhary • Dairy Veterinary Expert',
    rating: 5,
    videoUrl: 'https://youtu.be/A3cpf_lbleQ',
    isFeatured: true,
    isActive: true,
  },
  {
    _id: 'yt-3',
    authorName: 'Success Story of Dairy Farmer Mr. Simranjeet Singh | Ambala',
    authorRole: 'Mr. Simranjeet Singh • Ambala Dairy Farmer',
    rating: 5,
    videoUrl: 'https://youtu.be/do1-tNMZU3A',
    isFeatured: true,
    isActive: true,
  },
];

const FALLBACK_DIFF_TABS = [
  {
    title: 'Breed Characteristics',
    description:
      'Distinctive black-and-white markings, robust skeletal frame, and superior milk synthesis capacity.',
    icon: Award,
  },
  {
    title: 'Pedigree Records',
    description:
      'Documented lineage tracing generations of high-producing dams and proven genetic transmitting bulls.',
    icon: FileSpreadsheet,
  },
  {
    title: 'Proven Genetics',
    description:
      'Genomic indexes tailored for high solids-not-fat (SNF), butterfat retention, and heat tolerance.',
    icon: Dna,
  },
  {
    title: 'Breeding Strategy',
    description:
      'Precision artificial insemination and sexed semen protocols minimizing calving intervals.',
    icon: HeartHandshake,
  },
  {
    title: 'Animal Performance',
    description:
      'Proven ability to achieve 8,000 to 12,000+ litres per 305-day lactation cycle with optimal feeding.',
    icon: TrendingUp,
  },
];

function extractYoutubeId(url?: string): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

function resolveCmsRoute(href?: string): string {
  if (!href) return '/(tabs)/catalog';
  if (href.startsWith('/about')) return '/about';
  if (href.startsWith('/breed')) return '/breed';
  if (href.startsWith('/nutritious-feed')) return '/nutritious-feed';
  if (href.startsWith('/dealer-enquiry') || href.startsWith('/contact')) return '/enquiry';
  if (href.startsWith('/categories')) return '/categories';
  return '/(tabs)/catalog';
}

export default function CustomerHomeView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);
  const { dismissPopup, isPopupDismissedRecently } = useMobileUiStore();

  const [bannerIndex, setBannerIndex] = useState(0);
  const [diffIdx, setDiffIdx] = useState(0);
  const [activePopup, setActivePopup] = useState<PromotionDTO | null>(null);

  const siteQuery = useQuery({
    queryKey: ['mobile-storefront-public'],
    queryFn: () => mobileApiClient.cms.getPublicSiteData().then((r) => r.data),
  });

  const productsQuery = useQuery({
    queryKey: ['mobile-home-products'],
    queryFn: () => mobileApiClient.catalog.getProducts({ limit: 12 }).then((r) => r.data),
  });

  const promotionsQuery = useQuery({
    queryKey: ['mobile-home-promotions'],
    queryFn: () => mobileApiClient.catalog.getPromotions().then((r) => r.data),
  });

  const popupsQuery = useQuery({
    queryKey: ['mobile-active-popups'],
    queryFn: () => mobileApiClient.catalog.getActivePopups().then((r) => r.data),
  });

  const wishlistQuery = useQuery({
    queryKey: ['mobile-wishlist', user?._id],
    queryFn: () => mobileApiClient.commerce.getWishlist().then((r) => r.data),
    enabled: Boolean(user),
  });

  const notificationsQuery = useQuery({
    queryKey: ['mobile-notifications-badge', user?._id],
    queryFn: () => mobileApiClient.erp.getNotifications().then((r) => r.data),
    enabled: Boolean(user),
  });

  const unreadNotifications =
    notificationsQuery.data?.filter((n) => !n.isRead).length ?? 0;

  const sections: Record<string, CmsSectionDTO> = siteQuery.data?.sections || {};
  const heroSec = sections.HERO_BANNER;
  const aboutSec = sections.ABOUT_HOLSTEIN;
  const diffSec = sections.HOLSTEIN_DIFFERENCE;
  const nutritiousSec = sections.NUTRITIOUS_FEED;
  const statsSec = sections.COMPANY_STATS;
  const gallerySec = sections.PRODUCT_GALLERY;

  const heroSlides = useMemo(() => {
    const cmsHeroBanners = (heroSec?.metadata?.heroBanners as Array<{
      id?: string;
      imageUrl?: string;
      mobileImageUrl?: string;
      badge?: string;
      title?: string;
      subtitle?: string;
      ctaLabel?: string;
      ctaHref?: string;
      isActive?: boolean;
    }>) || [];

    const apiBanners = (siteQuery.data?.banners || [])
      .filter((b) => b.isActive)
      .map((b) => ({
        id: b._id,
        imageUrl: b.mobileImageUrl || b.imageUrl,
        badge: 'HOLSTEIN NUTRITION',
        title: b.title || 'Precision Dairy Nutrition',
        subtitle: b.subtitle || b.description || '',
        ctaLabel: b.ctaText || 'Shop Products →',
        ctaHref: b.ctaLink || '/(tabs)/catalog',
      }));

    const activeCms = cmsHeroBanners
      .filter((s) => s.isActive !== false && (s.mobileImageUrl || s.imageUrl))
      .map((s, i) => ({
        id: s.id || `cms-${i}`,
        imageUrl: s.mobileImageUrl || s.imageUrl || FALLBACK_HERO_SLIDES[0].imageUrl,
        badge: s.badge || 'MMC GROUP • EST. 2001',
        title: s.title || FALLBACK_HERO_SLIDES[0].title,
        subtitle: s.subtitle || '',
        ctaLabel: s.ctaLabel || 'Explore Holstein India',
        ctaHref: s.ctaHref || '/about',
      }));

    if (apiBanners.length > 0) return apiBanners;
    if (activeCms.length > 0) return activeCms;
    return FALLBACK_HERO_SLIDES;
  }, [heroSec, siteQuery.data?.banners]);

  const quickCards = useMemo(() => {
    const raw = (heroSec?.metadata?.quickCards as Array<{
      title?: string;
      desc?: string;
      description?: string;
      href?: string;
      imageUrl?: string;
      isEnabled?: boolean;
    }>) || [];
    const enabled = raw.filter((q) => q.isEnabled !== false && q.title);
    if (enabled.length > 0) return enabled;
    return [
      {
        title: 'Breeding',
        desc: 'Superior genetics & pedigree',
        href: '/breed',
        imageUrl: 'https://hihello-iota.vercel.app/breeding-calf.png',
      },
      {
        title: 'Nutrition',
        desc: 'High-yield balanced feeds',
        href: '/nutritious-feed',
        imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-2.png',
      },
      {
        title: 'Veterinary',
        desc: 'Proactive animal healthcare',
        href: '/contact',
        imageUrl: 'https://hihello-iota.vercel.app/images/solutions/veterinary-care.jpg',
      },
      {
        title: 'Dairy Solutions',
        desc: 'Integrated farm automation',
        href: '/products',
        imageUrl: 'https://hihello-iota.vercel.app/images/pillars/dairy-intelligence.jpg',
      },
    ];
  }, [heroSec]);

  const pillarCards = useMemo(() => {
    const items = (sections.WHY_CHOOSE_HOLSTEIN?.items as Array<{
      title?: string;
      desc?: string;
      description?: string;
      imageUrl?: string;
      href?: string;
      isEnabled?: boolean;
    }>) || [];
    const active = items.filter((i) => i.isEnabled !== false && i.title);
    if (active.length > 0) return active;
    return [
      {
        title: 'Animal Health',
        desc: 'Veterinary & herd health management formulations to avoid metabolic stress.',
        imageUrl: 'https://hihello-iota.vercel.app/images/pillars/animal-health.png',
        href: '/nutritious-feed',
      },
      {
        title: 'Breeding Excellence',
        desc: 'Breeding & pedigree optimization to unlock genetic potential and peak lactation.',
        imageUrl: 'https://hihello-iota.vercel.app/images/pillars/breeding-excellence.jpg',
        href: '/breed',
      },
      {
        title: 'Dairy Intelligence',
        desc: 'Technology-driven dairy operations, ration balancing, and yield analytics.',
        imageUrl: 'https://hihello-iota.vercel.app/images/pillars/dairy-intelligence.jpg',
        href: '/nutritious-feed',
      },
    ];
  }, [sections.WHY_CHOOSE_HOLSTEIN]);

  const feedCards = useMemo(() => {
    const raw = (nutritiousSec?.items as Array<{
      title?: string;
      imageUrl?: string;
      href?: string;
      isEnabled?: boolean;
    }>) || [];
    const active = raw.filter((i) => i.isEnabled !== false && i.imageUrl);
    if (active.length > 0) return active;
    return [
      { title: 'High-Yield Lactation', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-1.png' },
      { title: 'Chelated Mineral', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-2.png' },
      { title: 'Calf Starter Growth', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-4.png' },
      { title: 'Dry Cow Care', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-6.png' },
      { title: 'Buffalo Rich Fat', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-7.png' },
      { title: 'Summer Heat Defense', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-10.png' },
    ];
  }, [nutritiousSec]);

  const diffTabs = useMemo(() => {
    const raw = (diffSec?.items as Array<{
      title?: string;
      description?: string;
      desc?: string;
      isEnabled?: boolean;
    }>) || [];
    const active = raw.filter((t) => t.isEnabled !== false && t.title);
    if (active.length > 0) {
      return active.map((t, i) => ({
        title: t.title || FALLBACK_DIFF_TABS[i % FALLBACK_DIFF_TABS.length].title,
        description: t.description || t.desc || '',
        icon: FALLBACK_DIFF_TABS[i % FALLBACK_DIFF_TABS.length].icon,
      }));
    }
    return FALLBACK_DIFF_TABS;
  }, [diffSec]);

  const testimonials =
    siteQuery.data?.testimonials && siteQuery.data.testimonials.length > 0
      ? siteQuery.data.testimonials
      : FALLBACK_TESTIMONIALS;

  const categories = siteQuery.data?.categories || [];
  const featuredProducts = useMemo(() => {
    const feat = siteQuery.data?.featuredProducts || [];
    if (feat.length > 0) return feat.slice(0, 6);
    return (productsQuery.data || []).slice(0, 6);
  }, [siteQuery.data?.featuredProducts, productsQuery.data]);

  const activeOffers = (promotionsQuery.data || []).filter((p) => p.isActive);
  const galleryImages = gallerySec?.images || [];
  const statItems =
    (statsSec?.items as Array<{ value?: string; label?: string; description?: string }>) || [
      { value: '200+', label: 'PARTNER FARMS', description: 'Commercial dairy farms supported' },
      { value: '50,000+', label: 'REGISTERED ANIMALS', description: 'Fed on Holstein nutrition' },
      { value: '10+', label: 'YEARS EXCELLENCE', description: 'Backed by MMC Group' },
    ];

  useEffect(() => {
    const popups = popupsQuery.data || [];
    const candidate = popups.find(
      (p) => p.isActive && !isPopupDismissedRecently(p._id, 12),
    );
    if (candidate) setActivePopup(candidate);
  }, [popupsQuery.data, isPopupDismissedRecently]);

  const wishlistIds = useMemo(
    () => new Set((wishlistQuery.data || []).map((p) => p._id)),
    [wishlistQuery.data],
  );

  const addToCartMut = useMutation({
    mutationFn: (productId: string) =>
      mobileApiClient.commerce.upsertCartItem(productId, 1),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-cart-badge'] });
      Alert.alert('Added to Cart', 'Product added to your shopping cart.');
    },
    onError: (err) => Alert.alert('Cart Error', toFriendlyError(err)),
  });

  const toggleWishlistMut = useMutation({
    mutationFn: (productId: string) =>
      mobileApiClient.commerce.toggleWishlist(productId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mobile-wishlist'] }),
    onError: (err) => Alert.alert('Wishlist', toFriendlyError(err)),
  });

  const applyCouponMut = useMutation({
    mutationFn: (code: string) => mobileApiClient.commerce.applyCoupon(code),
    onSuccess: (_res, code) => {
      queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
      Alert.alert('Offer Applied', `Coupon ${code} applied to your cart.`);
      setActivePopup(null);
    },
    onError: (err) => Alert.alert('Coupon Notice', toFriendlyError(err)),
  });

  const handleRefresh = () => {
    siteQuery.refetch();
    productsQuery.refetch();
    promotionsQuery.refetch();
    wishlistQuery.refetch();
    notificationsQuery.refetch();
  };

  const safeDiffIdx = diffIdx >= diffTabs.length ? 0 : diffIdx;

  return (
    <ScreenContainer
      refreshing={siteQuery.isRefetching || productsQuery.isRefetching}
      onRefresh={handleRefresh}
    >
      {/* 1. Branded Website-Style Header */}
      <View style={styles.brandBar}>
        <View style={styles.brandLeft}>
          <Image
            source={require('../../assets/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.brandTitle}>Holstein Nutrition</Text>
            <Text style={styles.brandSub} numberOfLines={1}>
              Welcome, {user?.name || 'Customer'}
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/about')}
            style={styles.aboutChip}
          >
            <Text style={styles.aboutChipText}>About</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/notifications')}
            style={styles.bellBtn}
            hitSlop={8}
          >
            <Bell size={19} color={colors.primary} />
            {unreadNotifications > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      {/* Search Shortcut */}
      <Pressable
        onPress={() => router.push('/(tabs)/catalog')}
        style={styles.searchPill}
      >
        <Search size={18} color={colors.textMuted} />
        <Text style={styles.searchPillText}>
          Search cattle feeds, calf starter, minerals, SKU...
        </Text>
      </Pressable>

      {siteQuery.isError && productsQuery.isError ? (
        <ErrorBanner
          message={toFriendlyError(siteQuery.error || productsQuery.error)}
          onRetry={handleRefresh}
        />
      ) : null}

      {siteQuery.isLoading && productsQuery.isLoading ? (
        <LoadingState message="Loading Holstein storefront..." />
      ) : (
        <>
          {/* 2. Dynamic Hero Banner Carousel */}
          <View>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(e.nativeEvent.contentOffset.x / BANNER_WIDTH);
                setBannerIndex(idx);
              }}
            >
              {heroSlides.map((slide) => (
                <View key={slide.id} style={styles.heroSlide}>
                  <Image
                    source={{ uri: slide.imageUrl }}
                    style={styles.heroImg}
                    resizeMode="cover"
                  />
                  <View style={styles.heroContent}>
                    <Text style={styles.heroBadge}>{slide.badge}</Text>
                    <Text style={styles.heroTitle}>{slide.title}</Text>
                    {slide.subtitle ? (
                      <Text style={styles.heroSubtitle} numberOfLines={2}>
                        {slide.subtitle}
                      </Text>
                    ) : null}
                    <View style={styles.heroBtnRow}>
                      <PrimaryButton
                        label={slide.ctaLabel}
                        onPress={() => router.push(resolveCmsRoute(slide.ctaHref) as never)}
                        style={{ flex: 1, paddingVertical: 9 }}
                      />
                      <OutlineButton
                        label="Shop Now"
                        onPress={() => router.push('/(tabs)/catalog')}
                        style={{ paddingVertical: 9, paddingHorizontal: 14 }}
                      />
                    </View>
                  </View>
                </View>
              ))}
            </ScrollView>
            {heroSlides.length > 1 ? (
              <View style={styles.dotsRow}>
                {heroSlides.map((s, idx) => (
                  <View
                    key={s.id}
                    style={[styles.dot, idx === bannerIndex && styles.dotActive]}
                  />
                ))}
              </View>
            ) : null}
          </View>

          {/* 3. 4 Quick-Solution Circular Cards (matching website below hero) */}
          <View style={styles.quickGrid}>
            {quickCards.map((item, idx) => (
              <Pressable
                key={`${item.title}-${idx}`}
                onPress={() => router.push(resolveCmsRoute(item.href) as never)}
                style={styles.quickCard}
              >
                <View style={styles.quickCircle}>
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={styles.quickImg}
                    resizeMode="cover"
                  />
                </View>
                <Text style={styles.quickTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.quickDesc} numberOfLines={2}>
                  {item.desc || item.description}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* 4. WHO WE ARE Section (same banner + layout as Website) */}
          <AppCard style={styles.whoCard}>
            <View style={styles.whoImgWrap}>
              <Image
                source={{
                  uri: aboutSec?.imageUrl || 'https://hihello-iota.vercel.app/ab1.png',
                }}
                style={styles.whoImg}
                resizeMode="contain"
              />
            </View>
            <View style={styles.whoBadge}>
              <Text style={styles.whoBadgeText}>WHO WE ARE</Text>
            </View>
            <Text style={styles.whoHeading}>
              {aboutSec?.title || 'Building the Future of Dairy in India'}
            </Text>
            <Text style={styles.bodyText}>
              Holstein India is a trusted livestock feed and dairy solutions provider under the Mahajan Molasses Company (MMC Group). Focused on genetic excellence, scientifically balanced ruminant nutrition, and farmer welfare across North India.
            </Text>
            <View style={styles.trustMiniRow}>
              <View style={styles.trustMiniCard}>
                <Text style={styles.trustMiniVal}>MMC Group</Text>
                <Text style={styles.trustMiniSub}>Est. 2001</Text>
              </View>
              <View style={styles.trustMiniCard}>
                <Text style={styles.trustMiniVal}>Lab Tested</Text>
                <Text style={styles.trustMiniSub}>Bypass Protein</Text>
              </View>
              <View style={styles.trustMiniCard}>
                <Text style={styles.trustMiniVal}>200+ Farms</Text>
                <Text style={styles.trustMiniSub}>North India</Text>
              </View>
            </View>
            <View style={styles.ctaRow}>
              <PrimaryButton
                label="Explore About Us →"
                onPress={() => router.push('/about')}
                style={{ flex: 1 }}
              />
              <OutlineButton
                label="Browse Feeds"
                onPress={() => router.push('/(tabs)/catalog')}
              />
            </View>
          </AppCard>

          {/* 5. Why Vets & Farmers Choose Holstein */}
          <SectionHeader
            title="Why Vets & Farmers Choose Holstein"
            subtitle="HOLISTIC DAIRY CARE"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 12 }}
          >
            {pillarCards.map((p, idx) => (
              <AppCard
                key={`${p.title}-${idx}`}
                onPress={() => router.push(resolveCmsRoute(p.href) as never)}
                style={styles.pillarCard}
              >
                {p.imageUrl ? (
                  <Image
                    source={{ uri: p.imageUrl }}
                    style={styles.pillarImg}
                    resizeMode="cover"
                  />
                ) : null}
                <View style={{ padding: 12 }}>
                  <Text style={styles.pillarTitle}>{p.title}</Text>
                  <Text style={styles.pillarDesc} numberOfLines={3}>
                    {p.desc || p.description}
                  </Text>
                </View>
              </AppCard>
            ))}
          </ScrollView>

          {/* 6. Nutritious Feed - Healthy Cattle Circular Showcase */}
          <AppCard style={styles.nutritiousSection}>
            <Text style={styles.centeredEyebrow}>BALANCED RATION PROGRAMS</Text>
            <Text style={styles.centeredTitle}>
              {nutritiousSec?.title || 'Nutritious Feed - Healthy Cattle'}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 14, paddingVertical: 12 }}
            >
              {feedCards.map((fc, idx) => (
                <Pressable
                  key={`${fc.title}-${idx}`}
                  onPress={() => router.push('/nutritious-feed')}
                  style={styles.feedCircleItem}
                >
                  <View style={styles.feedCircleBorder}>
                    <Image
                      source={{ uri: fc.imageUrl }}
                      style={styles.feedCircleImg}
                      resizeMode="cover"
                    />
                  </View>
                  <Text style={styles.feedCircleTitle} numberOfLines={2}>
                    {fc.title}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <PrimaryButton
              label="Explore Feed Programs →"
              onPress={() => router.push('/nutritious-feed')}
            />
          </AppCard>

          {/* 7. Active Offers & Shop by Category */}
          {activeOffers.length > 0 ? (
            <View>
              <SectionHeader title="Active Offers & Coupons" subtitle="Tap to apply directly" />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10 }}
              >
                {activeOffers.map((promo) => (
                  <AppCard key={promo._id} style={styles.offerCard}>
                    <View style={styles.offerTop}>
                      <Tag size={15} color={colors.secondary} />
                      <Text style={styles.offerCode}>{promo.code}</Text>
                    </View>
                    <Text style={styles.offerTitle} numberOfLines={1}>
                      {promo.title}
                    </Text>
                    <Text style={styles.offerDesc}>
                      {promo.discountType === 'PERCENT'
                        ? `${promo.discountValue}% OFF`
                        : `${formatCurrency(promo.discountValue)} OFF`}{' '}
                      • Min {formatCurrency(promo.minOrderAmount)}
                    </Text>
                    <Pressable
                      onPress={() => applyCouponMut.mutate(promo.code)}
                      style={styles.applyOfferBtn}
                    >
                      <Text style={styles.applyOfferText}>Apply Coupon</Text>
                    </Pressable>
                  </AppCard>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {categories.length > 0 ? (
            <View>
              <SectionHeader
                title="Shop by Category"
                actionLabel="View All"
                onAction={() => router.push('/categories')}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10 }}
              >
                {categories.map((cat) => (
                  <Pressable
                    key={cat._id}
                    onPress={() =>
                      router.push({
                        pathname: '/(tabs)/catalog',
                        params: { categoryId: cat._id, categoryName: cat.name },
                      })
                    }
                    style={styles.catCard}
                  >
                    {cat.imageUrl ? (
                      <Image source={{ uri: cat.imageUrl }} style={styles.catImg} />
                    ) : (
                      <View style={styles.catPlaceholder}>
                        <Text style={styles.catInitial}>{cat.name[0]}</Text>
                      </View>
                    )}
                    <Text style={styles.catName} numberOfLines={2}>
                      {cat.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* 8. Featured Products (Website-Style Cards) */}
          <SectionHeader
            title="Featured Products & Feeds"
            actionLabel="View Full Catalogue →"
            onAction={() => router.push('/(tabs)/catalog')}
          />
          <View style={styles.productGrid}>
            {featuredProducts.map((product) => (
              <MobileProductCard
                key={product._id}
                product={product}
                roleCode={user?.roleCode}
                isWishlisted={wishlistIds.has(product._id)}
                adding={addToCartMut.isPending}
                onPress={() => router.push(`/product/${product._id}`)}
                onAddToCart={() => addToCartMut.mutate(product._id)}
                onToggleWishlist={() => toggleWishlistMut.mutate(product._id)}
                style={styles.productHalf}
              />
            ))}
          </View>

          {/* 9. The Holstein Difference (Golden-Bronze Band matching Website) */}
          <View style={styles.diffSection}>
            <Text style={styles.diffHeading}>
              {diffSec?.title || 'The Holstein Difference'}
            </Text>
            <Text style={styles.diffSub}>
              Superior genetics. Better productivity. A healthier tomorrow.
            </Text>

            <View style={styles.diffBannerCard}>
              <Image
                source={{
                  uri: diffSec?.imageUrl || 'https://hihello-iota.vercel.app/d.png',
                }}
                style={styles.diffImg}
                resizeMode="contain"
              />
              <View style={styles.diffBannerFoot}>
                <Text style={styles.diffFootText}>
                  HOLSTEIN STANDARD • {safeDiffIdx + 1} OF {diffTabs.length}
                </Text>
                <Pressable onPress={() => router.push('/breed')}>
                  <Text style={styles.diffFootLink}>Explore Breed →</Text>
                </Pressable>
              </View>
            </View>

            <View style={{ gap: 8, marginTop: 10 }}>
              {diffTabs.map((tab, idx) => {
                const Icon = tab.icon;
                const open = idx === safeDiffIdx;
                return (
                  <Pressable
                    key={`${tab.title}-${idx}`}
                    onPress={() => setDiffIdx(idx)}
                    style={[styles.diffTabBtn, open && styles.diffTabBtnOpen]}
                  >
                    <View style={styles.diffTabTop}>
                      <View style={styles.diffTabLeft}>
                        <View
                          style={[
                            styles.diffIconBox,
                            open && { backgroundColor: colors.secondary },
                          ]}
                        >
                          <Icon
                            size={15}
                            color={open ? '#FFFFFF' : colors.secondary}
                          />
                        </View>
                        <Text style={styles.diffTabTitle}>{tab.title}</Text>
                      </View>
                      <ChevronRight
                        size={16}
                        color="#7A561E"
                        style={open ? { transform: [{ rotate: '90deg' }] } : undefined}
                      />
                    </View>
                    {open && tab.description ? (
                      <Text style={styles.diffTabDesc}>{tab.description}</Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 10. Farmer & Veterinary Video Testimonials */}
          <SectionHeader
            title="Farmer & Veterinary Video Testimonials"
            subtitle="TRUSTED BY DAIRY FARMERS"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 12 }}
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
                          : 'https://hihello-iota.vercel.app/ab3.png',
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
                    <Text style={styles.videoRole} numberOfLines={1}>
                      {t.authorRole}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* 11. Product Gallery Showcase */}
          {galleryImages.length > 0 ? (
            <View>
              <SectionHeader title="Holstein Product Gallery" />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10 }}
              >
                {galleryImages.map((src, i) => (
                  <Image
                    key={`${src}-${i}`}
                    source={{ uri: src }}
                    style={styles.galleryImg}
                    resizeMode="cover"
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* 12. Partner Ecosystem & Company Stats */}
          <SectionHeader
            title="Our Impact Across Dairy Farms"
            subtitle="PROVEN FIELD RESULTS"
          />
          <View style={styles.statsGrid}>
            {statItems.slice(0, 3).map((st, idx) => (
              <AppCard key={idx} style={styles.statCard}>
                <Text style={styles.statVal}>{st.value}</Text>
                <Text style={styles.statLabel}>{st.label}</Text>
              </AppCard>
            ))}
          </View>

          {/* 13. Dealership Enquiry CTA */}
          <AppCard style={styles.dealerCtaCard}>
            <Text style={styles.dealerEyebrow}>DISTRIBUTORSHIP &amp; DEALERSHIP</Text>
            <Text style={styles.dealerHeading}>
              Partner With Holstein India Across Your District
            </Text>
            <Text style={styles.dealerDesc}>
              Apply for an authorized feed dealership or request veterinary support directly via the Holstein app.
            </Text>
            <Pressable
              onPress={() => router.push('/enquiry')}
              style={styles.dealerBtn}
            >
              <Text style={styles.dealerBtnText}>Apply for Dealership / Support</Text>
              <ArrowRight size={15} color="#2D210E" />
            </Pressable>
          </AppCard>

          {/* 14. Trust Benefits Strip */}
          <View style={styles.benefitsGrid}>
            {[
              { icon: Truck, title: 'Direct Farm Delivery', desc: 'Logistics across North India' },
              { icon: ShieldCheck, title: '100% Quality Assured', desc: 'Lab tested & ISI certified' },
              { icon: PackageCheck, title: 'Fresh Mill Packaging', desc: 'Moisture-proof bags' },
              { icon: PhoneCall, title: 'Farmer Support', desc: 'Toll-Free 1800-296-5555' },
            ].map((b) => {
              const Icon = b.icon;
              return (
                <AppCard key={b.title} style={styles.benefitCard}>
                  <Icon size={20} color={colors.primary} />
                  <Text style={styles.benefitTitle}>{b.title}</Text>
                  <Text style={styles.benefitDesc}>{b.desc}</Text>
                </AppCard>
              );
            })}
          </View>
        </>
      )}

      {/* Promotional Popup Modal — Compact & Scrollable */}
      <Modal
        visible={Boolean(activePopup)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (activePopup) dismissPopup(activePopup._id);
          setActivePopup(null);
        }}
      >
        <View style={styles.popupBackdrop}>
          <View style={styles.popupCard}>
            <Pressable
              onPress={() => {
                if (activePopup) dismissPopup(activePopup._id);
                setActivePopup(null);
              }}
              style={styles.popupClose}
              hitSlop={10}
            >
              <X size={18} color={colors.text} />
            </Pressable>
            <ScrollView bounces={false}>
              {activePopup?.popupImageUrl ? (
                <Image
                  source={{ uri: activePopup.popupImageUrl }}
                  style={styles.popupImg}
                  resizeMode="cover"
                />
              ) : null}
              <View style={styles.popupBody}>
                <Text style={styles.popupTag}>LIMITED OFFER</Text>
                <Text style={styles.popupTitle}>
                  {activePopup?.popupTitle || activePopup?.title}
                </Text>
                {activePopup?.popupSubtitle ? (
                  <Text style={styles.popupSub}>{activePopup.popupSubtitle}</Text>
                ) : null}
                <Text style={styles.popupDesc}>
                  {activePopup?.popupDescription || activePopup?.description}
                </Text>
                <View style={styles.couponBox}>
                  <Text style={styles.couponBoxLabel}>COUPON CODE</Text>
                  <Text style={styles.couponBoxCode}>{activePopup?.code}</Text>
                </View>
                <PrimaryButton
                  label={activePopup?.popupCtaText || 'Apply Offer & Shop'}
                  onPress={() => {
                    if (activePopup) {
                      dismissPopup(activePopup._id);
                      applyCouponMut.mutate(activePopup.code);
                    }
                  }}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  brandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: 10,
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  brandSub: {
    fontSize: 12,
    color: colors.textMuted,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aboutChip: {
    backgroundColor: brandTheme.goldSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  aboutChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.secondary,
  },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    height: 44,
  },
  searchPillText: {
    fontSize: 13,
    color: colors.textMuted,
  },
  heroSlide: {
    width: BANNER_WIDTH,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroImg: {
    width: '100%',
    height: 170,
    backgroundColor: brandTheme.forest,
  },
  heroContent: {
    padding: 14,
    backgroundColor: '#FAF6ED',
    gap: 6,
  },
  heroBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  heroSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  heroBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 18,
    backgroundColor: colors.primary,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  quickCard: {
    width: '48.4%',
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    alignItems: 'center',
  },
  quickCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: brandTheme.goldSoft,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  quickImg: {
    width: '100%',
    height: '100%',
    borderRadius: 32,
  },
  quickTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
  },
  quickDesc: {
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 2,
  },
  whoCard: {
    gap: 10,
  },
  whoImgWrap: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  whoImg: {
    width: '100%',
    height: '100%',
  },
  whoBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FAF6ED',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  whoBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.9,
  },
  whoHeading: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  bodyText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  trustMiniRow: {
    flexDirection: 'row',
    gap: 8,
  },
  trustMiniCard: {
    flex: 1,
    backgroundColor: '#FAF6ED',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 8,
  },
  trustMiniVal: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  trustMiniSub: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  pillarCard: {
    width: 225,
    padding: 0,
    overflow: 'hidden',
    backgroundColor: '#FAF6ED',
  },
  pillarImg: {
    width: '100%',
    height: 135,
  },
  pillarTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  pillarDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 17,
  },
  nutritiousSection: {
    backgroundColor: '#FAF6ED',
    alignItems: 'center',
  },
  centeredEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 0.9,
    textAlign: 'center',
  },
  centeredTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    marginTop: 3,
  },
  feedCircleItem: {
    width: 118,
    alignItems: 'center',
    gap: 6,
  },
  feedCircleBorder: {
    width: 106,
    height: 106,
    borderRadius: 53,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    elevation: 2,
  },
  feedCircleImg: {
    width: '100%',
    height: '100%',
  },
  feedCircleTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  offerCard: {
    width: 205,
    backgroundColor: brandTheme.goldSoft,
    padding: 12,
  },
  offerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  offerCode: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.secondary,
  },
  offerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  offerDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: 8,
  },
  applyOfferBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 7,
    alignItems: 'center',
  },
  applyOfferText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  catCard: {
    width: 92,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 8,
    alignItems: 'center',
    gap: 6,
  },
  catImg: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  catPlaceholder: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: brandTheme.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catInitial: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.primary,
  },
  catName: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  productHalf: {
    width: '48.4%',
  },
  diffSection: {
    backgroundColor: '#E2B86B',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#C99C4D',
    padding: 16,
  },
  diffHeading: {
    fontSize: 21,
    fontWeight: '800',
    color: '#2D210E',
  },
  diffSub: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B290F',
    marginTop: 3,
    marginBottom: 12,
  },
  diffBannerCard: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#C99C4D',
    backgroundColor: '#FAF6ED',
    overflow: 'hidden',
  },
  diffImg: {
    width: '100%',
    height: 195,
    backgroundColor: '#FFFFFF',
  },
  diffBannerFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#E8D7B8',
  },
  diffFootText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#8D682B',
  },
  diffFootLink: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2D210E',
  },
  diffTabBtn: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(201,156,77,0.8)',
    backgroundColor: 'rgba(255,255,255,0.68)',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  diffTabBtnOpen: {
    borderColor: '#7A561E',
    backgroundColor: '#FAF6ED',
  },
  diffTabTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  diffTabLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  diffIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#FAF6ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  diffTabTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2D210E',
  },
  diffTabDesc: {
    fontSize: 12,
    color: '#3B290F',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E8D7B8',
    lineHeight: 17,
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
  videoRole: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  galleryImg: {
    width: 160,
    height: 120,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    padding: 10,
  },
  statVal: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.secondary,
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 3,
  },
  dealerCtaCard: {
    backgroundColor: brandTheme.forest,
    borderColor: brandTheme.forest,
  },
  dealerEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.differenceBand,
    letterSpacing: 0.9,
  },
  dealerHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
  },
  dealerDesc: {
    fontSize: 12,
    color: '#D1D5DB',
    marginTop: 5,
    lineHeight: 18,
  },
  dealerBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.differenceBand,
    borderRadius: radius.sm,
    paddingVertical: 10,
  },
  dealerBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2D210E',
  },
  benefitsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  benefitCard: {
    width: '48.4%',
    padding: 12,
    gap: 4,
  },
  benefitTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text,
    marginTop: 4,
  },
  benefitDesc: {
    fontSize: 11,
    color: colors.textMuted,
  },
  popupBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 41, 26, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  popupCard: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '86%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  popupClose: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  popupImg: {
    width: '100%',
    height: 155,
  },
  popupBody: {
    padding: 16,
  },
  popupTag: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 0.8,
  },
  popupTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginTop: 3,
  },
  popupSub: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
    marginTop: 3,
  },
  popupDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 6,
    lineHeight: 18,
  },
  couponBox: {
    backgroundColor: brandTheme.goldSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 10,
    alignItems: 'center',
    marginVertical: 12,
  },
  couponBoxLabel: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '700',
  },
  couponBoxCode: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
    marginTop: 2,
  },
});

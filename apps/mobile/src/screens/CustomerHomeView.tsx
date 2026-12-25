import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  ShoppingBag,
  Sparkles,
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
  AnimatedEntrance,
  AppCard,
  brandTheme,
  ErrorBanner,
  LoadingState,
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
    badge: 'MMC GROUP • EST. 2001',
    title: 'Feed The Future — Precision Dairy Nutrition',
    subtitle: 'Science-backed cattle feeds & bypass protein formulations.',
    ctaLabel: 'Explore Products',
    ctaHref: '/products',
  },
  {
    id: 'hb2',
    imageUrl: 'https://hihello-iota.vercel.app/hb2.png',
    badge: 'PEAK LACTATION SERIES',
    title: 'Maximize Milk Yield, Fat & SNF Naturally',
    subtitle: 'Chelated trace minerals & rumen buffers for commercial farms.',
    ctaLabel: 'Feed Programs',
    ctaHref: '/nutritious-feed',
  },
  {
    id: 'hb3',
    imageUrl: 'https://hihello-iota.vercel.app/hb3.png',
    badge: 'CALF & HEIFER GROWTH',
    title: 'Stronger Calves. Productive Herds.',
    subtitle: 'Early rumen-developing starter rations built for healthy growth.',
    ctaLabel: 'Breed Standards',
    ctaHref: '/breed',
  },
];

const FALLBACK_TESTIMONIALS: TestimonialDTO[] = [
  {
    _id: 'yt-1',
    authorName: 'Best Cattle Feed Company in Punjab | Holstein Feeds',
    authorRole: 'Holstein Nutrition Overview',
    rating: 5,
    videoUrl: 'https://youtu.be/ay6Cvy_Xj1k',
    isFeatured: true,
    isActive: true,
  },
  {
    _id: 'yt-2',
    authorName: 'Holstein Feeds का असली अनुभव, Dr. Amrit Chaudhary',
    authorRole: 'Dairy Veterinary Expert',
    rating: 5,
    videoUrl: 'https://youtu.be/A3cpf_lbleQ',
    isFeatured: true,
    isActive: true,
  },
  {
    _id: 'yt-3',
    authorName: 'Success Story of Mr. Simranjeet Singh | Ambala',
    authorRole: 'Ambala Dairy Farmer',
    rating: 5,
    videoUrl: 'https://youtu.be/do1-tNMZU3A',
    isFeatured: true,
    isActive: true,
  },
];

const FALLBACK_DIFF_TABS = [
  {
    shortTitle: 'Breed',
    title: 'Breed Characteristics',
    description:
      'Distinctive black-and-white markings, robust skeletal frame, and superior milk synthesis capacity.',
    icon: Award,
  },
  {
    shortTitle: 'Pedigree',
    title: 'Pedigree Records',
    description:
      'Documented lineage tracing generations of high-producing dams and proven transmitting bulls.',
    icon: FileSpreadsheet,
  },
  {
    shortTitle: 'Genetics',
    title: 'Proven Genetics',
    description:
      'Genomic indexes tailored for high solids-not-fat (SNF), butterfat retention, and heat tolerance.',
    icon: Dna,
  },
  {
    shortTitle: 'Strategy',
    title: 'Breeding Strategy',
    description:
      'Precision artificial insemination and sexed semen protocols minimizing calving intervals.',
    icon: HeartHandshake,
  },
  {
    shortTitle: 'Yield',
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

  const heroScrollRef = useRef<ScrollView | null>(null);
  const userScrollingHero = useRef(false);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [diffIdx, setDiffIdx] = useState(0);
  const [activePopup, setActivePopup] = useState<PromotionDTO | null>(null);

  const siteQuery = useQuery({
    queryKey: ['mobile-storefront-public'],
    queryFn: () => mobileApiClient.cms.getPublicSiteData().then((r) => r.data),
  });

  const productsQuery = useQuery({
    queryKey: ['mobile-home-products'],
    queryFn: () => mobileApiClient.catalog.getProducts({ limit: 16 }).then((r) => r.data),
  });

  const promotionsQuery = useQuery({
    queryKey: ['mobile-home-promotions'],
    queryFn: () => mobileApiClient.catalog.getPromotions().then((r) => r.data),
  });

  const popupsQuery = useQuery({
    queryKey: ['mobile-active-popups'],
    queryFn: () => mobileApiClient.catalog.getActivePopups().then((r) => r.data),
  });

  const cartQuery = useQuery({
    queryKey: ['mobile-cart-badge', user?._id],
    queryFn: () => mobileApiClient.commerce.getCart().then((r) => r.data),
    enabled: Boolean(user),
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

  const cartCount =
    cartQuery.data?.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
  const cartTotal = cartQuery.data?.grandTotal ?? 0;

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
      ctaText?: string;
      ctaHref?: string;
      ctaLink?: string;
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
        ctaLabel: b.ctaText || 'Shop Products',
        ctaHref: b.ctaLink || '/products',
      }));

    const activeCms = cmsHeroBanners
      .filter((s) => s.isActive !== false && (s.mobileImageUrl || s.imageUrl))
      .map((s, i) => ({
        id: s.id || `cms-${i}`,
        imageUrl: s.mobileImageUrl || s.imageUrl || FALLBACK_HERO_SLIDES[0].imageUrl,
        badge: s.badge || 'MMC GROUP • EST. 2001',
        title: s.title || FALLBACK_HERO_SLIDES[0].title,
        subtitle: s.subtitle || '',
        ctaLabel: s.ctaText || s.ctaLabel || 'Explore Now',
        ctaHref: s.ctaLink || s.ctaHref || '/products',
      }));

    if (activeCms.length > 0) return activeCms;
    if (apiBanners.length > 0) return apiBanners;
    return FALLBACK_HERO_SLIDES;
  }, [heroSec, siteQuery.data?.banners]);

  // Smooth auto-sliding hero carousel
  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = setInterval(() => {
      if (userScrollingHero.current) return;
      setBannerIndex((prev) => {
        const next = (prev + 1) % heroSlides.length;
        heroScrollRef.current?.scrollTo({ x: next * BANNER_WIDTH, animated: true });
        return next;
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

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
        desc: 'Pedigree & genetics',
        href: '/breed',
        imageUrl: 'https://hihello-iota.vercel.app/breeding-calf.png',
      },
      {
        title: 'Nutrition',
        desc: 'Balanced feeds',
        href: '/nutritious-feed',
        imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-2.png',
      },
      {
        title: 'Veterinary',
        desc: 'Herd healthcare',
        href: '/contact',
        imageUrl: 'https://hihello-iota.vercel.app/images/solutions/veterinary-care.jpg',
      },
      {
        title: 'Dairy Tech',
        desc: 'All cattle products',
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
        desc: 'Herd nutrition formulated to eliminate metabolic stress.',
        imageUrl: 'https://hihello-iota.vercel.app/images/pillars/animal-health.png',
        href: '/nutritious-feed',
      },
      {
        title: 'Breeding Excellence',
        desc: 'Pedigree optimization for peak dairy performance.',
        imageUrl: 'https://hihello-iota.vercel.app/images/pillars/breeding-excellence.jpg',
        href: '/breed',
      },
      {
        title: 'Dairy Intelligence',
        desc: 'Ration balancing & farm productivity analytics.',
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
        shortTitle: (t.title || '').split(' ')[0] || 'Highlight',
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
  const allProducts = productsQuery.data || [];
  const featuredProducts = useMemo(() => {
    const feat = siteQuery.data?.featuredProducts || [];
    if (feat.length > 0) return feat;
    return allProducts.slice(0, 8);
  }, [siteQuery.data?.featuredProducts, allProducts]);

  const activeOffers = (promotionsQuery.data || []).filter((p) => p.isActive);
  const galleryImages = gallerySec?.images || [];
  const statItems =
    (statsSec?.items as Array<{ value?: string; label?: string; title?: string; subtitle?: string }>) || [
      { value: '200+', label: 'PARTNER FARMS' },
      { value: '50,000+', label: 'REGISTERED ANIMALS' },
      { value: '25+', label: 'YEARS TRUST' },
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
    cartQuery.refetch();
    wishlistQuery.refetch();
    notificationsQuery.refetch();
  };

  const safeDiffIdx = diffIdx >= diffTabs.length ? 0 : diffIdx;
  const activeDiffTab = diffTabs[safeDiffIdx];

  return (
    <View style={{ flex: 1 }}>
      <ScreenContainer
        refreshing={siteQuery.isRefetching || productsQuery.isRefetching}
        onRefresh={handleRefresh}
        contentStyle={cartCount > 0 ? { paddingBottom: 88 } : undefined}
      >
        {/* 1. Brand Header + Floating Search Bar */}
        <AnimatedEntrance>
          <View style={styles.brandBar}>
            <View style={styles.brandLeft}>
              <Image
                source={require('../../assets/logo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.brandTitle}>Holstein Store</Text>
                <Text style={styles.brandSub} numberOfLines={1}>
                  Hi {user?.name?.split(' ')[0] || 'Farmer'} • Direct Farm Delivery
                </Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              <Pressable onPress={() => router.push('/about')} style={styles.aboutChip}>
                <Text style={styles.aboutChipText}>Our Story</Text>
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

          <Pressable
            onPress={() => router.push('/(tabs)/catalog')}
            style={styles.searchPill}
          >
            <Search size={18} color={colors.primary} />
            <Text style={styles.searchPillText} numberOfLines={1}>
              Search cattle feed, calf starter, mineral mix...
            </Text>
            <View style={styles.searchTag}>
              <Text style={styles.searchTagText}>SHOP</Text>
            </View>
          </Pressable>
        </AnimatedEntrance>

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
            {/* 2. Flipkart-Style Horizontal Category Story Rail */}
            <AnimatedEntrance delay={40}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.storyRail}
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
                    style={styles.storyItem}
                  >
                    <View style={styles.storyRing}>
                      {cat.imageUrl ? (
                        <Image source={{ uri: cat.imageUrl }} style={styles.storyImg} />
                      ) : (
                        <Text style={styles.storyInitial}>{cat.name[0]}</Text>
                      )}
                    </View>
                    <Text style={styles.storyLabel} numberOfLines={1}>
                      {cat.name}
                    </Text>
                  </Pressable>
                ))}
                {quickCards.map((item, idx) => (
                  <Pressable
                    key={`q-${item.title}-${idx}`}
                    onPress={() => router.push(resolveCmsRoute(item.href) as never)}
                    style={styles.storyItem}
                  >
                    <View style={[styles.storyRing, { borderColor: colors.secondary }]}>
                      <Image source={{ uri: item.imageUrl }} style={styles.storyImg} />
                    </View>
                    <Text style={styles.storyLabel} numberOfLines={1}>
                      {item.title}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </AnimatedEntrance>

            {/* 3. Auto-Sliding Floating Hero Banner Carousel */}
            <AnimatedEntrance delay={80}>
              <View style={styles.heroWrap}>
                <ScrollView
                  ref={heroScrollRef}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  onScrollBeginDrag={() => {
                    userScrollingHero.current = true;
                  }}
                  onMomentumScrollEnd={(e) => {
                    userScrollingHero.current = false;
                    const idx = Math.round(e.nativeEvent.contentOffset.x / BANNER_WIDTH);
                    setBannerIndex(idx);
                  }}
                >
                  {heroSlides.map((slide) => (
                    <Pressable
                      key={slide.id}
                      onPress={() => router.push(resolveCmsRoute(slide.ctaHref) as never)}
                      style={styles.heroSlide}
                    >
                      <Image
                        source={{ uri: slide.imageUrl }}
                        style={styles.heroImg}
                        resizeMode="cover"
                      />
                      <View style={styles.heroOverlay}>
                        <View style={styles.heroTagPill}>
                          <Sparkles size={10} color="#FDE68A" />
                          <Text style={styles.heroBadge}>{slide.badge}</Text>
                        </View>
                        <Text style={styles.heroTitle} numberOfLines={2}>
                          {slide.title}
                        </Text>
                        <View style={styles.heroBottomBar}>
                          <Text style={styles.heroSubCompact} numberOfLines={1}>
                            {slide.subtitle || 'Science-backed nutrition'}
                          </Text>
                          <View style={styles.heroCtaPill}>
                            <Text style={styles.heroCtaText}>{slide.ctaLabel}</Text>
                            <ArrowRight size={12} color="#111827" />
                          </View>
                        </View>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
                {heroSlides.length > 1 ? (
                  <View style={styles.dotsRow}>
                    {heroSlides.map((s, idx) => (
                      <Pressable
                        key={s.id}
                        onPress={() => {
                          setBannerIndex(idx);
                          heroScrollRef.current?.scrollTo({
                            x: idx * BANNER_WIDTH,
                            animated: true,
                          });
                        }}
                      >
                        <View
                          style={[styles.dot, idx === bannerIndex && styles.dotActive]}
                        />
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            </AnimatedEntrance>

            {/* 4. Floating Offers & Coupon Deals Slider */}
            {activeOffers.length > 0 ? (
              <AnimatedEntrance delay={120}>
                <SectionHeader title="Flash Coupons & Offers" subtitle="Tap to apply instantly" />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalPad}
                >
                  {activeOffers.map((promo) => (
                    <AppCard key={promo._id} style={styles.offerCard}>
                      <View style={styles.offerTop}>
                        <View style={styles.offerCodePill}>
                          <Tag size={12} color="#8F6828" />
                          <Text style={styles.offerCode}>{promo.code}</Text>
                        </View>
                        <Text style={styles.offerBadgeVal}>
                          {promo.discountType === 'PERCENT'
                            ? `${promo.discountValue}% OFF`
                            : `${formatCurrency(promo.discountValue)} OFF`}
                        </Text>
                      </View>
                      <Text style={styles.offerTitle} numberOfLines={1}>
                        {promo.title}
                      </Text>
                      <View style={styles.offerFoot}>
                        <Text style={styles.offerMin}>
                          Min {formatCurrency(promo.minOrderAmount)}
                        </Text>
                        <Pressable
                          onPress={() => applyCouponMut.mutate(promo.code)}
                          style={styles.applyOfferBtn}
                        >
                          <Text style={styles.applyOfferText}>Apply</Text>
                        </Pressable>
                      </View>
                    </AppCard>
                  ))}
                </ScrollView>
              </AnimatedEntrance>
            ) : null}

            {/* 5. Top Featured Feeds — Horizontal Floating Slider */}
            <AnimatedEntrance delay={160}>
              <SectionHeader
                title="Featured Cattle Feeds"
                subtitle="Fast-moving rations trusted by dairy farms"
                actionLabel="View All →"
                onAction={() => router.push('/(tabs)/catalog')}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalPad}
              >
                {featuredProducts.slice(0, 6).map((product) => (
                  <MobileProductCard
                    key={`feat-${product._id}`}
                    product={product}
                    roleCode={user?.roleCode}
                    isWishlisted={wishlistIds.has(product._id)}
                    adding={addToCartMut.isPending}
                    onPress={() => router.push(`/product/${product._id}`)}
                    onAddToCart={() => addToCartMut.mutate(product._id)}
                    onToggleWishlist={() => toggleWishlistMut.mutate(product._id)}
                    style={styles.productHorizontalCard}
                  />
                ))}
              </ScrollView>
            </AnimatedEntrance>

            {/* 6. Nutritious Feed – Healthy Cattle Floating Circular Slider */}
            <AnimatedEntrance delay={200}>
              <AppCard style={styles.nutritiousCard}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.eyebrowGold}>BALANCED RATION PROGRAMS</Text>
                    <Text style={styles.sectionCompactTitle}>
                      {nutritiousSec?.title || 'Nutritious Feed – Healthy Cattle'}
                    </Text>
                  </View>
                  <Pressable onPress={() => router.push('/nutritious-feed')}>
                    <Text style={styles.linkGreen}>Explore →</Text>
                  </Pressable>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 14, paddingTop: 12, paddingBottom: 4 }}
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
              </AppCard>
            </AnimatedEntrance>

            {/* 7. Best Sellers Floating Grid */}
            {featuredProducts.length > 0 ? (
              <AnimatedEntrance delay={220}>
                <SectionHeader
                  title="Top Dairy Best Sellers"
                  actionLabel="Full Catalog →"
                  onAction={() => router.push('/(tabs)/catalog')}
                />
                <View style={styles.productGrid}>
                  {featuredProducts.slice(0, 4).map((product) => (
                    <MobileProductCard
                      key={`grid-${product._id}`}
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
              </AnimatedEntrance>
            ) : null}

            {/* 8. Why Farmers Choose Holstein — Floating Horizontal Slider */}
            <AnimatedEntrance delay={240}>
              <SectionHeader
                title="Why Farmers Choose Holstein"
                subtitle="HOLISTIC DAIRY CARE"
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalPad}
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
                    <View style={styles.pillarBody}>
                      <Text style={styles.pillarTitle} numberOfLines={1}>
                        {p.title}
                      </Text>
                      <Text style={styles.pillarDesc} numberOfLines={2}>
                        {p.desc || p.description}
                      </Text>
                    </View>
                  </AppCard>
                ))}
              </ScrollView>
            </AnimatedEntrance>

            {/* 9. Interactive Segmented "The Holstein Difference" Deck */}
            <View style={styles.diffSection}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.diffEyebrow}>SUPERIOR GENETICS</Text>
                  <Text style={styles.diffHeading}>
                    {diffSec?.title || 'The Holstein Difference'}
                  </Text>
                </View>
                <Pressable onPress={() => router.push('/breed')}>
                  <Text style={styles.diffFootLink}>Explore Breed →</Text>
                </Pressable>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, marginTop: 10 }}
              >
                {diffTabs.map((tab, idx) => {
                  const active = idx === safeDiffIdx;
                  return (
                    <Pressable
                      key={`${tab.title}-${idx}`}
                      onPress={() => setDiffIdx(idx)}
                      style={[styles.diffPill, active && styles.diffPillActive]}
                    >
                      <Text style={[styles.diffPillText, active && styles.diffPillTextActive]}>
                        {tab.shortTitle}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {activeDiffTab ? (
                <View style={styles.diffPreviewCard}>
                  <Image
                    source={{
                      uri: diffSec?.imageUrl || 'https://hihello-iota.vercel.app/d.png',
                    }}
                    style={styles.diffThumbImg}
                    resizeMode="cover"
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.diffTabTitle}>{activeDiffTab.title}</Text>
                    <Text style={styles.diffTabDesc} numberOfLines={3}>
                      {activeDiffTab.description}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>

            {/* 10. Compact Floating "Who We Are" + Live Stats Card */}
            <AppCard onPress={() => router.push('/about')} style={styles.whoCompactCard}>
              <View style={styles.whoCompactTop}>
                <Image
                  source={{
                    uri: aboutSec?.imageUrl || 'https://hihello-iota.vercel.app/ab1.png',
                  }}
                  style={styles.whoCompactImg}
                  resizeMode="cover"
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.eyebrowGold}>WHO WE ARE • MMC GROUP</Text>
                  <Text style={styles.whoCompactTitle} numberOfLines={2}>
                    {aboutSec?.title || 'Building the Future of Dairy in India'}
                  </Text>
                  <View style={styles.inlineLinkRow}>
                    <Text style={styles.linkGreen}>Read Our Story</Text>
                    <ChevronRight size={14} color={colors.primary} />
                  </View>
                </View>
              </View>
              <View style={styles.compactStatsRow}>
                {statItems.slice(0, 3).map((st, idx) => (
                  <View key={idx} style={styles.compactStatItem}>
                    <Text style={styles.compactStatVal}>{st.value || '100+'}</Text>
                    <Text style={styles.compactStatLbl} numberOfLines={1}>
                      {st.label || st.title}
                    </Text>
                  </View>
                ))}
              </View>
            </AppCard>

            {/* 11. Video Testimonials Carousel */}
            <SectionHeader
              title="Farmer & Vet Video Stories"
              subtitle="Swipe to watch real farm stories"
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalPad}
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
                        <Play size={20} color="#FFFFFF" fill="#FFFFFF" />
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

            {/* 12. Product Gallery Slider */}
            {galleryImages.length > 0 ? (
              <View>
                <SectionHeader title="Product Showcase Gallery" />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalPad}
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

            {/* 13. Dealership CTA Floating Card & Trust Strip */}
            <AppCard onPress={() => router.push('/enquiry')} style={styles.dealerCtaCard}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.dealerEyebrow}>PARTNER WITH HOLSTEIN</Text>
                  <Text style={styles.dealerHeading}>
                    Become a District Feed Dealer
                  </Text>
                </View>
                <View style={styles.dealerArrowCircle}>
                  <ArrowRight size={17} color="#FFFFFF" />
                </View>
              </View>
            </AppCard>

            <View style={styles.benefitsGrid}>
              {[
                { icon: Truck, title: 'Farm Delivery', desc: 'Fast dispatch' },
                { icon: ShieldCheck, title: 'Lab Tested', desc: 'Quality assured' },
                { icon: PackageCheck, title: 'Fresh Packaging', desc: 'Moisture safe' },
                { icon: PhoneCall, title: 'Vet Support', desc: '1800-296-5555' },
              ].map((b) => {
                const Icon = b.icon;
                return (
                  <AppCard key={b.title} style={styles.benefitCard}>
                    <Icon size={18} color={colors.primary} />
                    <Text style={styles.benefitTitle}>{b.title}</Text>
                    <Text style={styles.benefitDesc}>{b.desc}</Text>
                  </AppCard>
                );
              })}
            </View>
          </>
        )}
      </ScreenContainer>

      {/* Floating Sticky Quick-Cart Bar */}
      {cartCount > 0 ? (
        <Pressable
          onPress={() => router.push('/(tabs)/cart')}
          style={styles.floatingCartBar}
        >
          <View style={styles.floatingCartLeft}>
            <ShoppingBag size={18} color="#FFFFFF" />
            <Text style={styles.floatingCartText}>
              {cartCount} item{cartCount > 1 ? 's' : ''} • {formatCurrency(cartTotal)}
            </Text>
          </View>
          <View style={styles.floatingCartRight}>
            <Text style={styles.floatingCartCta}>View Cart</Text>
            <ArrowRight size={15} color="#FFFFFF" />
          </View>
        </Pressable>
      ) : null}

      {/* Promotional Popup Modal */}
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
    </View>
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
    borderRadius: 12,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.text,
  },
  brandSub: {
    fontSize: 11.5,
    color: colors.textMuted,
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aboutChip: {
    backgroundColor: '#FBF5E6',
    borderWidth: 1,
    borderColor: '#E6DEC8',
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
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE1CE',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F291A',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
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
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EAE1CE',
    paddingHorizontal: 13,
    height: 46,
    shadowColor: '#0F291A',
    shadowOpacity: 0.07,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  searchPillText: {
    flex: 1,
    fontSize: 13,
    color: colors.textMuted,
  },
  searchTag: {
    backgroundColor: '#EAF4ED',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  searchTagText: {
    fontSize: 10,
    fontWeight: '900',
    color: colors.primary,
  },
  storyRail: {
    gap: 12,
    paddingVertical: 4,
  },
  storyItem: {
    width: 70,
    alignItems: 'center',
  },
  storyRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: '#FFFFFF',
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#0F291A',
    shadowOpacity: 0.09,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  storyImg: {
    width: '100%',
    height: '100%',
    borderRadius: 26,
  },
  storyInitial: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.primary,
  },
  storyLabel: {
    marginTop: 5,
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  heroWrap: {
    shadowColor: '#0F291A',
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  heroSlide: {
    width: BANNER_WIDTH,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#123922',
  },
  heroImg: {
    width: '100%',
    height: 185,
  },
  heroOverlay: {
    backgroundColor: '#123922',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  heroTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  heroSubCompact: {
    flex: 1,
    fontSize: 11.5,
    color: '#D1E4D7',
  },
  heroCtaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FDE68A',
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  heroCtaText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#111827',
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
    backgroundColor: '#D6CEB8',
  },
  dotActive: {
    width: 20,
    backgroundColor: colors.primary,
  },
  horizontalPad: {
    gap: 12,
    paddingVertical: 4,
  },
  offerCard: {
    width: 235,
    borderLeftWidth: 4,
    borderLeftColor: colors.secondary,
    padding: 13,
    gap: 6,
  },
  offerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  offerCodePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FDF3DB',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  offerCode: {
    fontSize: 12,
    fontWeight: '900',
    color: '#8F6828',
  },
  offerBadgeVal: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#15803D',
  },
  offerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  offerFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  offerMin: {
    fontSize: 11,
    color: colors.textMuted,
  },
  applyOfferBtn: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  applyOfferText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  productHorizontalCard: {
    width: 190,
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
  nutritiousCard: {
    padding: 15,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  eyebrowGold: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 0.9,
  },
  sectionCompactTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginTop: 2,
  },
  linkGreen: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  feedCircleItem: {
    width: 96,
    alignItems: 'center',
  },
  feedCircleBorder: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 2.5,
    borderColor: '#C89F4E',
    backgroundColor: '#FFFDF8',
    padding: 3,
    overflow: 'hidden',
    shadowColor: '#0F291A',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  feedCircleImg: {
    width: '100%',
    height: '100%',
    borderRadius: 38,
  },
  feedCircleTitle: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  pillarCard: {
    width: 220,
    padding: 0,
    overflow: 'hidden',
  },
  pillarImg: {
    width: '100%',
    height: 110,
  },
  pillarBody: {
    padding: 12,
    gap: 4,
  },
  pillarTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
  },
  pillarDesc: {
    fontSize: 11.5,
    color: colors.textMuted,
    lineHeight: 16,
  },
  diffSection: {
    backgroundColor: '#C89F4E',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#0F291A',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  diffEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: '#3D2A0D',
    letterSpacing: 0.8,
  },
  diffHeading: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1F1606',
  },
  diffFootLink: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1F1606',
    textDecorationLine: 'underline',
  },
  diffPill: {
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderRadius: radius.full,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  diffPillActive: {
    backgroundColor: '#1F1606',
  },
  diffPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2D210E',
  },
  diffPillTextActive: {
    color: '#FDE68A',
  },
  diffPreviewCard: {
    marginTop: 12,
    backgroundColor: '#FFFDF8',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  diffThumbImg: {
    width: 78,
    height: 78,
    borderRadius: 12,
    backgroundColor: '#F3EFE4',
  },
  diffTabTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  diffTabDesc: {
    fontSize: 11.5,
    color: '#4B5563',
    marginTop: 3,
    lineHeight: 16,
  },
  whoCompactCard: {
    gap: 12,
  },
  whoCompactTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  whoCompactImg: {
    width: 76,
    height: 76,
    borderRadius: 16,
    backgroundColor: '#F5EFE0',
  },
  whoCompactTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  inlineLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
  compactStatsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#EFE9D8',
    paddingTop: 10,
    justifyContent: 'space-around',
  },
  compactStatItem: {
    alignItems: 'center',
  },
  compactStatVal: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.primary,
  },
  compactStatLbl: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.textMuted,
    marginTop: 2,
  },
  videoCard: {
    width: 235,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EAE1CE',
    overflow: 'hidden',
    shadowColor: '#0F291A',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  thumbWrap: {
    position: 'relative',
    height: 128,
    backgroundColor: '#0F291A',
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
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.text,
  },
  videoRole: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  galleryImg: {
    width: 190,
    height: 128,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EAE1CE',
  },
  dealerCtaCard: {
    backgroundColor: '#123922',
    borderColor: '#2B5B3E',
  },
  dealerEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.8,
  },
  dealerHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 3,
  },
  dealerArrowCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#C89F4E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  benefitCard: {
    width: '48.6%',
    padding: 12,
    gap: 4,
  },
  benefitTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text,
  },
  benefitDesc: {
    fontSize: 11,
    color: colors.textMuted,
  },
  floatingCartBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
    backgroundColor: '#1E5B32',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  floatingCartLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  floatingCartText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  floatingCartRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  floatingCartCta: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  popupBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 41, 26, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  popupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    overflow: 'hidden',
    maxHeight: '85%',
  },
  popupClose: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  popupImg: {
    width: '100%',
    height: 180,
  },
  popupBody: {
    padding: 18,
    gap: 10,
  },
  popupTag: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 1,
  },
  popupTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: colors.text,
  },
  popupDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  couponBox: {
    backgroundColor: '#FDF3DB',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#C89F4E',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
  },
  couponBoxLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#8F6828',
  },
  couponBoxCode: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1E5B32',
    marginTop: 2,
  },
});

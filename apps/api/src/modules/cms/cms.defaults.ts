export interface DefaultCmsSectionSeed {
  sectionKey: string;
  title: string;
  subtitle?: string;
  body?: string;
  ctaLabel?: string;
  ctaHref?: string;
  imageUrl?: string;
  images?: string[];
  items?: Array<Record<string, unknown>>;
  metadata?: Record<string, unknown>;
  isPublished: boolean;
}

export const DEFAULT_HERO_SLIDES = [
  {
    id: 'hero-1',
    title: 'Feed The Future — Precision Dairy Nutrition',
    subtitle: 'MMC GROUP SISTER CONCERN • EST. 2001',
    description:
      'Scientifically balanced cattle & buffalo feeds engineered for peak milk yield, herd fertility, and metabolic health.',
    imageUrl: 'https://hihello-iota.vercel.app/hb1.png',
    imageFit: 'CONTAIN',
    imagePosition: 'center',
    ctaText: 'Explore Holstein India',
    ctaLink: '/about',
    isActive: true,
  },
  {
    id: 'hero-2',
    title: 'Xtra Milk 8000 — Built for High-Yield Dairy Herds',
    subtitle: 'HIGH LACTATION PERFORMANCE FORMULA',
    description:
      'Enriched with bypass protein, live yeast probiotics, and chelated trace minerals. Order online with GST invoicing.',
    imageUrl: 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=1920&q=80',
    imageFit: 'COVER',
    imagePosition: 'center',
    ctaText: 'Shop Xtra Milk Range',
    ctaLink: '/products',
    isActive: true,
  },
  {
    id: 'hero-3',
    title: 'About Holstein India — Innovation & Farmer First',
    subtitle: 'TRUSTED NORTH INDIA DAIRY PARTNER',
    description:
      'Supporting 200+ commercial dairy farms and 50,000+ registered animals with balanced cattle ration programs.',
    imageUrl: 'https://hihello-iota.vercel.app/ab3.png',
    imageFit: 'CONTAIN',
    imagePosition: 'center',
    ctaText: 'Explore Feed Programs',
    ctaLink: '/nutritious-feed',
    isActive: true,
  },
  {
    id: 'hero-4',
    title: 'Pedigree Breeding & Herd Excellence Services',
    subtitle: 'SUPERIOR GENETICS • VETERINARY SUPPORT',
    description:
      'Combine high-merit Holstein genetics with precision lifecycle nutrition and institutional dealership support.',
    imageUrl: 'https://hihello-iota.vercel.app/sl.png',
    imageFit: 'CONTAIN',
    imagePosition: 'center',
    ctaText: 'Explore Our Services',
    ctaLink: '/breed',
    isActive: true,
  },
];

export const DEFAULT_CMS_SECTIONS: DefaultCmsSectionSeed[] = [
  {
    sectionKey: 'HERO_BANNER',
    title: 'Feed The Future — Precision Dairy Nutrition',
    subtitle: 'MMC GROUP SISTER CONCERN • EST. 2001',
    ctaLabel: 'Explore Holstein India',
    ctaHref: '/about',
    imageUrl: 'https://hihello-iota.vercel.app/hb1.png',
    images: ['https://hihello-iota.vercel.app/hb1.png'],
    metadata: {
      badge: 'MMC GROUP SISTER CONCERN • EST. 2001',
      secondaryCtaLabel: 'Shop Products →',
      secondaryCtaHref: '/products',
      heroBanners: DEFAULT_HERO_SLIDES,
      quickCards: [
        { title: 'Breeding', desc: 'Superior genetics & pedigree', href: '/breed', imageUrl: 'https://hihello-iota.vercel.app/breeding-calf.png', isEnabled: true },
        { title: 'Nutrition', desc: 'High-yield balanced feeds', href: '/products', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-2.png', isEnabled: true },
        { title: 'Veterinary', desc: 'Proactive animal healthcare', href: '/contact?topic=veterinary_care', imageUrl: 'https://hihello-iota.vercel.app/images/solutions/veterinary-care.jpg', isEnabled: true },
        { title: 'Dairy Solutions', desc: 'Integrated farm automation', href: '/breed', imageUrl: 'https://hihello-iota.vercel.app/images/pillars/dairy-intelligence.jpg', isEnabled: true },
      ],
    },
    isPublished: true,
  },
  {
    sectionKey: 'ABOUT_HOLSTEIN',
    title: 'Building the Future of Dairy in India',
    subtitle: 'WHO WE ARE',
    body: 'Holstein India is a trusted livestock feed and dairy solutions provider under the Mahajan Molasses Company (MMC Group). Focused on genetic excellence, scientifically balanced ruminant nutrition, advanced technology, and farmer welfare across Punjab, Haryana, and all of North India.',
    ctaLabel: 'Explore About Us →',
    ctaHref: '/about',
    imageUrl: 'https://hihello-iota.vercel.app/ab1.png',
    metadata: {
      heroBannerUrl: 'https://hihello-iota.vercel.app/ab3.png',
      missionImageUrl: 'https://hihello-iota.vercel.app/m.png',
      visionImageUrl: 'https://hihello-iota.vercel.app/v.png',
      futureImageUrl: 'https://hihello-iota.vercel.app/a.png',
    },
    isPublished: true,
  },
  {
    sectionKey: 'WHY_CHOOSE_HOLSTEIN',
    title: 'Why Vets & Farmers Choose Holstein',
    subtitle: 'HOLISTIC DAIRY CARE',
    body: '<p>Built on research-backed formulations, pedigree genetics, and on-farm dairy intelligence to safeguard cattle health and elevate milk solids across Indian farms.</p>',
    items: [
      { title: 'Animal Health', desc: 'Veterinary & herd health management formulations to avoid metabolic stress.', imageUrl: 'https://hihello-iota.vercel.app/images/pillars/animal-health.png', href: '/nutritious-feed#animal-health', isEnabled: true },
      { title: 'Breeding Excellence', desc: 'Breeding & pedigree optimization to unlock genetic potential and peak lactation.', imageUrl: 'https://hihello-iota.vercel.app/images/pillars/breeding-excellence.jpg', href: '/breed', isEnabled: true },
      { title: 'Dairy Intelligence', desc: 'Technology-driven dairy operations, ration balancing, and yield analytics.', imageUrl: 'https://hihello-iota.vercel.app/images/pillars/dairy-intelligence.jpg', href: '/nutritious-feed#dairy-intelligence', isEnabled: true },
    ],
    isPublished: true,
  },
  {
    sectionKey: 'NUTRITIOUS_FEED',
    title: 'Nutritious Feed - Healthy Cattle',
    subtitle: 'BALANCED RATION PROGRAMS',
    body: '<p>Stage-specific cattle nutrition engineered for high milk yield, rumen health, calf vigor, and optimal butterfat & SNF performance across every lactation phase.</p>',
    ctaLabel: 'Explore Feed Programs',
    ctaHref: '/nutritious-feed',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-2.png',
    items: [
      { title: 'High-Yield Lactation Ration', subtitle: 'Peak Milk Synthesis', desc: 'Balanced bypass protein, energy density & chelated minerals for high-producing cows.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-1.png', href: '/nutritious-feed#high-yield-lactation-ration', isEnabled: true },
      { title: 'Chelated Mineral & Rumen Buffer', subtitle: 'Metabolic Stability', desc: 'Bioavailable trace minerals & yeast cultures supporting rumen pH and fertility.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-2.png', href: '/nutritious-feed#chelated-mineral-rumen-buffer', isEnabled: true },
      { title: 'Calf Starter & Heifer Growth', subtitle: 'Early Rumen Development', desc: 'Highly digestible pelleted starter for strong weaning weights and vigor.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-4.png', href: '/nutritious-feed#calf-starter-heifer-growth', isEnabled: true },
      { title: 'Transition & Dry Cow Care', subtitle: 'Calving Readiness', desc: 'Controlled DCAD & antioxidants to prevent milk fever and metabolic stress.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-6.png', href: '/nutritious-feed#transition-dry-cow-care', isEnabled: true },
      { title: 'Buffalo & Rich Fat Formula', subtitle: 'Higher Fat & SNF', desc: 'Energy-fiber balance engineered to boost butterfat and SNF milk percentages.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-7.png', href: '/nutritious-feed#buffalo-rich-fat-formula', isEnabled: true },
      { title: 'Summer Heat Stress Defense', subtitle: 'Electrolyte Support', desc: 'Maintains feed intake and milk solids during peak summer heat waves.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-10.png', href: '/nutritious-feed#summer-heat-stress-defense', isEnabled: true },
    ],
    isPublished: true,
  },
  {
    sectionKey: 'ANIMAL_HEALTH',
    title: 'Animal Health',
    subtitle: 'Proactive Animal Healthcare',
    body: 'Veterinary & herd health management formulations to avoid metabolic stress.',
    imageUrl: 'https://hihello-iota.vercel.app/images/pillars/animal-health.png',
    isPublished: true,
  },
  {
    sectionKey: 'BREEDING_EXCELLENCE',
    title: 'Breeding Excellence',
    subtitle: 'Superior Genetics & Pedigree',
    body: 'Breeding & pedigree optimization to unlock genetic potential and peak lactation.',
    imageUrl: 'https://hihello-iota.vercel.app/images/pillars/breeding-excellence.jpg',
    metadata: {
      heroBannerUrl: 'https://hihello-iota.vercel.app/sl.png',
      provenGeneticsImageUrl: 'https://hihello-iota.vercel.app/images/services/proven-genetics.jpg',
    },
    isPublished: true,
  },
  {
    sectionKey: 'DAIRY_INTELLIGENCE',
    title: 'Dairy Intelligence',
    subtitle: 'Integrated Farm Automation',
    body: 'Technology-driven dairy operations, ration balancing, and yield analytics.',
    imageUrl: 'https://hihello-iota.vercel.app/images/pillars/dairy-intelligence.jpg',
    isPublished: true,
  },
  {
    sectionKey: 'TESTIMONIALS',
    title: 'Farmer & Veterinary Video Testimonials',
    subtitle: 'Trusted Voices of Dairy Success',
    body: 'Real outcomes shared by dairy farmers and veterinary specialists across Punjab and Haryana.',
    isPublished: true,
  },
  {
    sectionKey: 'HOLSTEIN_DIFFERENCE',
    title: 'The Holstein Difference',
    subtitle: 'Superior genetics. Better productivity. A healthier tomorrow.',
    imageUrl: 'https://hihello-iota.vercel.app/d.png',
    metadata: { imageFit: 'CONTAIN', imagePosition: 'center' },
    items: [
      { key: 'characteristics', title: 'Breed Characteristics', description: 'Distinctive black-and-white markings, robust skeletal frame, and superior milk synthesis capacity.', isEnabled: true },
      { key: 'pedigree', title: 'Pedigree Records', description: 'Documented lineage tracing generations of high-producing dams and proven genetic transmitting bulls.', isEnabled: true },
      { key: 'genetics', title: 'Proven Genetics', description: 'Genomic indexes tailored for high solids-not-fat (SNF), butterfat retention, and heat tolerance.', isEnabled: true },
      { key: 'breeding', title: 'Breeding Strategy', description: 'Precision artificial insemination and sexed semen protocols minimizing calving intervals.', isEnabled: true },
      { key: 'performance', title: 'Animal Performance', description: 'Proven ability to achieve 8,000 to 12,000+ litres per 305-day lactation cycle with optimal feeding.', isEnabled: true },
    ],
    isPublished: true,
  },
  {
    sectionKey: 'FEATURED_PRODUCTS',
    title: 'Featured Products & Feeds',
    subtitle: 'FORMULATED FOR HIGH LACTATION',
    ctaLabel: 'View Full Catalogue →',
    ctaHref: '/products',
    isPublished: true,
  },
  {
    sectionKey: 'PRODUCT_GALLERY',
    title: 'Holstein Product Gallery',
    subtitle: 'SHOWCASE',
    imageUrl: 'https://holstein-ecommerce.vercel.app/Image/Products.png',
    metadata: { fallbackBannerUrl: 'https://hihello-iota.vercel.app/p.png' },
    isPublished: true,
  },
  {
    sectionKey: 'PRODUCT_BENEFITS',
    title: 'Why Farmers Trust Holstein',
    subtitle: 'QUALITY & LOGISTICS ASSURANCE',
    items: [
      { title: 'Direct Farm Delivery', description: 'Direct logistics across North India', isEnabled: true },
      { title: '100% Quality Assured', description: 'Lab tested & ISI standard certified', isEnabled: true },
      { title: 'Fresh Mill Packaging', description: 'Triple-laminated moisture-proof bags', isEnabled: true },
      { title: 'Toll-Free Farmer Support', description: '1800-296-5555 (9 AM - 6 PM)', isEnabled: true },
    ],
    isPublished: true,
  },
  {
    sectionKey: 'PARTNER_FARMS',
    title: 'Partner Dairy Farms',
    subtitle: 'VERIFIED COMMERCIAL DAIRIES',
    items: [],
    isPublished: true,
  },
  {
    sectionKey: 'REGISTERED_ANIMALS',
    title: 'Registered Pedigree Animals',
    subtitle: 'HIGH-MERIT HERD BENCHMARKS',
    items: [],
    isPublished: true,
  },
  {
    sectionKey: 'COMPANY_STATISTICS',
    title: 'Holstein Impact Across North India',
    subtitle: 'MEASURABLE RESULTS',
    items: [
      { value: '200+', label: 'PARTNER FARMS', description: 'Commercial dairy operations supported across Punjab & Haryana', isEnabled: true },
      { value: '50,000+', label: 'REGISTERED ANIMALS', description: 'High-yielding cattle fed on Holstein nutrition programs', isEnabled: true },
      { value: '10+', label: 'YEARS OF EXCELLENCE', description: 'Backed by MMC Group’s decades of agro-industrial leadership', isEnabled: true },
    ],
    isPublished: true,
  },
  {
    sectionKey: 'DEALERSHIP_ENQUIRY',
    title: 'Partner with Holstein India in Your Region',
    subtitle: 'DISTRIBUTORSHIP & DEALERSHIP',
    body: 'Join our expanding retail and dealer distribution network across North India. Deliver premium cattle feeds and specialized supplements directly to dairy producers.',
    ctaLabel: 'Apply for Dealership →',
    ctaHref: '/dealer-enquiry',
    isPublished: true,
  },
  {
    sectionKey: 'CONTACT_AND_FOOTER',
    title: 'Holstein Nutrition Private Limited',
    subtitle: '1803, 18th Floor, Omaxe India Trade Tower, New Chandigarh, Punjab – 140901',
    isPublished: true,
  },
  {
    sectionKey: 'NAVIGATION',
    title: 'Holstein Storefront Navigation',
    subtitle: 'TOP ANNOUNCEMENT BAR',
    body: 'Toll-Free Farmer Helpline: 1800-296-5555 • Mill-Fresh Dairy Nutrition Across North India',
    isPublished: true,
  },
  {
    sectionKey: 'SEO_SETTINGS',
    title: 'Holstein Nutrition — Balanced Cattle & Dairy Feed',
    subtitle: 'PRECISION RUMINANT NUTRITION',
    body: 'Scientifically formulated cattle feeds, calf starters, bypass protein rations, and dairy farm support by Holstein Nutrition Pvt. Ltd.',
    isPublished: true,
  },
  {
    sectionKey: 'POLICIES',
    title: 'Privacy, Shipping & Terms Policies',
    subtitle: 'HOLSTEIN NUTRITION LEGAL & COMPLIANCE',
    body: '<p>Orders ship directly from Holstein Nutrition manufacturing facilities across Punjab and North India. Contact support@holstein.in for GST invoices and bulk dealership terms.</p>',
    isPublished: true,
  },
];

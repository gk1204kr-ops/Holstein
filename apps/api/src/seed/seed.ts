import bcrypt from 'bcryptjs';
import {
  DEFAULT_ROLE_PERMISSIONS,
  LEAD_STAGES,
  MODULES,
  PERMISSION_ACTIONS,
  ROLES,
  RoleCode,
} from '@holstein/constants';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { ensureCleanNomenclatureMigrated } from '../modules/crm/crm.service';
import {
  AnimalModel,
  BannerModel,
  BranchModel,
  CategoryModel,
  CrmTaskModel,
  CustomerModel,
  DealerModel,
  DepartmentModel,
  DesignationModel,
  EmployeeModel,
  EnquiryModel,
  FarmModel,
  HolidayModel,
  LeadModel,
  LeaveTypeModel,
  MedicineModel,
  MilkCollectionModel,
  MilkQualityRecordModel,
  OrganizationModel,
  PermissionRecordModel,
  ProductModel,
  PromotionModel,
  RegionModel,
  RoleModel,
  RoundRobinRuleModel,
  StockMovementModel,
  TeamModel,
  TestimonialModel,
  UserModel,
  VeterinaryRecordModel,
  WebsiteContentModel,
  WorkShiftModel,
} from '../models';

export async function runSeed() {
  // 1. Organization, Region & Branch
  const org = await OrganizationModel.findOneAndUpdate(
    { $or: [{ code: 'H001' }, { code: 'HOLSTEIN-HQ' }] },
    {
      name: 'Holstein Nutrition Private Limited',
      code: 'H001',
      gstin: '03AAACH1234F1Z5',
      email: 'info@holstein.in',
      phone: '1800-296-5555',
      address: '1803, 18th Floor, Omaxe India Trade Tower, New Chandigarh, Punjab',
      isActive: true,
    },
    { upsert: true, new: true },
  );

  const region = await RegionModel.findOneAndUpdate(
    { $or: [{ code: 'R001' }, { code: 'NORTH-PB' }] },
    {
      organizationId: org._id,
      name: 'Green Valley Dairy Region',
      code: 'R001',
      state: 'Punjab',
      isActive: true,
    },
    { upsert: true, new: true },
  );

  const branch = await BranchModel.findOneAndUpdate(
    { $or: [{ code: 'B001' }, { code: 'PB-CHANDIGARH' }] },
    {
      organizationId: org._id,
      regionId: region._id,
      name: 'New Chandigarh Hub',
      code: 'B001',
      city: 'Mohali',
      state: 'Punjab',
      phone: '1800-296-5555',
      isActive: true,
    },
    { upsert: true, new: true },
  );

  // 2. Permissions & Roles
  for (const mod of Object.values(MODULES)) {
    for (const act of Object.values(PERMISSION_ACTIONS)) {
      await PermissionRecordModel.findOneAndUpdate(
        { code: `${mod}:${act}` },
        { code: `${mod}:${act}`, module: mod, action: act },
        { upsert: true },
      );
    }
  }

  for (const roleCode of Object.values(ROLES) as RoleCode[]) {
    const map = DEFAULT_ROLE_PERMISSIONS[roleCode] || {};
    const permissions = Object.entries(map).map(([module, actions]) => ({ module, actions }));
    await RoleModel.findOneAndUpdate(
      { code: roleCode },
      {
        name: roleCode.replace(/_/g, ' '),
        code: roleCode,
        permissions,
        isSystem: true,
        isActive: true,
      },
      { upsert: true },
    );
  }

  // 3. Farms (matching client screenshot farm names)
  const farmGreenValley = await FarmModel.findOneAndUpdate(
    { $or: [{ code: 'F001' }, { code: 'GV-01' }] },
    {
      organizationId: org._id,
      branchId: branch._id,
      regionId: region._id,
      code: 'F001',
      name: 'Green Valley Dairy Farm',
      ownerName: 'Harpreet Singh',
      phone: '9815011101',
      village: 'Mullanpur Dakha',
      district: 'Ludhiana',
      state: 'Punjab',
      capacity: 150,
    },
    { upsert: true, new: true },
  );

  const farmKaveri = await FarmModel.findOneAndUpdate(
    { $or: [{ code: 'F002' }, { code: 'KV-02' }] },
    {
      organizationId: org._id,
      branchId: branch._id,
      regionId: region._id,
      code: 'F002',
      name: 'Kaveri Farm',
      ownerName: 'Gurpreet Gill',
      phone: '9815011102',
      village: 'Kharar',
      district: 'Mohali',
      state: 'Punjab',
      capacity: 120,
    },
    { upsert: true, new: true },
  );

  // 4. Enterprise Users across all roles (Default Password: Password@123)
  const passwordHash = await bcrypt.hash('Password@123', 10);
  const seedUsers = [
    { name: 'Super Admin', email: 'superadmin@holstein.in', phone: '9810000001', roleCode: ROLES.SUPER_ADMIN },
    { name: 'Admin User', email: 'admin@holstein.in', phone: '9810000002', roleCode: ROLES.ADMIN },
    { name: 'Dr. Amit Sharma', email: 'vet@holstein.in', phone: '9810000003', roleCode: ROLES.VETERINARY_OFFICER, assignedFarmIds: [farmGreenValley._id, farmKaveri._id] },
    { name: 'Ankit Sharma', email: 'farmmanager@holstein.in', phone: '9810000004', roleCode: ROLES.FARM_MANAGER, assignedFarmIds: [farmGreenValley._id, farmKaveri._id] },
    { name: 'Rohit Kumar', email: 'collector@holstein.in', phone: '9810000005', roleCode: ROLES.MILK_COLLECTOR, assignedFarmIds: [farmGreenValley._id, farmKaveri._id] },
    { name: 'Vikramjit Singh', email: 'sales@holstein.in', phone: '9810000006', roleCode: ROLES.SALES_OFFICER, region: 'North', area: 'Ludhiana', territory: 'Punjab West', teamName: 'Punjab Field Sales' },
    { name: 'Harpreet Singh', email: 'farmowner@holstein.in', phone: '9810000007', roleCode: ROLES.FARM_OWNER, assignedFarmIds: [farmGreenValley._id] },
    { name: 'Punjab Agro Dealers', email: 'dealer@holstein.in', phone: '9810000008', roleCode: ROLES.DEALER },
    { name: 'Meera Nair', email: 'hr@holstein.in', phone: '9810000009', roleCode: ROLES.HR_MANAGER, region: 'North', area: 'Ludhiana' },
    { name: 'Raghav Verma', email: 'crm@holstein.in', phone: '9810000010', roleCode: ROLES.CRM_MANAGER, region: 'North', area: 'Ludhiana', teamName: 'Telecalling & CRM Ops' },
    { name: 'Neha Sharma', email: 'telecaller@holstein.in', phone: '9810000013', roleCode: ROLES.TELECALLER, region: 'North', area: 'Ludhiana', teamName: 'Telecalling Team' },
    { name: 'Arjun Gill', email: 'salesman@holstein.in', phone: '9810000011', roleCode: ROLES.SALESMAN, region: 'North', area: 'Ludhiana', territory: 'Punjab Central', teamName: 'Punjab Field Sales' },
    { name: 'Karanvir Gill', email: 'salesmanager@holstein.in', phone: '9810000012', roleCode: ROLES.SALES_MANAGER, region: 'North', area: 'Ludhiana', territory: 'Punjab', teamName: 'Punjab Field Sales' },
  ];

  const userMap: Record<string, string> = {};
  let empSeq = 1;
  for (const u of seedUsers) {
    const doc = await UserModel.findOneAndUpdate(
      { email: u.email },
      {
        ...u,
        passwordHash,
        organizationId: org._id,
        branchId: branch._id,
        regionId: region._id,
        isActive: true,
      },
      { upsert: true, new: true },
    );
    userMap[u.roleCode] = String(doc._id);
    if (u.roleCode !== ROLES.DEALER) {
      const employeeCode = `E${String(empSeq).padStart(3, '0')}`;
      empSeq += 1;
      const isTelecaller = u.roleCode === ROLES.TELECALLER;
      const isSales =
        u.roleCode === ROLES.SALES_OFFICER ||
        u.roleCode === ROLES.SALESMAN ||
        u.roleCode === ROLES.SALES_MANAGER;
      const dept = u.roleCode.includes('HR')
        ? 'Human Resources'
        : isTelecaller
          ? 'Telecalling'
          : u.roleCode.includes('SALES') || u.roleCode.includes('CRM')
            ? 'Sales'
            : 'Operations';
      await EmployeeModel.findOneAndUpdate(
        { userId: doc._id },
        {
          userId: doc._id,
          employeeCode,
          fullName: u.name,
          email: u.email,
          mobile: u.phone,
          department: dept,
          designation: u.roleCode.replace(/_/g, ' '),
          assignedRoleCode: u.roleCode,
          employmentStatus: 'ACTIVE',
          employmentType: 'FULL_TIME',
          isSalesman: isSales,
          crmAssignmentEligible: isSales || isTelecaller,
          region: (u as any).region || 'North',
          area: (u as any).area || 'Ludhiana',
          territory: (u as any).territory,
          teamName: (u as any).teamName,
          organizationId: org._id,
          branchId: branch._id,
          regionId: region._id,
          isActive: true,
        },
        { upsert: true },
      );
    }
  }

  // Dealer record
  await DealerModel.findOneAndUpdate(
    { email: 'dealer@holstein.in' },
    {
      userId: userMap[ROLES.DEALER],
      organizationId: org._id,
      branchId: branch._id,
      regionId: region._id,
      businessName: 'Punjab Agro Feed & Dairy Distributors',
      contactPerson: 'Rajesh Bansal',
      email: 'dealer@holstein.in',
      phone: '9810000008',
      gstin: '03AABCP1234K1Z2',
      city: 'Ludhiana',
      state: 'Punjab',
      address: 'Plot 42, Grain Market Road, Ludhiana',
      creditLimit: 500000,
      status: 'APPROVED',
    },
    { upsert: true },
  );

  // Sample E-commerce Customer
  await CustomerModel.findOneAndUpdate(
    { email: 'customer@holstein.in' },
    {
      customerCode: 'CU001',
      name: 'Sukhdev Dairy Farm',
      email: 'customer@holstein.in',
      phone: '9810000099',
      passwordHash,
      emailVerified: true,
      organizationId: org._id,
      isActive: true,
    },
    { upsert: true },
  );

  // 5. Categories & All 17 Holstein Products (exact Cloudinary images & catalog from holstein-ecommerce.vercel.app)
  const categoriesData = [
    { code: 'C001', name: 'Cow Feed', slug: 'cow-feed', sortOrder: 1, description: 'Calf, heifer, dry, transition, and high-yield milking cattle feeds.' },
    { code: 'C002', name: 'Buff Feed', slug: 'buff-feed', sortOrder: 2, description: 'Specialized high-butterfat buffalo lactation feeds.' },
    { code: 'C003', name: 'Bull Feed', slug: 'bull-feed', sortOrder: 3, description: 'Balanced fertility and vitality feed for breeding bulls.' },
    { code: 'C004', name: 'Swine', slug: 'swine', sortOrder: 4, description: 'Starter, grower, gestation, and lactating sow formulations.' },
    { code: 'C005', name: 'Dog Feed', slug: 'dog-feed', sortOrder: 5, description: 'Balanced canine nutrition range.' },
  ];

  // Deactivate legacy seed categories not in the current catalog list
  await CategoryModel.updateMany(
    { slug: { $nin: categoriesData.map((c) => c.slug) } },
    { $set: { isActive: false } },
  );

  const catMap: Record<string, string> = {};
  for (const c of categoriesData) {
    const doc = await CategoryModel.findOneAndUpdate({ slug: c.slug }, { ...c, isActive: true, isDeleted: false }, { upsert: true, new: true });
    catMap[c.slug] = String(doc._id);
  }

  const productsData = [
    {
      sku: 'P001',
      name: 'Calf Starter',
      slug: 'calf-starter',
      categoryId: catMap['cow-feed'],
      shortDescription: 'Holstein - Calf Starter 25kg, High Protein Nutrition for Fast Growth & Healthy Digestion, Best Cattle Feed, Calf Starter Feed Pellets for Cow Calves, Livestock Feed',
      description: 'Calf Starter is a high-quality, nutrient-rich Best cattle feed formulated to support calves during the critical transition from milk to solid feed. This premium calf cattle feed promotes early rumen development, helping young calves adapt quickly and grow stronger from the start. Feeding Calf Starter at an early age helps ensure better weight gain, improved immunity, reduced mortality, and faster weaning. Regular use also supports higher lifetime milk yield and long-term productivity.',
      images: [
        'https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377625/wxtq0qibfdxx4h3ytzkd.webp',
        'https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770379335/yrwj8oz3owygucgfodka.jpg',
      ],
      packSize: 25,
      unit: 'KG',
      sellingPrice: 1355,
      mrp: 1500,
      dealerPrice: 1240,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [
        { nutrient: 'Crude Protein', value: '22% Min' },
        { nutrient: 'Crude Fiber', value: '7% Max' },
      ],
      feedingInstructions: ['Introduce free-choice from day 7 alongside colostrum/milk replacer.'],
      animalTypes: ['CALF'],
      benefits: ['Early rumen development', 'Improved immunity & faster weaning'],
      stockQuantity: 150,
      reorderLevel: 20,
      isFeatured: true,
    },
    {
      sku: 'P002',
      name: 'Calf Growth Booster',
      slug: 'calf-growth-booster',
      categoryId: catMap['cow-feed'],
      shortDescription: 'Calf Growth Booster 50kg, Balanced Cattle Feed Concentrate for 3 to 8 Month Calves, Strong Skeletal Frame & Muscle Mass',
      description: 'Calf Growth Feed is a balanced cattle feed concentrate specially formulated for calves aged 3 to 8 months. This critical growth phase supports the development of a strong skeletal frame, optimal muscle mass, and long-term productivity. The feed provides essential nutrients required for healthy growth, improved feed efficiency, and a solid foundation for future performance.',
      images: [
        'https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377622/ud3txwnoxdy2pl5ajovo.webp',
        'https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770379334/fb4thqzs21pruesywo2w.jpg',
      ],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 1956,
      mrp: 2100,
      dealerPrice: 1810,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Crude Protein', value: '20% Min' }],
      feedingInstructions: ['Feed 1.5–2.5 kg daily depending on calf body weight.'],
      animalTypes: ['CALF'],
      benefits: ['Strong skeletal frame', 'Improved feed efficiency'],
      stockQuantity: 140,
      reorderLevel: 20,
      isFeatured: true,
    },
    {
      sku: 'P003',
      name: 'Heifer Prime Care',
      slug: 'heifer-prime-care',
      categoryId: catMap['cow-feed'],
      shortDescription: 'Heifer Cow Feed Prime Care 50kg, Growth, Immunity & Reproductive Health Nutrition, Heifer Prime Care Supplement for Cow Dairy, Livestock Feed, Best Cattle Feeds',
      description: 'Heifer Prime Care is a best-balanced, high-protein maize-based best cattle feed, recognized among the Top Ten Cattle Feed Brands in India. This premium nutrition solution is specially formulated for the critical growth stage of dairy heifers, from 12 months of age up to first calving, supporting lean frame growth, reproductive readiness, and udder development.',
      images: [
        'https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377622/zfxdolbovaqyh4xldxfo.webp',
        'https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770379335/zysxt9bqxh4fmm2bhiou.jpg',
      ],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 1853,
      mrp: 2000,
      dealerPrice: 1710,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Crude Protein', value: '18% Min' }],
      feedingInstructions: ['Feed 2 to 3 kg daily based on body weight and green fodder quality.'],
      animalTypes: ['HEIFER'],
      benefits: ['Target breeding weight by 14–15 months', 'Healthy udder development'],
      stockQuantity: 110,
      reorderLevel: 20,
      isFeatured: true,
    },
    {
      sku: 'P004',
      name: 'Ultimate Dry Care',
      slug: 'ultimate-dry-care',
      categoryId: catMap['cow-feed'],
      shortDescription: 'Ultimate Dry Care Cow Feed 50kg, Dry Cow Care Feed Pellets for Post-Calving Health & Immunity, Transition Nutrition for Dairy Cows, Best Cattle Feed, Livestock Feed',
      description: 'Ultimate Dry Care is a low-calcium, high-fiber, mineral-fortified dry cow ration tailored for cows in the dry period to rebuild body reserves, regenerate udder tissue, and protect against post-calving metabolic disorders.',
      images: [
        'https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377623/gm1ntosk4httnvoh9pic.webp',
        'https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770379336/h91xyncsxfjziixs3oiv.png',
      ],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 1754,
      mrp: 2000,
      dealerPrice: 1620,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Crude Protein', value: '15% Min' }],
      feedingInstructions: ['Feed 1.5–2 kg/day alongside quality dry roughage.'],
      animalTypes: ['DRY'],
      benefits: ['Rebuilds body reserves', 'Protects against mastitis in next lactation'],
      stockQuantity: 130,
      reorderLevel: 20,
      isFeatured: true,
    },
    {
      sku: 'P005',
      name: 'Transition Wellness (Pre 20)',
      slug: 'transition-wellness-pre-20',
      categoryId: catMap['cow-feed'],
      shortDescription: 'Pre-calving anionic DCAD transition cow feed for 21 days before calving.',
      description: 'Transition Wellness (Pre 20) prevents milk fever (hypocalcemia), retained placenta, and ketosis through controlled anionic salts and Vitamin E + Selenium.',
      images: ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377623/ow7bfm3bhwevxo5y5e6c.webp'],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 2388,
      mrp: 2488,
      dealerPrice: 2210,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Vitamin E', value: '1000 IU/day eq.' }],
      feedingInstructions: ['Feed 2.5–3 kg daily during the 21 days prior to calving.'],
      animalTypes: ['TRANSITION'],
      benefits: ['Prevents milk fever', 'Smooth calving'],
      stockQuantity: 95,
      reorderLevel: 15,
      isFeatured: false,
    },
    {
      sku: 'P006',
      name: 'Transition Wellness (Post 20)',
      slug: 'transition-wellness-post-20',
      categoryId: catMap['cow-feed'],
      shortDescription: 'Post-calving high-energy recovery ration for the first 21 days after calving.',
      description: 'Transition Wellness (Post 20) accelerates postpartum uterine involution, boosts dry matter intake, and prevents early lactation ketosis.',
      images: ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377622/cw2aryxiztvscv4ma3qo.webp'],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 2352,
      mrp: 2452,
      dealerPrice: 2180,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Bypass Energy', value: 'High' }],
      feedingInstructions: ['Feed during the first 21 days post-calving.'],
      animalTypes: ['TRANSITION'],
      benefits: ['Rapid postpartum recovery', 'Prevents ketosis'],
      stockQuantity: 90,
      reorderLevel: 15,
      isFeatured: false,
    },
    {
      sku: 'P007',
      name: 'Xtra Milk Evergreen',
      slug: 'xtra-milk-evergreen',
      categoryId: catMap['cow-feed'],
      shortDescription: 'Balanced daily milking ration for crossbred & indigenous dairy cows.',
      description: 'Xtra Milk Evergreen delivers consistent protein, energy, and mineral support for medium-yielding dairy cows throughout lactation.',
      images: ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377623/a0sxxx6g4abj9twybule.png'],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 1465,
      mrp: 1600,
      dealerPrice: 1360,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Crude Protein', value: '19% Min' }],
      feedingInstructions: ['Feed 1 kg per 2.5 litres of milk yield.'],
      animalTypes: ['MILKING'],
      benefits: ['Steady milk output', 'Economical daily ration'],
      stockQuantity: 210,
      reorderLevel: 30,
      isFeatured: false,
    },
    {
      sku: 'P008',
      name: 'Xtra Milk Mash',
      slug: 'xtra-milk-mash',
      categoryId: catMap['cow-feed'],
      shortDescription: 'Coarse mash formulation for optimal rumen cud-chewing and digestibility.',
      description: 'Xtra Milk Mash provides high-palatability mash feed formulated for improved rumen fermentation and butterfat synthesis.',
      images: ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770378598/gca2jselijiv0ldpu71t.png'],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 1595,
      mrp: 1700,
      dealerPrice: 1475,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Crude Protein', value: '20% Min' }],
      feedingInstructions: ['Mix cleanly with green/dry fodder or feed wet/dry.'],
      animalTypes: ['MILKING'],
      benefits: ['Supports cud-chewing', 'Consistent Fat%'],
      stockQuantity: 175,
      reorderLevel: 25,
      isFeatured: false,
    },
    {
      sku: 'P009',
      name: 'Xtra Milk',
      slug: 'xtra-milk',
      categoryId: catMap['cow-feed'],
      shortDescription: 'High-nutrition pelleted cattle feed for lactating cows.',
      description: 'Xtra Milk pellets balance bypass protein, energy grains, and organic minerals for healthy daily milk yields.',
      images: ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377624/glj3jiemtedwndursrtl.webp'],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 1595,
      mrp: 1700,
      dealerPrice: 1475,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Crude Protein', value: '20% Min' }],
      feedingInstructions: ['Feed 1 kg per 2.5 litres of milk yield.'],
      animalTypes: ['MILKING'],
      benefits: ['Peak milk persistency', 'Healthy coat & condition'],
      stockQuantity: 220,
      reorderLevel: 30,
      isFeatured: false,
    },
    {
      sku: 'P010',
      name: 'Xtra Milk 8000',
      slug: 'xtra-milk-8000',
      categoryId: catMap['cow-feed'],
      shortDescription: 'Xtra Milk 8000 Cattle Feed 50kg, High Nutrition Dairy Feed for Cows, Best Cattle Feed Pellets for Higher Milk Yield, Livestock Feed',
      description: 'Xtra Milk 8000 is engineered for elite HF and Jersey cows producing 8,000+ litres per lactation, combining rumen-bypass protein, live yeast, and chelated trace minerals.',
      images: [
        'https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377624/vwzwv5d3eworjpqmizjq.webp',
        'https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770379356/ohhdxbupvkli0tuwtnf1.png',
      ],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 1795,
      mrp: 1895,
      dealerPrice: 1660,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [
        { nutrient: 'Crude Protein', value: '22% Min' },
        { nutrient: 'Crude Fat', value: '4.5% Min' },
        { nutrient: 'TDN', value: '74% Min' },
      ],
      feedingInstructions: ['Feed 1 kg per 2.5 litres of milk yield above maintenance.'],
      animalTypes: ['MILKING'],
      benefits: ['Boosts daily milk yield & peak persistency', 'Improves Fat% & SNF%'],
      stockQuantity: 240,
      reorderLevel: 30,
      isFeatured: false,
    },
    {
      sku: 'P011',
      name: 'Xtra Milk Prime',
      slug: 'xtra-milk-prime',
      categoryId: catMap['cow-feed'],
      shortDescription: 'Ultra-high bypass nutrition for top-performing commercial HF dairy herds.',
      description: 'Xtra Milk Prime delivers maximum bypass fat, amino acids, and mycotoxin protection for elite dairy farms.',
      images: ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377624/vhmlkoketjmkxutftfph.webp'],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 2095,
      mrp: 2200,
      dealerPrice: 1940,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Crude Protein', value: '24% Min' }],
      feedingInstructions: ['Split daily allowance into 2 equal feeds.'],
      animalTypes: ['MILKING'],
      benefits: ['Sustained elite lactation', 'Optimal rumen pH'],
      stockQuantity: 190,
      reorderLevel: 25,
      isFeatured: false,
    },
    {
      sku: 'P012',
      name: 'Xtra Milk Buff',
      slug: 'xtra-milk-buff',
      categoryId: catMap['buff-feed'],
      shortDescription: 'Tailored high-fat milk optimization feed for Murrah & Nili-Ravi buffaloes.',
      description: 'Dense energy and protected fat formulation engineered specifically for dairy buffaloes to maximize butterfat percentage, SNF consistency, and postpartum fertility.',
      images: ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377624/un4qrpxlb7bk6wmozcxy.webp'],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 1895,
      mrp: 2000,
      dealerPrice: 1750,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [
        { nutrient: 'Crude Protein', value: '20% Min' },
        { nutrient: 'Bypass Fat', value: '5.0% Min' },
      ],
      feedingInstructions: ['Feed 1 kg per 2 litres of buffalo milk yield.'],
      animalTypes: ['BUFF'],
      benefits: ['Higher milk fat recovery', 'Sustained lactation curve'],
      stockQuantity: 180,
      reorderLevel: 25,
      isFeatured: false,
    },
    {
      sku: 'P013',
      name: 'Nandiraj Bull Feed',
      slug: 'nandiraj-bull-feed',
      categoryId: catMap['bull-feed'],
      shortDescription: 'Specialized high-protein, zinc & selenium fortified feed for breeding bulls.',
      description: 'Supports semen quality, libido, hoof strength, and muscular vitality in AI-station and farm breeding bulls.',
      images: ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377623/pu1ewoe4pdrsuhrzsogv.png'],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 2050,
      mrp: 2150,
      dealerPrice: 1890,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Crude Protein', value: '19% Min' }],
      feedingInstructions: ['Feed 3–4 kg daily based on body weight and collection schedule.'],
      animalTypes: ['BULL'],
      benefits: ['Supports semen motility', 'Maintains lean body score'],
      stockQuantity: 60,
      reorderLevel: 10,
      isFeatured: false,
    },
    {
      sku: 'P014',
      name: 'Swine Starter',
      slug: 'swine-starter',
      categoryId: catMap['swine'],
      shortDescription: 'High-digestibility starter ration for piglets.',
      description: 'Balanced amino acid and energy ration supporting early piglet growth, gut health, and weaning survival.',
      images: ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1779856508/rreix4reequta50we9un.png'],
      packSize: 25,
      unit: 'KG',
      sellingPrice: 0,
      mrp: 0,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Crude Protein', value: '20% Min' }],
      feedingInstructions: ['Consult dealer or regional sales desk for bulk swine feed pricing.'],
      animalTypes: ['ALL SWINE PRODUCTS'],
      benefits: ['Fast early gain', 'Uniform litter growth'],
      stockQuantity: 100,
      reorderLevel: 15,
      isFeatured: false,
    },
    {
      sku: 'P015',
      name: 'Swine Grower',
      slug: 'swine-grower',
      categoryId: catMap['swine'],
      shortDescription: 'Lean-gain grower feed for growing swine.',
      description: 'Optimized lysine-to-energy ratio for efficient feed conversion ratio (FCR) in grower pigs.',
      images: ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1779856499/gttc7bcwmtxfmanehnsd.png'],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 0,
      mrp: 0,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Crude Protein', value: '18% Min' }],
      feedingInstructions: ['Consult dealer or regional sales desk for bulk swine feed pricing.'],
      animalTypes: ['ALL SWINE PRODUCTS'],
      benefits: ['Optimal FCR', 'Balanced lean growth'],
      stockQuantity: 100,
      reorderLevel: 15,
      isFeatured: false,
    },
    {
      sku: 'P016',
      name: 'Swine Gestation',
      slug: 'swine-gestation',
      categoryId: catMap['swine'],
      shortDescription: 'Targeted gestation ration for pregnant sows.',
      description: 'Supports fetal development, mammary preparation, and healthy farrowing weight in gestating sows.',
      images: ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1779856499/ml12ya85st1porfohhnm.png'],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 0,
      mrp: 0,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Crude Protein', value: '15% Min' }],
      feedingInstructions: ['Consult dealer or regional sales desk for bulk swine feed pricing.'],
      animalTypes: ['ALL SWINE PRODUCTS'],
      benefits: ['Strong litter birth weight', 'Healthy sow condition'],
      stockQuantity: 100,
      reorderLevel: 15,
      isFeatured: false,
    },
    {
      sku: 'P017',
      name: 'Swine Lactating Sow',
      slug: 'swine-lactating-sow',
      categoryId: catMap['swine'],
      shortDescription: 'High-energy lactation ration for nursing sows.',
      description: 'Maximizes sow milk output and minimizes lactation body weight loss.',
      images: ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1779856510/i3frftkgfbmwahgn51tl.png'],
      packSize: 50,
      unit: 'KG',
      sellingPrice: 0,
      mrp: 0,
      gstPercent: 0,
      hsnCode: '23099090',
      nutritionInfo: [{ nutrient: 'Crude Protein', value: '18% Min' }],
      feedingInstructions: ['Consult dealer or regional sales desk for bulk swine feed pricing.'],
      animalTypes: ['ALL SWINE PRODUCTS'],
      benefits: ['High piglet weaning weight', 'Rapid post-weaning estrus'],
      stockQuantity: 100,
      reorderLevel: 15,
      isFeatured: false,
    },
  ];

  for (const p of productsData) {
    const existing = await ProductModel.findOne({ $or: [{ sku: p.sku }, { slug: p.slug }] });
    const doc = await ProductModel.findOneAndUpdate(
      { $or: [{ sku: p.sku }, { slug: p.slug }] },
      { ...p, isActive: true, isDeleted: false },
      { upsert: true, new: true },
    );
    if (!existing) {
      await StockMovementModel.create({
        productId: doc._id,
        movementType: 'OPENING',
        quantityDelta: doc.stockQuantity,
        previousStock: 0,
        newStock: doc.stockQuantity,
        referenceType: 'Seed',
        note: 'Initial catalog seed stock',
      });
    }
  }

  await ProductModel.updateMany(
    { sku: { $nin: productsData.map((p) => p.sku) } },
    { $set: { isActive: false } },
  );

  // Promotion & Interactive Popup Offer
  await PromotionModel.findOneAndUpdate(
    { code: 'HOLSTEIN10' },
    {
      code: 'HOLSTEIN10',
      title: '10% Off Dairy Nutrition Orders Above ₹3,000',
      description: 'Apply HOLSTEIN10 at checkout to get 10% instant discount (up to ₹1,500) on orders ₹3,000 and above.',
      discountType: 'PERCENT',
      discountValue: 10,
      minOrderAmount: 3000,
      maxDiscountAmount: 1500,
      validFrom: new Date('2025-01-01'),
      validTo: new Date('2028-12-31'),
      singleUsePerCustomer: false,
      isPopup: true,
      popupTitle: 'Flat 10% Off Precision Dairy Nutrition',
      popupSubtitle: 'FARMER PRIVILEGE OFFER',
      popupDescription: 'Unlock 10% instant savings (up to ₹1,500) on Holstein cattle feed orders above ₹3,000. Valid across lactating cow, dry cow & calf formulations.',
      popupImageUrl: 'https://hihello-iota.vercel.app/hb1.png',
      popupCtaText: 'Shop Feed & Apply Code',
      popupCtaLink: '/products',
      popupFrequency: 'ONCE_PER_SESSION',
      showAfterLogin: true,
      priority: 10,
      isActive: true,
      isDeleted: false,
    },
    { upsert: true },
  );

  // 6. Animals & Veterinary & Milk Collections (matching screenshots)
  const animalsData = [
    { animalCode: 'A001', earTag: '1001', rfidTag: '982000123456', name: 'Gauri', breed: 'Holstein Friesian', category: 'LACTATING_COW', gender: 'FEMALE', dateOfBirth: new Date('2020-01-12'), weightKg: 520, heightCm: 145, bodyConditionScore: 3.5, healthStatus: 'UNDER_TREATMENT', lactationStage: 'Lactating', daysInLactation: 145, avgDailyMilkLitres: 24.5, photoUrl: 'https://images.unsplash.com/photo-1546445317-29f4545e9d53?auto=format&fit=crop&w=400&q=80' },
    { animalCode: 'A002', earTag: '1002', rfidTag: '982000123457', name: 'Rani', breed: 'Jersey', category: 'LACTATING_COW', gender: 'FEMALE', dateOfBirth: new Date('2021-02-03'), weightKg: 460, heightCm: 138, bodyConditionScore: 3.8, healthStatus: 'HEALTHY', lactationStage: 'Lactating', daysInLactation: 92, avgDailyMilkLitres: 21.0, photoUrl: 'https://images.unsplash.com/photo-1570042225831-d98fa7577f1e?auto=format&fit=crop&w=400&q=80' },
    { animalCode: 'A003', earTag: '1003', rfidTag: '982000123458', name: 'Shyam', breed: 'Holstein Friesian', category: 'DRY_COW', gender: 'FEMALE', dateOfBirth: new Date('2019-03-18'), weightKg: 490, heightCm: 142, bodyConditionScore: 3.4, healthStatus: 'HEALTHY', lactationStage: 'Dry', avgDailyMilkLitres: 0, photoUrl: 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=400&q=80' },
    { animalCode: 'A004', earTag: '1004', rfidTag: '982000123459', name: 'Kavya', breed: 'Jersey', category: 'HEIFER', gender: 'FEMALE', dateOfBirth: new Date('2024-05-27'), weightKg: 320, heightCm: 126, bodyConditionScore: 3.6, healthStatus: 'HEALTHY', photoUrl: 'https://images.unsplash.com/photo-1516467508483-a7212febe31a?auto=format&fit=crop&w=400&q=80' },
    { animalCode: 'A005', earTag: '1005', rfidTag: '982000123460', name: 'Raju', breed: 'HF Cross', category: 'CALF', gender: 'MALE', dateOfBirth: new Date('2026-04-10'), weightKg: 115, heightCm: 95, bodyConditionScore: 3.5, healthStatus: 'HEALTHY', photoUrl: 'https://images.unsplash.com/photo-1596733430284-f7437764b1a9?auto=format&fit=crop&w=400&q=80' },
    { animalCode: 'A006', earTag: '1006', rfidTag: '982000123461', name: 'Laxmi', breed: 'Sahiwal', category: 'LACTATING_COW', gender: 'FEMALE', dateOfBirth: new Date('2019-11-14'), weightKg: 440, heightCm: 136, bodyConditionScore: 3.7, healthStatus: 'HEALTHY', lactationStage: 'Lactating', daysInLactation: 110, avgDailyMilkLitres: 19.8, photoUrl: 'https://images.unsplash.com/photo-1527153857715-3908f2bae5e8?auto=format&fit=crop&w=400&q=80' },
    { animalCode: 'A007', earTag: '1007', rfidTag: '982000123462', name: 'Bholu', breed: 'Holstein Friesian', category: 'BULL', gender: 'MALE', dateOfBirth: new Date('2021-07-05'), weightKg: 620, heightCm: 155, bodyConditionScore: 4.0, healthStatus: 'ATTENTION_REQUIRED', photoUrl: 'https://images.unsplash.com/photo-1545468800-85cc9bc6ecf7?auto=format&fit=crop&w=400&q=80' },
  ];

  const animalMap: Record<string, string> = {};
  for (const a of animalsData) {
    const doc = await AnimalModel.findOneAndUpdate(
      { $or: [{ animalCode: a.animalCode }, { earTag: a.earTag }] },
      { ...a, farmId: farmGreenValley._id },
      { upsert: true, new: true },
    );
    animalMap[a.animalCode] = String(doc._id);
  }

  // Medicine & Vet
  const med = await MedicineModel.findOneAndUpdate(
    { $or: [{ code: 'M001' }, { code: 'MED-CA-GEL' }] },
    {
      name: 'CalciBoost IV & Oral Gel',
      code: 'M001',
      manufacturer: 'Holstein Vet Labs',
      category: 'Metabolic Supplement',
      unit: 'BOTTLE',
      stockQuantity: 45,
      reorderLevel: 10,
    },
    { upsert: true, new: true },
  );

  const vetCount = await VeterinaryRecordModel.countDocuments();
  if (vetCount === 0) {
    await VeterinaryRecordModel.insertMany([
      {
        animalId: animalMap['A001'],
        farmId: farmGreenValley._id,
        veterinaryOfficerId: userMap[ROLES.VETERINARY_OFFICER],
        caseType: 'DISEASE',
        issue: 'Mastitis',
        severity: 'HIGH',
        diagnosis: 'Sub-clinical udder quarter inflammation',
        treatmentGiven: 'Intramammary antibiotic + anti-inflammatory',
        medicineId: med._id,
        dosage: '1 tube BD x 3 days',
        visitDate: new Date(),
        followUpDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        status: 'UNDER_TREATMENT',
      },
      {
        animalId: animalMap['A007'],
        farmId: farmGreenValley._id,
        veterinaryOfficerId: userMap[ROLES.VETERINARY_OFFICER],
        caseType: 'CHECKUP',
        issue: 'Hoof Lameness Check',
        severity: 'MEDIUM',
        diagnosis: 'Mild sole tenderness',
        treatmentGiven: 'Hoof trimming & zinc sulfate footbath',
        visitDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
        status: 'IN_REVIEW',
      },
    ]);
  }

  // Milk Collections & Quality
  const milkCount = await MilkCollectionModel.countDocuments();
  if (milkCount === 0) {
    const now = Date.now();
    await MilkCollectionModel.insertMany([
      { farmId: farmGreenValley._id, sourceType: 'FARM', collectorId: userMap[ROLES.MILK_COLLECTOR], collectionDate: new Date(now), shift: 'MORNING', quantityLitres: 480, fatPercent: 4.2, snfPercent: 8.9, proteinPercent: 3.4, status: 'RECORDED' },
      { farmId: farmKaveri._id, sourceType: 'FARM', collectorId: userMap[ROLES.MILK_COLLECTOR], collectionDate: new Date(now), shift: 'MORNING', quantityLitres: 610, fatPercent: 4.4, snfPercent: 8.8, proteinPercent: 3.3, status: 'VERIFIED' },
      { collectionCenterName: 'Shivam Dairy Center', sourceType: 'CENTER', collectorId: userMap[ROLES.MILK_COLLECTOR], collectionDate: new Date(now - 24 * 60 * 60 * 1000), shift: 'EVENING', quantityLitres: 320, fatPercent: 4.1, snfPercent: 8.6, proteinPercent: 3.2, status: 'VERIFIED' },
      { farmId: farmGreenValley._id, sourceType: 'FARM', collectorId: userMap[ROLES.MILK_COLLECTOR], collectionDate: new Date(now - 2 * 24 * 60 * 60 * 1000), shift: 'MORNING', quantityLitres: 465, fatPercent: 4.3, snfPercent: 8.7, proteinPercent: 3.4, status: 'VERIFIED' },
    ]);
  }

  const qualityCount = await MilkQualityRecordModel.countDocuments();
  if (qualityCount === 0) {
    await MilkQualityRecordModel.insertMany([
      { farmId: farmGreenValley._id, animalId: animalMap['A001'], fatPercent: 4.2, snfPercent: 8.9, proteinPercent: 3.4, adulterationFree: true, result: 'PASSED', testedBy: 'Lab Tech 1' },
      { farmId: farmGreenValley._id, animalId: animalMap['A002'], fatPercent: 4.6, snfPercent: 9.1, proteinPercent: 3.6, adulterationFree: true, result: 'PASSED', testedBy: 'Lab Tech 1' },
      { farmId: farmGreenValley._id, animalId: animalMap['A006'], fatPercent: 3.2, snfPercent: 7.8, proteinPercent: 2.8, adulterationFree: true, result: 'RETEST_REQUIRED', testedBy: 'Lab Tech 2' },
    ]);
  }

  // CRM Leads, Tasks, Round-Robin & HRM Reference Data
  if ((await LeadModel.countDocuments()) === 0) {
    const seededLead = await LeadModel.create({
      leadNumber: 'L001',
      name: 'Balwinder Dairy Enterprises',
      phone: '9876500112',
      email: 'balwinder@example.in',
      companyName: 'Balwinder 80-Cow Dairy Unit',
      farmOrBusinessName: 'Balwinder 80-Cow Dairy Unit',
      city: 'Jalandhar',
      state: 'Punjab',
      region: 'North',
      area: 'Jalandhar',
      territory: 'Punjab West',
      source: 'FIELD_VISIT',
      stage: 'CONTACTED',
      priority: 'HIGH',
      productInterest: 'Xtra Milk 8000 & Calf Starter',
      estimatedBusinessValue: 85000,
      estimatedMonthlyOrderValue: 85000,
      assignedToId: userMap[ROLES.SALES_OFFICER],
      assignedManagerId: userMap[ROLES.CRM_MANAGER],
      notes: 'Interested in monthly bulk supply of Xtra Milk 8000 & Calf Starter.',
    });

    if ((await CrmTaskModel.countDocuments()) === 0) {
      await CrmTaskModel.create({
        taskNumber: 'T001',
        title: 'Follow up with Balwinder Dairy Enterprises',
        description: 'Confirm monthly feed requirement and sample trial bag dispatch.',
        taskType: 'FOLLOW_UP',
        relatedType: 'LEAD',
        leadId: seededLead._id,
        assignedToId: userMap[ROLES.SALES_OFFICER],
        assignedById: userMap[ROLES.CRM_MANAGER],
        createdById: userMap[ROLES.CRM_MANAGER],
        priority: 'HIGH',
        dueDate: new Date(Date.now() + 86400000 * 2),
        status: 'PENDING',
        followUpRequired: true,
      });
    }
  }

  if ((await RoundRobinRuleModel.countDocuments()) === 0) {
    await RoundRobinRuleModel.create({
      name: 'Default Sales Lead Distribution',
      isEnabled: true,
      isPaused: false,
      autoAssignOnLeadCreate: true,
      onlyPresentEmployees: false,
      respectRegion: false,
      respectArea: false,
      respectTerritory: false,
      preventDuplicateByPhone: true,
      preventDuplicateByEmail: true,
      pipelineStages: LEAD_STAGES.map((stage, idx) => ({
        key: stage,
        label: stage.replace(/_/g, ' '),
        color: stage === 'WON' ? '#15803d' : stage === 'LOST' ? '#dc2626' : idx <= 2 ? '#1d4ed8' : '#a57c36',
        order: idx + 1,
        isDefault: stage === 'NEW',
        isWonStage: stage === 'WON',
        isLostStage: stage === 'LOST',
        isActive: true,
      })),
    });
  }

  // HRM Seed Reference Data
  for (const d of [
    { name: 'Sales', code: 'D001', description: 'Field sales, territory distribution & dealer onboarding' },
    { name: 'Operations', code: 'D002', description: 'Dairy farm, milk procurement & logistics' },
    { name: 'Human Resources', code: 'D003', description: 'People operations, attendance & leave administration' },
    { name: 'Veterinary', code: 'D004', description: 'Animal health & nutrition advisory' },
  ]) {
    await DepartmentModel.findOneAndUpdate({ name: d.name }, d, { upsert: true });
  }
  for (const dg of [
    { name: 'Salesman', code: 'DG001', department: 'Sales', level: 2 },
    { name: 'Sales Officer', code: 'DG002', department: 'Sales', level: 2 },
    { name: 'Sales Manager', code: 'DG003', department: 'Sales', level: 4 },
    { name: 'HR Manager', code: 'DG004', department: 'Human Resources', level: 5 },
    { name: 'Veterinary Officer', code: 'DG005', department: 'Veterinary', level: 4 },
  ]) {
    await DesignationModel.findOneAndUpdate({ name: dg.name }, dg, { upsert: true });
  }
  await TeamModel.findOneAndUpdate(
    { name: 'Punjab Field Sales' },
    {
      name: 'Punjab Field Sales',
      code: 'TM001',
      department: 'Sales',
      teamLeadId: userMap[ROLES.CRM_MANAGER],
      region: 'North',
      area: 'Ludhiana',
      territory: 'Punjab West',
      isActive: true,
    },
    { upsert: true },
  );
  await WorkShiftModel.findOneAndUpdate(
    { name: 'General Shift (09:30 - 18:30)' },
    {
      name: 'General Shift (09:30 - 18:30)',
      code: 'SH001',
      startTime: '09:30',
      endTime: '18:30',
      graceMinutes: 15,
      halfDayMinutes: 240,
      weeklyOffDays: [0],
      timezone: 'India Standard Time',
      isDefault: true,
    },
    { upsert: true },
  );
  for (const lt of [
    { name: 'Casual Leave', code: 'CL', annualQuota: 12, isPaid: true, carryForward: false, isActive: true },
    { name: 'Sick Leave', code: 'SL', annualQuota: 10, isPaid: true, carryForward: false, isActive: true },
    { name: 'Earned Leave', code: 'EL', annualQuota: 15, isPaid: true, carryForward: true, isActive: true },
  ]) {
    await LeaveTypeModel.findOneAndUpdate({ code: lt.code }, lt, { upsert: true });
  }
  const currentYear = new Date().getFullYear();
  for (const h of [
    { name: 'Republic Day', date: `${currentYear}-01-26`, holidayType: 'NATIONAL', isMandatory: true },
    { name: 'Independence Day', date: `${currentYear}-08-15`, holidayType: 'NATIONAL', isMandatory: true },
    { name: 'Gandhi Jayanti', date: `${currentYear}-10-02`, holidayType: 'NATIONAL', isMandatory: true },
    { name: 'Diwali Festival Holiday', date: `${currentYear}-11-01`, holidayType: 'FESTIVAL', isMandatory: true },
  ]) {
    await HolidayModel.findOneAndUpdate({ date: h.date, name: h.name }, { ...h, isActive: true }, { upsert: true });
  }

  if ((await EnquiryModel.countDocuments()) === 0) {
    await EnquiryModel.create({
      type: 'DEALERSHIP',
      name: 'Kisan Agro Agency',
      email: 'kisanagro@example.in',
      phone: '9876511223',
      companyOrFarm: 'Kisan Agro Feed Mart',
      city: 'Karnal',
      state: 'Haryana',
      message: 'Looking for authorized Holstein Nutrition dealership for Karnal district.',
      status: 'NEW',
    });
  }

  // 7. CMS Sections, Banners & Testimonials (exact images & copy from hihello-iota.vercel.app & holstein-ecommerce.vercel.app)
  const cmsSections = [
    {
      sectionKey: 'HERO_BANNER',
      title: 'Feed The Future — Precision Dairy Nutrition',
      subtitle: 'Holstein India is a trusted livestock feed and dairy solutions provider under the Mahajan Molasses Company (MMC Group).',
      ctaLabel: 'Explore Holstein India',
      ctaHref: '/about',
      imageUrl: 'https://hihello-iota.vercel.app/hb1.png',
      metadata: {
        badge: 'MMC GROUP SISTER CONCERN • EST. 2001',
        secondaryCtaLabel: 'Shop Products →',
        secondaryCtaHref: '/products',
        heroBanners: [
          {
            id: 'hero-1',
            title: 'Feed The Future — Precision Dairy Nutrition',
            subtitle: 'MMC GROUP SISTER CONCERN • EST. 2001',
            description: 'Scientifically balanced cattle & buffalo feeds engineered for peak milk yield, herd fertility, and metabolic health.',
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
            description: 'Enriched with bypass protein, live yeast probiotics, and chelated trace minerals. Order online with GST invoicing.',
            imageUrl: 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=1920&q=80',
            imageFit: 'COVER',
            imagePosition: 'center',
            ctaText: 'Shop Xtra Milk Range',
            ctaLink: '/products',
            isActive: true,
          },
          {
            id: 'hero-3',
            title: 'Stage-Specific Cattle Ration & Calf Growth Care',
            subtitle: 'NUTRITIOUS FEED • HEALTHY CATTLE',
            description: 'Dedicated nutritional programs covering calves, transition dry cows, high-yielding HF cows, and Murrah buffaloes.',
            imageUrl: 'https://hihello-iota.vercel.app/ab3.png',
            imageFit: 'CONTAIN',
            imagePosition: 'center',
            ctaText: 'View Feed Programs',
            ctaLink: '/nutritious-feed',
            isActive: true,
          },
          {
            id: 'hero-4',
            title: 'Partner With Holstein Across North India',
            subtitle: 'DEALERSHIP & INSTITUTIONAL SUPPLY',
            description: 'Join 200+ progressive dairy farms and authorized dealers receiving reliable mill-fresh cattle feed logistics.',
            imageUrl: 'https://hihello-iota.vercel.app/ab1.png',
            imageFit: 'COVER',
            imagePosition: 'center',
            ctaText: 'Apply for Dealership',
            ctaLink: '/dealer-enquiry',
            isActive: true,
          },
        ],
        quickCards: [
          { title: 'Breeding', desc: 'Superior genetics & pedigree', href: '/breed', imageUrl: 'https://hihello-iota.vercel.app/breeding-calf.png' },
          { title: 'Nutrition', desc: 'High-yield balanced feeds', href: '/products', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-2.png' },
          { title: 'Veterinary', desc: 'Proactive animal healthcare', href: '/contact?topic=veterinary_care', imageUrl: 'https://hihello-iota.vercel.app/images/solutions/veterinary-care.jpg' },
          { title: 'Dairy Solutions', desc: 'Integrated farm automation', href: '/breed', imageUrl: 'https://hihello-iota.vercel.app/images/pillars/dairy-intelligence.jpg' },
        ],
        marqueeImages: [
          'https://hihello-iota.vercel.app/images/feed/feed-1.png',
          'https://hihello-iota.vercel.app/images/feed/feed-2.png',
          'https://hihello-iota.vercel.app/images/feed/feed-3.jpg',
          'https://hihello-iota.vercel.app/images/feed/feed-4.png',
          'https://hihello-iota.vercel.app/images/feed/feed-5.jpg',
          'https://hihello-iota.vercel.app/images/feed/feed-6.png',
          'https://hihello-iota.vercel.app/images/feed/feed-7.png',
          'https://hihello-iota.vercel.app/images/feed/feed-8.png',
          'https://hihello-iota.vercel.app/images/feed/feed-9.jpg',
          'https://hihello-iota.vercel.app/images/feed/feed-10.png',
          'https://hihello-iota.vercel.app/images/feed/feed-11.png',
          'https://hihello-iota.vercel.app/images/feed/feed-12.png',
        ],
      },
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
        { title: 'High-Yield Lactation Ration', subtitle: 'Peak Milk Synthesis', desc: 'Balanced bypass protein, energy density, and chelated minerals supporting high-producing HF and crossbred cows.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-1.png', href: '/nutritious-feed#high-yield-lactation', isEnabled: true },
        { title: 'Chelated Mineral & Rumen Buffer', subtitle: 'Metabolic Stability', desc: 'Bioavailable trace minerals and live yeast cultures to sustain rumen pH, hoof strength, and fertility.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-2.png', href: '/nutritious-feed#mineral-buffer', isEnabled: true },
        { title: 'Calf Starter & Heifer Growth', subtitle: 'Early Rumen Development', desc: 'Highly digestible pelleted starter for rapid weaning weights and healthy future replacement heifers.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-4.png', href: '/nutritious-feed#calf-starter', isEnabled: true },
        { title: 'Transition & Dry Cow Care', subtitle: 'Calving Readiness', desc: 'Controlled DCAD and immune-boosting antioxidants to prevent milk fever, ketosis, and retained placenta.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-6.png', href: '/nutritious-feed#transition-care', isEnabled: true },
        { title: 'Buffalo & Rich Fat Formula', subtitle: 'Higher Fat & SNF', desc: 'Specially balanced energy-fiber profile to lift butterfat and SNF percentages without digestive upset.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-7.png', href: '/nutritious-feed#buffalo-formula', isEnabled: true },
        { title: 'Summer Heat Stress Defense', subtitle: 'Electrolyte & NIACIN Support', desc: 'Keeps dry matter intake steady during peak North Indian summers while protecting milk solids.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-10.png', href: '/nutritious-feed#heat-stress', isEnabled: true },
        { title: 'TMR & Silage Balancer', subtitle: 'Forage Consistency', desc: 'Concentrate balancer designed to pair with maize silage, green fodder, and wheat straw.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-11.png', href: '/nutritious-feed#tmr-balancer', isEnabled: true },
        { title: 'Dairy Fertility & Udder Shield', subtitle: 'Reproductive Vigor', desc: 'Vitamin E, selenium, and organic zinc blend to improve conception rate and somatic cell counts.', imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-12.png', href: '/nutritious-feed#fertility-shield', isEnabled: true },
      ],
    },
    {
      sectionKey: 'ABOUT_HOLSTEIN',
      title: 'Building the Future of Dairy in India',
      subtitle: 'WHO WE ARE',
      body: 'Holstein India is a trusted livestock feed and dairy solutions provider under the Mahajan Molasses Company (MMC Group). Focused on genetic excellence, scientifically balanced ruminant nutrition, advanced technology, and farmer welfare across Punjab, Haryana, and all of North India.',
      imageUrl: 'https://hihello-iota.vercel.app/ab1.png',
      metadata: {
        heroBannerUrl: 'https://hihello-iota.vercel.app/ab3.png',
        missionImageUrl: 'https://hihello-iota.vercel.app/m.png',
        visionImageUrl: 'https://hihello-iota.vercel.app/v.png',
        futureImageUrl: 'https://hihello-iota.vercel.app/a.png',
      },
    },
    {
      sectionKey: 'ANIMAL_HEALTH',
      title: 'Animal Health',
      subtitle: 'Proactive Animal Healthcare',
      body: 'Veterinary & herd health management formulations to avoid metabolic stress.',
      imageUrl: 'https://hihello-iota.vercel.app/images/pillars/animal-health.png',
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
        carouselImages: [
          'https://hihello-iota.vercel.app/sc1.png',
          'https://hihello-iota.vercel.app/sc2.png',
          'https://hihello-iota.vercel.app/sc3.png',
          'https://hihello-iota.vercel.app/sc4.png',
        ],
        solutionImages: {
          farm: 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=1200&q=80',
          vet: 'https://hihello-iota.vercel.app/images/solutions/veterinary-care.jpg',
          breeding: 'https://hihello-iota.vercel.app/images/solutions/breeding-management.png',
          dealer: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80',
        },
      },
    },
    {
      sectionKey: 'DAIRY_INTELLIGENCE',
      title: 'Dairy Intelligence',
      subtitle: 'Integrated Farm Automation',
      body: 'Technology-driven dairy operations, ration balancing, and yield analytics.',
      imageUrl: 'https://hihello-iota.vercel.app/images/pillars/dairy-intelligence.jpg',
    },
    {
      sectionKey: 'PRODUCT_GALLERY',
      title: 'Our Products',
      subtitle: 'Scientifically formulated dairy, cattle, buffalo, calf, bull & swine feeds.',
      imageUrl: 'https://holstein-ecommerce.vercel.app/Image/Products.png',
      metadata: {
        fallbackBannerUrl: 'https://hihello-iota.vercel.app/p.png',
      },
    },
    {
      sectionKey: 'HOLSTEIN_DIFFERENCE',
      title: 'The Holstein Difference',
      subtitle: 'Superior genetics. Better productivity. A healthier tomorrow.',
      imageUrl: 'https://hihello-iota.vercel.app/d.png',
      items: [
        { key: 'characteristics', title: 'Breed Characteristics', description: 'Distinctive black-and-white markings, robust skeletal frame, and superior milk synthesis capacity.' },
        { key: 'pedigree', title: 'Pedigree Records', description: 'Documented lineage tracing generations of high-producing dams and proven genetic transmitting bulls.' },
        { key: 'genetics', title: 'Proven Genetics', description: 'Genomic indexes tailored for high solids-not-fat (SNF), butterfat retention, and heat tolerance.' },
        { key: 'breeding', title: 'Breeding Strategy', description: 'Precision artificial insemination and sexed semen protocols minimizing calving intervals.' },
        { key: 'performance', title: 'Animal Performance', description: 'Proven ability to achieve 8,000 to 12,000+ litres per 305-day lactation cycle with optimal feeding.' },
      ],
    },
    {
      sectionKey: 'PRODUCT_BENEFITS',
      title: 'Why Farmers Trust Holstein',
      items: [
        { title: 'Direct Farm Delivery', description: 'Direct logistics across North India' },
        { title: '100% Quality Assured', description: 'Lab tested & ISI standard certified' },
        { title: 'Fresh Mill Packaging', description: 'Triple-laminated moisture-proof bags' },
        { title: 'Toll-Free Farmer Support', description: '1800-296-5555 (9 AM - 6 PM)' },
      ],
    },
    {
      sectionKey: 'COMPANY_STATISTICS',
      title: 'Holstein Impact Across North India',
      items: [
        { value: '200+', label: 'PARTNER FARMS', description: 'Commercial dairy operations supported across Punjab & Haryana' },
        { value: '50,000+', label: 'REGISTERED ANIMALS', description: 'High-yielding cattle fed on Holstein nutrition programs' },
        { value: '10+', label: 'YEARS OF EXCELLENCE', description: 'Backed by MMC Group’s decades of agro-industrial leadership' },
      ],
    },
    {
      sectionKey: 'DEALERSHIP_ENQUIRY',
      title: 'Partner with Holstein India in Your Region',
      subtitle: 'DISTRIBUTORSHIP & DEALERSHIP',
      body: 'Join our expanding retail and dealer distribution network across North India. Deliver premium cattle feeds and specialized supplements directly to dairy producers.',
      ctaLabel: 'Apply for Dealership →',
      ctaHref: '/dealer-enquiry',
    },
    {
      sectionKey: 'CONTACT_AND_FOOTER',
      title: 'Holstein Nutrition Private Limited',
      subtitle: '1803, 18th Floor, Omaxe India Trade Tower, New Chandigarh, Punjab – 140901',
      metadata: {
        email: 'info@holstein.in',
        supportEmail: 'support@holstein.in',
        tollFree: '1800-296-5555',
        mobile: '+91-7087416929',
        kapurthalaAddress: 'S.C.O. No. 28, Jama Masjid Complex, Circular Road, Kapurthala, Punjab – 144601',
        cin: 'U15331PB2018PTC048000',
        socialLinks: {
          instagram: 'https://www.instagram.com/holsteinfeeds/',
          facebook: 'https://www.facebook.com/holsteinfeeds/',
          twitter: 'https://x.com/HolsteinFeeds',
          whatsapp: 'https://wa.me/917087416929',
          linkedin: 'https://www.linkedin.com/company/holstein-nutrition-private-limited/',
        },
      },
    },
  ];

  for (const sec of cmsSections) {
    await WebsiteContentModel.findOneAndUpdate({ sectionKey: sec.sectionKey }, { ...sec, isPublished: true }, { upsert: true });
  }

  const heroDefaults = [
    {
      title: 'Feed The Future — Precision Dairy Nutrition',
      subtitle: 'MMC GROUP SISTER CONCERN • EST. 2001',
      description:
        'Scientifically balanced cattle & buffalo feeds engineered for peak milk yield, herd fertility, and metabolic health.',
      imageUrl: 'https://hihello-iota.vercel.app/hb1.png',
      imageFit: 'COVER' as const,
      imagePosition: 'center' as const,
      ctaText: 'Explore Holstein India',
      ctaLink: '/about',
      placement: 'HERO' as const,
      sortOrder: 1,
      isActive: true,
    },
    {
      title: 'Xtra Milk 8000 — Built for High-Yield Dairy Herds',
      subtitle: 'HIGH LACTATION PERFORMANCE FORMULA',
      description:
        'Enriched with bypass protein, live yeast probiotics, and chelated trace minerals. Order online with GST invoicing.',
      imageUrl: 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=1920&q=80',
      imageFit: 'COVER' as const,
      imagePosition: 'center' as const,
      ctaText: 'Shop Xtra Milk Range',
      ctaLink: '/products',
      placement: 'HERO' as const,
      sortOrder: 2,
      isActive: true,
    },
    {
      title: 'Stage-Specific Cattle Ration & Calf Growth Care',
      subtitle: 'NUTRITIOUS FEED • HEALTHY CATTLE',
      description:
        'Dedicated nutritional programs covering calves, transition dry cows, high-yielding HF cows, and Murrah buffaloes.',
      imageUrl: 'https://hihello-iota.vercel.app/ab3.png',
      imageFit: 'COVER' as const,
      imagePosition: 'center' as const,
      ctaText: 'View Feed Programs',
      ctaLink: '/nutritious-feed',
      placement: 'HERO' as const,
      sortOrder: 3,
      isActive: true,
    },
    {
      title: 'Partner With Holstein Across North India',
      subtitle: 'DEALERSHIP & INSTITUTIONAL SUPPLY',
      description:
        'Join 200+ progressive dairy farms and authorized dealers receiving reliable mill-fresh cattle feed logistics.',
      imageUrl: 'https://hihello-iota.vercel.app/ab1.png',
      imageFit: 'COVER' as const,
      imagePosition: 'center' as const,
      ctaText: 'Apply for Dealership',
      ctaLink: '/dealer-enquiry',
      placement: 'HERO' as const,
      sortOrder: 4,
      isActive: true,
    },
  ];

  const existingHeroBanners = await BannerModel.find({ placement: 'HERO' }).sort({ sortOrder: 1 });
  if (existingHeroBanners.length < 4) {
    for (const def of heroDefaults) {
      const existsAtOrder = existingHeroBanners.some((b) => b.sortOrder === def.sortOrder);
      if (!existsAtOrder) {
        await BannerModel.create(def);
      }
    }
  }

  // Remove deprecated Haryana Dairy Farmers entry cleanly
  await TestimonialModel.deleteMany({
    $or: [{ videoUrl: /Lkdp34kR5_U/i }, { authorRole: 'Haryana Dairy Farmers' }],
  });

  const videoTestimonials = [
    {
      authorName: 'Best Cattle Feed Company in Punjab India | Know About Holstein Feeds',
      authorRole: 'Holstein Nutrition Overview',
      sortOrder: 1,
      rating: 5,
      videoUrl: 'https://youtu.be/ay6Cvy_Xj1k?si=cty3ALnjqhnMJ4MZ',
      quote: 'Overview of Holstein Feeds manufacturing quality, balanced nutrition, and dairy solutions.',
      isFeatured: true,
      isActive: true,
    },
    {
      authorName: 'Holstein Feeds का असली अनुभव, सुनिए Dr. Amrit Chaudhary से!',
      authorRole: 'Dr. Amrit Chaudhary • Dairy Veterinary Expert',
      sortOrder: 2,
      rating: 5,
      videoUrl: 'https://youtu.be/A3cpf_lbleQ?si=xuwU1UjHQWCzcONb',
      quote: 'Real field experience with Holstein Feeds shared by Dr. Amrit Chaudhary.',
      isFeatured: true,
      isActive: true,
    },
    {
      authorName: 'Success Story of Dairy Farmer Mr. Simranjeet Singh | Ambala | Holstein Feed',
      authorRole: 'Mr. Simranjeet Singh • Ambala Dairy Farmer',
      sortOrder: 3,
      rating: 5,
      videoUrl: 'https://youtu.be/do1-tNMZU3A?si=iJ08lkCZ-778KFiR',
      quote: 'Dairy farm productivity and herd health results in Ambala with Holstein Feed.',
      isFeatured: true,
      isActive: true,
    },
    {
      authorName: 'जब किसान बोले, तभी भरोसा बनता है! Holstein Feeds',
      authorRole: 'Farmer Testimonial • North India',
      sortOrder: 4,
      rating: 5,
      videoUrl: 'https://youtu.be/iBFXDF1F-4A?si=wBKaV7udKgb6B5aj',
      quote: 'Farmers sharing real trust and milk output improvements with Holstein Feeds.',
      isFeatured: true,
      isActive: true,
    },
    {
      authorName: 'दूध बढ़ाने का असली समाधान है – Holstein Feeds',
      authorRole: 'Holstein Customer Story',
      sortOrder: 5,
      rating: 5,
      videoUrl: 'https://youtu.be/TNKHpp6EY8U?si=d-a6Mzra7irXnzTa',
      quote: 'How balanced cattle nutrition drives higher milk yield and sustained lactation.',
      isFeatured: true,
      isActive: true,
    },
  ];

  for (const vt of videoTestimonials) {
    await TestimonialModel.findOneAndUpdate({ videoUrl: vt.videoUrl }, vt, { upsert: true });
  }

  if ((await TestimonialModel.countDocuments({ videoUrl: { $exists: false } })) === 0) {
    await TestimonialModel.insertMany([
      {
        authorName: 'Harpreet Singh',
        authorRole: 'Owner, Green Valley Dairy Farm',
        location: 'Ludhiana, Punjab',
        rating: 5,
        quote: 'Switching our 120-cow HF herd to Holstein Xtra Milk 8000 and Transition Pre-20 improved average daily yield to 22.5 L/cow with noticeably fewer post-calving metabolic issues.',
        isFeatured: false,
        isActive: true,
      },
      {
        authorName: 'Rajesh Bansal',
        authorRole: 'Authorized Dealer, Punjab Agro Distributors',
        location: 'Ludhiana, Punjab',
        rating: 5,
        quote: 'Consistent pellet quality, transparent pricing, and direct digital ordering make Holstein our fastest-moving dairy nutrition brand.',
        isFeatured: false,
        isActive: true,
      },
      {
        authorName: 'Dr. Amit Sharma',
        authorRole: 'Senior Dairy Veterinary Consultant',
        location: 'New Chandigarh',
        rating: 5,
        quote: 'Holstein Transition Wellness has significantly reduced clinical milk fever and improved early lactation recovery across the farms I supervise.',
        isFeatured: false,
        isActive: true,
      },
    ]);
  }

  await ensureCleanNomenclatureMigrated(true);
}

if (require.main === module) {
  connectDatabase()
    .then(() => runSeed())
    .then(() => {
      // eslint-disable-next-line no-console
      console.log('Holstein Enterprise database seeded successfully.');
      return disconnectDatabase();
    })
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

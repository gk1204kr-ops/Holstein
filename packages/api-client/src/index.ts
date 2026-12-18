import type {
  AddressDTO,
  AdminDashboardMetricsDTO,
  AnimalDTO,
  ApiResponse,
  AuthSessionResponse,
  AuthTokensDTO,
  AuthUserDTO,
  BannerDTO,
  BranchDTO,
  CartDTO,
  CategoryDTO,
  CmsSectionDTO,
  CouponValidationResultDTO,
  CustomerDTO,
  DealerDTO,
  EnquiryDTO,
  FarmDTO,
  LeadDTO,
  MedicineDTO,
  MilkCollectionDTO,
  MilkQualityRecordDTO,
  NotificationDTO,
  OrderDTO,
  OrganizationDTO,
  PaymentDTO,
  ProductDTO,
  PromotionDTO,
  QuotationDTO,
  RegionDTO,
  RoleDTO,
  StockMovementDTO,
  TestimonialDTO,
  VeterinaryRecordDTO,
} from '@holstein/shared-types';
import { buildQueryString, ClientApiError } from '@holstein/shared-utils';

export interface TokenStorageAdapter {
  getAccessToken: () => Promise<string | null> | string | null;
  getRefreshToken: () => Promise<string | null> | string | null;
  setTokens: (tokens: AuthTokensDTO) => Promise<void> | void;
  clearTokens: () => Promise<void> | void;
}

export interface ApiClientConfig {
  baseUrl: string;
  tokenStorage?: TokenStorageAdapter;
  timeoutMs?: number;
  onSessionExpired?: () => void;
}

export class HolsteinApiClient {
  private readonly baseUrl: string;
  private readonly tokenStorage?: TokenStorageAdapter;
  private readonly timeoutMs: number;
  private readonly onSessionExpired?: () => void;
  private refreshPromise: Promise<string | null> | null = null;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.tokenStorage = config.tokenStorage;
    this.timeoutMs = config.timeoutMs ?? 20000;
    this.onSessionExpired = config.onSessionExpired;
  }

  public async request<T>(
    path: string,
    options: RequestInit & { skipAuth?: boolean; _retried?: boolean } = {},
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    const headers = new Headers(options.headers);
    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    if (!options.skipAuth && this.tokenStorage) {
      const accessToken = await this.tokenStorage.getAccessToken();
      if (accessToken) {
        headers.set('Authorization', `Bearer ${accessToken}`);
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json') ? await response.json() : null;

      if (response.status === 401 && !options.skipAuth && !options._retried && this.tokenStorage) {
        const refreshedToken = await this.tryRefreshAccessToken();
        if (refreshedToken) {
          return this.request<T>(path, { ...options, _retried: true });
        }
        await this.tokenStorage.clearTokens();
        this.onSessionExpired?.();
      }

      if (!response.ok) {
        throw new ClientApiError({
          message: payload?.message || `Request failed with status ${response.status}`,
          status: response.status,
          code: payload?.code || 'HTTP_ERROR',
          details: payload?.errors,
        });
      }

      return payload as ApiResponse<T>;
    } catch (error) {
      if (error instanceof ClientApiError) {
        throw error;
      }
      const isAbort = error instanceof Error && error.name === 'AbortError';
      throw new ClientApiError({
        message: isAbort
          ? 'Server request timed out. Please verify backend connectivity.'
          : 'Unable to reach Holstein server. Please check your internet or backend status.',
        status: 0,
        code: isAbort ? 'TIMEOUT' : 'NETWORK_UNAVAILABLE',
        isNetworkError: true,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async tryRefreshAccessToken(): Promise<string | null> {
    if (!this.tokenStorage) return null;
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = (async () => {
      try {
        const refreshToken = await this.tokenStorage!.getRefreshToken();
        if (!refreshToken) return null;
        const res = await this.request<AuthSessionResponse>('/auth/refresh', {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify({ refreshToken }),
        });
        await this.tokenStorage!.setTokens(res.data.tokens);
        return res.data.tokens.accessToken;
      } catch {
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  // ==========================================================================
  // Auth Endpoints
  // ==========================================================================
  public readonly auth = {
    registerCustomer: (body: { name: string; username?: string; email: string; phone: string; password: string }) =>
      this.request<AuthSessionResponse>('/auth/customer/register', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(body),
      }),
    login: (body: { email: string; password: string; portal?: 'CUSTOMER' | 'EMPLOYEE' | 'DEALER'; fcmToken?: string }) =>
      this.request<AuthSessionResponse>('/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(body),
      }),
    me: () => this.request<AuthUserDTO>('/auth/me'),
    logout: (refreshToken?: string) =>
      this.request<null>('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      }),
    forgotPassword: (email: string) =>
      this.request<{
        resetRequested: boolean;
        emailDelivered?: boolean;
        deliveryProvider?: string;
        reason?: string;
      }>('/auth/forgot-password', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email }),
      }),
    resetPassword: (body: { token: string; newPassword: string }) =>
      this.request<null>('/auth/reset-password', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(body),
      }),
    changePassword: (body: { currentPassword: string; newPassword: string }) =>
      this.request<null>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    verifyEmail: (token: string) =>
      this.request<null>('/auth/verify-email', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ token }),
      }),
  };

  // ==========================================================================
  // Public Website & Catalog Endpoints
  // ==========================================================================
  public readonly catalog = {
    getProducts: (params: Record<string, unknown> = {}) =>
      this.request<ProductDTO[]>(`/products${buildQueryString(params)}`),
    getProductByIdOrSlug: (idOrSlug: string) => this.request<ProductDTO>(`/products/${idOrSlug}`),
    createProduct: (body: Record<string, unknown>) =>
      this.request<ProductDTO>('/products', { method: 'POST', body: JSON.stringify(body) }),
    updateProduct: (id: string, body: Record<string, unknown>) =>
      this.request<ProductDTO>(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteProduct: (id: string) => this.request<null>(`/products/${id}`, { method: 'DELETE' }),

    getCategories: (params: Record<string, unknown> = {}) =>
      this.request<CategoryDTO[]>(`/categories${buildQueryString(params)}`),
    createCategory: (body: Record<string, unknown>) =>
      this.request<CategoryDTO>('/categories', { method: 'POST', body: JSON.stringify(body) }),
    updateCategory: (id: string, body: Record<string, unknown>) =>
      this.request<CategoryDTO>(`/categories/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteCategory: (id: string) =>
      this.request<null>(`/categories/${id}`, { method: 'DELETE' }),

    getPromotions: (params: Record<string, unknown> = {}) =>
      this.request<PromotionDTO[]>(`/promotions${buildQueryString(params)}`),
    getActivePopups: () =>
      this.request<PromotionDTO[]>('/promotions/active-popup', { skipAuth: true }),
    createPromotion: (body: Record<string, unknown>) =>
      this.request<PromotionDTO>('/promotions', { method: 'POST', body: JSON.stringify(body) }),
    updatePromotion: (id: string, body: Record<string, unknown>) =>
      this.request<PromotionDTO>(`/promotions/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deletePromotion: (id: string) =>
      this.request<null>(`/promotions/${id}`, { method: 'DELETE' }),
  };

  public readonly cms = {
    getPublicSiteData: () =>
      this.request<{
        sections: Record<string, CmsSectionDTO>;
        banners: BannerDTO[];
        testimonials: TestimonialDTO[];
        featuredProducts: ProductDTO[];
        categories: CategoryDTO[];
        liveStats: { farmsCount: number; animalsCount: number; dealersCount: number; productsCount: number };
      }>('/cms/public', { skipAuth: true }),
    getSections: () => this.request<CmsSectionDTO[]>('/cms/sections'),
    upsertSection: (body: Record<string, unknown>) =>
      this.request<CmsSectionDTO>('/cms/sections', { method: 'PUT', body: JSON.stringify(body) }),
    getBanners: () => this.request<BannerDTO[]>('/banners'),
    createBanner: (body: Record<string, unknown>) =>
      this.request<BannerDTO>('/banners', { method: 'POST', body: JSON.stringify(body) }),
    updateBanner: (id: string, body: Record<string, unknown>) =>
      this.request<BannerDTO>(`/banners/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteBanner: (id: string) =>
      this.request<null>(`/banners/${id}`, { method: 'DELETE' }),
    getTestimonials: () => this.request<TestimonialDTO[]>('/testimonials'),
    createTestimonial: (body: Record<string, unknown>) =>
      this.request<TestimonialDTO>('/testimonials', { method: 'POST', body: JSON.stringify(body) }),
    updateTestimonial: (id: string, body: Record<string, unknown>) =>
      this.request<TestimonialDTO>(`/testimonials/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteTestimonial: (id: string) =>
      this.request<null>(`/testimonials/${id}`, { method: 'DELETE' }),
    uploadImage: (file: File | Blob, folder = 'holstein-banners') => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', folder);
      return this.request<{ secure_url: string; public_id: string; provider?: string }>(
        '/uploads/image',
        { method: 'POST', body: formData },
      );
    },
  };

  // ==========================================================================
  // Cart, Wishlist, Addresses, Orders & Payments
  // ==========================================================================
  public readonly commerce = {
    getCart: () => this.request<CartDTO>('/cart'),
    upsertCartItem: (productId: string, quantity: number) =>
      this.request<CartDTO>('/cart/items', {
        method: 'PUT',
        body: JSON.stringify({ productId, quantity }),
      }),
    removeCartItem: (productId: string) =>
      this.request<CartDTO>(`/cart/items/${productId}`, { method: 'DELETE' }),
    applyCoupon: (code: string) =>
      this.request<CartDTO>('/cart/coupon', { method: 'POST', body: JSON.stringify({ code }) }),
    removeCoupon: () => this.request<CartDTO>('/cart/coupon', { method: 'DELETE' }),
    validateCoupon: (code: string) =>
      this.request<CouponValidationResultDTO>('/promotions/validate', {
        method: 'POST',
        body: JSON.stringify({ code }),
      }),
    clearCart: () => this.request<CartDTO>('/cart', { method: 'DELETE' }),

    getWishlist: () => this.request<ProductDTO[]>('/wishlist'),
    toggleWishlist: (productId: string) =>
      this.request<{ wishlisted: boolean; items: ProductDTO[] }>(`/wishlist/toggle/${productId}`, {
        method: 'POST',
      }),

    getAddresses: () => this.request<AddressDTO[]>('/addresses'),
    createAddress: (body: Record<string, unknown>) =>
      this.request<AddressDTO>('/addresses', { method: 'POST', body: JSON.stringify(body) }),
    updateAddress: (id: string, body: Record<string, unknown>) =>
      this.request<AddressDTO>(`/addresses/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteAddress: (id: string) => this.request<null>(`/addresses/${id}`, { method: 'DELETE' }),

    requestQuotation: (body: { addressId?: string; couponCode?: string }) =>
      this.request<QuotationDTO>('/orders/quotation', { method: 'POST', body: JSON.stringify(body) }),
    createOrder: (body: Record<string, unknown>) =>
      this.request<{
        order: OrderDTO;
        razorpay?: { orderId: string; amount: number; currency: string; keyId: string; mode: 'LIVE' | 'TEST_CONFIG_MISSING' };
      }>('/orders', { method: 'POST', body: JSON.stringify(body) }),
    getMyOrders: (params: Record<string, unknown> = {}) =>
      this.request<OrderDTO[]>(`/orders/my${buildQueryString(params)}`),
    getOrders: (params: Record<string, unknown> = {}) =>
      this.request<OrderDTO[]>(`/orders${buildQueryString(params)}`),
    getOrderById: (id: string) => this.request<OrderDTO>(`/orders/${id}`),
    updateOrderStatus: (id: string, body: { status: string; note?: string }) =>
      this.request<OrderDTO>(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),

    verifyRazorpayPayment: (body: {
      orderId: string;
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    }) =>
      this.request<{ order: OrderDTO; payment: PaymentDTO }>('/payments/razorpay/verify', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    getPayments: (params: Record<string, unknown> = {}) =>
      this.request<PaymentDTO[]>(`/payments${buildQueryString(params)}`),
  };

  // ==========================================================================
  // Enterprise ERP, Dairy, Veterinary, Milk & CRM Endpoints
  // ==========================================================================
  public readonly erp = {
    getDashboardMetrics: (params: Record<string, unknown> = {}) =>
      this.request<AdminDashboardMetricsDTO>(`/reports/dashboard${buildQueryString(params)}`),

    getOrganizations: () => this.request<OrganizationDTO[]>('/organizations'),
    getRegions: () => this.request<RegionDTO[]>('/regions'),
    getBranches: () => this.request<BranchDTO[]>('/branches'),
    getRoles: () => this.request<RoleDTO[]>('/roles'),
    updateRolePermissions: (id: string, permissions: unknown[]) =>
      this.request<RoleDTO>(`/roles/${id}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissions }),
      }),

    getUsers: (params: Record<string, unknown> = {}) =>
      this.request<AuthUserDTO[]>(`/users${buildQueryString(params)}`),
    createUser: (body: Record<string, unknown>) =>
      this.request<AuthUserDTO>('/users', { method: 'POST', body: JSON.stringify(body) }),
    updateUser: (id: string, body: Record<string, unknown>) =>
      this.request<AuthUserDTO>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

    getCustomers: (params: Record<string, unknown> = {}) =>
      this.request<CustomerDTO[]>(`/customers${buildQueryString(params)}`),
    getDealers: (params: Record<string, unknown> = {}) =>
      this.request<DealerDTO[]>(`/dealers${buildQueryString(params)}`),
    createDealer: (body: Record<string, unknown>) =>
      this.request<DealerDTO>('/dealers', { method: 'POST', body: JSON.stringify(body) }),
    updateDealerStatus: (id: string, status: string) =>
      this.request<DealerDTO>(`/dealers/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),

    getInventoryMovements: (params: Record<string, unknown> = {}) =>
      this.request<StockMovementDTO[]>(`/inventory/movements${buildQueryString(params)}`),
    adjustStock: (body: Record<string, unknown>) =>
      this.request<ProductDTO>('/inventory/adjust', { method: 'POST', body: JSON.stringify(body) }),

    getFarms: (params: Record<string, unknown> = {}) =>
      this.request<FarmDTO[]>(`/farms${buildQueryString(params)}`),
    createFarm: (body: Record<string, unknown>) =>
      this.request<FarmDTO>('/farms', { method: 'POST', body: JSON.stringify(body) }),

    getAnimals: (params: Record<string, unknown> = {}) =>
      this.request<AnimalDTO[]>(`/animals${buildQueryString(params)}`),
    getAnimalById: (id: string) => this.request<AnimalDTO>(`/animals/${id}`),
    createAnimal: (body: Record<string, unknown>) =>
      this.request<AnimalDTO>('/animals', { method: 'POST', body: JSON.stringify(body) }),
    updateAnimal: (id: string, body: Record<string, unknown>) =>
      this.request<AnimalDTO>(`/animals/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

    getVeterinaryRecords: (params: Record<string, unknown> = {}) =>
      this.request<VeterinaryRecordDTO[]>(`/veterinary${buildQueryString(params)}`),
    createVeterinaryRecord: (body: Record<string, unknown>) =>
      this.request<VeterinaryRecordDTO>('/veterinary', { method: 'POST', body: JSON.stringify(body) }),
    getMedicines: (params: Record<string, unknown> = {}) =>
      this.request<MedicineDTO[]>(`/medicines${buildQueryString(params)}`),

    getMilkCollections: (params: Record<string, unknown> = {}) =>
      this.request<MilkCollectionDTO[]>(`/milk-collections${buildQueryString(params)}`),
    createMilkCollection: (body: Record<string, unknown>) =>
      this.request<MilkCollectionDTO>('/milk-collections', { method: 'POST', body: JSON.stringify(body) }),

    getMilkQualityRecords: (params: Record<string, unknown> = {}) =>
      this.request<MilkQualityRecordDTO[]>(`/milk-quality${buildQueryString(params)}`),
    createMilkQualityRecord: (body: Record<string, unknown>) =>
      this.request<MilkQualityRecordDTO>('/milk-quality', { method: 'POST', body: JSON.stringify(body) }),

    getLeads: (params: Record<string, unknown> = {}) =>
      this.request<LeadDTO[]>(`/leads${buildQueryString(params)}`),
    createLead: (body: Record<string, unknown>) =>
      this.request<LeadDTO>('/leads', { method: 'POST', body: JSON.stringify(body) }),
    updateLead: (id: string, body: Record<string, unknown>) =>
      this.request<LeadDTO>(`/leads/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

    submitEnquiry: (body: Record<string, unknown>) =>
      this.request<EnquiryDTO>('/enquiries', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(body),
      }),
    getEnquiries: (params: Record<string, unknown> = {}) =>
      this.request<EnquiryDTO[]>(`/enquiries${buildQueryString(params)}`),

    getNotifications: () => this.request<NotificationDTO[]>('/notifications'),
    markNotificationRead: (id: string) =>
      this.request<NotificationDTO>(`/notifications/${id}/read`, { method: 'PATCH' }),
  };
}

export function createHolsteinApiClient(config: ApiClientConfig): HolsteinApiClient {
  return new HolsteinApiClient(config);
}

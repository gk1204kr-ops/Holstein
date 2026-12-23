import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const WISHLIST_PREFIX = 'holstein_mobile_wishlist_';
const POPUP_DISMISS_KEY = 'holstein_mobile_popup_dismissed_v1';

interface MobileUiState {
  wishlistIds: string[];
  dismissedPopupIds: Record<string, number>;
  loadForUser: (userId?: string) => Promise<void>;
  toggleWishlist: (userId: string | undefined, productId: string) => Promise<boolean>;
  dismissPopup: (popupId: string) => Promise<void>;
  isPopupDismissedRecently: (popupId: string, cooldownHours?: number) => boolean;
}

export const useMobileUiStore = create<MobileUiState>((set, get) => ({
  wishlistIds: [],
  dismissedPopupIds: {},

  loadForUser: async (userId) => {
    try {
      const [wishRaw, popupRaw] = await Promise.all([
        userId ? AsyncStorage.getItem(`${WISHLIST_PREFIX}${userId}`) : Promise.resolve(null),
        AsyncStorage.getItem(POPUP_DISMISS_KEY),
      ]);
      const wishlistIds = wishRaw ? (JSON.parse(wishRaw) as string[]) : [];
      const dismissedPopupIds = popupRaw ? (JSON.parse(popupRaw) as Record<string, number>) : {};
      set({
        wishlistIds: Array.isArray(wishlistIds) ? wishlistIds : [],
        dismissedPopupIds:
          dismissedPopupIds && typeof dismissedPopupIds === 'object' ? dismissedPopupIds : {},
      });
    } catch {
      set({ wishlistIds: [] });
    }
  },

  toggleWishlist: async (userId, productId) => {
    const current = get().wishlistIds;
    const exists = current.includes(productId);
    const next = exists
      ? current.filter((id) => id !== productId)
      : [...current, productId];
    set({ wishlistIds: next });
    if (userId) {
      await AsyncStorage.setItem(`${WISHLIST_PREFIX}${userId}`, JSON.stringify(next)).catch(
        () => undefined,
      );
    }
    return !exists;
  },

  dismissPopup: async (popupId) => {
    const next = {
      ...get().dismissedPopupIds,
      [popupId]: Date.now(),
    };
    set({ dismissedPopupIds: next });
    await AsyncStorage.setItem(POPUP_DISMISS_KEY, JSON.stringify(next)).catch(() => undefined);
  },

  isPopupDismissedRecently: (popupId, cooldownHours = 12) => {
    const ts = get().dismissedPopupIds[popupId];
    if (!ts) return false;
    return Date.now() - ts < cooldownHours * 60 * 60 * 1000;
  },
}));

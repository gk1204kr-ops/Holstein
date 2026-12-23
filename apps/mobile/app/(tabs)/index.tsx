import React from 'react';
import { resolveMobilePersona } from '../../src/lib/rbac';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';
import CustomerHomeView from '../../src/screens/CustomerHomeView';
import StaffDashboardView from '../../src/screens/StaffDashboardView';

export default function MobileHomeOrDashboardScreen() {
  const user = useMobileAuthStore((s) => s.user);
  const persona = resolveMobilePersona(user?.roleCode);

  if (persona === 'CUSTOMER') {
    return <CustomerHomeView />;
  }

  return <StaffDashboardView />;
}

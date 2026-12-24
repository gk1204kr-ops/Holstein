import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Bell,
  ChevronRight,
  Clock,
  Edit3,
  Heart,
  Info,
  KeyRound,
  MapPin,
  MessageSquarePlus,
  Package,
  ShieldCheck,
  Sprout,
} from 'lucide-react-native';
import { colors } from '@holstein/design-tokens';
import { mobileApiClient } from '../../src/lib/api';
import { toFriendlyError } from '../../src/lib/errors';
import { getPersonaLabel, isStaffPersona } from '../../src/lib/rbac';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';
import {
  AppCard,
  brandTheme,
  FormModal,
  LabeledInput,
  OutlineButton,
  ScreenContainer,
  StatusBadge,
} from '../../src/components/AppUI';

export default function MobileProfileScreen() {
  const router = useRouter();
  const { user, logout, refreshUser } = useMobileAuthStore();
  const isStaff = isStaffPersona(user);

  const [editModal, setEditModal] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');

  const [pwModal, setPwModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const notificationsQuery = useQuery({
    queryKey: ['mobile-notifications-badge', user?._id],
    queryFn: () => mobileApiClient.erp.getNotifications().then((r) => r.data),
    enabled: Boolean(user),
  });

  const unreadCount =
    notificationsQuery.data?.filter((n) => !n.isRead).length ?? 0;

  const updateProfileMut = useMutation({
    mutationFn: () =>
      mobileApiClient.auth.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
      }),
    onSuccess: async () => {
      await refreshUser();
      setEditModal(false);
      Alert.alert('Profile Updated', 'Your profile details have been saved.');
    },
    onError: (err) => Alert.alert('Update Failed', toFriendlyError(err)),
  });

  const changePasswordMut = useMutation({
    mutationFn: () =>
      mobileApiClient.auth.changePassword({
        currentPassword,
        newPassword,
      }),
    onSuccess: () => {
      setPwModal(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Password Changed', 'Your password has been updated.');
    },
    onError: (err) => Alert.alert('Password Error', toFriendlyError(err)),
  });

  const enabledModules = Object.entries(user?.permissions || {})
    .filter(([, acts]) => Array.isArray(acts) && acts.length > 0)
    .map(([mod]) => mod.replace(/_/g, ' '));

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/login');
        },
      },
    ]);
  };

  return (
    <ScreenContainer
      title="Profile & Settings"
      subtitle={getPersonaLabel(user)}
      refreshing={notificationsQuery.isRefetching}
      onRefresh={() => {
        refreshUser();
        notificationsQuery.refetch();
      }}
    >
      {/* Account Summary Card — Zero internal URLs */}
      <AppCard>
        <View style={styles.profileTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(user?.name || 'H').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <StatusBadge label={getPersonaLabel(user)} tone="gold" />
            <Text style={styles.name}>{user?.name}</Text>
            <Text style={styles.email}>{user?.email}</Text>
            {user?.phone ? <Text style={styles.phone}>{user.phone}</Text> : null}
          </View>
          <Pressable
            onPress={() => {
              setName(user?.name || '');
              setPhone(user?.phone || '');
              setEditModal(true);
            }}
            style={styles.editIcon}
          >
            <Edit3 size={18} color={colors.primary} />
          </Pressable>
        </View>
      </AppCard>

      {/* Menu Links */}
      <AppCard style={{ padding: 0, overflow: 'hidden' }}>
        {!isStaff ? (
          <>
            <MenuRow
              icon={<MapPin size={19} color={colors.primary} />}
              title="Saved Addresses"
              subtitle="Add, edit, or set default delivery address"
              onPress={() => router.push('/addresses')}
            />
            <MenuRow
              icon={<Heart size={19} color={colors.error} />}
              title="My Wishlist"
              subtitle="Saved cattle nutrition products"
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/catalog',
                  params: { wishlistOnly: '1' },
                })
              }
            />
            <MenuRow
              icon={<Package size={19} color={colors.secondary} />}
              title="My Orders"
              subtitle="Track orders, download summary & reorder"
              onPress={() => router.push('/(tabs)/orders')}
            />
            <MenuRow
              icon={<Info size={19} color={colors.primary} />}
              title="About Holstein India"
              subtitle="Our Mission, Our Vision & MMC Group heritage"
              onPress={() => router.push('/about')}
            />
            <MenuRow
              icon={<Sprout size={19} color={colors.primary} />}
              title="Breed & Nutritious Feed Guide"
              subtitle="Balanced ration programs & Holstein breed standards"
              onPress={() => router.push('/nutritious-feed')}
            />
            <MenuRow
              icon={<MessageSquarePlus size={19} color={colors.secondary} />}
              title="Dealership & Veterinary Enquiry"
              subtitle="Apply for dealership or connect with farm advisory"
              onPress={() => router.push('/enquiry')}
            />
          </>
        ) : (
          <MenuRow
            icon={<Clock size={19} color={colors.primary} />}
            title="Attendance, Leave & Holidays"
            subtitle="Daily check-in/out, leave applications & holiday calendar"
            onPress={() => router.push('/hrm')}
          />
        )}

        <MenuRow
          icon={<Bell size={19} color={colors.info} />}
          title={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
          subtitle="Alerts, order updates & reminders"
          onPress={() => router.push('/notifications')}
        />

        <MenuRow
          icon={<KeyRound size={19} color={colors.textSecondary} />}
          title="Change Password"
          subtitle="Update your account password securely"
          onPress={() => setPwModal(true)}
          last
        />
      </AppCard>

      {isStaff && enabledModules.length > 0 ? (
        <AppCard>
          <View style={styles.permHeader}>
            <ShieldCheck size={17} color={colors.primary} />
            <Text style={styles.permTitle}>Assigned Permissions ({enabledModules.length})</Text>
          </View>
          <Text style={styles.permSub}>
            Controlled centrally via Admin Panel. Pull down on this screen to sync role updates.
          </Text>
          <View style={styles.permGrid}>
            {enabledModules.slice(0, 12).map((m) => (
              <View key={m} style={styles.permPill}>
                <Text style={styles.permPillText}>{m}</Text>
              </View>
            ))}
          </View>
        </AppCard>
      ) : null}

      <OutlineButton
        label="Sign Out"
        danger
        onPress={handleLogout}
        style={{ marginTop: 4 }}
      />

      {/* Edit Profile Modal */}
      <FormModal
        visible={editModal}
        title="Edit Profile"
        onClose={() => setEditModal(false)}
        submitLabel="Save Changes"
        submitting={updateProfileMut.isPending}
        onSubmit={() => {
          if (name.trim().length < 2) {
            Alert.alert('Validation', 'Name must be at least 2 characters.');
            return;
          }
          updateProfileMut.mutate();
        }}
      >
        <LabeledInput label="Full Name" required value={name} onChangeText={setName} />
        <LabeledInput
          label="Phone Number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
      </FormModal>

      {/* Change Password Modal */}
      <FormModal
        visible={pwModal}
        title="Change Password"
        onClose={() => setPwModal(false)}
        submitLabel="Update Password"
        submitting={changePasswordMut.isPending}
        onSubmit={() => {
          if (!currentPassword) {
            Alert.alert('Required', 'Enter your current password.');
            return;
          }
          if (
            newPassword.length < 8 ||
            !/[a-zA-Z]/.test(newPassword) ||
            !/[0-9]/.test(newPassword) ||
            !/[^a-zA-Z0-9]/.test(newPassword)
          ) {
            Alert.alert(
              'Weak Password',
              'New password needs 8+ chars with letters, numbers & a special character.',
            );
            return;
          }
          if (newPassword !== confirmPassword) {
            Alert.alert('Mismatch', 'New passwords do not match.');
            return;
          }
          changePasswordMut.mutate();
        }}
      >
        <LabeledInput
          label="Current Password"
          required
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secureTextEntry
        />
        <LabeledInput
          label="New Password"
          required
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
        />
        <LabeledInput
          label="Confirm New Password"
          required
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
        />
      </FormModal>
    </ScreenContainer>
  );
}

function MenuRow({
  icon,
  title,
  subtitle,
  onPress,
  last,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.menuRow,
        !last && { borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
      ]}
    >
      <View style={styles.menuIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSub}>{subtitle}</Text>
      </View>
      <ChevronRight size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
  },
  name: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginTop: 5,
  },
  email: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  phone: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  editIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: brandTheme.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  menuSub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 1,
  },
  permHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  permTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  permSub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
    marginBottom: 10,
  },
  permGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  permPill: {
    backgroundColor: brandTheme.greenSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  permPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'capitalize',
  },
});

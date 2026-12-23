import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { colors } from '@holstein/design-tokens';
import { useMobileAuthStore } from '../src/store/mobileAuthStore';

export default function IndexGateScreen() {
  const { user, isHydrated } = useMobileAuthStore();

  if (!isHydrated) {
    return (
      <View style={styles.container}>
        <Image source={require('../assets/logo.png')} style={styles.logo} resizeMode="contain" />
        <Text style={styles.brand}>Holstein Nutrition</Text>
        <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: 14 }} />
      </View>
    );
  }

  return <Redirect href={user ? '/(tabs)' : '/login'} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: 24,
  },
  logo: {
    width: 96,
    height: 96,
    borderRadius: 22,
  },
  brand: {
    marginTop: 14,
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
});

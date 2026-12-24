import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Haptics from 'expo-haptics';
import { Lock, Fingerprint, ShieldAlert, Unlock } from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { VaultConfig } from '../types/vault';
import { deriveKey } from '../crypto/cryptoUtils';
import { verifyTOTPCode } from '../totp/totp';

interface LockScreenProps {
  config: VaultConfig;
  onUnlock: (derivedKey: string) => void;
}

export default function LockScreen({ config, onUnlock }: LockScreenProps) {
  const [masterPassword, setMasterPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [loading, setLoading] = useState(false);

  const handleUnlock = async () => {
    if (!masterPassword) {
      Alert.alert('Required', 'Please enter your master password.');
      return;
    }
    if (config.totpEnabled && !verifyTOTPCode(config.totpSecret, totpCode)) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setAttempts((a) => a + 1);
      Alert.alert('2FA Failed', 'Invalid Google Authenticator code.');
      return;
    }

    setLoading(true);
    try {
      const derivedKey = await deriveKey(masterPassword, config.salt);
      const checkHash = await deriveKey(derivedKey, config.salt, 100);
      if (checkHash !== config.masterHash) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setAttempts((a) => a + 1);
        Alert.alert('Access Denied', 'Incorrect master password.');
        return;
      }

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onUnlock(derivedKey);
    } finally {
      setLoading(false);
    }
  };

  const handleBiometric = async () => {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHardware || !isEnrolled) {
      Alert.alert('Unavailable', 'Biometric authentication is not set up on this device.');
      return;
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock VaultKey',
      fallbackLabel: 'Use Master Password',
    });
    if (result.success) {
      Alert.alert(
        'Biometric Verified',
        'Please enter your Master Password to derive the decryption key.'
      );
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.lockCircle}>
          <Lock size={34} color={COLORS.primary} />
        </View>
        <Text style={styles.title}>Vault Locked</Text>
        <Text style={styles.subtitle}>Welcome back, {config.ownerName}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Master Password</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter master password"
          placeholderTextColor={COLORS.textMuted}
          secureTextEntry
          value={masterPassword}
          onChangeText={setMasterPassword}
        />

        {config.totpEnabled && (
          <>
            <Text style={styles.label}>Google Authenticator 2FA Code</Text>
            <TextInput
              style={[styles.input, styles.codeInput]}
              placeholder="000000"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
              maxLength={6}
              value={totpCode}
              onChangeText={setTotpCode}
            />
          </>
        )}

        {attempts > 0 && (
          <View style={styles.warningRow}>
            <ShieldAlert size={14} color={COLORS.danger} />
            <Text style={styles.warningText}>
              {attempts} failed unlock attempt{attempts > 1 ? 's' : ''}
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.unlockBtn, loading && { opacity: 0.6 }]}
          onPress={handleUnlock}
          disabled={loading}
        >
          <Unlock size={18} color={COLORS.bg} />
          <Text style={styles.unlockBtnText}>
            {loading ? 'Decrypting...' : 'Unlock Vault'}
          </Text>
        </TouchableOpacity>

        {config.biometricEnabled && (
          <TouchableOpacity style={styles.bioBtn} onPress={handleBiometric}>
            <Fingerprint size={20} color={COLORS.primary} />
            <Text style={styles.bioBtnText}>Verify with Face ID / Fingerprint</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    justifyContent: 'center',
    padding: 24,
  },
  header: { alignItems: 'center', marginBottom: 28 },
  lockCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.primaryDim,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, marginTop: 4 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6, marginTop: 10 },
  input: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    padding: 14,
    color: COLORS.text,
    fontSize: 15,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  codeInput: {
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 8,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  warningText: { color: COLORS.danger, fontSize: 12, fontWeight: '600' },
  unlockBtn: {
    marginTop: 22,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  unlockBtnText: { color: COLORS.bg, fontSize: 16, fontWeight: '700' },
  bioBtn: {
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bioBtnText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },
});

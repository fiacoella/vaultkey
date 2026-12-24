import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { ShieldCheck, KeyRound, QrCode, Copy, ArrowRight, CheckCircle2 } from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { calculatePasswordStrength, deriveKey, generateRandomHex } from '../crypto/cryptoUtils';
import { buildGoogleAuthURI, generateTOTPSecret, verifyTOTPCode } from '../totp/totp';
import { VaultConfig } from '../types/vault';
import { saveVaultConfig, saveVaultEntries } from '../storage/vaultStorage';

interface SetupScreenProps {
  onComplete: (config: VaultConfig, derivedKey: string) => void;
}

export default function SetupScreen({ onComplete }: SetupScreenProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [masterPassword, setMasterPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [loading, setLoading] = useState(false);

  const strength = calculatePasswordStrength(masterPassword);

  const handleNextStep = async () => {
    if (!ownerName.trim() || !ownerEmail.trim()) {
      Alert.alert('Missing Info', 'Please enter your name and email.');
      return;
    }
    if (masterPassword.length < 8) {
      Alert.alert('Weak Password', 'Master password must be at least 8 characters.');
      return;
    }
    if (masterPassword !== confirmPassword) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }
    const secret = await generateTOTPSecret();
    setTotpSecret(secret);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setStep(2);
  };

  const handleCopySecret = async () => {
    await Clipboard.setStringAsync(totpSecret);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('Copied', 'Secret key copied to clipboard.');
  };

  const handleFinishSetup = async () => {
    if (!verifyTOTPCode(totpSecret, totpCode)) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        'Invalid 2FA Code',
        'The 6-digit code does not match Google Authenticator. Please check your device time and try again.'
      );
      return;
    }

    setLoading(true);
    try {
      const salt = await generateRandomHex(16);
      const derivedKey = await deriveKey(masterPassword, salt);
      const masterHash = await deriveKey(derivedKey, salt, 100);

      const config: VaultConfig = {
        isInitialized: true,
        masterHash,
        salt,
        totpSecret,
        totpEnabled: true,
        biometricEnabled: false,
        autoLockSeconds: 120,
        ownerName: ownerName.trim(),
        ownerEmail: ownerEmail.trim(),
        allowedMembers: [
          {
            id: 'owner-1',
            name: ownerName.trim(),
            email: ownerEmail.trim(),
            role: 'owner',
            addedAt: Date.now(),
          },
        ],
      };

      await saveVaultConfig(config);
      await saveVaultEntries([], derivedKey);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onComplete(config, derivedKey);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.iconBadge}>
          <ShieldCheck size={36} color={COLORS.primary} />
        </View>
        <Text style={styles.title}>VaultKey</Text>
        <Text style={styles.subtitle}>
          Zero-knowledge password vault with Google Authenticator 2FA
        </Text>
      </View>

      {step === 1 ? (
        <View style={styles.card}>
          <Text style={styles.stepLabel}>STEP 1 OF 2 • MASTER VAULT</Text>
          <Text style={styles.cardTitle}>Create Your Master Password</Text>

          <Text style={styles.label}>Your Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Alex Morgan"
            placeholderTextColor={COLORS.textMuted}
            value={ownerName}
            onChangeText={setOwnerName}
          />

          <Text style={styles.label}>Your Email</Text>
          <TextInput
            style={styles.input}
            placeholder="alex@example.com"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            value={ownerEmail}
            onChangeText={setOwnerEmail}
          />

          <Text style={styles.label}>Master Password</Text>
          <TextInput
            style={styles.input}
            placeholder="Minimum 8 characters"
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry
            value={masterPassword}
            onChangeText={setMasterPassword}
          />

          {masterPassword.length > 0 && (
            <View style={styles.strengthRow}>
              <View style={styles.strengthBarBg}>
                <View
                  style={[
                    styles.strengthBarFill,
                    { width: `${strength.score}%`, backgroundColor: strength.color },
                  ]}
                />
              </View>
              <Text style={[styles.strengthText, { color: strength.color }]}>
                {strength.label}
              </Text>
            </View>
          )}

          <Text style={styles.label}>Confirm Master Password</Text>
          <TextInput
            style={styles.input}
            placeholder="Re-enter master password"
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry
            value={confirmPassword}
            onChangeText={setConfirmPassword}
          />

          <TouchableOpacity style={styles.primaryBtn} onPress={handleNextStep}>
            <KeyRound size={18} color={COLORS.bg} />
            <Text style={styles.primaryBtnText}>Continue to 2FA Setup</Text>
            <ArrowRight size={18} color={COLORS.bg} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.stepLabel}>STEP 2 OF 2 • GOOGLE AUTHENTICATOR</Text>
          <Text style={styles.cardTitle}>Pair Two-Factor Authentication</Text>
          <Text style={styles.helperText}>
            Scan this QR code with the Google Authenticator app on your phone, or copy the setup key.
          </Text>

          <View style={styles.qrContainer}>
            <QRCode
              value={buildGoogleAuthURI(ownerEmail, totpSecret)}
              size={180}
              backgroundColor="#FFFFFF"
              color="#0A0E1A"
            />
          </View>

          <TouchableOpacity style={styles.secretBox} onPress={handleCopySecret}>
            <QrCode size={16} color={COLORS.primary} />
            <Text style={styles.secretText} numberOfLines={1}>
              {totpSecret}
            </Text>
            <Copy size={16} color={COLORS.textSecondary} />
          </TouchableOpacity>

          <Text style={styles.label}>Enter 6-Digit Code from Google Authenticator</Text>
          <TextInput
            style={[styles.input, styles.codeInput]}
            placeholder="000000"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="number-pad"
            maxLength={6}
            value={totpCode}
            onChangeText={setTotpCode}
          />

          <TouchableOpacity
            style={[styles.primaryBtn, loading && { opacity: 0.6 }]}
            onPress={handleFinishSetup}
            disabled={loading}
          >
            <CheckCircle2 size={18} color={COLORS.bg} />
            <Text style={styles.primaryBtnText}>
              {loading ? 'Encrypting Vault...' : 'Verify & Create Vault'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 24, paddingTop: 60, paddingBottom: 40 },
  header: { alignItems: 'center', marginBottom: 28 },
  iconBadge: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: COLORS.primaryDim,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 30, fontWeight: '800', color: COLORS.text, letterSpacing: 0.5 },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 280,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  cardTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6, marginTop: 12 },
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
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 8,
  },
  strengthRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 10 },
  strengthBarBg: {
    flex: 1,
    height: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 3,
    overflow: 'hidden',
  },
  strengthBarFill: { height: '100%', borderRadius: 3 },
  strengthText: { fontSize: 12, fontWeight: '700' },
  primaryBtn: {
    marginTop: 24,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: COLORS.bg, fontSize: 16, fontWeight: '700' },
  helperText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19, marginBottom: 16 },
  qrContainer: {
    alignSelf: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 16,
  },
  secretBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceElevated,
    padding: 12,
    borderRadius: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  secretText: { flex: 1, color: COLORS.text, fontFamily: 'monospace', fontSize: 13 },
});

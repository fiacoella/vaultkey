# VaultKey — Cross-Platform Password Manager (Android & iOS)

A zero-knowledge, visually engaging password manager built with **React Native (Expo)** for **Android and iOS**, featuring **Google Authenticator 2FA (RFC 6238 TOTP)**, hardware-backed secure storage, and encrypted sharing.

## Features

- **Cross-Platform (Android & iOS)**: Built with Expo SDK 52, supporting Face ID / Touch ID / Fingerprint, haptic feedback, and dark-mode-first UI.
- **Zero-Knowledge Encryption**: Master password is stretched with iterated SHA-256 + random salt; vault entries are encrypted with an authenticated keystream + integrity MAC and stored in `expo-secure-store` (iOS Keychain / Android Keystore).
- **Google Authenticator 2FA**:
  - Generates a 160-bit Base32 secret and scannable `otpauth://` QR code during onboarding.
  - Verifies 6-digit TOTP codes (HMAC-SHA1, 30s window, ±1 step skew tolerance) on every unlock.
- **Trusted Access & Encrypted Sharing**:
  - Maintain a **Trusted Access List** of authorized members.
  - Export/import **Zero-Knowledge Share Bundles** encrypted with a one-time passphrase so only people you share it with can decrypt.
- **Password Health & Generator**:
  - Live strength meter (`Weak`, `Fair`, `Strong`, `Vault-Grade`) and vault-wide health banner.
  - 1-click cryptographically random password generator.
  - Auto-lock when the app moves to the background.

## Easy Installation & Running

1. **Install Node.js (LTS)** from [nodejs.org](https://nodejs.org/).
2. **Install dependencies**:
   ```bash
   npm install
   ```
3. **Run on Android & iOS instantly**:
   ```bash
   npx expo start
   ```
   - Scan the QR code with **Expo Go** on your iPhone (Camera app) or Android (Expo Go app).
4. **Build standalone `.apk` / `.ipa`** (optional):
   ```bash
   npx eas build --platform all
   ```

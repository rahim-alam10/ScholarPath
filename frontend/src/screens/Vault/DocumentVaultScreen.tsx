import { useCallback, useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { File } from 'expo-file-system';
import { Button } from '../../components/common/Controls';
import { MainLayout } from '../../components/common/ScreenLayout';
import { colors } from '../../config/theme';
import { styles } from '../../theme/styles';
import {
  addVaultDocument,
  listVaultDocuments,
  removeVaultDocument,
} from '../../utils/vaultStorage';
import type { VaultDocument } from '../../utils/vaultStorage';

const VAULT_LOCK_KEY = 'pathready.vaultLock';

export default function DocumentVaultScreen() {
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(true);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [error, setError] = useState('');

  const unlockVault = useCallback(async () => {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock your PathReady document vault',
      cancelLabel: 'Cancel',
    });
    if (result.success) setLocked(false);
    return result.success;
  }, []);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setDocuments(await listVaultDocuments());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load your document vault.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (Platform.OS === 'web') {
      return () => { active = false; };
    }
    async function initialize() {
      try {
        const enabled = await SecureStore.getItemAsync(VAULT_LOCK_KEY);
        const shouldLock = enabled === 'true';
        if (!active) return;
        setLockEnabled(shouldLock);
        if (shouldLock) {
          if (!await unlockVault()) return;
        } else {
          setLocked(false);
        }
        await loadDocuments();
      } catch (initializeError) {
        if (active) {
          setError(initializeError instanceof Error
            ? initializeError.message
            : 'Unable to open your document vault.');
        }
      }
    }
    void initialize();
    return () => { active = false; };
  }, [loadDocuments, unlockVault]);

  const savePickedFile = async (uri: string, name: string, mimeType: string) => {
    setBusy(true);
    setError('');
    try {
      await addVaultDocument(uri, name, mimeType);
      await loadDocuments();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save this file.');
    } finally {
      setBusy(false);
    }
  };

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        type: '*/*',
      });
      if (!result.canceled) {
        const asset = result.assets[0];
        await savePickedFile(asset.uri, asset.name, asset.mimeType ?? 'application/octet-stream');
      }
    } catch (pickerError) {
      setError(pickerError instanceof Error ? pickerError.message : 'Unable to choose a file.');
    }
  };

  const scanDocument = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError('Camera permission is needed to scan a document.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
      });
      if (!result.canceled) {
        const asset = result.assets[0];
        await savePickedFile(asset.uri, asset.fileName ?? `document-scan-${Date.now()}.jpg`, asset.mimeType ?? 'image/jpeg');
      }
    } catch (cameraError) {
      setError(cameraError instanceof Error ? cameraError.message : 'Unable to scan a document.');
    }
  };

  const toggleLock = async () => {
    if (lockEnabled) {
      await SecureStore.deleteItemAsync(VAULT_LOCK_KEY);
      setLockEnabled(false);
      return;
    }
    const [hasHardware, isEnrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    if (!hasHardware || !isEnrolled) {
      setError('Set up Face ID, Touch ID, or device biometrics before enabling the vault lock.');
      return;
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Confirm biometric access for your document vault',
      cancelLabel: 'Cancel',
    });
    if (result.success) {
      await SecureStore.setItemAsync(VAULT_LOCK_KEY, 'true');
      setLockEnabled(true);
      setLocked(false);
    }
  };

  const openDocument = async (document: VaultDocument) => {
    try {
      const file = new File(document.uri);
      if (await File.canPreview(file, { mimeType: document.mimeType })) {
        await file.preview({ title: document.name, mimeType: document.mimeType });
      } else {
        setError('This file type cannot be previewed on this device.');
      }
    } catch (previewError) {
      setError(previewError instanceof Error ? previewError.message : 'Unable to open this document.');
    }
  };

  const deleteDocument = async (document: VaultDocument) => {
    try {
      await removeVaultDocument(document);
      setDocuments((current) => current.filter((entry) => entry.id !== document.id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to remove this document.');
    }
  };

  const handleUnlock = async () => {
    try {
      if (await unlockVault()) await loadDocuments();
    } catch (unlockError) {
      setError(unlockError instanceof Error ? unlockError.message : 'Unable to unlock your document vault.');
    }
  };

  if (Platform.OS === 'web') {
    return (
      <MainLayout title="Document vault" onBack={() => router.back()}>
        <Text style={styles.heading}>Document vault requires a mobile device</Text>
        <Text style={styles.mutedText}>
          Local file storage and biometric locking are available in the iOS and Android apps.
        </Text>
      </MainLayout>
    );
  }

  if (locked) {
    return (
      <MainLayout title="Document vault" onBack={() => router.back()}>
        <Text style={styles.heading}>Your vault is locked</Text>
        <Text style={styles.mutedText}>Use your device biometrics to view locally stored documents.</Text>
        {error ? <Text accessibilityRole="alert" style={styles.formError}>{error}</Text> : null}
        <Button label="Unlock vault" onPress={() => { void handleUnlock(); }} />
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Document vault" onBack={() => router.back()}>
      <Text style={styles.heading}>Your private document vault</Text>
      <Text style={styles.mutedText}>
        Files are copied to this device and indexed locally. They are not uploaded to PathReady.
      </Text>
      {error ? <Text accessibilityRole="alert" style={styles.formError}>{error}</Text> : null}
      <Button label={busy ? 'Saving…' : 'Add a document'} onPress={() => { void pickDocument(); }} disabled={busy} />
      <Button label="Scan with camera" variant="outline" onPress={() => { void scanDocument(); }} disabled={busy} />
      <Button
        label={lockEnabled ? 'Disable biometric lock' : 'Enable biometric lock'}
        variant="outline"
        onPress={() => { void toggleLock(); }}
      />
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Stored on this device</Text>
        {loading ? <Text style={styles.mutedText}>Loading documents…</Text> : null}
        {!loading && documents.length === 0 ? (
          <Text style={styles.mutedText}>No documents yet. Add a transcript, CV, or ID document.</Text>
        ) : null}
        {documents.map((document) => (
          <View key={document.id} style={{ gap: 8, paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.border }}>
            <Text style={styles.bodyStrong}>{document.name}</Text>
            <Text style={styles.smallMuted}>{new Date(document.createdAt).toLocaleDateString()}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button label="Open" variant="outline" onPress={() => { void openDocument(document); }} />
              </View>
              <View style={{ flex: 1 }}>
                <Button label="Delete" variant="outline" onPress={() => { void deleteDocument(document); }} />
              </View>
            </View>
          </View>
        ))}
      </View>
    </MainLayout>
  );
}

// src/components/QrScanner.js — full-screen camera QR reader (machine stickers, member passes at
// the entrance), with a typed-code box for when the camera can't read it.
import { useEffect, useRef, useState } from 'react';
import { Modal, View, StyleSheet } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt, Field, Button, IconBtn, Row, C, S } from '../ui';
import { tl } from '../i18n';

export default function QrScanner({ open, title = tl('Scan QR code'), manualLabel = tl('Or type the code'), onResult, onClose, continuous = false }) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [manual, setManual] = useState('');
  const done = useRef(false);
  const lastText = useRef({ text: '', at: 0 });

  useEffect(() => { if (open) { done.current = false; setManual(''); } }, [open]);
  useEffect(() => { if (open && permission && !permission.granted && permission.canAskAgain) requestPermission(); }, [open, permission]); // eslint-disable-line react-hooks/exhaustive-deps

  const scanned = ({ data }) => {
    const text = String(data || '').trim();
    if (!text) return;
    if (continuous) {
      // The same code twice within 3 s is one scan (the camera sees it in every frame).
      if (lastText.current.text === text && Date.now() - lastText.current.at < 3000) return;
      lastText.current = { text, at: Date.now() };
      onResult(text);
      return;
    }
    if (done.current) return;
    done.current = true;
    onResult(text);
  };

  return (
    <Modal visible={!!open} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {permission?.granted ? (
          <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={scanned} />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: S.lg, gap: S.md }}>
            <Txt style={{ textAlign: 'center' }}>{permission && !permission.canAskAgain
              ? tl('Camera permission was denied. Allow camera access in the phone settings, or type the code.')
              : tl('Smart Gym needs the camera to read QR codes.')}</Txt>
            {permission?.canAskAgain !== false ? <Button title={tl('Allow camera')} icon="photo-camera" onPress={requestPermission} /> : null}
          </View>
        )}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <View style={{ width: 240, height: 240, borderWidth: 3, borderColor: C.primaryContainer, borderRadius: 18 }} />
        </View>
        <Row style={{ position: 'absolute', top: insets.top + 8, left: 8, right: 8, justifyContent: 'space-between' }}>
          <Txt v="headlineMd" upper style={{ flex: 1, marginStart: 8 }}>{title}</Txt>
          <IconBtn icon="close" color="#fff" size={28} onPress={onClose} label={tl('Close')} />
        </Row>
        <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: S.md, paddingBottom: insets.bottom + S.md, backgroundColor: 'rgba(14,14,15,0.92)' }}>
          <Field label={manualLabel} value={manual} onChangeText={setManual} autoCapitalize="none" autoCorrect={false}
            onSubmitEditing={() => manual.trim() && onResult(manual.trim())}
            right={<Button title={tl('Go')} small onPress={() => manual.trim() && onResult(manual.trim())} style={{ marginEnd: 6 }} />} />
        </View>
      </View>
    </Modal>
  );
}

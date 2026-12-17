// src/ui/feedback.js — toasts, "are you sure?" and "type a reason" dialogs, callable from anywhere
// (toast.success('Saved'), await confirm({...}), await ask({...})). <FeedbackHost/> draws them.
import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, R, S } from './theme';
import { Txt, Button, Field, Icon } from './index';
import { tl } from '../i18n';
import { errorMessage } from '../utils/apiError';

let pushToast = () => {};
let openDialog = () => {};

const show = (kind) => (message, opts = {}) => pushToast({ id: opts.id || `${Date.now()}-${Math.random()}`, kind, message: String(message ?? ''), duration: opts.duration || (kind === 'error' ? 5000 : 3000) });
export const toast = { success: show('success'), error: show('error'), info: show('info') };
/** Shows the API error's message as a toast. */
export const toastError = (err, fallback) => toast.error(errorMessage(err, fallback));

/** Resolves true / false. */
export function confirm({ title, message, confirmText = tl('Confirm'), cancelText = tl('Cancel'), destructive = false }) {
  return new Promise((resolve) => openDialog({ type: 'confirm', title, message, confirmText, cancelText, destructive, resolve }));
}

/** Asks for text (a reason, a note). Resolves the text, or null when cancelled. */
export function ask({ title, message, placeholder, confirmText = tl('Confirm'), required = false, initial = '', multiline = true, keyboardType, destructive }) {
  return new Promise((resolve) => openDialog({ type: 'ask', title, message, placeholder, confirmText, required, initial, multiline, keyboardType, destructive, resolve }));
}

const TONE = { success: { icon: 'check-circle', color: C.success }, error: { icon: 'error', color: C.error }, info: { icon: 'info', color: C.info } };

function ToastItem({ t, onDone }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const id = setTimeout(() => Animated.timing(a, { toValue: 0, duration: 180, useNativeDriver: true }).start(onDone), t.duration);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tone = TONE[t.kind] || TONE.info;
  return (
    <Animated.View style={[styles.toast, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }]}>
      <Pressable onPress={onDone} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name={tone.icon} size={20} color={tone.color} />
        <Txt style={{ flex: 1 }}>{t.message}</Txt>
      </Pressable>
    </Animated.View>
  );
}

export function FeedbackHost() {
  const insets = useSafeAreaInsets();
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    pushToast = (t) => setToasts((list) => [...list.filter((x) => x.id !== t.id), t].slice(-3));
    openDialog = (d) => { setText(d.initial || ''); setErr(''); setDialog(d); };
    return () => { pushToast = () => {}; openDialog = () => {}; };
  }, []);

  const close = (value) => { dialog?.resolve(value); setDialog(null); };
  const ok = () => {
    if (dialog.type === 'ask') {
      if (dialog.required && !text.trim()) { setErr(tl('This field is required.')); return; }
      close(text.trim());
    } else close(true);
  };

  return (
    <>
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 8, alignItems: 'center' }]}>
        {toasts.map((t) => <ToastItem key={t.id} t={t} onDone={() => setToasts((l) => l.filter((x) => x.id !== t.id))} />)}
      </View>
      <Modal visible={!!dialog} transparent animationType="fade" onRequestClose={() => close(dialog?.type === 'ask' ? null : false)} statusBarTranslucent>
        <View style={styles.backdrop}>
          {dialog ? (
            <View style={styles.dialog}>
              {dialog.title ? <Txt v="titleLg" style={{ marginBottom: 6 }}>{dialog.title}</Txt> : null}
              {dialog.message ? <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>{dialog.message}</Txt> : null}
              {dialog.type === 'ask' ? (
                <Field value={text} onChangeText={(v) => { setText(v); setErr(''); }} placeholder={dialog.placeholder}
                  multiline={dialog.multiline} keyboardType={dialog.keyboardType} error={err} autoFocus />
              ) : null}
              <View style={{ flexDirection: 'row', gap: S.sm, justifyContent: 'flex-end', marginTop: S.xs }}>
                <Button title={dialog.cancelText || tl('Cancel')} variant="ghost" small onPress={() => close(dialog.type === 'ask' ? null : false)} />
                <Button title={dialog.confirmText} variant={dialog.destructive ? 'danger' : 'primary'} small onPress={ok} />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  toast: { width: '92%', backgroundColor: C.surfaceHigh, borderRadius: R.xl, borderWidth: 1, borderColor: C.surfaceHighest, padding: 12, marginBottom: 6, elevation: 8 },
  backdrop: { flex: 1, backgroundColor: C.scrim, alignItems: 'center', justifyContent: 'center', padding: S.lg },
  dialog: { width: '100%', maxWidth: 440, backgroundColor: C.surfaceContainer, borderRadius: 16, borderWidth: 1, borderColor: C.surfaceHighest, padding: S.lg },
});

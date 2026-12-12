import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../src/components/Header';
import { Button } from '../../src/components/Button';
import { CompletionModal } from '../../src/components/CompletionModal';
import { useVault } from '../../src/context/VaultAuthContext';
import { useBrisaColors } from '../../src/services/brisaPreferences';
import type { VaultDiscardConfirmation } from '../../src/vault/operations';

export default function RegisterConfessionScreen() {
  const { vault, status } = useVault();
  const colors = useBrisaColors();
  const router = useRouter();
  const permit = useRef<VaultDiscardConfirmation | null>(null);
  const focused = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [canConfirm, setCanConfirm] = useState(false);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => {
      focused.current = false;
      permit.current?.cancel();
      permit.current = null;
    };
  }, []));

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/confession');
  };

  const authenticate = async () => {
    setNotice(null);
    try {
      const confirmation = await vault.authenticateForDiscard();
      if (!focused.current) {
        confirmation?.cancel();
        return;
      }
      permit.current = confirmation;
      setCanConfirm(confirmation !== null);
      if (!confirmation) setNotice('A autenticação não foi concluída.');
    } catch {
      if (focused.current) setNotice('Não foi possível autenticar para registrar.');
    }
  };

  const discard = async () => {
    const confirmation = permit.current;
    if (!confirmation) return;
    permit.current = null;
    setCanConfirm(false);
    setNotice(null);
    try {
      await confirmation.confirm();
      if (focused.current) setConfirmed(true);
    } catch {
      if (focused.current) setNotice('Não foi possível confirmar o encerramento. Autentique-se para retomar.');
    }
  };

  const askingConfirmation = status === 'confirming-discard' && canConfirm;
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <Header title="Registrar confissão" onBack={back} />
      <View style={styles.content}>
        <Text style={[styles.copy, { color: colors.textPrimary }]}>
          Ao registrar a confissão, as marcações, anotações e propósitos deste ciclo serão apagados.
        </Text>
        {notice && <Text aria-live="polite" style={[styles.copy, { color: colors.textSecondary }]}>{notice}</Text>}
        {!vault.available && <Text style={{ color: colors.textSecondary }}>O armazenamento protegido está indisponível.</Text>}
        {vault.available && !askingConfirmation && (
          <Button title={status === 'discard-pending' ? 'Autenticar para retomar' : 'Autenticar no Cofre'}
            disabled={status === 'authenticating' || status === 'discarding' || status === 'suspended' || status === 'confirming-discard'}
            onPress={() => void authenticate()} />
        )}
        {askingConfirmation && (
          <>
            <Button title="Confirmar registro e apagar ciclo" onPress={() => void discard()} />
            <Button title="Cancelar" variant="secondary" onPress={() => {
              permit.current?.cancel();
              permit.current = null;
              setCanConfirm(false);
            }} />
          </>
        )}
        {status === 'discarding' && <Text aria-live="polite" style={{ color: colors.textSecondary }}>Encerrando ciclo…</Text>}
      </View>
      <CompletionModal visible={confirmed} title="Confissão registrada"
        message="O ciclo foi encerrado e o Cofre está bloqueado." primary={{ label: 'Voltar à preparação', onPress: back }} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', alignSelf: 'center', maxWidth: 600, padding: 18, gap: 14 },
  copy: { fontSize: 16, lineHeight: 23 },
});

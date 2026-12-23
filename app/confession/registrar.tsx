import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../src/components/Header';
import { Button } from '../../src/components/Button';
import { CompletionModal } from '../../src/components/CompletionModal';
import { useVault } from '../../src/context/VaultAuthContext';
import { useBrisaColors } from '../../src/services/brisaPreferences';
import { updateExamStatus } from '../../src/services/examStatus';
import type { VaultDiscardConfirmation } from '../../src/vault/operations';

export default function RegisterConfessionScreen() {
  const { vault, status, unavailableMessage } = useVault();
  const colors = useBrisaColors();
  const router = useRouter();
  const permit = useRef<VaultDiscardConfirmation | null>(null);
  const focused = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [canConfirm, setCanConfirm] = useState(false);
  const [losesIntentions, setLosesIntentions] = useState(false);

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
      setLosesIntentions(confirmation?.losesIntentions ?? false);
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
      void updateExamStatus((status) => ({ ...status, purposeFrom: null })).catch(() => undefined);
      if (focused.current) setConfirmed(true);
    } catch {
      if (focused.current) setNotice('Não foi possível concluir o registro. Tente novamente.');
    }
  };

  const askingConfirmation = status === 'confirming-discard' && canConfirm;
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <Header title="Registrar confissão" onBack={back} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.copy, { color: colors.textPrimary }]}>
          Ao registrar a confissão, tudo o que você marcou e anotou desde a última, inclusive os propósitos, será apagado. As intenções do Terço e as preferências continuam.
        </Text>
        {notice && <Text aria-live="polite" style={[styles.copy, { color: colors.textSecondary }]}>{notice}</Text>}
        {!vault.available && <Text style={{ color: colors.textSecondary }}>{unavailableMessage}</Text>}
        {vault.available && !askingConfirmation && (
          <Button title={status === 'discard-pending' ? 'Retomar o registro' : 'Registrar confissão'}
            disabled={status === 'authenticating' || status === 'discarding' || status === 'suspended' || status === 'confirming-discard'}
            onPress={() => void authenticate()} />
        )}
        {askingConfirmation && (
          <>
            {losesIntentions && (
              <Text style={[styles.copy, { color: colors.textPrimary }]}>
                Atenção: as intenções do Terço escritas antes desta atualização ainda não foram trazidas do Cofre e serão apagadas junto. Para guardá-las, toque em Cancelar, abra Terço → Intenções e use “Trazer intenções antigas”.
              </Text>
            )}
            <Button title="Confirmar e apagar as anotações" onPress={() => void discard()} />
            <Button title="Cancelar" variant="secondary" onPress={() => {
              permit.current?.cancel();
              permit.current = null;
              setCanConfirm(false);
            }} />
          </>
        )}
        {status === 'discarding' && <Text aria-live="polite" style={{ color: colors.textSecondary }}>Apagando as anotações…</Text>}
      </ScrollView>
      <CompletionModal visible={confirmed} title="Confissão registrada"
        message="As anotações deste período foram apagadas. O próximo exame começa do zero." primary={{ label: 'Voltar à preparação', onPress: back }} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: { width: '100%', alignSelf: 'center', maxWidth: 600, padding: 18, gap: 14 },
  copy: { fontSize: 16, lineHeight: 23 },
});

import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BrisaScreen } from '../../src/components/BrisaScreen';
import { Header } from '../../src/components/Header';
import { Button } from '../../src/components/Button';
import { CompletionModal } from '../../src/components/CompletionModal';
import { typography } from '../../src/constants/typography';
import { useVault } from '../../src/context/VaultAuthContext';
import { useBrisaColors, useBrisaTokens } from '../../src/services/brisaPreferences';
import { updateExamStatus } from '../../src/services/examStatus';
import type { VaultDiscardConfirmation } from '../../src/vault/operations';

export default function RegisterConfessionScreen() {
  const { vault, status, unavailableMessage } = useVault();
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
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
      void updateExamStatus((s) => ({ ...s, purposeFrom: null })).catch(() => undefined);
      if (focused.current) setConfirmed(true);
    } catch {
      if (focused.current) setNotice('Não foi possível concluir o registro. Tente novamente.');
    }
  };

  const askingConfirmation = status === 'confirming-discard' && canConfirm;
  return (
    <BrisaScreen>
      <Header title="Registrar confissão" onBack={back} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <LinearGradient
          colors={[...tokens.heroGradient]}
          start={{ x: 0, y: 0.1 }}
          end={{ x: 1, y: 0.95 }}
          style={[styles.hero, { borderColor: tokens.heroBorder }]}
        >
          <View style={[styles.pill, { backgroundColor: tokens.heroPillBg }]}>
            <Text style={[styles.pillText, { color: tokens.heroPillText }]}>Encerrar período</Text>
          </View>
          <Text style={[styles.heroTitle, { color: tokens.heroTitle }]}>Começar um novo ciclo</Text>
          <Text style={[styles.heroSub, { color: tokens.heroSub }]}>
            Ao registrar a confissão, tudo o que você marcou e anotou desde a última, inclusive os propósitos, será apagado.
          </Text>
        </LinearGradient>

        <LinearGradient
          colors={[...tokens.purpleCardGradient]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.infoCard, { borderColor: tokens.goldBorder }]}
        >
          <Text style={[styles.tag, { color: colors.accent }]}>O QUE PERMANECE GUARDADO</Text>
          <Text style={[styles.copy, { color: colors.textSecondary }]}>
            As intenções do Terço e as preferências do Brisa continuam guardadas normalmente.
          </Text>
        </LinearGradient>

        {notice && <Text aria-live="polite" style={[styles.copy, { color: colors.textSecondary }]}>{notice}</Text>}
        {!vault.available && <Text style={[styles.copy, { color: colors.textSecondary }]}>{unavailableMessage}</Text>}

        {vault.available && !askingConfirmation && (
          <Button
            title={status === 'discard-pending' ? 'Retomar o registro' : 'Registrar confissão'}
            disabled={status === 'authenticating' || status === 'discarding' || status === 'suspended' || status === 'confirming-discard'}
            onPress={() => void authenticate()}
          />
        )}
        {askingConfirmation && (
          <>
            {losesIntentions && (
              <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <Text style={[styles.copy, { color: colors.textPrimary }]}>
                  Atenção: as intenções do Terço escritas antes desta atualização ainda não foram trazidas do Cofre e serão apagadas junto. Para guardá-las, toque em Cancelar, abra Terço → Intenções e use “Trazer intenções antigas”.
                </Text>
              </View>
            )}
            <Button title="Confirmar e apagar as anotações" onPress={() => void discard()} />
            <Button
              title="Cancelar"
              variant="secondary"
              onPress={() => {
                permit.current?.cancel();
                permit.current = null;
                setCanConfirm(false);
              }}
            />
          </>
        )}
        {status === 'discarding' && <Text aria-live="polite" style={[styles.copy, { color: colors.textSecondary }]}>Apagando as anotações…</Text>}
      </ScrollView>
      <CompletionModal
        visible={confirmed}
        title="Confissão registrada"
        message="As anotações deste período foram apagadas. O próximo exame começa do zero."
        primary={{ label: 'Voltar à preparação', onPress: back }}
      />
    </BrisaScreen>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { width: '100%', alignSelf: 'center', maxWidth: 650, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 14 },
  hero: { borderRadius: 22, borderWidth: 1, padding: 18, gap: 6 },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginBottom: 4 },
  pillText: { fontSize: 12, fontFamily: typography.semibold },
  heroTitle: { fontFamily: typography.bold, fontSize: 20, lineHeight: 25 },
  heroSub: { fontFamily: typography.interface, fontSize: 13.5, lineHeight: 20 },
  infoCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 6 },
  tag: { fontFamily: typography.bold, fontSize: 12, letterSpacing: 0.7 },
  copy: { fontFamily: typography.interface, fontSize: 14.5, lineHeight: 21 },
});

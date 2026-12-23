import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { groupExamNotes } from '../content/privateExam';
import { typography } from '../constants/typography';
import { useVault } from '../context/VaultAuthContext';
import { useBrisaColors } from '../services/brisaPreferences';
import type { ExamEntry } from '../vault/examJournal';
import { Button } from './Button';
import { Header } from './Header';
import { VaultLockScreen } from './VaultLockScreen';

export function ProtectedVaultNotes({ forConfession }: { forConfession: boolean }) {
  const { vault, status, generation, unavailableMessage } = useVault();
  const colors = useBrisaColors();
  const router = useRouter();
  const focused = useIsFocused();
  const [notice, setNotice] = useState<string | null>(null);
  const asked = useRef(false);
  const canRead = generation > 0 && focused;

  const unlock = async () => {
    try {
      setNotice(null);
      if (!await vault.unlock()) setNotice('As anotações continuam bloqueadas.');
    } catch {
      setNotice('Não foi possível abrir as anotações. Elas continuam guardadas neste aparelho.');
    }
  };

  // Entrar aqui já é pedir para ler: a senha aparece uma vez, sem um toque a mais.
  // Se a pessoa cancelar, o botão continua disponível.
  useEffect(() => {
    if (asked.current || !focused || !vault.available) return;
    if (generation) asked.current = true;
    else if (status === 'locked') {
      asked.current = true;
      void unlock();
    }
  });

  if (!vault.available && !forConfession) return <VaultLockScreen />;
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <Header title={forConfession ? 'Anotações para a confissão' : 'Cofre privado'} onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace(forConfession ? '/confession' : '/');
      }} />
      <ScrollView contentContainerStyle={styles.content}>
        {!!notice && <Text style={{ color: colors.textSecondary }} aria-live="polite">{notice}</Text>}
        {!canRead && vault.available && (
          <>
            <Text style={{ color: colors.textSecondary }}>
              {status === 'discard-pending'
                ? 'O registro da última confissão foi interrompido. Conclua-o em Registrar confissão.'
                : 'Para ler o que você anotou, use a senha ou a biometria do celular.'}
            </Text>
            <Button title="Ver anotações" onPress={() => void unlock()}
              disabled={status === 'authenticating' || status === 'suspended' || status === 'discard-pending'} />
          </>
        )}
        {!vault.available && <Text style={{ color: colors.textSecondary }}>{unavailableMessage}</Text>}
        {canRead && (
          <>
            <Notes key={generation} forConfession={forConfession} />
            <Button title="Bloquear anotações" variant="secondary" onPress={() => {
              setNotice(null);
              try { vault.lock(); } catch { setNotice('Não foi possível bloquear. Feche o Brisa.'); }
            }} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Notes({ forConfession }: { forConfession: boolean }) {
  const { vault } = useVault();
  const colors = useBrisaColors();
  const [entries, setEntries] = useState<readonly ExamEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [showOther, setShowOther] = useState(false);
  const unreadable = vault.getUnreadableCount();

  useEffect(() => {
    let current = true;
    vault.readExamJournal().then(
      (journal) => { if (current) setEntries(journal.entries); },
      () => { if (current) setFailed(true); },
    );
    return () => { current = false; };
  }, [vault]);

  const secondary = { color: colors.textSecondary };
  if (failed) return <Text style={secondary}>Não foi possível abrir as anotações.</Text>;
  if (!entries) return null;
  const groups = groupExamNotes(entries, forConfession ? 'confession' : 'all');
  const other = forConfession ? groupExamNotes(entries, 'other') : [];
  return (
    <>
      {unreadable > 0 && (
        <Text style={secondary}>
          {unreadable === 1 ? 'Um exame guardado não pôde ser aberto.' : unreadable + ' exames guardados não puderam ser abertos.'}
        </Text>
      )}
      {groups.length === 0 && <Text style={secondary}>
        {forConfession ? 'Nenhuma anotação marcada para a confissão.' : 'Nenhuma anotação guardada.'}
      </Text>}
      <NoteGroups groups={groups} />
      {other.length > 0 && (
        <Button title={showOther ? 'Ocultar as outras anotações' : 'Ver as outras anotações do período'}
          variant="secondary" onPress={() => setShowOther((visible) => !visible)} />
      )}
      {showOther && <NoteGroups groups={other} />}
    </>
  );
}

function NoteGroups({ groups }: { groups: ReturnType<typeof groupExamNotes> }) {
  const colors = useBrisaColors();
  return groups.map(({ id, title, items }) => (
    <View key={id} style={[styles.group, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.accent }]}>{title}</Text>
      {items.map(({ text, count }, index) => (
        <Text key={index} style={[styles.note, { color: colors.textPrimary }]}>{text}{count > 1 ? ' · ' + count + ' dias' : ''}</Text>
      ))}
    </View>
  ));
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { gap: 13, padding: 16, maxWidth: 650, width: '100%', alignSelf: 'center' },
  group: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 9 },
  title: { fontFamily: typography.semibold, fontSize: 17 },
  note: { fontFamily: typography.interface, fontSize: 16 },
});

import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { groupExamNotes } from '../content/privateExam';
import { typography } from '../constants/typography';
import { useVault } from '../context/VaultAuthContext';
import { useBrisaColors } from '../services/brisaPreferences';
import { Button } from './Button';
import { Header } from './Header';
import { VaultLockScreen } from './VaultLockScreen';

export function ProtectedVaultNotes({ forConfession }: { forConfession: boolean }) {
  const { vault, generation } = useVault();
  const focused = useIsFocused();
  if (!vault.available && !forConfession) return <VaultLockScreen />;
  return <NotesScreen key={generation + ':' + focused} forConfession={forConfession} canRead={!!generation && focused} />;
}

function NotesScreen({ forConfession, canRead }: { forConfession: boolean; canRead: boolean }) {
  const { vault, status, generation } = useVault();
  const colors = useBrisaColors();
  const router = useRouter();
  const [groups, setGroups] = useState<ReturnType<typeof groupExamNotes> | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const title = forConfession ? 'Anotações para a confissão' : 'Cofre privado';

  useEffect(() => {
    if (!canRead) return;
    let current = true;
    void vault.readExamJournal().then(({ entries }) => {
      if (current && vault.getAccessGeneration() === generation) setGroups(groupExamNotes(entries, forConfession));
    }).catch(() => { if (current) setNotice('Não foi possível abrir as anotações.'); });
    return () => { current = false; };
  }, [canRead, forConfession, generation, vault]);

  const unlock = async () => {
    try {
      setNotice(null);
      if (!await vault.unlock()) setNotice('O Cofre continua bloqueado.');
    } catch {
      setNotice('O Cofre continua bloqueado.');
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <Header title={title} onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace(forConfession ? '/confession' : '/');
      }} />
      <ScrollView contentContainerStyle={styles.content}>
        {!!notice && <Text style={{ color: colors.textSecondary }} aria-live="polite">{notice}</Text>}
        {!canRead && vault.available && (
          <Button title="Desbloquear Cofre" onPress={() => void unlock()}
            disabled={status === 'authenticating' || status === 'suspended' || status === 'discard-pending'} />
        )}
        {!vault.available && <Text style={{ color: colors.textSecondary }}>O armazenamento protegido está indisponível.</Text>}
        {canRead && (
          <>
            <Button title="Bloquear Cofre" variant="secondary" onPress={() => {
              try { vault.lock(); } catch { setNotice('O Cofre continua bloqueado.'); }
            }} />
            {groups?.length === 0 && <Text style={{ color: colors.textSecondary }}>
              {forConfession ? 'Nenhuma anotação marcada para a confissão.' : 'Nenhuma anotação no Cofre.'}
            </Text>}
            {groups?.map(({ id, title, items }) => (
              <View key={id} style={[styles.group, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}>
                <Text accessibilityRole="header" style={[styles.title, { color: colors.accent }]}>{title}</Text>
                {items.map(({ text, count }, index) => (
                  <Text key={index} style={[styles.note, { color: colors.textPrimary }]}>{text}{count > 1 ? ' · ' + count + ' vezes' : ''}</Text>
                ))}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { gap: 13, padding: 16, maxWidth: 650, width: '100%', alignSelf: 'center' },
  group: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 9 },
  title: { fontFamily: typography.semibold, fontSize: 17 },
  note: { fontFamily: typography.interface, fontSize: 16 },
});

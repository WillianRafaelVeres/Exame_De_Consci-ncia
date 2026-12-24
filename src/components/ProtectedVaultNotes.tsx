import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { groupExamNotes } from '../content/privateExam';
import { typography } from '../constants/typography';
import { useVault } from '../context/VaultAuthContext';
import { useBrisaColors, useBrisaTokens } from '../services/brisaPreferences';
import type { ExamEntry } from '../vault/examJournal';
import { BrisaScreen } from './BrisaScreen';
import { Button } from './Button';
import { Header } from './Header';
import { VaultLockScreen } from './VaultLockScreen';

export function ProtectedVaultNotes({ forConfession }: { forConfession: boolean }) {
  const { vault, status, generation, unavailableMessage } = useVault();
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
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
    <BrisaScreen>
      <Header
        title={forConfession ? 'Anotações para a confissão' : 'Cofre privado'}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace(forConfession ? '/confession' : '/');
        }}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!!notice && <Text style={[styles.notice, { color: colors.textSecondary }]} aria-live="polite">{notice}</Text>}

        {!canRead && vault.available && (
          <LinearGradient
            colors={[...tokens.heroGradient]}
            start={{ x: 0, y: 0.1 }}
            end={{ x: 1, y: 0.95 }}
            style={[styles.lockCard, { borderColor: tokens.heroBorder }]}
          >
            <View style={[styles.lockIconBox, { backgroundColor: tokens.heroPillBg }]}>
              <Feather name="lock" size={24} color={tokens.heroPillText} />
            </View>
            <Text style={[styles.lockTitle, { color: tokens.heroTitle }]}>Cofre protegido</Text>
            <Text style={[styles.lockSub, { color: tokens.heroSub }]}>
              {status === 'discard-pending'
                ? 'O registro da última confissão foi interrompido. Conclua-o em Registrar confissão.'
                : 'Para ler o que você anotou, use a senha ou a biometria do celular.'}
            </Text>
            <View style={styles.lockBtnWrap}>
              <Button
                title="Ver anotações"
                onPress={() => void unlock()}
                disabled={status === 'authenticating' || status === 'suspended' || status === 'discard-pending'}
              />
            </View>
          </LinearGradient>
        )}

        {!vault.available && (
          <View style={[styles.group, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}>
            <Text style={[styles.notice, { color: colors.textSecondary }]}>{unavailableMessage}</Text>
          </View>
        )}

        {canRead && (
          <>
            <Notes key={generation} forConfession={forConfession} />
            <Button
              title="Bloquear anotações"
              variant="secondary"
              onPress={() => {
                setNotice(null);
                try { vault.lock(); } catch { setNotice('Não foi possível bloquear. Feche o Brisa.'); }
              }}
            />
          </>
        )}
      </ScrollView>
    </BrisaScreen>
  );
}

function Notes({ forConfession }: { forConfession: boolean }) {
  const { vault } = useVault();
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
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
      <LinearGradient
        colors={[...tokens.heroGradient]}
        start={{ x: 0, y: 0.1 }}
        end={{ x: 1, y: 0.95 }}
        style={[styles.openBanner, { borderColor: tokens.heroBorder }]}
      >
        <View style={[styles.openPill, { backgroundColor: tokens.successBg }]}>
          <Feather name="check" size={13} color={colors.success} />
          <Text style={[styles.openPillText, { color: colors.success }]}>Cofre aberto</Text>
        </View>
        <Text style={[styles.openTitle, { color: tokens.heroTitle }]}>
          {forConfession ? 'Anotações para levar à confissão' : 'Anotações deste período'}
        </Text>
      </LinearGradient>

      {unreadable > 0 && (
        <Text style={secondary}>
          {unreadable === 1 ? 'Um exame guardado não pôde ser aberto.' : unreadable + ' exames guardados não puderam ser abertos.'}
        </Text>
      )}
      {groups.length === 0 && (
        <View style={[styles.group, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}>
          <Text style={secondary}>
            {forConfession ? 'Nenhuma anotação marcada para a confissão.' : 'Nenhuma anotação guardada.'}
          </Text>
        </View>
      )}
      <NoteGroups groups={groups} />
      {other.length > 0 && (
        <Button
          title={showOther ? 'Ocultar as outras anotações' : 'Ver as outras anotações do período'}
          variant="secondary"
          onPress={() => setShowOther((visible) => !visible)}
        />
      )}
      {showOther && <NoteGroups groups={other} />}
    </>
  );
}

function NoteGroups({ groups }: { groups: ReturnType<typeof groupExamNotes> }) {
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
  return groups.map(({ id, title, items }, groupIndex) => (
    <View
      key={id}
      style={[
        styles.group,
        {
          borderColor: groupIndex === 0 ? tokens.goldBorder : colors.cardBorder,
          backgroundColor: groupIndex === 0 ? colors.cardElevated : colors.card,
        },
      ]}
    >
      <Text accessibilityRole="header" style={[styles.title, { color: colors.accent }]}>{title}</Text>
      {items.map(({ text, count }, index) => (
        <Text key={index} style={[styles.note, { color: colors.textPrimary }]}>
          {text}{count > 1 ? ' · ' + count + ' dias' : ''}
        </Text>
      ))}
    </View>
  ));
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, maxWidth: 650, width: '100%', alignSelf: 'center' },
  notice: { fontFamily: typography.interface, fontSize: 14, lineHeight: 20 },
  lockCard: { borderRadius: 22, borderWidth: 1, padding: 22, alignItems: 'center', gap: 10 },
  lockIconBox: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  lockTitle: { fontFamily: typography.bold, fontSize: 20, textAlign: 'center' },
  lockSub: { fontFamily: typography.interface, fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  lockBtnWrap: { alignSelf: 'stretch', marginTop: 6 },
  openBanner: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 8 },
  openPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  openPillText: { fontSize: 12, fontFamily: typography.semibold },
  openTitle: { fontFamily: typography.bold, fontSize: 18 },
  group: { borderWidth: 1, borderRadius: 18, padding: 15, gap: 9 },
  title: { fontFamily: typography.bold, fontSize: 15, letterSpacing: 0.3 },
  note: { fontFamily: typography.interface, fontSize: 15, lineHeight: 22 },
});

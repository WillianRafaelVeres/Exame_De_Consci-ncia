import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useBrisaColors } from '../../src/services/brisaPreferences';
import { theme } from '../../src/constants/theme';
import { BREVIARIO_DB } from '../../src/breviario';
import { CONTENT_PATCH } from '../../src/breviario/database';
import { useOfficeColors } from '../../src/breviario/ui/colors';
import { formatNumericDate } from '../../src/breviario/ui/format';

const MIT_LICENSE = `MIT License

Copyright (c) 2026 Divinum Officium

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

// pacote de atualização de conteúdo (Etapa 11), se for deste banco
const PATCH = CONTENT_PATCH.base === BREVIARIO_DB.sha256 ? CONTENT_PATCH : null;
const REVIEWS = PATCH?.reviews ?? BREVIARIO_DB.ptReviews;
const PT_BUILT = PATCH?.ptLayerBuiltAt || BREVIARIO_DB.ptLayerBuiltAt;

function isoDay(ts: string): string {
  return ts ? formatNumericDate(ts.slice(0, 10)) : '—';
}

export default function CreditosScreen() {
  const colors = useBrisaColors();
  const officeColors = useOfficeColors();
  const styles = makeStyles(colors, officeColors);
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Voltar"
        >
          <Feather name="arrow-left" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Textos e créditos</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Section styles={styles} title="O Breviário">
          <P styles={styles}>
            Ofício Divino do Breviário Romano segundo as rubricas de 1960 (edição de 1962), com as oito horas
            canônicas, de {formatNumericDate(BREVIARIO_DB.rangeStart)} a {formatNumericDate(BREVIARIO_DB.rangeEnd)}.
          </P>
          <P styles={styles}>
            Os ofícios foram montados pelo motor do projeto Divinum Officium e conferidos, dia a dia, com o texto
            oficial das Rubricas (Acta Apostolicae Sedis 52, 1960), com Ordos impressos e com a Vulgata Clementina.
          </P>
        </Section>

        <Section styles={styles} title="A tradução portuguesa está em revisão">
          <P styles={styles}>
            O texto oficial é o latim. A tradução portuguesa ainda não foi revisada por completo e pode conter erros.
          </P>
          <Legend styles={styles} color={colors.textPrimary} label="Tradução do projeto Divinum Officium, adaptada à ortografia do Brasil — ainda não revisada." />
          <Legend
            styles={styles}
            color={officeColors.draftMark}
            mark
            label={`Rascunho de tradução feito por inteligência artificial (Claude, da Anthropic) a partir do latim — ainda não revisado. São ${BREVIARIO_DB.ptDrafts.toLocaleString('pt-BR')} trechos, marcados na margem quando a opção "Destacar rascunhos de tradução" está ligada.`}
          />
          <P styles={styles}>
            Trechos revisados e aprovados até agora: {REVIEWS.toLocaleString('pt-BR')}. A revisão
            continua e chega pelas atualizações do app.
          </P>
        </Section>

        <Section styles={styles} title="Textos latinos">
          <P styles={styles}>
            Os textos latinos do Breviário (Vulgata, Padres da Igreja, hinos e orações) são, até onde se sabe, de
            domínio público. Vieram do projeto Divinum Officium (divinumofficium.com), que os digitou a partir de
            breviários impressos.
          </P>
        </Section>

        <Section styles={styles} title="Divinum Officium — licença">
          <P styles={styles}>
            Os dados e o programa do projeto Divinum Officium, incluídos neste app (textos latinos e parte da tradução
            portuguesa), são distribuídos sob a licença MIT:
          </P>
          <Text style={styles.license}>{MIT_LICENSE}</Text>
        </Section>

        <Section styles={styles} title="Versão do conteúdo">
          <Text style={styles.small}>
            Banco {BREVIARIO_DB.sha256.slice(0, 12)} · tradução de {isoDay(PT_BUILT)}
            {PATCH && PATCH.version > 0 ? ` · atualização ${PATCH.version}` : ''} · motor{' '}
            {BREVIARIO_DB.engineId.slice(0, 7)}
          </Text>
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children, styles }: { styles: ReturnType<typeof makeStyles>; title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function P({ children, styles }: { styles: ReturnType<typeof makeStyles>; children: React.ReactNode }) {
  return <Text style={styles.p}>{children}</Text>;
}

function Legend({ color, label, mark, styles }: { styles: ReturnType<typeof makeStyles>; color: string; label: string; mark?: boolean }) {
  return (
    <View style={styles.legend}>
      <View style={[styles.legendSwatch, mark ? { backgroundColor: color, width: 4 } : { borderColor: color }]} />
      <Text style={[styles.p, styles.legendText]}>{label}</Text>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>, officeColors: ReturnType<typeof useOfficeColors>) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  backButton: { padding: theme.spacing.xs },
  headerTitle: { color: colors.textPrimary, fontSize: theme.fontSize.lg, fontWeight: '800' },
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing.xxl },
  section: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  sectionTitle: { color: colors.accent, fontSize: theme.fontSize.md, fontWeight: '800' },
  p: { color: colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 20 },
  small: { color: colors.textMuted, fontSize: theme.fontSize.xs, lineHeight: 16 },
  license: {
    color: colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 16,
    fontFamily: 'monospace',
  },
  legend: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  legendSwatch: { width: 10, borderRadius: 2, borderWidth: 1, borderColor: 'transparent' },
  legendText: { flex: 1 },
});

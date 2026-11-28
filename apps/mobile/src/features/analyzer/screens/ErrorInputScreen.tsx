import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../../../app/navigation/types';
import { useTheme } from '../../../app/providers/ThemeProvider';
import { ProgrammingLanguage } from '../../../domain/types';
import { AnalysisService } from '../../../services/analysis/analysisService';
import { DocumentReaderService } from '../../../services/file-import/documentReader';
import { Button } from '../../../components/common/Button';
import { Banner } from '../../../components/common/Banner';
import { Spacing, Typography, BorderRadius } from '../../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'ErrorInput'>;

const LANGUAGES: Array<{ label: string; value: ProgrammingLanguage }> = [
  { label: 'AUTO_DETECT', value: 'unknown' },
  { label: 'JAVASCRIPT', value: 'javascript' },
  { label: 'PYTHON', value: 'python' },
  { label: 'NETWORK', value: 'network' },
  { label: 'DATABASE', value: 'database' },
];

export const ErrorInputScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors } = useTheme();
  const initialText = route.params?.initialText || '';
  const initialLang = route.params?.language || 'unknown';

  const [text, setText] = useState(initialText);
  const [selectedLanguage, setSelectedLanguage] = useState<ProgrammingLanguage>(initialLang);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (route.params?.initialText) {
      setText(route.params.initialText);
    }
    if (route.params?.language) {
      setSelectedLanguage(route.params.language);
    }
  }, [route.params]);

  const handlePaste = async () => {
    try {
      const clipboardText = await Clipboard.getStringAsync();
      if (clipboardText) {
        setText(clipboardText);
        setErrorMessage(null);
      }
    } catch {
      Alert.alert('Clipboard Error', 'Could not access clipboard.');
    }
  };

  const handleImportFile = async () => {
    try {
      const file = await DocumentReaderService.pickAndReadLogFile();
      if (file) {
        setText(file.content);
        setErrorMessage(null);
      }
    } catch (err: any) {
      Alert.alert('Import Failed', err.message || 'Unable to import file.');
    }
  };

  const handleAnalyze = async () => {
    if (!text.trim()) {
      setErrorMessage('Please enter or paste an error message or stack trace.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const result = await AnalysisService.analyzeError(text, selectedLanguage);
      setLoading(false);
      navigation.navigate('AnalysisResult', { result });
    } catch (err: any) {
      setLoading(false);
      setErrorMessage(err.message || 'An error occurred during analysis.');
    }
  };

  const linesCount = text ? text.split('\n').length : 0;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {errorMessage && (
            <Banner
              type="critical"
              title="Analysis Error"
              message={errorMessage}
              style={styles.banner}
            />
          )}

          {/* Target Language Hardware Selector */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                TARGET_LANGUAGE // CONTEXT
              </Text>
              <Text style={[styles.subLabel, { color: colors.tertiary }]}>
                READY
              </Text>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.langRow}>
              {LANGUAGES.map((lang) => {
                const isSelected = selectedLanguage === lang.value;
                return (
                  <TouchableOpacity
                    key={lang.value}
                    activeOpacity={0.7}
                    onPress={() => setSelectedLanguage(lang.value)}
                    style={[
                      styles.langKeycap,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.surfaceContainer,
                        borderColor: isSelected ? colors.primaryDark : colors.surfaceBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.langText,
                        { color: isSelected ? '#141413' : colors.text },
                      ]}
                    >
                      {lang.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Input Toolbar */}
          <View style={styles.toolbar}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              STACK_INPUT // RECESSED_WELL
            </Text>
            <View style={styles.toolButtons}>
              <TouchableOpacity
                onPress={handlePaste}
                style={[
                  styles.miniKeycap,
                  { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder },
                ]}
              >
                <Ionicons name="clipboard-outline" size={13} color={colors.primary} />
                <Text style={[styles.miniText, { color: colors.text }]}>PASTE</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleImportFile}
                style={[
                  styles.miniKeycap,
                  { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder },
                ]}
              >
                <Ionicons name="folder-open-outline" size={13} color={colors.textSecondary} />
                <Text style={[styles.miniText, { color: colors.text }]}>IMPORT</Text>
              </TouchableOpacity>

              {text.length > 0 && (
                <TouchableOpacity
                  onPress={() => setText('')}
                  style={[
                    styles.miniKeycap,
                    { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder },
                  ]}
                >
                  <Ionicons name="trash-outline" size={13} color={colors.critical} />
                  <Text style={[styles.miniText, { color: colors.critical }]}>CLEAR</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Recessed Terminal Well Editor */}
          <View
            style={[
              styles.terminalWell,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderColor: colors.surfaceBorder,
              },
            ]}
          >
            <View style={[styles.wellHeader, { borderBottomColor: colors.surfaceBorder }]}>
              <View style={styles.wellDots}>
                <View style={[styles.dot, { backgroundColor: colors.critical }]} />
                <View style={[styles.dot, { backgroundColor: colors.warning }]} />
                <View style={[styles.dot, { backgroundColor: colors.tertiary }]} />
              </View>
              <Text style={[styles.wellTitle, { color: colors.textMuted }]}>
                {linesCount > 0 ? `${linesCount} LINES BUFFERED` : 'RAW_BUFFER // READY'}
              </Text>
            </View>

            <TextInput
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Paste stack trace, exception message, or crash log stream here..."
              placeholderTextColor={colors.textMuted}
              value={text}
              onChangeText={(val) => {
                setText(val);
                if (errorMessage) setErrorMessage(null);
              }}
              style={[styles.input, { color: colors.text }]}
              textAlignVertical="top"
            />
          </View>

          {/* Telemetry info row */}
          <View style={styles.metaRow}>
            <Text style={[styles.metaText, { color: colors.textMuted }]}>
              {text.length.toLocaleString()} BYTES IN BUFFER
            </Text>
            <View style={styles.redactionPill}>
              <View style={[styles.miniShield, { backgroundColor: colors.tertiary }]} />
              <Text style={[styles.metaText, { color: colors.tertiary }]}>
                AUTO_REDACT ACTIVE
              </Text>
            </View>
          </View>

          {/* Submit Action */}
          <Button
            title={loading ? 'DIAGNOSING ENGINE...' : 'RUN DIAGNOSTIC INFERENCE'}
            icon={<Ionicons name="flash" size={16} color="#141413" />}
            onPress={handleAnalyze}
            size="lg"
            loading={loading}
            disabled={!text.trim() || loading}
            style={styles.submitButton}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  banner: {
    marginBottom: Spacing.md,
  },
  section: {
    marginBottom: Spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  subLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  langRow: {
    flexDirection: 'row',
  },
  langKeycap: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    marginRight: Spacing.xs,
  },
  langText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  toolButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  miniKeycap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  miniText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  terminalWell: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.xs,
    overflow: 'hidden',
  },
  wellHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  wellDots: {
    flexDirection: 'row',
    gap: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  wellTitle: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  input: {
    minHeight: 240,
    maxHeight: 380,
    padding: Spacing.md,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    paddingHorizontal: 2,
  },
  metaText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  redactionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  miniShield: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  submitButton: {
    marginTop: Spacing.xs,
  },
});

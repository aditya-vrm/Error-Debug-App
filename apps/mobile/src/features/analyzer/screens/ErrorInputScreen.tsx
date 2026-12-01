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
import { Spacing, BorderRadius } from '../../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'ErrorInput'>;

const LANGUAGES: Array<{ label: string; value: ProgrammingLanguage }> = [
  { label: 'Auto', value: 'unknown' },
  { label: 'JavaScript', value: 'javascript' },
  { label: 'Python', value: 'python' },
  { label: 'Network', value: 'network' },
  { label: 'Database', value: 'database' },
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

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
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
              title="Input Required"
              message={errorMessage}
              style={styles.banner}
            />
          )}

          {/* Language Selection */}
          <Text style={[styles.label, { color: colors.textSecondary }]}>Language / Type</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.langRow}>
            {LANGUAGES.map((lang) => {
              const isSelected = selectedLanguage === lang.value;
              return (
                <TouchableOpacity
                  key={lang.value}
                  activeOpacity={0.75}
                  onPress={() => setSelectedLanguage(lang.value)}
                  style={[
                    styles.langPill,
                    {
                      backgroundColor: isSelected ? colors.primary : colors.surfaceContainer,
                      borderColor: isSelected ? colors.primary : colors.surfaceBorder,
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

          {/* Input Header Toolbar */}
          <View style={styles.toolbar}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Error Message or Stack Trace</Text>
            <View style={styles.toolButtons}>
              <TouchableOpacity
                onPress={handlePaste}
                style={[styles.toolBtn, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}
              >
                <Ionicons name="clipboard-outline" size={14} color={colors.primary} />
                <Text style={[styles.toolBtnText, { color: colors.text }]}>Paste</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleImportFile}
                style={[styles.toolBtn, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}
              >
                <Ionicons name="document-text-outline" size={14} color={colors.textSecondary} />
                <Text style={[styles.toolBtnText, { color: colors.text }]}>Import</Text>
              </TouchableOpacity>

              {text.length > 0 && (
                <TouchableOpacity
                  onPress={() => setText('')}
                  style={[styles.toolBtn, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}
                >
                  <Ionicons name="close-outline" size={15} color={colors.critical} />
                  <Text style={[styles.toolBtnText, { color: colors.critical }]}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Clean Editor */}
          <View
            style={[
              styles.editorBox,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderColor: colors.surfaceBorder,
              },
            ]}
          >
            <TextInput
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Paste any error message, stack trace, or HTTP error here..."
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

          <View style={styles.privacyRow}>
            <Ionicons name="shield-checkmark-outline" size={14} color={colors.tertiary} />
            <Text style={[styles.privacyText, { color: colors.textMuted }]}>
              Processed 100% offline. API keys and local file paths are hidden automatically.
            </Text>
          </View>

          <Button
            title={loading ? 'Finding Solution...' : 'Predict Cause & Solution'}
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
  label: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  langRow: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  langPill: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    marginRight: 8,
  },
  langText: {
    fontSize: 12,
    fontWeight: '600',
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
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  toolBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  editorBox: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.sm,
    minHeight: 220,
    marginBottom: Spacing.sm,
  },
  input: {
    minHeight: 200,
    fontSize: 13,
    lineHeight: 20,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: Spacing.lg,
  },
  privacyText: {
    fontSize: 12,
    flex: 1,
  },
  submitButton: {
    marginTop: Spacing.xs,
  },
});

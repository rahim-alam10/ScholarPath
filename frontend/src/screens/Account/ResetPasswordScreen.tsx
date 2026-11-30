import { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Field, TextButton } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/ScreenLayout';
import { resetPassword } from '../../api/userApi';
import { routes } from '../../navigation/routes';
import { styles } from '../../theme/styles';

export default function ResetPasswordScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setError('');
    setSuccess('');
    if (!token.trim()) {
      setError('Enter the reset code from your email.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password.length > 128) {
      setError('Password must be 128 characters or fewer.');
      return;
    }
    if (!/[^A-Za-z0-9\s]/.test(password)) {
      setError('Password must include at least one special character.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await resetPassword(token.trim(), password);
      setSuccess(result.message);
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : 'Unable to connect to the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.pageContent}>
      <PageHeader title="Reset password" onBack={() => router.back()} />
      <Text style={[styles.heading, { marginTop: 22, marginBottom: 12 }]}>
        Create a new password
      </Text>
      {email ? (
        <Text style={[styles.mutedText, { marginBottom: 20 }]}>
          Resetting password for {email}
        </Text>
      ) : null}
      <Field label="Reset code" value={token} onChangeText={setToken} />
      <Field label="New password" value={password} secureTextEntry onChangeText={setPassword} />
      <Field
        label="Confirm new password"
        value={confirmPassword}
        secureTextEntry
        onChangeText={setConfirmPassword}
      />
      <Text style={styles.accountHint}>
        Use at least 8 characters and include a special character (for example: !, @, or #).
      </Text>
      {error ? <Text accessibilityRole="alert" style={[styles.formError, { marginTop: 18 }]}>{error}</Text> : null}
      {success ? <Text accessibilityRole="alert" style={[styles.accountHint, { marginTop: 18 }]}>{success}</Text> : null}
      <Button
        label={submitting ? 'Please wait…' : 'Reset password'}
        onPress={() => { void submit(); }}
        disabled={submitting}
        style={{ marginTop: 26 }}
      />
      {success ? (
        <TextButton
          label="Back to log in"
          onPress={() => router.replace({ pathname: routes.account, params: { mode: 'login' } })}
        />
      ) : null}
    </ScrollView>
  );
}

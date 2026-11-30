import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { Button, Field, TextButton } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/ScreenLayout';
import { forgotPassword } from '../../api/userApi';
import { routes } from '../../navigation/routes';
import { styles } from '../../theme/styles';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setError('');
    setMessage('');
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await forgotPassword(normalizedEmail);
      setMessage(result.message);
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
      <PageHeader title="Password recovery" onBack={() => router.back()} />
      <Text style={[styles.heading, { marginTop: 22, marginBottom: 12 }]}>
        Forgot your password?
      </Text>
      <Text style={[styles.mutedText, { marginBottom: 24 }]}>
        Enter your email address. We’ll send reset instructions if an account is found.
      </Text>
      <Field
        label="Email address"
        value={email}
        keyboardType="email-address"
        onChangeText={setEmail}
      />
      {error ? <Text accessibilityRole="alert" style={styles.formError}>{error}</Text> : null}
      {message ? <Text accessibilityRole="alert" style={[styles.accountHint, { marginTop: 4 }]}>{message}</Text> : null}
      <Button
        label={submitting ? 'Please wait…' : 'Send reset instructions'}
        onPress={() => { void submit(); }}
        disabled={submitting}
        style={{ marginTop: 26 }}
      />
      {message ? (
        <View style={{ marginTop: 8 }}>
          <TextButton
            label="I have a reset code"
            onPress={() => router.push({ pathname: routes.resetPassword, params: { email } } as Href)}
          />
        </View>
      ) : null}
      <TextButton
        label="Back to log in"
        onPress={() => router.replace({ pathname: routes.account, params: { mode: 'login' } })}
      />
    </ScrollView>
  );
}

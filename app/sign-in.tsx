import { Platform, Pressable, Text, View } from 'react-native';
import { useState } from 'react';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { Redirect } from 'expo-router';
import { useAuth } from '../src/auth-context';
import { stylesFor } from '../src/lib/theme-style';
import { supabase, supabaseConfigured } from '../src/lib/supabase';
import { useTheme } from '../src/theme';

GoogleSignin.configure({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
});

export default function SignIn() {
  const { session } = useAuth();
  const { colors } = useTheme();
  const styles = stylesFor(colors);
  const [error, setError] = useState('');
  if (session) return <Redirect href="/start" />;

  const signInWithGoogle = async () => {
    setError('');
    if (!supabaseConfigured) {
      setError('Supabase is not configured.');
      return;
    }
    try {
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      const idToken = response.data?.idToken;
      if (!idToken) throw new Error('Google did not return an ID token');
      const { error: authError } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });
      if (authError) throw authError;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Google sign-in failed.');
    }
  };

  const signInWithApple = async () => {
    setError('');
    if (!supabaseConfigured) {
      setError('Supabase is not configured.');
      return;
    }
    try {
      const nonce = Crypto.randomUUID();
      const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME],
        nonce: hashedNonce,
      });
      if (!credential.identityToken) throw new Error('Apple did not return an identity token');
      const { error: authError } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
        nonce,
      });
      if (authError) throw authError;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Apple sign-in failed.');
    }
  };

  return (
    <View style={[styles.page, { justifyContent: 'space-between', paddingTop: 80, paddingBottom: 36 }]}>
      <View>
        <Text style={styles.title}>Housemate</Text>
        <Text style={[styles.subtitle, { marginTop: 8 }]}>Shared living, made fair</Text>
      </View>
      <View style={{ gap: 10 }}>
        {Platform.OS === 'ios' && (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={12}
            style={{ width: '100%', height: 48 }}
            onPress={signInWithApple}
          />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue with Google"
          onPress={signInWithGoogle}
          style={styles.secondary}
        >
          <Text style={styles.secondaryText}>Continue with Google</Text>
        </Pressable>
        {Platform.OS === 'android' && (
          <Text style={styles.subtitle}>Apple sign-in is available only on iPhone.</Text>
        )}
        {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
      </View>
    </View>
  );
}

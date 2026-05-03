import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, KeyboardAvoidingView,
  Platform, Image, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';

const C = {
  bg: '#111111', yellow: '#F5C518', white: '#FFFFFF',
  muted: '#999999', inputBg: '#1E1E1E', inputBorder: '#333333', ph: '#555555',
};

export default function LoginScreen({ navigation }) {
  const [email, setEmail]         = useState('');
  const [password, setPassword]   = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPass, setShowPass]   = useState(false);
  const { login } = useAuth(); // ← solo necesitamos login, nada más

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Completa los campos');
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      // ✅ No hacemos nada aquí — _layout.tsx detecta user y redirige
    } catch {
      Alert.alert('Error', 'Correo o contraseña incorrectos');
      setSubmitting(false);
    }
    // ✅ Sin finally — si fue exitoso el componente se desmonta solo
  };

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.logoWrap}>
            <Image source={require('../../../assets/images/logo.png')} style={s.logo} resizeMode="contain" />
          </View>

          <Text style={s.title}>Iniciar Sesión</Text>
          <Text style={s.subtitle}>Bienvenido 👋 Convierte tus cosas en oportunidades</Text>

          <View style={s.form}>
            <View style={s.fieldWrap}>
              <Text style={s.label}>Correo Electrónico</Text>
              <View style={s.inputRow}>
                <Ionicons name="mail-outline" size={18} color={C.ph} />
                <TextInput
                  style={s.input} value={email} onChangeText={setEmail}
                  placeholder="Correo Electrónico" placeholderTextColor={C.ph}
                  keyboardType="email-address" autoCapitalize="none"
                  editable={!submitting}
                />
              </View>
            </View>

            <View style={s.fieldWrap}>
              <Text style={s.label}>Contraseña</Text>
              <View style={s.inputRow}>
                <Ionicons name="lock-closed-outline" size={18} color={C.ph} />
                <TextInput
                  style={s.input} value={password} onChangeText={setPassword}
                  placeholder="Contraseña" placeholderTextColor={C.ph}
                  secureTextEntry={!showPass} editable={!submitting}
                />
                <TouchableOpacity onPress={() => setShowPass(p => !p)} hitSlop={10}>
                  <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color={C.ph} />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[s.btn, submitting && { opacity: 0.65 }]}
              onPress={handleLogin} disabled={submitting}
            >
              {submitting
                ? <ActivityIndicator color="#111" />
                : <Text style={s.btnTxt}>Iniciar Sesión</Text>}
            </TouchableOpacity>

            <TouchableOpacity>
              <Text style={s.forgot}>¿Olvidaste tu contraseña?</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => navigation.navigate('register')}>
              <Text style={s.switchTxt}>
                ¿No tienes cuenta? <Text style={s.switchLink}>Regístrate</Text>
              </Text>
            </TouchableOpacity>
          </View>

          <View style={s.footer}>
            <Text style={s.footerTxt}>Cachivacher<Text style={{ color: C.yellow }}>o</Text></Text>
            <Text style={s.footerSub}>LO QUE NO USAS, VALE.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: C.bg },
  scroll:    { paddingHorizontal: 24, paddingBottom: 40, flexGrow: 1 },
  logoWrap:  { alignItems: 'center', marginTop: 44, marginBottom: 20 },
  logo:      { width: 180, height: 180 },
  title:     { fontSize: 36, fontWeight: '800', color: C.white, textAlign: 'center', letterSpacing: -0.5, marginBottom: 6 },
  subtitle:  { fontSize: 14, color: C.muted, textAlign: 'center', marginBottom: 32 },
  form:      { gap: 16 },
  fieldWrap: { gap: 6 },
  label:     { fontSize: 13, color: C.white, fontWeight: '600', marginLeft: 2 },
  inputRow:  { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.inputBg,
               borderRadius: 14, borderWidth: 1, borderColor: C.inputBorder,
               paddingHorizontal: 16, paddingVertical: 15 },
  input:     { flex: 1, fontSize: 15, color: C.white, padding: 0 },
  btn:       { backgroundColor: C.yellow, borderRadius: 16, paddingVertical: 18, alignItems: 'center',
               marginTop: 6, shadowColor: C.yellow, shadowOffset: { width: 0, height: 4 },
               shadowOpacity: 0.35, shadowRadius: 12, elevation: 6 },
  btnTxt:    { color: '#111111', fontSize: 17, fontWeight: '800', letterSpacing: 0.3 },
  forgot:    { textAlign: 'center', fontSize: 13, color: C.muted, marginTop: 2 },
  switchTxt: { textAlign: 'center', fontSize: 14, color: C.muted },
  switchLink:{ color: C.yellow, fontWeight: '700' },
  footer:    { alignItems: 'center', marginTop: 52, paddingBottom: 8 },
  footerTxt: { fontSize: 22, fontWeight: '800', color: C.white, letterSpacing: 0.3 },
  footerSub: { fontSize: 10, color: C.muted, letterSpacing: 2.5, marginTop: 3 },
});
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform, Image, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';

const C = {
  bg: '#111111', yellow: '#F5C518', white: '#FFFFFF',
  muted: '#999999', inputBg: '#1E1E1E', inputBorder: '#333333',
  ph: '#555555', red: '#FF4444', green: '#4CAF50',
};

export default function RegisterScreen({ navigation }) {
  const [name, setName]         = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const { register } = useAuth();

  const match    = confirm.length > 0 && password === confirm;
  const mismatch = confirm.length > 0 && password !== confirm;

  const handleRegister = async () => {
    if (!name.trim())         { Alert.alert('Ingresa tu nombre'); return; }
    if (!email.includes('@')) { Alert.alert('Correo inválido');   return; }
    if (password.length < 6)  { Alert.alert('Contraseña muy corta', 'Mínimo 6 caracteres'); return; }
    if (password !== confirm) { Alert.alert('Las contraseñas no coinciden'); return; }

    setSubmitting(true);
    try {
      await register(name.trim(), email.trim(), password);
      Alert.alert('¡Cuenta creada!', 'Ya puedes iniciar sesión.', [
        { text: 'Continuar', onPress: () => navigation.navigate('login') }, // ← minúscula, Expo Router
      ]);
    } catch (e) {
      Alert.alert('Error', e.message || 'No se pudo crear la cuenta');
    } finally {
      setSubmitting(false);
    }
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

          <Text style={s.title}>Registrarse</Text>
          <Text style={s.subtitle}>Crea tu cuenta gratis ✨</Text>

          <View style={s.form}>

            <View style={s.fieldWrap}>
              <Text style={s.label}>Nombre Completo</Text>
              <View style={s.inputRow}>
                <Ionicons name="person-outline" size={18} color={C.ph} />
                <TextInput
                  style={[s.input, { flex: 1 }]} value={name} onChangeText={setName}
                  placeholder="Nombre Completo" placeholderTextColor={C.ph}
                  autoCapitalize="words" editable={!submitting}
                />
              </View>
            </View>

            <View style={s.fieldWrap}>
              <Text style={s.label}>Correo Electrónico</Text>
              <View style={s.inputRow}>
                <Ionicons name="mail-outline" size={18} color={C.ph} />
                <TextInput
                  style={[s.input, { flex: 1 }]} value={email} onChangeText={setEmail}
                  placeholder="Correo Electrónico" placeholderTextColor={C.ph}
                  keyboardType="email-address" autoCapitalize="none" editable={!submitting}
                />
              </View>
            </View>

            <View style={s.fieldWrap}>
              <Text style={s.label}>Contraseña</Text>
              <View style={s.inputRow}>
                <Ionicons name="lock-closed-outline" size={18} color={C.ph} />
                <TextInput
                  style={[s.input, { flex: 1 }]} value={password} onChangeText={setPassword}
                  placeholder="Contraseña" placeholderTextColor={C.ph}
                  secureTextEntry={!showPass} editable={!submitting}
                />
                <TouchableOpacity onPress={() => setShowPass(p => !p)} hitSlop={10}>
                  <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color={C.ph} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={s.fieldWrap}>
              <Text style={s.label}>Confirmar Contraseña</Text>
              <View style={[s.inputRow,
                mismatch && { borderColor: C.red },
                match    && { borderColor: C.green },
              ]}>
                <Ionicons
                  name="lock-closed-outline" size={18}
                  color={match ? C.green : mismatch ? C.red : C.ph}
                />
                <TextInput
                  style={[s.input, { flex: 1 }]} value={confirm} onChangeText={setConfirm}
                  placeholder="Confirmar Contraseña" placeholderTextColor={C.ph}
                  secureTextEntry={!showPass} editable={!submitting}
                />
                {match    && <Ionicons name="checkmark-circle" size={18} color={C.green} />}
                {mismatch && <Ionicons name="close-circle"     size={18} color={C.red}   />}
              </View>
              {mismatch && <Text style={s.errTxt}>Las contraseñas no coinciden</Text>}
            </View>

            <TouchableOpacity
              style={[s.btn, submitting && { opacity: 0.65 }]}
              onPress={handleRegister} disabled={submitting}
            >
              {submitting
                ? <ActivityIndicator color="#111" />
                : <Text style={s.btnTxt}>Crear Cuenta</Text>
              }
            </TouchableOpacity>

            <Text style={s.terms}>
              Al registrarte, aceptas nuestros{' '}
              <Text style={s.termsLink}>Términos y Condiciones.</Text>
            </Text>

            {/* ✅ 'login' minúscula para Expo Router */}
            <TouchableOpacity onPress={() => navigation.navigate('login')}>
              <Text style={s.switchTxt}>
                ¿Ya tienes cuenta? <Text style={s.switchLink}>Inicia Sesión</Text>
              </Text>
            </TouchableOpacity>

          </View>

          <View style={s.footer}>
            <Text style={s.footerTxt}>
              Cachivacher<Text style={{ color: C.yellow }}>o</Text>
            </Text>
            <Text style={s.footerSub}>LO QUE NO USAS, VALE.</Text>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: C.bg },
  scroll:    { paddingHorizontal: 24, paddingBottom: 40 },
  logoWrap:  { alignItems: 'center', marginTop: 44, marginBottom: 20 },
  logo:      { width: 120, height: 120 },
  title:     { fontSize: 36, fontWeight: '800', color: C.white,
               textAlign: 'center', letterSpacing: -0.5, marginBottom: 6 },
  subtitle:  { fontSize: 14, color: C.muted, textAlign: 'center', marginBottom: 32 },
  form:      { gap: 16 },
  fieldWrap: { gap: 6 },
  label:     { fontSize: 13, color: C.white, fontWeight: '600', marginLeft: 2 },
  inputRow:  { flexDirection: 'row', alignItems: 'center', gap: 10,
               backgroundColor: C.inputBg, borderRadius: 14, borderWidth: 1,
               borderColor: C.inputBorder, paddingHorizontal: 16, paddingVertical: 15 },
  input:     { flex: 1, fontSize: 15, color: C.white, padding: 0 },
  btn:       { backgroundColor: C.yellow, borderRadius: 16, paddingVertical: 18,
               alignItems: 'center', marginTop: 6,
               shadowColor: C.yellow, shadowOffset: { width: 0, height: 4 },
               shadowOpacity: 0.35, shadowRadius: 12, elevation: 6 },
  btnTxt:    { color: '#111111', fontSize: 17, fontWeight: '800', letterSpacing: 0.3 },
  errTxt:    { fontSize: 12, color: C.red, marginLeft: 2 },
  terms:     { textAlign: 'center', fontSize: 12, color: C.muted, lineHeight: 18 },
  termsLink: { color: C.yellow, fontWeight: '600' },
  switchTxt: { textAlign: 'center', fontSize: 14, color: C.muted },
  switchLink:{ color: C.yellow, fontWeight: '700' },
  footer:    { alignItems: 'center', marginTop: 40 },
  footerTxt: { fontSize: 22, fontWeight: '800', color: C.white, letterSpacing: 0.3 },
  footerSub: { fontSize: 10, color: C.muted, letterSpacing: 2.5, marginTop: 3 },
});
// @ts-nocheck
import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet,
    ScrollView, Alert, ActivityIndicator, Image,
    Switch, Modal, TextInput, Animated, Platform,
    Pressable, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../context/AuthContext';
import { useAppContext, FONT_SIZES } from '../../context/AppContext';
import { supabase } from '../../services/supabaseClient';

const initials = (name = '') =>
    name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';

// ─── Sub-componentes ──────────────────────────────────────────────────────────

const SectionLabel = ({ label, C, fs }) => (
    <Text style={{
        fontSize: fs(11), fontWeight: '800', color: C.muted,
        marginHorizontal: 20, marginTop: 24, marginBottom: 8,
        letterSpacing: 1, textTransform: 'uppercase',
    }}>{label}</Text>
);

const Row = ({ icon, label, sub, right, onPress, danger, last, toggle, toggleValue, onToggle, C, fs }) => (
    <TouchableOpacity
        style={{
            flexDirection: 'row', alignItems: 'center',
            paddingHorizontal: 16, paddingVertical: 14, gap: 12,
            borderBottomWidth: last ? 0 : 1, borderBottomColor: C.divider,
        }}
        onPress={onPress}
        activeOpacity={toggle ? 1 : 0.7}
        disabled={!onPress && !toggle}
    >
        <View style={{
            width: 38, height: 38, borderRadius: 10,
            backgroundColor: danger ? C.redBg : C.bg,
            justifyContent: 'center', alignItems: 'center',
        }}>
            <Text style={{ fontSize: 18 }}>{icon}</Text>
        </View>
        <View style={{ flex: 1 }}>
            <Text style={{ fontSize: fs(15), fontWeight: '600', color: danger ? C.red : C.dark }}>{label}</Text>
            {sub ? <Text style={{ fontSize: fs(12), color: C.muted, marginTop: 2 }}>{sub}</Text> : null}
        </View>
        {toggle
            ? <Switch
                value={toggleValue}
                onValueChange={onToggle}
                trackColor={{ false: C.border, true: C.primary }}
                thumbColor={Platform.OS === 'android' ? C.surface : undefined}
              />
            : right
                ? <Text style={{ fontSize: fs(13), color: danger ? C.red : C.muted, fontWeight: '600' }}>{right}</Text>
                : onPress
                    ? <Text style={{ fontSize: 20, color: danger ? C.red : C.muted }}>›</Text>
                    : null
        }
    </TouchableOpacity>
);

const StatCard = ({ n, label, color, C, fs }) => (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
        <Text style={{ fontSize: fs(24), fontWeight: '900', color: color || C.dark }}>{n}</Text>
        <Text style={{ fontSize: fs(10), color: C.muted, fontWeight: '700', letterSpacing: 0.5, textAlign: 'center' }}>{label}</Text>
    </View>
);

// ─── Modal selector de fuente ─────────────────────────────────────────────────
const FontSizePicker = ({ visible, current, onSelect, onClose, C, fs }) => (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={onClose}>
            <View style={{
                backgroundColor: C.surface,
                borderTopLeftRadius: 24, borderTopRightRadius: 24,
                padding: 24, gap: 12,
            }}>
                <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: C.border, alignSelf: 'center', marginBottom: 8 }} />
                <Text style={{ fontSize: fs(18), fontWeight: '800', color: C.dark, marginBottom: 4 }}>Tamaño de texto</Text>
                {FONT_SIZES.map(f => (
                    <TouchableOpacity
                        key={f.value}
                        style={{
                            flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                            paddingVertical: 14, paddingHorizontal: 16,
                            borderRadius: 12,
                            backgroundColor: current === f.value ? C.primaryDim : C.bg,
                        }}
                        onPress={() => { onSelect(f.value); onClose(); }}
                    >
                        <Text style={{ fontSize: f.value, color: current === f.value ? C.primary : C.mid, fontWeight: '600' }}>
                            {f.label}
                        </Text>
                        {current === f.value && <Text style={{ color: C.primary, fontSize: 18 }}>✓</Text>}
                    </TouchableOpacity>
                ))}
                <View style={{ height: 16 }} />
            </View>
        </Pressable>
    </Modal>
);

// ─── Modal editar perfil ──────────────────────────────────────────────────────
const EditProfileModal = ({ visible, profile, onClose, onSave, C, fs }) => {
    const [name,     setName]    = useState('');
    const [aboutMe,  setAboutMe] = useState('');
    const [location, setLoc]     = useState('');
    const [saving,   setSaving]  = useState(false);

    useEffect(() => {
        if (visible) {
            setName(profile?.name || profile?.full_name || '');
            setAboutMe(profile?.about_me || '');
            setLoc(profile?.location || '');
        }
    }, [visible, profile]);

    const save = async () => {
        if (!name.trim()) { Alert.alert('Nombre requerido', 'Por favor ingresa tu nombre.'); return; }
        setSaving(true);
        try {
            await onSave({ name: name.trim(), about_me: aboutMe.trim(), location: location.trim() });
            onClose();
        } catch {
            Alert.alert('Error', 'No se pudo guardar. Intenta de nuevo.');
        } finally {
            setSaving(false);
        }
    };

    const inputStyle = {
        backgroundColor: C.inputBg, borderRadius: 12,
        borderWidth: 1, borderColor: C.border,
        paddingHorizontal: 14, paddingVertical: 12,
        fontSize: fs(15), color: C.dark,
    };

    return (
        <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
            <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={onClose}>
                <Pressable style={{
                    backgroundColor: C.surface,
                    borderTopLeftRadius: 24, borderTopRightRadius: 24,
                    padding: 24, paddingBottom: 40, gap: 12,
                }} onPress={() => {}}>
                    <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: C.border, alignSelf: 'center', marginBottom: 8 }} />
                    <Text style={{ fontSize: fs(18), fontWeight: '800', color: C.dark, marginBottom: 4 }}>Editar perfil</Text>

                    <Text style={{ fontSize: fs(12), fontWeight: '700', color: C.muted }}>Nombre</Text>
                    <TextInput
                        style={inputStyle}
                        value={name}
                        onChangeText={setName}
                        placeholder="Tu nombre"
                        placeholderTextColor={C.muted}
                        maxLength={50}
                    />

                    <Text style={{ fontSize: fs(12), fontWeight: '700', color: C.muted }}>Ubicación</Text>
                    <TextInput
                        style={inputStyle}
                        value={location}
                        onChangeText={setLoc}
                        placeholder="Ej: Santa Cruz, Bolivia"
                        placeholderTextColor={C.muted}
                        maxLength={60}
                    />

                    <Text style={{ fontSize: fs(12), fontWeight: '700', color: C.muted }}>Sobre mí</Text>
                    <TextInput
                        style={[inputStyle, { height: 90, textAlignVertical: 'top' }]}
                        value={aboutMe}
                        onChangeText={setAboutMe}
                        placeholder="Cuéntanos algo sobre ti…"
                        placeholderTextColor={C.muted}
                        multiline
                        maxLength={200}
                    />
                    <Text style={{ fontSize: fs(11), color: C.muted, textAlign: 'right', marginTop: -8 }}>
                        {aboutMe.length}/200
                    </Text>

                    <TouchableOpacity
                        style={{
                            backgroundColor: C.primary, borderRadius: 14,
                            paddingVertical: 16, alignItems: 'center', marginTop: 8,
                            opacity: saving ? 0.7 : 1,
                        }}
                        onPress={save}
                        disabled={saving}
                    >
                        {saving
                            ? <ActivityIndicator color="#fff" />
                            : <Text style={{ color: '#fff', fontSize: fs(16), fontWeight: '800' }}>Guardar cambios</Text>
                        }
                    </TouchableOpacity>
                </Pressable>
            </Pressable>
        </Modal>
    );
};

// ─── Pantalla principal ───────────────────────────────────────────────────────
export default function ProfileScreen({ navigation }) {
    const { user, logout } = useAuth();
    const { C, fs, darkMode, setDarkMode, fontSize, setFontSize, notifs, setNotifs } = useAppContext();

    const [stats,        setStats]        = useState({ listings: 0, sales: 0, purchases: 0 });
    const [profile,      setProfile]      = useState(null);
    const [loading,      setLoading]      = useState(true);
    const [uploadingImg, setUploadingImg] = useState(false);
    const [showEdit,         setShowEdit]         = useState(false);
    const [showFontPicker,   setShowFontPicker]   = useState(false);

    const fadeAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => { fetchAll(); }, []);

    const fetchAll = async () => {
        if (!user) { setLoading(false); return; }
        try {
            const [listingsRes, salesRes, purchasesRes, profileRes] = await Promise.all([
                supabase.from('listings').select('id').eq('user_id', user.id),
                supabase.from('orders').select('id').eq('seller_id', user.id),
                supabase.from('orders').select('id').eq('buyer_id', user.id),
                supabase.from('profiles').select('*').eq('id', user.id).single(),
            ]);
            setStats({
                listings:  listingsRes.data?.length  ?? 0,
                sales:     salesRes.data?.length     ?? 0,
                purchases: purchasesRes.data?.length ?? 0,
            });
            setProfile(profileRes.data ?? null);
        } catch (e) {
            console.log('ProfileScreen fetchAll error:', e);
        } finally {
            setLoading(false);
            Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
        }
    };

    // ── Foto de perfil ────────────────────────────────────────────────────────
    const handlePickPhoto = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería para cambiar tu foto.');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
        });
        if (!result.canceled && result.assets?.[0]) {
            uploadAvatar(result.assets[0]);
        }
    };

    const uploadAvatar = async (asset) => {
        setUploadingImg(true);
        try {
            const uri  = asset.uri;
            const ext  = uri.split('.').pop()?.toLowerCase() ?? 'jpg';
            const mime = ext === 'png' ? 'image/png' : 'image/jpeg';

            // Subir a Cloudinary con upload preset unsigned
            const formData = new FormData();
            formData.append('file', { uri, type: mime, name: `avatar_${user.id}.${ext}` });
            formData.append('upload_preset', 'cachivacheros');
            formData.append('public_id',     `avatars/avatar_${user.id}`);
            

            const cloudRes = await fetch(
                'https://api.cloudinary.com/v1_1/duwvw6q2c/image/upload',
                { method: 'POST', body: formData },
            );
            const cloudData = await cloudRes.json();

            if (cloudData.error) throw new Error(cloudData.error.message);

            const publicUrl = cloudData.secure_url;

            // Guardar URL en el perfil de Supabase
            const { error: dbErr } = await supabase
                .from('profiles')
                .update({ avatar: publicUrl })
                .eq('id', user.id);

            if (dbErr) throw dbErr;

            setProfile(p => ({ ...p, avatar: publicUrl }));
            Alert.alert('✅ Foto actualizada', 'Tu foto de perfil fue actualizada correctamente.');
        } catch (e) {
            console.error('uploadAvatar error:', e);
            Alert.alert('Error al subir imagen', e?.message ?? 'Intenta de nuevo.');
        } finally {
            setUploadingImg(false);
        }
    };

    // ── Guardar perfil ────────────────────────────────────────────────────────
    const handleSaveProfile = async (updates) => {
        const { error } = await supabase.from('profiles').update(updates).eq('id', user.id);
        if (error) throw error;
        setProfile(p => ({ ...p, ...updates }));
    };

    // ── Logout ────────────────────────────────────────────────────────────────
    const handleLogout = () => {
        Alert.alert(
            'Cerrar sesión',
            '¿Seguro que quieres salir de tu cuenta?',
            [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Cerrar sesión', style: 'destructive', onPress: logout },
            ],
        );
    };

    // ── Eliminar cuenta ───────────────────────────────────────────────────────
    const handleDeleteAccount = () => {
        Alert.alert(
            '⚠️ Eliminar cuenta',
            'Esta acción es permanente. Se borrarán tu perfil, publicaciones y datos.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Sí, eliminar',
                    style: 'destructive',
                    onPress: () =>
                        Alert.alert(
                            'Confirmar eliminación',
                            '¿Estás completamente seguro? Esta acción no se puede deshacer.',
                            [
                                { text: 'Cancelar', style: 'cancel' },
                                {
                                    text: 'Eliminar permanentemente',
                                    style: 'destructive',
                                    onPress: async () => {
                                        try {
                                            await api.delete('/delete-account');
                                            logout();
                                        } catch {
                                            Alert.alert('Error', 'No se pudo eliminar la cuenta. Intenta más tarde.');
                                        }
                                    },
                                },
                            ],
                        ),
                },
            ],
        );
    };

    // ── Valores calculados ────────────────────────────────────────────────────
    const displayName  = profile?.name || profile?.full_name || user?.email?.split('@')[0] || 'Usuario';
    const displayEmail = profile?.email || user?.email || '';
    const avatarUri    = profile?.avatar || null;
    const location     = profile?.location || 'Santa Cruz, Bolivia';
    const aboutMe      = profile?.about_me || null;
    const memberYear   = profile?.created_at
        ? new Date(profile.created_at).getFullYear()
        : new Date().getFullYear();
    const fontLabel = FONT_SIZES.find(f => f.value === fontSize)?.label || 'Normal';

    // ── Render ────────────────────────────────────────────────────────────────
    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
            <StatusBar barStyle={C.statusBar} backgroundColor={C.hero} />

            {/* ── Header con botón volver ── */}
            <View style={{
                flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                backgroundColor: C.hero, paddingHorizontal: 16, paddingVertical: 12,
            }}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={{
                        flexDirection: 'row', alignItems: 'center', gap: 4,
                        backgroundColor: 'rgba(255,255,255,0.1)',
                        paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20,
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <Text style={{ color: '#94A3B8', fontSize: fs(16), fontWeight: '600' }}>‹ Volver</Text>
                </TouchableOpacity>
                <Text style={{ color: '#F8FAFC', fontSize: fs(16), fontWeight: '700' }}>Mi perfil</Text>
                <View style={{ width: 72 }} />
            </View>

            <Animated.ScrollView style={{ opacity: fadeAnim }} showsVerticalScrollIndicator={false}>

                {/* ── Hero ── */}
                <View style={{
                    backgroundColor: C.hero,
                    alignItems: 'center',
                    paddingTop: 28, paddingBottom: 28, paddingHorizontal: 20,
                    gap: 8,
                }}>
                    {/* Avatar */}
                    <TouchableOpacity
                        style={{ position: 'relative', marginBottom: 4 }}
                        onPress={handlePickPhoto}
                        activeOpacity={0.85}
                    >
                        {uploadingImg ? (
                            <View style={{
                                width: 90, height: 90, borderRadius: 45,
                                backgroundColor: C.primary,
                                justifyContent: 'center', alignItems: 'center',
                                borderWidth: 3, borderColor: 'rgba(255,255,255,0.2)',
                            }}>
                                <ActivityIndicator color="#fff" size="large" />
                            </View>
                        ) : avatarUri ? (
                            <Image
                                source={{ uri: avatarUri }}
                                style={{ width: 90, height: 90, borderRadius: 45, borderWidth: 3, borderColor: C.primary }}
                            />
                        ) : (
                            <View style={{
                                width: 90, height: 90, borderRadius: 45,
                                backgroundColor: C.primary,
                                justifyContent: 'center', alignItems: 'center',
                                borderWidth: 3, borderColor: 'rgba(255,255,255,0.2)',
                            }}>
                                <Text style={{ fontSize: fs(32), fontWeight: '800', color: '#fff' }}>
                                    {initials(displayName)}
                                </Text>
                            </View>
                        )}
                        <View style={{
                            position: 'absolute', bottom: 0, right: 0,
                            width: 28, height: 28, borderRadius: 14,
                            backgroundColor: '#fff',
                            justifyContent: 'center', alignItems: 'center',
                            borderWidth: 2, borderColor: C.hero,
                        }}>
                            <Text style={{ fontSize: 13 }}>📷</Text>
                        </View>
                    </TouchableOpacity>

                    <Text style={{ color: '#F8FAFC', fontSize: fs(20), fontWeight: '800', letterSpacing: 0.3 }}>
                        {displayName}
                    </Text>
                    <Text style={{ color: '#94A3B8', fontSize: fs(13) }}>{displayEmail}</Text>

                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                        {[`📍 ${location}`, `🗓 Desde ${memberYear}`].map(txt => (
                            <View key={txt} style={{
                                backgroundColor: 'rgba(255,255,255,0.08)',
                                paddingHorizontal: 12, paddingVertical: 5,
                                borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
                            }}>
                                <Text style={{ color: '#CBD5E1', fontSize: fs(12), fontWeight: '600' }}>{txt}</Text>
                            </View>
                        ))}
                    </View>

                    {aboutMe && (
                        <Text style={{ color: '#94A3B8', fontSize: fs(13), textAlign: 'center', lineHeight: 20, marginTop: 4 }}
                            numberOfLines={2}>{aboutMe}</Text>
                    )}

                    <TouchableOpacity
                        style={{
                            marginTop: 8,
                            backgroundColor: 'rgba(37,99,235,0.25)',
                            paddingHorizontal: 22, paddingVertical: 10,
                            borderRadius: 24, borderWidth: 1, borderColor: 'rgba(37,99,235,0.5)',
                        }}
                        onPress={() => setShowEdit(true)}
                    >
                        <Text style={{ color: '#93C5FD', fontSize: fs(14), fontWeight: '700' }}>✏️  Editar perfil</Text>
                    </TouchableOpacity>
                </View>

                {/* ── Stats ── */}
                {loading ? (
                    <ActivityIndicator color={C.primary} style={{ marginVertical: 24 }} />
                ) : (
                    <View style={{
                        flexDirection: 'row',
                        backgroundColor: C.surface,
                        marginHorizontal: 16, marginTop: 16,
                        borderRadius: 18, padding: 18,
                        borderWidth: 1, borderColor: C.border,
                    }}>
                        <StatCard n={stats.listings}  label="PUBLICACIONES" color={C.primary} C={C} fs={fs} />
                        <View style={{ width: 1, backgroundColor: C.border }} />
                        <StatCard n={stats.sales}     label="VENTAS"        color={C.green}   C={C} fs={fs} />
                        <View style={{ width: 1, backgroundColor: C.border }} />
                        <StatCard n={stats.purchases} label="COMPRAS"       color={C.amber}   C={C} fs={fs} />
                    </View>
                )}

                {/* ── Mi actividad ── */}
                <SectionLabel label="MI ACTIVIDAD" C={C} fs={fs} />
                <View style={{ marginHorizontal: 16, backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden' }}>
                    <Row icon="📦" label="Mis publicaciones"  sub="Ver y gestionar lo que vendes"
                         onPress={() => navigation.navigate('mylistings')} C={C} fs={fs} />
                    <Row icon="🛍️" label="Mis compras"         sub="Historial de compras"
                         onPress={() => navigation.navigate('purchases')}  C={C} fs={fs} />
                    <Row icon="💰" label="Mis ventas"           sub="Órdenes que recibiste como vendedor"
                         onPress={() => navigation.navigate('sales')}      C={C} fs={fs} />
                    <Row icon="💬" label="Mis chats"            sub="Conversaciones con compradores"
                         onPress={() => navigation.navigate('conversations')} last C={C} fs={fs} />
                </View>

                {/* ── Preferencias ── */}
                <SectionLabel label="PREFERENCIAS" C={C} fs={fs} />
                <View style={{ marginHorizontal: 16, backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden' }}>
                    <Row
                        icon="🔔" label="Notificaciones"
                        sub={notifs ? 'Activadas' : 'Desactivadas'}
                        toggle toggleValue={notifs} onToggle={setNotifs}
                        C={C} fs={fs}
                    />
                    <Row
                        icon="🌙" label="Modo oscuro"
                        sub={darkMode ? 'Activado' : 'Desactivado'}
                        toggle toggleValue={darkMode} onToggle={setDarkMode}
                        C={C} fs={fs}
                    />
                    <Row
                        icon="🔤" label="Tamaño de texto"
                        right={fontLabel}
                        onPress={() => setShowFontPicker(true)}
                        last C={C} fs={fs}
                    />
                </View>

                {/* ── Cuenta ── */}
                <SectionLabel label="CUENTA" C={C} fs={fs} />
                <View style={{ marginHorizontal: 16, backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden' }}>
                    <Row icon="🔒" label="Cambiar contraseña"
                         sub="Te enviaremos un correo de restablecimiento"
                         onPress={() => Alert.alert('Restablecer contraseña', 'Enviaremos un correo a ' + displayEmail + ' con instrucciones.')}
                         C={C} fs={fs} />
                    <Row icon="🌐" label="Idioma" right="Español"
                         onPress={() => Alert.alert('Próximamente', 'Más idiomas disponibles pronto.')}
                         C={C} fs={fs} />
                    <Row icon="📄" label="Términos y privacidad"
                         onPress={() => Alert.alert('Términos', 'Cachivacheros — Santa Cruz, Bolivia.')}
                         last C={C} fs={fs} />
                </View>

                {/* ── Soporte ── */}
                <SectionLabel label="SOPORTE" C={C} fs={fs} />
                <View style={{ marginHorizontal: 16, backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden' }}>
                    <Row icon="❓" label="Centro de ayuda"
                         onPress={() => Alert.alert('Ayuda', 'Contáctanos en: soporte@cachivacheros.bo')}
                         C={C} fs={fs} />
                    <Row icon="⭐" label="Calificar la app"
                         onPress={() => Alert.alert('¡Gracias!', 'Apreciamos mucho tu opinión.')}
                         last C={C} fs={fs} />
                </View>

                {/* ── Info chips ── */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, marginTop: 24, justifyContent: 'center' }}>
                    {['🇧🇴 Hecho en Bolivia', '💰 Precios en Bs.', '📍 Santa Cruz'].map(txt => (
                        <View key={txt} style={{
                            backgroundColor: C.surface, borderRadius: 20,
                            paddingHorizontal: 14, paddingVertical: 7,
                            borderWidth: 1, borderColor: C.border,
                        }}>
                            <Text style={{ fontSize: fs(12), color: C.mid, fontWeight: '500' }}>{txt}</Text>
                        </View>
                    ))}
                </View>

                {/* ── Sesión ── */}
                <SectionLabel label="SESIÓN" C={C} fs={fs} />
                <View style={{ marginHorizontal: 16, backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden' }}>
                    <Row icon="🚪" label="Cerrar sesión" onPress={handleLogout} danger last C={C} fs={fs} />
                </View>

                {/* ── Zona peligrosa ── */}
                <View style={{
                    marginHorizontal: 16, marginTop: 24,
                    backgroundColor: C.redBg, borderRadius: 16, padding: 18,
                    borderWidth: 1, borderColor: C.redBorder, gap: 10,
                }}>
                    <Text style={{ fontSize: fs(14), fontWeight: '800', color: C.red }}>Zona peligrosa</Text>
                    <Text style={{ fontSize: fs(13), color: '#7F1D1D', lineHeight: 20 }}>
                        Una vez que elimines tu cuenta, todos tus datos, publicaciones y conversaciones serán eliminados de forma permanente.
                    </Text>
                    <TouchableOpacity
                        style={{ backgroundColor: C.red, borderRadius: 12, paddingVertical: 13, alignItems: 'center' }}
                        onPress={handleDeleteAccount}
                    >
                        <Text style={{ color: '#fff', fontSize: fs(14), fontWeight: '700' }}>🗑 Eliminar mi cuenta</Text>
                    </TouchableOpacity>
                </View>

                <Text style={{ textAlign: 'center', color: C.muted, fontSize: fs(12), marginTop: 24 }}>
                    Cachivacheros v1.0.0
                </Text>

                <View style={{ height: 48 }} />
            </Animated.ScrollView>

            {/* ── Modales ── */}
            <FontSizePicker
                visible={showFontPicker}
                current={fontSize}
                onSelect={setFontSize}
                onClose={() => setShowFontPicker(false)}
                C={C} fs={fs}
            />
            <EditProfileModal
                visible={showEdit}
                profile={profile}
                onClose={() => setShowEdit(false)}
                onSave={handleSaveProfile}
                C={C} fs={fs}
            />
        </SafeAreaView>
    );
}
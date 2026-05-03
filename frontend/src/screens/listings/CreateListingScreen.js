import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    ActivityIndicator,
    Alert,
    Image,
    Switch,
    Modal,
    Pressable,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
// ✅ FIX: usar useRouter de expo-router en lugar de navigation prop
import { useRouter } from 'expo-router';
import { supabase } from '../../services/supabaseClient';

// ─── Paleta ───────────────────────────────────────────────────────────────────
const C = {
    bg:        '#F0F4F8',
    surface:   '#FFFFFF',
    primary:   '#4A90D9',
    primaryDim:'#D6E8F7',
    dark:      '#1A2B4B',
    mid:       '#4A5568',
    muted:     '#90A0B4',
    border:    '#DDE3EC',
    red:       '#E05C5C',
    accent:    '#F6A623',
    shadow:    'rgba(30,42,56,0.08)',
};

const CATEGORIES = [
    { label: 'Electrónica', icon: '📱' },
    { label: 'Ropa',        icon: '👕' },
    { label: 'Hogar',       icon: '🏠' },
    { label: 'Juguetes',    icon: '🧸' },
    { label: 'Deportes',    icon: '⚽' },
    { label: 'Libros',      icon: '📚' },
    { label: 'Autos',       icon: '🚗' },
    { label: 'Otros',       icon: '📦' },
];

const CONDITIONS = [
    { value: 'new',      label: '✨ Nuevo',         desc: 'Sin uso, en caja original' },
    { value: 'like_new', label: '⭐ Como nuevo',     desc: 'Poco uso, perfecto estado' },
    { value: 'good',     label: '👍 Buen estado',    desc: 'Uso normal, funciona perfectamente' },
    { value: 'fair',     label: '🔧 Estado regular', desc: 'Desgaste visible pero funciona' },
];

const LOCATIONS = [
    'Plan 3000', 'Equipetrol', 'Urbarí', 'Los Lotes',
    'Villa 1ro de Mayo', 'Radial 26', 'Palmasola', 'Centro',
    'Norte', 'Sur', 'Este', 'Oeste',
];

const STEPS = [
    { n: 1, label: '📷 Fotos e info' },
    { n: 2, label: '📁 Categoría' },
    { n: 3, label: '🚚 Entrega' },
];

// ─── Cloudinary upload ───────────────────────────────────────────────────────
const uploadToCloudinary = async (imageAsset) => {
    const formData = new FormData();
    formData.append('file',          { uri: imageAsset.uri, type: 'image/jpeg', name: 'listing.jpg' });
    formData.append('upload_preset', 'cachivacheros');
    formData.append('cloud_name',    'duwvw6q2c');

    const response = await fetch(
        'https://api.cloudinary.com/v1_1/duwvw6q2c/image/upload',
        { method: 'POST', body: formData }
    );
    if (!response.ok) throw new Error('Error subiendo imagen a Cloudinary');
    const data = await response.json();
    if (!data.secure_url) throw new Error('Cloudinary no devolvió URL');
    return { url: data.secure_url, public_id: data.public_id };
};

// ─── Crear listing en Supabase ───────────────────────────────────────────────
const createListingInDB = async (payload) => {
    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) throw new Error('No hay sesión activa. Inicia sesión primero.');

    const { data, error } = await supabase
        .from('listings')
        .insert([{
            user_id:              user.id,
            title:                payload.title,
            description:          payload.description,
            price:                payload.price,
            category:             payload.category,
            condition:            payload.condition,
            delivery:             payload.delivery,
            delivery_cost:        payload.delivery_cost ?? null,
            location:             payload.location || null,
            image_url:            payload.image_url,
            cloudinary_public_id: payload.cloudinary_public_id,
            images:               payload.images,
            status:               'active',
            featured:             false,
            urgent:               false,
            views:                0,
        }])
        .select()
        .single();

    if (error) throw error;
    return data;
};

export default function CreateListingScreen() {
    // ✅ FIX: useRouter en lugar de navigation prop
    const router = useRouter();

    const [title,        setTitle]        = useState('');
    const [description,  setDescription]  = useState('');
    const [price,        setPrice]        = useState('');
    const [category,     setCategory]     = useState('');
    const [condition,    setCondition]    = useState('good');
    const [delivery,     setDelivery]     = useState(false);
    const [deliveryCost, setDeliveryCost] = useState('');
    const [location,     setLocation]     = useState('');
    const [images,       setImages]       = useState([]);
    const [loading,      setLoading]      = useState(false);
    const [loadingMsg,   setLoadingMsg]   = useState('');
    const [step,         setStep]         = useState(1);
    const [showImgModal, setShowImgModal] = useState(false);
    const [previewImg,   setPreviewImg]   = useState(null);

    // ── Imágenes ─────────────────────────────────────────────────────────────
    const openImageModal = () => {
        if (images.length >= 5) {
            Alert.alert('Máximo 5 fotos', 'Ya tienes el máximo permitido.');
            return;
        }
        setShowImgModal(true);
    };

    const pickImage = async () => {
        setShowImgModal(false);
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') { Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería.'); return; }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes:    ['images'],
            allowsEditing: true,
            aspect:        [4, 3],
            quality:       0.8,
        });
        if (!result.canceled) setImages(prev => [...prev, result.assets[0]]);
    };

    const takePhoto = async () => {
        setShowImgModal(false);
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') { Alert.alert('Permiso requerido', 'Necesitamos acceso a tu cámara.'); return; }
        const result = await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect:        [4, 3],
            quality:       0.8,
        });
        if (!result.canceled) setImages(prev => [...prev, result.assets[0]]);
    };

    const removeImage = (index) => {
        Alert.alert('Eliminar foto', '¿Eliminar esta foto?', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Eliminar', style: 'destructive', onPress: () => setImages(prev => prev.filter((_, i) => i !== index)) },
        ]);
    };

    // ── Validación ───────────────────────────────────────────────────────────
    const validateStep1 = () => {
        if (!title.trim())            { Alert.alert('Falta el título', 'Escribe un título para tu producto.'); return false; }
        if (!description.trim())      { Alert.alert('Falta la descripción', 'Describe el producto.'); return false; }
        if (!price.trim())            { Alert.alert('Falta el precio', 'Ingresa un precio.'); return false; }
        if (isNaN(parseFloat(price))) { Alert.alert('Precio inválido', 'Escribe un número válido.'); return false; }
        if (parseFloat(price) <= 0)   { Alert.alert('Precio inválido', 'El precio debe ser mayor a 0.'); return false; }
        if (images.length === 0)      { Alert.alert('Falta una foto', 'Agrega al menos una foto del producto.'); return false; }
        return true;
    };

    const resetForm = () => {
        setTitle(''); setDescription(''); setPrice('');
        setCategory(''); setCondition('good');
        setDelivery(false); setDeliveryCost('');
        setLocation(''); setImages([]);
        setStep(1);
    };

    // ── Submit ────────────────────────────────────────────────────────────────
    const handleSubmit = async () => {
        if (!category) { Alert.alert('Categoría requerida', 'Selecciona una categoría.'); return; }

        setLoading(true);
        try {
            setLoadingMsg(`Subiendo foto 1 de ${images.length}...`);
            const uploaded = [];
            for (let i = 0; i < images.length; i++) {
                setLoadingMsg(`Subiendo foto ${i + 1} de ${images.length}...`);
                const result = await uploadToCloudinary(images[i]);
                uploaded.push(result);
            }

            setLoadingMsg('Guardando publicación...');
            const mainImage   = uploaded[0];
            const extraImages = uploaded.slice(1).map(u => u.url);

            await createListingInDB({
                title:                title.trim(),
                description:          description.trim(),
                price:                parseFloat(price),
                category,
                condition,
                delivery,
                delivery_cost:        delivery ? parseFloat(deliveryCost || '0') : null,
                location:             location || null,
                image_url:            mainImage.url,
                cloudinary_public_id: mainImage.public_id,
                images:               extraImages,
            });

            Alert.alert(
                '¡Publicado! 🎉',
                'Tu producto ya está visible en el marketplace.',
                [{
                    text: 'Ver productos',
                    onPress: () => {
                        resetForm();
                        // ✅ FIX: usar router.replace con la ruta correcta de expo-router
                        // Esto lleva al tab principal (index) SIN agregar al historial
                        router.replace('/(tabs)');
                    },
                }]
            );
        } catch (error) {
            console.log('handleSubmit error:', JSON.stringify(error));
            let msg = 'No se pudo publicar el producto.';
            if (error?.message?.includes('sesión'))     msg = error.message;
            else if (error?.message?.includes('Cloudinary')) msg = 'Error al subir las fotos. Verifica tu conexión.';
            else if (error?.code === '42501')            msg = 'Sin permisos para publicar. Revisa las políticas RLS en Supabase.';
            Alert.alert('Error', msg);
        } finally {
            setLoading(false);
            setLoadingMsg('');
        }
    };

    return (
        <SafeAreaView style={s.safe} edges={['top']}>

            {/* Header con pasos */}
            <View style={s.header}>
                <Text style={s.headerTitle}>Nueva publicación</Text>
                <View style={s.stepsRow}>
                    {STEPS.map((st, i) => (
                        <View key={st.n} style={{ flexDirection: 'row', alignItems: 'center', flex: i < STEPS.length - 1 ? 1 : 0 }}>
                            <TouchableOpacity
                                style={[s.stepCircle, step >= st.n && s.stepCircleActive]}
                                onPress={() => step > st.n && setStep(st.n)}
                            >
                                {step > st.n
                                    ? <Text style={s.stepCheck}>✓</Text>
                                    : <Text style={[s.stepNum, step === st.n && s.stepNumActive]}>{st.n}</Text>}
                            </TouchableOpacity>
                            {i < STEPS.length - 1 && (
                                <View style={[s.stepLine, step > st.n && s.stepLineActive]} />
                            )}
                        </View>
                    ))}
                </View>
                <Text style={s.stepLabel}>{STEPS[step - 1].label}</Text>
            </View>

            {/* Loading overlay */}
            {loading && (
                <View style={s.loadingOverlay}>
                    <View style={s.loadingCard}>
                        <ActivityIndicator size="large" color={C.primary} />
                        <Text style={s.loadingMsg}>{loadingMsg || 'Procesando...'}</Text>
                    </View>
                </View>
            )}

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
            >
                <ScrollView
                    contentContainerStyle={s.form}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* ═══ PASO 1 ═══ */}
                    {step === 1 && (
                        <>
                            <View style={s.sectionHeader}>
                                <Text style={s.sectionTitle}>📷 Fotos del producto</Text>
                                <View style={s.badge}><Text style={s.badgeTxt}>{images.length}/5</Text></View>
                            </View>
                            <Text style={s.sectionSub}>La primera foto será la portada · Mantén para eliminar</Text>

                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={{ gap: 10, paddingVertical: 4, paddingHorizontal: 2 }}
                            >
                                {images.map((img, i) => (
                                    <TouchableOpacity
                                        key={i}
                                        style={s.imageThumb}
                                        onPress={() => setPreviewImg(img.uri)}
                                        onLongPress={() => removeImage(i)}
                                    >
                                        <Image source={{ uri: img.uri }} style={s.imageThumbImg} />
                                        {i === 0 && (
                                            <View style={s.mainBadge}><Text style={s.mainBadgeTxt}>Portada</Text></View>
                                        )}
                                        <TouchableOpacity style={s.removeImg} onPress={() => removeImage(i)}>
                                            <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>✕</Text>
                                        </TouchableOpacity>
                                    </TouchableOpacity>
                                ))}
                                {images.length < 5 && (
                                    <TouchableOpacity style={s.addImageBtn} onPress={openImageModal}>
                                        <Text style={{ fontSize: 28 }}>📷</Text>
                                        <Text style={s.addImageTxt}>Agregar foto</Text>
                                    </TouchableOpacity>
                                )}
                            </ScrollView>

                            <View style={s.sectionHeader}>
                                <Text style={s.sectionTitle}>📝 Información</Text>
                            </View>

                            <Text style={s.label}>Título *</Text>
                            <TextInput
                                style={s.input}
                                placeholder="¿Qué estás vendiendo?"
                                placeholderTextColor={C.muted}
                                value={title}
                                onChangeText={setTitle}
                                maxLength={100}
                                returnKeyType="next"
                            />
                            <Text style={s.charCount}>{title.length}/100</Text>

                            <Text style={s.label}>Descripción *</Text>
                            <TextInput
                                style={[s.input, s.textArea]}
                                placeholder="Describe tu producto: marca, modelo, accesorios incluidos..."
                                placeholderTextColor={C.muted}
                                value={description}
                                onChangeText={setDescription}
                                multiline
                                maxLength={1000}
                                textAlignVertical="top"
                            />
                            <Text style={s.charCount}>{description.length}/1000</Text>

                            <Text style={s.label}>Precio (Bs.) *</Text>
                            <View style={s.priceRow}>
                                <View style={s.prePriceBox}>
                                    <Text style={s.pricePre}>Bs.</Text>
                                </View>
                                <TextInput
                                    style={[s.input, s.priceInput]}
                                    placeholder="0.00"
                                    placeholderTextColor={C.muted}
                                    value={price}
                                    onChangeText={setPrice}
                                    keyboardType="decimal-pad"
                                />
                            </View>

                            <View style={s.tipBox}>
                                <Text style={s.tipTitle}>💡 Tips para vender más rápido</Text>
                                <Text style={s.tipItem}>• Usa fotos con buena iluminación</Text>
                                <Text style={s.tipItem}>• Sé específico en la descripción</Text>
                                <Text style={s.tipItem}>• Pon un precio justo y negociable</Text>
                            </View>

                            <TouchableOpacity style={s.nextBtn} onPress={() => validateStep1() && setStep(2)}>
                                <Text style={s.nextBtnTxt}>Siguiente → Categoría</Text>
                            </TouchableOpacity>
                        </>
                    )}

                    {/* ═══ PASO 2 ═══ */}
                    {step === 2 && (
                        <>
                            <View style={s.sectionHeader}>
                                <Text style={s.sectionTitle}>📁 Categoría *</Text>
                            </View>
                            <View style={s.categoriesGrid}>
                                {CATEGORIES.map((cat) => (
                                    <TouchableOpacity
                                        key={cat.label}
                                        style={[s.catBtn, category === cat.label && s.catBtnActive]}
                                        onPress={() => setCategory(cat.label)}
                                    >
                                        <Text style={s.catIcon}>{cat.icon}</Text>
                                        <Text style={[s.catLabel, category === cat.label && s.catLabelActive]}>
                                            {cat.label}
                                        </Text>
                                        {category === cat.label && (
                                            <View style={s.catCheck}>
                                                <Text style={{ color: '#fff', fontSize: 10 }}>✓</Text>
                                            </View>
                                        )}
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <View style={s.sectionHeader}>
                                <Text style={s.sectionTitle}>🔍 Estado del producto *</Text>
                            </View>
                            {CONDITIONS.map((c) => (
                                <TouchableOpacity
                                    key={c.value}
                                    style={[s.conditionBtn, condition === c.value && s.conditionBtnActive]}
                                    onPress={() => setCondition(c.value)}
                                >
                                    <View style={{ flex: 1, gap: 2 }}>
                                        <Text style={s.conditionLabel}>{c.label}</Text>
                                        <Text style={s.conditionDesc}>{c.desc}</Text>
                                    </View>
                                    <View style={[s.conditionRadio, condition === c.value && s.conditionRadioActive]}>
                                        {condition === c.value && <View style={s.conditionRadioDot} />}
                                    </View>
                                </TouchableOpacity>
                            ))}

                            <View style={s.sectionHeader}>
                                <Text style={s.sectionTitle}>📍 Zona en Santa Cruz</Text>
                                <View style={s.badgeGray}><Text style={s.badgeGrayTxt}>opcional</Text></View>
                            </View>
                            <View style={s.locationsGrid}>
                                {LOCATIONS.map((loc) => (
                                    <TouchableOpacity
                                        key={loc}
                                        style={[s.locBtn, location === loc && s.locBtnActive]}
                                        onPress={() => setLocation(location === loc ? '' : loc)}
                                    >
                                        <Text style={[s.locTxt, location === loc && s.locTxtActive]}>
                                            📍 {loc}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <View style={s.navRow}>
                                <TouchableOpacity style={s.backBtn} onPress={() => setStep(1)}>
                                    <Text style={s.backBtnTxt}>← Atrás</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={s.nextBtn}
                                    onPress={() => { if (!category) { Alert.alert('Selecciona una categoría'); return; } setStep(3); }}
                                >
                                    <Text style={s.nextBtnTxt}>Siguiente → Entrega</Text>
                                </TouchableOpacity>
                            </View>
                        </>
                    )}

                    {/* ═══ PASO 3 ═══ */}
                    {step === 3 && (
                        <>
                            <View style={s.sectionHeader}>
                                <Text style={s.sectionTitle}>🚚 Delivery</Text>
                            </View>

                            <View style={s.deliveryToggle}>
                                <View style={{ flex: 1, gap: 2 }}>
                                    <Text style={s.deliveryToggleTitle}>¿Ofreces entrega a domicilio?</Text>
                                    <Text style={s.deliveryToggleSub}>
                                        {delivery ? '✅ Sí, llevas el producto al comprador' : 'El comprador recoge el producto'}
                                    </Text>
                                </View>
                                <Switch
                                    value={delivery}
                                    onValueChange={setDelivery}
                                    trackColor={{ false: C.border, true: C.primary }}
                                    thumbColor={C.surface}
                                />
                            </View>

                            {delivery && (
                                <>
                                    <Text style={s.label}>Costo de delivery (Bs.)</Text>
                                    <View style={s.priceRow}>
                                        <View style={s.prePriceBox}>
                                            <Text style={s.pricePre}>Bs.</Text>
                                        </View>
                                        <TextInput
                                            style={[s.input, s.priceInput]}
                                            placeholder="0.00  (0 si es gratis)"
                                            placeholderTextColor={C.muted}
                                            value={deliveryCost}
                                            onChangeText={setDeliveryCost}
                                            keyboardType="decimal-pad"
                                        />
                                    </View>
                                    <Text style={s.hint}>💡 El delivery gratis atrae más compradores</Text>
                                </>
                            )}

                            <View style={s.sectionHeader}>
                                <Text style={s.sectionTitle}>📋 Resumen final</Text>
                            </View>
                            <View style={s.summary}>
                                <View style={s.summaryImageRow}>
                                    {images[0] && (
                                        <Image source={{ uri: images[0].uri }} style={s.summaryImage} />
                                    )}
                                    <View style={{ flex: 1, gap: 4 }}>
                                        <Text style={s.summaryProductTitle} numberOfLines={2}>{title}</Text>
                                        <Text style={s.summaryPrice}>Bs. {parseFloat(price || '0').toFixed(2)}</Text>
                                        <Text style={s.summaryCategory}>{category}</Text>
                                    </View>
                                </View>
                                <View style={s.summaryDivider} />
                                {[
                                    { k: 'Estado',   v: CONDITIONS.find(c => c.value === condition)?.label },
                                    { k: 'Zona',     v: location || 'No especificada' },
                                    { k: 'Delivery', v: delivery ? `Sí · Bs. ${parseFloat(deliveryCost || '0').toFixed(2)}` : 'No' },
                                    { k: 'Fotos',    v: `${images.length} foto${images.length !== 1 ? 's' : ''}` },
                                ].map(({ k, v }) => (
                                    <View key={k} style={s.summaryRow}>
                                        <Text style={s.summaryKey}>{k}</Text>
                                        <Text style={s.summaryVal} numberOfLines={1}>{v}</Text>
                                    </View>
                                ))}
                            </View>

                            <View style={s.navRow}>
                                <TouchableOpacity style={s.backBtn} onPress={() => setStep(2)}>
                                    <Text style={s.backBtnTxt}>← Atrás</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[s.publishBtn, loading && { opacity: 0.6 }]}
                                    onPress={handleSubmit}
                                    disabled={loading}
                                >
                                    <Text style={s.publishBtnTxt}>🚀 Publicar ahora</Text>
                                </TouchableOpacity>
                            </View>
                        </>
                    )}

                    <View style={{ height: 120 }} />
                </ScrollView>
            </KeyboardAvoidingView>

            {/* Modal: agregar imagen */}
            <Modal visible={showImgModal} transparent animationType="slide" onRequestClose={() => setShowImgModal(false)}>
                <Pressable style={s.modalOverlay} onPress={() => setShowImgModal(false)}>
                    <Pressable style={s.modalCard}>
                        <View style={s.modalHandle} />
                        <Text style={s.modalTitle}>📷 Agregar foto</Text>
                        <Text style={s.modalSub}>{images.length}/5 fotos · {5 - images.length} disponibles</Text>

                        <TouchableOpacity style={s.modalOption} onPress={takePhoto}>
                            <View style={s.modalOptionIcon}><Text style={{ fontSize: 28 }}>📷</Text></View>
                            <View style={{ flex: 1 }}>
                                <Text style={s.modalOptionTitle}>Tomar foto ahora</Text>
                                <Text style={s.modalOptionSub}>Usa la cámara de tu celular</Text>
                            </View>
                            <Text style={{ color: C.muted, fontSize: 22 }}>›</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={s.modalOption} onPress={pickImage}>
                            <View style={s.modalOptionIcon}><Text style={{ fontSize: 28 }}>🖼️</Text></View>
                            <View style={{ flex: 1 }}>
                                <Text style={s.modalOptionTitle}>Elegir de galería</Text>
                                <Text style={s.modalOptionSub}>Selecciona una foto existente</Text>
                            </View>
                            <Text style={{ color: C.muted, fontSize: 22 }}>›</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={s.modalCancelBtn} onPress={() => setShowImgModal(false)}>
                            <Text style={s.modalCancelTxt}>Cancelar</Text>
                        </TouchableOpacity>
                    </Pressable>
                </Pressable>
            </Modal>

            {/* Modal: preview imagen */}
            <Modal visible={!!previewImg} transparent animationType="fade" onRequestClose={() => setPreviewImg(null)}>
                <Pressable style={s.previewOverlay} onPress={() => setPreviewImg(null)}>
                    <TouchableOpacity style={s.previewClose} onPress={() => setPreviewImg(null)}>
                        <Text style={{ color: '#fff', fontSize: 26 }}>✕</Text>
                    </TouchableOpacity>
                    {previewImg && (
                        <Image source={{ uri: previewImg }} style={s.previewImg} resizeMode="contain" />
                    )}
                    <Text style={s.previewHint}>Toca fuera para cerrar</Text>
                </Pressable>
            </Modal>
        </SafeAreaView>
    );
}

const s = StyleSheet.create({
    safe: { flex: 1, backgroundColor: C.bg },

    loadingOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(30,42,56,0.55)', zIndex: 999, justifyContent: 'center', alignItems: 'center' },
    loadingCard:    { backgroundColor: C.surface, borderRadius: 20, padding: 32, alignItems: 'center', gap: 16, minWidth: 200 },
    loadingMsg:     { color: C.dark, fontSize: 14, fontWeight: '600', textAlign: 'center' },

    header:           { backgroundColor: C.dark, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14, gap: 10 },
    headerTitle:      { color: C.surface, fontSize: 20, fontWeight: '700' },
    stepsRow:         { flexDirection: 'row', alignItems: 'center' },
    stepCircle:       { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
    stepCircleActive: { backgroundColor: C.primary },
    stepNum:          { color: 'rgba(255,255,255,0.4)', fontSize: 13, fontWeight: '700' },
    stepNumActive:    { color: C.surface },
    stepCheck:        { color: C.surface, fontSize: 14, fontWeight: '700' },
    stepLine:         { flex: 1, height: 2, backgroundColor: 'rgba(255,255,255,0.15)', marginHorizontal: 6 },
    stepLineActive:   { backgroundColor: C.primary },
    stepLabel:        { color: C.muted, fontSize: 12, fontWeight: '600' },

    form:          { padding: 16, gap: 12 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
    sectionTitle:  { fontSize: 15, fontWeight: '700', color: C.dark },
    sectionSub:    { fontSize: 12, color: C.muted, marginTop: -8 },
    label:         { fontSize: 13, fontWeight: '600', color: C.dark },
    charCount:     { fontSize: 11, color: C.muted, textAlign: 'right', marginTop: -8 },
    hint:          { fontSize: 12, color: C.mid, fontStyle: 'italic' },

    badge:         { backgroundColor: C.primaryDim, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
    badgeTxt:      { color: C.primary, fontSize: 11, fontWeight: '700' },
    badgeGray:     { backgroundColor: C.border, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
    badgeGrayTxt:  { fontSize: 11, color: C.muted },

    imageThumb:      { width: 95, height: 95, borderRadius: 12, position: 'relative' },
    imageThumbImg:   { width: 95, height: 95, borderRadius: 12, resizeMode: 'cover' },
    mainBadge:       { position: 'absolute', bottom: 5, left: 5, backgroundColor: 'rgba(30,42,56,0.8)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
    mainBadgeTxt:    { color: '#fff', fontSize: 9, fontWeight: '700' },
    removeImg:       { position: 'absolute', top: 5, right: 5, backgroundColor: C.red, width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
    addImageBtn:     { width: 95, height: 95, borderRadius: 12, borderWidth: 2, borderColor: C.primary, borderStyle: 'dashed', backgroundColor: C.primaryDim, justifyContent: 'center', alignItems: 'center', gap: 4 },
    addImageTxt:     { fontSize: 11, color: C.primary, textAlign: 'center', fontWeight: '600' },

    input:       { backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: C.dark },
    textArea:    { height: 130, textAlignVertical: 'top', paddingTop: 12 },
    priceRow:    { flexDirection: 'row', alignItems: 'center' },
    prePriceBox: { backgroundColor: C.primary, paddingHorizontal: 16, paddingVertical: 13, borderTopLeftRadius: 12, borderBottomLeftRadius: 12, justifyContent: 'center' },
    pricePre:    { color: '#fff', fontWeight: '800', fontSize: 16 },
    priceInput:  { flex: 1, borderTopLeftRadius: 0, borderBottomLeftRadius: 0 },

    tipBox:   { backgroundColor: C.primaryDim, borderRadius: 12, padding: 14, borderWidth: 1.5, borderColor: C.primary, gap: 4 },
    tipTitle: { fontSize: 13, fontWeight: '700', color: C.dark, marginBottom: 4 },
    tipItem:  { fontSize: 12, color: C.mid, lineHeight: 18 },

    categoriesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    catBtn:         { width: '22%', aspectRatio: 1, backgroundColor: C.surface, borderRadius: 14, borderWidth: 1.5, borderColor: C.border, justifyContent: 'center', alignItems: 'center', gap: 4, position: 'relative' },
    catBtnActive:   { backgroundColor: C.primaryDim, borderColor: C.primary },
    catIcon:        { fontSize: 26 },
    catLabel:       { fontSize: 10, color: C.mid, textAlign: 'center' },
    catLabelActive: { color: C.primary, fontWeight: '700' },
    catCheck:       { position: 'absolute', top: 4, right: 4, backgroundColor: C.primary, width: 14, height: 14, borderRadius: 7, justifyContent: 'center', alignItems: 'center' },

    conditionBtn:         { backgroundColor: C.surface, borderRadius: 12, padding: 14, borderWidth: 1.5, borderColor: C.border, flexDirection: 'row', alignItems: 'center', gap: 12 },
    conditionBtnActive:   { borderColor: C.primary, backgroundColor: C.primaryDim },
    conditionLabel:       { fontSize: 14, fontWeight: '600', color: C.dark },
    conditionDesc:        { fontSize: 12, color: C.muted },
    conditionRadio:       { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.border, justifyContent: 'center', alignItems: 'center' },
    conditionRadioActive: { borderColor: C.primary },
    conditionRadioDot:    { width: 10, height: 10, borderRadius: 5, backgroundColor: C.primary },

    locationsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    locBtn:        { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.surface, borderRadius: 20, borderWidth: 1.5, borderColor: C.border },
    locBtnActive:  { backgroundColor: C.primaryDim, borderColor: C.primary },
    locTxt:        { fontSize: 13, color: C.mid },
    locTxtActive:  { color: C.primary, fontWeight: '600' },

    deliveryToggle:      { backgroundColor: C.surface, borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: C.border, gap: 12 },
    deliveryToggleTitle: { fontSize: 15, fontWeight: '600', color: C.dark },
    deliveryToggleSub:   { fontSize: 12, color: C.muted, marginTop: 2 },

    summary:             { backgroundColor: C.surface, borderRadius: 14, padding: 16, borderWidth: 1.5, borderColor: C.border, gap: 10 },
    summaryImageRow:     { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 4 },
    summaryImage:        { width: 70, height: 70, borderRadius: 10, resizeMode: 'cover' },
    summaryProductTitle: { fontSize: 15, fontWeight: '700', color: C.dark },
    summaryPrice:        { fontSize: 18, fontWeight: '800', color: C.primary },
    summaryCategory:     { fontSize: 12, color: C.muted },
    summaryDivider:      { height: 1, backgroundColor: C.border },
    summaryRow:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    summaryKey:          { fontSize: 13, color: C.muted },
    summaryVal:          { fontSize: 13, color: C.dark, fontWeight: '500', maxWidth: '60%', textAlign: 'right' },

    navRow:       { flexDirection: 'row', gap: 12, marginTop: 4 },
    backBtn:      { flex: 1, borderWidth: 1.5, borderColor: C.border, borderRadius: 12, paddingVertical: 14, alignItems: 'center', backgroundColor: C.surface },
    backBtnTxt:   { color: C.mid, fontSize: 15, fontWeight: '600' },
    nextBtn:      { flex: 2, backgroundColor: C.dark, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
    nextBtnTxt:   { color: C.surface, fontSize: 15, fontWeight: '700' },
    publishBtn:   { flex: 2, backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
    publishBtnTxt:{ color: '#fff', fontSize: 15, fontWeight: '700' },

    modalOverlay:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
    modalCard:        { backgroundColor: C.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 14, paddingBottom: 40 },
    modalHandle:      { width: 40, height: 4, backgroundColor: C.border, borderRadius: 2, alignSelf: 'center', marginBottom: 6 },
    modalTitle:       { fontSize: 18, fontWeight: '700', color: C.dark },
    modalSub:         { fontSize: 13, color: C.muted, marginTop: -8 },
    modalOption:      { flexDirection: 'row', alignItems: 'center', backgroundColor: C.bg, borderRadius: 14, padding: 16, gap: 14, borderWidth: 1.5, borderColor: C.border },
    modalOptionIcon:  { width: 50, height: 50, borderRadius: 25, backgroundColor: C.surface, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.border },
    modalOptionTitle: { fontSize: 15, fontWeight: '600', color: C.dark },
    modalOptionSub:   { fontSize: 12, color: C.muted, marginTop: 2 },
    modalCancelBtn:   { backgroundColor: C.bg, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4, borderWidth: 1, borderColor: C.border },
    modalCancelTxt:   { color: C.muted, fontSize: 15, fontWeight: '600' },

    previewOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.93)', justifyContent: 'center', alignItems: 'center' },
    previewClose:   { position: 'absolute', top: 50, right: 20, zIndex: 10, padding: 10 },
    previewImg:     { width: '100%', height: '75%' },
    previewHint:    { position: 'absolute', bottom: 60, color: 'rgba(255,255,255,0.5)', fontSize: 13 },
});
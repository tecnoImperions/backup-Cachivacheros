// @ts-nocheck
import React, { useState } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    ScrollView, ActivityIndicator, Alert, Image, Switch,
    KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../services/supabaseClient';

// ─── Paleta Cachivacheros (unificada con MyListings) ─────────────────────────
const C = {
    bg:        '#F0F4F8',
    surface:   '#FFFFFF',
    surfaceAlt:'#E8EDF3',
    primary:   '#4A90D9',
    priDim:    'rgba(74,144,217,0.12)',
    priBorder: 'rgba(74,144,217,0.3)',
    dark:      '#1E2A38',
    mid:       '#4A5568',
    muted:     '#90A0B4',
    border:    '#DDE3EC',
    red:       '#E05C5C',
    redDim:    'rgba(224,92,92,0.1)',
    green:     '#27AE60',
    amber:     '#F6A623',
    amberDim:  'rgba(246,166,35,0.1)',
    label:     '#4A5568',
    header:    '#1A2B4B',
};

// ─── Datos ────────────────────────────────────────────────────────────────────
const CATEGORIES = [
    { key: 'Electrónica',       icon: 'laptop-outline'        },
    { key: 'Ropa y Accesorios', icon: 'shirt-outline'         },
    { key: 'Hogar y Muebles',   icon: 'home-outline'          },
    { key: 'Deportes',          icon: 'football-outline'      },
    { key: 'Vehículos',         icon: 'car-outline'           },
    { key: 'Juguetes',          icon: 'gift-outline'          },
    { key: 'Libros',            icon: 'book-outline'          },
    { key: 'Herramientas',      icon: 'construct-outline'     },
    { key: 'Mascotas',          icon: 'paw-outline'           },
    { key: 'Otros',             icon: 'cube-outline'          },
];

const CONDITIONS = [
    { key: 'new',       label: 'Nuevo',        desc: 'Sin usar, en caja',           icon: 'sparkles-outline'  },
    { key: 'like_new',  label: 'Como nuevo',   desc: 'Muy poco uso, sin detalles',  icon: 'star-outline'      },
    { key: 'good',      label: 'Buen estado',  desc: 'Uso normal, detalles mín.',   icon: 'thumbs-up-outline' },
    { key: 'fair',      label: 'Regular',      desc: 'Visible uso o desgaste',      icon: 'build-outline'     },
    { key: 'for_parts', label: 'Para piezas',  desc: 'No funciona, solo repuestos', icon: 'settings-outline'  },
];

const TABS = [
    { key: 'info',    label: 'Información', icon: 'document-text-outline' },
    { key: 'details', label: 'Detalles',    icon: 'options-outline'       },
    { key: 'extras',  label: 'Extras',      icon: 'rocket-outline'        },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
const getImgs = (listing) => {
    if (Array.isArray(listing?.images) && listing.images.length > 0)
        return listing.images.map(x => typeof x === 'string' ? x : x?.url ?? x?.uri).filter(Boolean);
    if (listing?.image_url) return [listing.image_url];
    return [];
};

// ─── Componentes auxiliares ───────────────────────────────────────────────────
const Field = ({ label, required, error, hint, children }) => (
    <View style={fd.wrap}>
        <Text style={fd.label}>
            {label}{required && <Text style={{ color: C.red }}> *</Text>}
        </Text>
        {children}
        {hint && !error && <Text style={fd.hint}>{hint}</Text>}
        {error && (
            <View style={fd.errorRow}>
                <Ionicons name="alert-circle-outline" size={13} color={C.red} />
                <Text style={fd.error}>{error}</Text>
            </View>
        )}
    </View>
);
const fd = StyleSheet.create({
    wrap:     { gap: 6 },
    label:    { fontSize: 13, fontWeight: '600', color: C.label },
    hint:     { fontSize: 11, color: C.muted },
    errorRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    error:    { fontSize: 12, color: C.red, fontWeight: '600' },
});

// ══════════════════════════════════════════════════════════════════════════════
export default function EditListingScreen({ route, navigation }) {
    const { listing } = route.params ?? {};

    const [activeTab,    setActiveTab]    = useState('info');
    const [title,        setTitle]        = useState(listing?.title ?? '');
    const [description,  setDescription]  = useState(listing?.description ?? '');
    const [price,        setPrice]        = useState(String(listing?.price ?? ''));
    const [category,     setCategory]     = useState(listing?.category ?? '');
    const [condition,    setCondition]    = useState(listing?.condition ?? 'good');
    const [location,     setLocation]     = useState(listing?.location ?? '');
    const [delivery,     setDelivery]     = useState(listing?.delivery ?? false);
    const [deliveryCost, setDeliveryCost] = useState(String(listing?.delivery_cost ?? ''));
    const [urgent,       setUrgent]       = useState(listing?.urgent ?? false);
    const [featured,     setFeatured]     = useState(listing?.featured ?? false);
    const [discount,     setDiscount]     = useState(String(listing?.discount_percent ?? '0'));
    const [images,       setImages]       = useState(getImgs(listing));
    const [errors,       setErrors]       = useState({});
    const [saving,       setSaving]       = useState(false);

    const validate = () => {
        const e = {};
        if (!title.trim() || title.trim().length < 5)    e.title = 'Mínimo 5 caracteres';
        if (!description.trim())                          e.description = 'La descripción es requerida';
        if (!price || isNaN(+price) || +price <= 0)      e.price = 'Precio válido mayor a 0';
        if (!category)                                    e.category = 'Elige una categoría';
        if (delivery && deliveryCost && isNaN(+deliveryCost)) e.deliveryCost = 'Costo inválido';
        return e;
    };

    const handleSave = async () => {
        const e = validate();
        setErrors(e);
        if (Object.keys(e).length > 0) {
            if (e.title || e.description || e.price || e.category) setActiveTab('info');
            else if (e.deliveryCost) setActiveTab('details');
            return;
        }
        setSaving(true);
        try {
            const payload = {
                title:            title.trim(),
                description:      description.trim(),
                price:            parseFloat(price),
                category,
                condition,
                location:         location.trim() || null,
                delivery,
                delivery_cost:    delivery && deliveryCost ? parseFloat(deliveryCost) : null,
                urgent,
                featured,
                discount_percent: parseInt(discount) || 0,
                original_price:   parseInt(discount) > 0
                    ? parseFloat(price) / (1 - parseInt(discount) / 100)
                    : null,
                images:           images.length > 0 ? images : null,
                image_url:        images[0] ?? null,
                updated_at:       new Date().toISOString(),
            };
            const { error } = await supabase.from('listings').update(payload).eq('id', listing.id);
            if (error) throw error;
            Alert.alert('¡Guardado!', 'Tu publicación fue actualizada.', [
                { text: 'OK', onPress: () => navigation?.goBack() },
            ]);
        } catch (err) {
            Alert.alert('Error', err.message ?? 'Intenta de nuevo.');
        } finally {
            setSaving(false);
        }
    };

    const removeImg = (idx) => {
        Alert.alert('Quitar imagen', '¿Eliminar esta imagen?', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Quitar', style: 'destructive', onPress: () => setImages(p => p.filter((_, i) => i !== idx)) },
        ]);
    };

    const discountedPrice = +price > 0 && +discount > 0
        ? (+price * (1 - +discount / 100)).toFixed(2)
        : null;

    // ── Conteo de errores por tab ─────────────────────────────────────────────
    const tabErrors = {
        info:    [errors.title, errors.description, errors.price, errors.category].filter(Boolean).length,
        details: [errors.deliveryCost].filter(Boolean).length,
        extras:  0,
    };

    // ── Contenido por tab ─────────────────────────────────────────────────────
    const renderTab = () => {
        if (activeTab === 'info') return (
            <View style={ts.tabContent}>

                {/* Imágenes */}
                <View style={ts.section}>
                    <View style={ts.sectionHead}>
                        <Ionicons name="images-outline" size={17} color={C.primary} />
                        <Text style={ts.sectionTitle}>Imágenes</Text>
                    </View>
                    {images.length > 0 ? (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <View style={{ flexDirection: 'row', gap: 10 }}>
                                {images.map((uri, i) => (
                                    <TouchableOpacity key={i} onPress={() => removeImg(i)} style={ts.thumb}>
                                        <Image source={{ uri }} style={ts.thumbImg} />
                                        {i === 0 && (
                                            <View style={ts.mainTag}>
                                                <Text style={ts.mainTagTxt}>Principal</Text>
                                            </View>
                                        )}
                                        <View style={ts.removeTag}>
                                            <Ionicons name="close" size={10} color="#fff" />
                                        </View>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </ScrollView>
                    ) : (
                        <View style={ts.noImg}>
                            <Ionicons name="image-outline" size={36} color={C.muted} />
                            <Text style={ts.noImgTxt}>Sin imágenes</Text>
                        </View>
                    )}
                    <Text style={ts.imgNote}>Toca una imagen para quitarla.</Text>
                </View>

                {/* Título */}
                <View style={ts.section}>
                    <View style={ts.sectionHead}>
                        <Ionicons name="create-outline" size={17} color={C.primary} />
                        <Text style={ts.sectionTitle}>Datos básicos</Text>
                    </View>
                    <Field label="Título" required error={errors.title}>
                        <TextInput
                            style={[ts.input, errors.title && ts.inputErr]}
                            value={title}
                            onChangeText={v => { setTitle(v); setErrors(p => ({ ...p, title: '' })); }}
                            placeholder="¿Qué estás vendiendo?"
                            placeholderTextColor={C.muted}
                            maxLength={100}
                        />
                        <Text style={ts.charCount}>{title.length}/100</Text>
                    </Field>

                    <Field label="Descripción" required error={errors.description}>
                        <TextInput
                            style={[ts.input, ts.textArea, errors.description && ts.inputErr]}
                            value={description}
                            onChangeText={v => { setDescription(v); setErrors(p => ({ ...p, description: '' })); }}
                            placeholder="Estado, características, por qué lo vendes..."
                            placeholderTextColor={C.muted}
                            multiline maxLength={1000}
                            textAlignVertical="top"
                        />
                        <Text style={ts.charCount}>{description.length}/1000</Text>
                    </Field>
                </View>

                {/* Precio */}
                <View style={ts.section}>
                    <View style={ts.sectionHead}>
                        <Ionicons name="cash-outline" size={17} color={C.primary} />
                        <Text style={ts.sectionTitle}>Precio</Text>
                    </View>
                    <Field label="Precio (Bs.)" required error={errors.price}>
                        <View style={ts.priceRow}>
                            <View style={ts.pricePrefix}>
                                <Text style={ts.prefixTxt}>Bs.</Text>
                            </View>
                            <TextInput
                                style={[ts.input, { flex: 1, borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }]}
                                value={price}
                                onChangeText={v => { setPrice(v); setErrors(p => ({ ...p, price: '' })); }}
                                placeholder="0.00"
                                placeholderTextColor={C.muted}
                                keyboardType="decimal-pad"
                            />
                        </View>
                    </Field>
                    <Field label="Descuento (%)">
                        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                            <TextInput
                                style={[ts.input, { flex: 1 }]}
                                value={discount}
                                onChangeText={setDiscount}
                                placeholder="0"
                                placeholderTextColor={C.muted}
                                keyboardType="number-pad"
                                maxLength={2}
                            />
                            {discountedPrice && (
                                <View style={ts.discountBox}>
                                    <Text style={ts.discountPct}>{discount}% off</Text>
                                    <Text style={ts.discountFinal}>Bs. {discountedPrice}</Text>
                                </View>
                            )}
                        </View>
                    </Field>
                </View>

                {/* Categoría */}
                <View style={ts.section}>
                    <View style={ts.sectionHead}>
                        <Ionicons name="pricetag-outline" size={17} color={C.primary} />
                        <Text style={ts.sectionTitle}>Categoría</Text>
                    </View>
                    {errors.category && (
                        <View style={ts.errorBanner}>
                            <Ionicons name="alert-circle-outline" size={14} color={C.red} />
                            <Text style={{ color: C.red, fontSize: 12, fontWeight: '600' }}>{errors.category}</Text>
                        </View>
                    )}
                    <View style={ts.catGrid}>
                        {CATEGORIES.map(cat => (
                            <TouchableOpacity
                                key={cat.key}
                                style={[ts.catChip, category === cat.key && ts.catChipOn]}
                                onPress={() => { setCategory(cat.key); setErrors(p => ({ ...p, category: '' })); }}
                            >
                                <Ionicons
                                    name={cat.icon}
                                    size={16}
                                    color={category === cat.key ? C.primary : C.muted}
                                />
                                <Text style={[ts.catLabel, category === cat.key && { color: C.primary }]}>
                                    {cat.key}
                                </Text>
                                {category === cat.key && (
                                    <Ionicons name="checkmark-circle" size={14} color={C.primary} style={{ marginLeft: 2 }} />
                                )}
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            </View>
        );

        if (activeTab === 'details') return (
            <View style={ts.tabContent}>

                {/* Condición */}
                <View style={ts.section}>
                    <View style={ts.sectionHead}>
                        <Ionicons name="shield-checkmark-outline" size={17} color={C.primary} />
                        <Text style={ts.sectionTitle}>Condición del producto</Text>
                    </View>
                    {CONDITIONS.map(c => (
                        <TouchableOpacity
                            key={c.key}
                            style={[ts.condRow, condition === c.key && ts.condRowOn]}
                            onPress={() => setCondition(c.key)}
                        >
                            <View style={[ts.condIconWrap, condition === c.key && ts.condIconWrapOn]}>
                                <Ionicons
                                    name={c.icon}
                                    size={20}
                                    color={condition === c.key ? C.primary : C.muted}
                                />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[ts.condLabel, condition === c.key && { color: C.dark }]}>{c.label}</Text>
                                <Text style={ts.condDesc}>{c.desc}</Text>
                            </View>
                            <View style={[ts.condRadio, condition === c.key && ts.condRadioOn]}>
                                {condition === c.key && <View style={ts.condRadioDot} />}
                            </View>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Ubicación y envío */}
                <View style={ts.section}>
                    <View style={ts.sectionHead}>
                        <Ionicons name="location-outline" size={17} color={C.primary} />
                        <Text style={ts.sectionTitle}>Ubicación y envío</Text>
                    </View>
                    <Field label="Ciudad / Zona">
                        <View style={ts.inputIcon}>
                            <Ionicons name="location-outline" size={17} color={C.muted} style={ts.inputIconEl} />
                            <TextInput
                                style={[ts.input, { flex: 1, paddingLeft: 38 }]}
                                value={location}
                                onChangeText={setLocation}
                                placeholder="Ej: Santa Cruz, Plan 3000"
                                placeholderTextColor={C.muted}
                            />
                        </View>
                    </Field>

                    <View style={ts.switchCard}>
                        <View style={ts.switchCardLeft}>
                            <Ionicons name="bicycle-outline" size={22} color={C.primary} />
                            <View style={{ flex: 1 }}>
                                <Text style={ts.switchLabel}>Ofrece entrega a domicilio</Text>
                                <Text style={ts.switchSub}>El comprador puede solicitar envío</Text>
                            </View>
                        </View>
                        <Switch
                            value={delivery}
                            onValueChange={setDelivery}
                            trackColor={{ false: C.border, true: C.primary }}
                            thumbColor="#fff"
                        />
                    </View>

                    {delivery && (
                        <Field label="Costo de entrega (Bs.)" error={errors.deliveryCost} hint="Deja vacío si el envío es gratis">
                            <TextInput
                                style={[ts.input, errors.deliveryCost && ts.inputErr]}
                                value={deliveryCost}
                                onChangeText={setDeliveryCost}
                                placeholder="0.00"
                                placeholderTextColor={C.muted}
                                keyboardType="decimal-pad"
                            />
                        </Field>
                    )}
                </View>
            </View>
        );

        if (activeTab === 'extras') return (
            <View style={ts.tabContent}>
                <View style={ts.section}>
                    <View style={ts.sectionHead}>
                        <Ionicons name="rocket-outline" size={17} color={C.primary} />
                        <Text style={ts.sectionTitle}>Opciones de visibilidad</Text>
                    </View>

                    <View style={ts.switchCard}>
                        <View style={ts.switchCardLeft}>
                            <View style={[ts.switchIconCircle, { backgroundColor: C.redDim }]}>
                                <Ionicons name="flash-outline" size={20} color={C.red} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={ts.switchLabel}>Venta urgente</Text>
                                <Text style={ts.switchSub}>Muestra un badge de urgencia</Text>
                            </View>
                        </View>
                        <Switch
                            value={urgent} onValueChange={setUrgent}
                            trackColor={{ false: C.border, true: C.red }}
                            thumbColor="#fff"
                        />
                    </View>

                    <View style={[ts.switchCard, { marginTop: 10 }]}>
                        <View style={ts.switchCardLeft}>
                            <View style={[ts.switchIconCircle, { backgroundColor: C.amberDim }]}>
                                <Ionicons name="star-outline" size={20} color={C.amber} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={ts.switchLabel}>Publicación destacada</Text>
                                <Text style={ts.switchSub}>Aparece primero en resultados</Text>
                            </View>
                        </View>
                        <Switch
                            value={featured} onValueChange={setFeatured}
                            trackColor={{ false: C.border, true: C.amber }}
                            thumbColor="#fff"
                        />
                    </View>
                </View>

                {/* Resumen */}
                <View style={ts.section}>
                    <View style={ts.sectionHead}>
                        <Ionicons name="checkmark-done-circle-outline" size={17} color={C.primary} />
                        <Text style={ts.sectionTitle}>Resumen</Text>
                    </View>
                    {[
                        { icon: 'create-outline',           label: 'Título',     value: title || '—' },
                        { icon: 'cash-outline',             label: 'Precio',     value: price ? `Bs. ${price}` : '—' },
                        { icon: 'pricetag-outline',         label: 'Categoría',  value: category || '—' },
                        { icon: 'shield-checkmark-outline', label: 'Condición',  value: CONDITIONS.find(c => c.key === condition)?.label ?? '—' },
                        { icon: 'location-outline',         label: 'Ubicación',  value: location || '—' },
                    ].map(row => (
                        <View key={row.label} style={ts.summaryRow}>
                            <Ionicons name={row.icon} size={15} color={C.muted} />
                            <Text style={ts.summaryLabel}>{row.label}</Text>
                            <Text style={ts.summaryValue} numberOfLines={1}>{row.value}</Text>
                        </View>
                    ))}
                </View>
            </View>
        );
    };

    // ── Render ────────────────────────────────────────────────────────────────
    return (
        <SafeAreaView style={ts.safe} edges={['top']}>

            {/* Header — dark igual que MyListings */}
            <View style={ts.header}>
                <TouchableOpacity style={ts.backBtn} onPress={() => navigation?.goBack()}>
                    <Ionicons name="chevron-back" size={22} color="#fff" />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                    <Text style={ts.hTitle}>Editar publicación</Text>
                    {listing?.title && (
                        <Text style={ts.hSub} numberOfLines={1}>{listing.title}</Text>
                    )}
                </View>
                <TouchableOpacity
                    style={[ts.saveBtn, saving && { opacity: 0.5 }]}
                    onPress={handleSave}
                    disabled={saving}
                >
                    {saving
                        ? <ActivityIndicator size="small" color="#fff" />
                        : (
                            <>
                                <Ionicons name="checkmark" size={16} color="#fff" />
                                <Text style={ts.saveTxt}>Guardar</Text>
                            </>
                        )
                    }
                </TouchableOpacity>
            </View>

            {/* Tabs */}
            <View style={ts.tabBar}>
                {TABS.map(tab => {
                    const isActive = activeTab === tab.key;
                    const errCount = tabErrors[tab.key];
                    return (
                        <TouchableOpacity
                            key={tab.key}
                            style={[ts.tabItem, isActive && ts.tabItemActive]}
                            onPress={() => setActiveTab(tab.key)}
                        >
                            <Ionicons
                                name={tab.icon}
                                size={18}
                                color={isActive ? C.primary : C.muted}
                            />
                            <Text style={[ts.tabLabel, isActive && ts.tabLabelActive]}>{tab.label}</Text>
                            {errCount > 0 && (
                                <View style={ts.tabBadge}>
                                    <Text style={ts.tabBadgeTxt}>{errCount}</Text>
                                </View>
                            )}
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Contenido del tab */}
            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    contentContainerStyle={ts.scroll}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {renderTab()}

                    {/* Botón guardar al fondo */}
                    <View style={ts.footerBtns}>
                        <TouchableOpacity
                            style={[ts.bigBtn, saving && { opacity: 0.5 }]}
                            onPress={handleSave}
                            disabled={saving}
                        >
                            {saving
                                ? <ActivityIndicator color="#fff" />
                                : (
                                    <>
                                        <Ionicons name="save-outline" size={18} color="#fff" />
                                        <Text style={ts.bigBtnTxt}>Guardar cambios</Text>
                                    </>
                                )
                            }
                        </TouchableOpacity>
                        <TouchableOpacity style={ts.cancelBtn} onPress={() => navigation?.goBack()}>
                            <Text style={ts.cancelTxt}>Descartar</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={{ height: 40 }} />
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────
const ts = StyleSheet.create({
    safe:   { flex: 1, backgroundColor: C.bg },
    scroll: { paddingTop: 8, paddingBottom: 16 },

    // ── Header dark (igual que MyListings) ───────────────────────────────────
    header:  {
        backgroundColor: C.header,
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    backBtn: {
        width: 40, height: 40, borderRadius: 13,
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
        justifyContent: 'center', alignItems: 'center',
    },
    hTitle:  { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
    hSub:    { color: 'rgba(255,255,255,0.45)', fontSize: 11, marginTop: 1 },
    saveBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.primary, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 22 },
    saveTxt: { color: '#fff', fontSize: 13, fontWeight: '700' },

    // ── Tab bar ───────────────────────────────────────────────────────────────
    tabBar:        { backgroundColor: C.surface, flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.border },
    tabItem:       { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 13, position: 'relative' },
    tabItemActive: { borderBottomWidth: 2, borderBottomColor: C.primary },
    tabLabel:      { fontSize: 12, fontWeight: '600', color: C.muted },
    tabLabelActive:{ color: C.primary },
    tabBadge:      { width: 16, height: 16, borderRadius: 8, backgroundColor: C.red, justifyContent: 'center', alignItems: 'center' },
    tabBadgeTxt:   { color: '#fff', fontSize: 9, fontWeight: '900' },

    // ── Contenido ─────────────────────────────────────────────────────────────
    tabContent: { gap: 12, paddingHorizontal: 14 },

    // ── Secciones ─────────────────────────────────────────────────────────────
    section:     { backgroundColor: C.surface, borderRadius: 16, padding: 16, gap: 14, borderWidth: 1, borderColor: C.border },
    sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: -2 },
    sectionTitle:{ fontSize: 15, fontWeight: '700', color: C.dark },

    // ── Inputs ────────────────────────────────────────────────────────────────
    input:      { backgroundColor: C.bg, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: C.dark },
    inputErr:   { borderColor: C.red, backgroundColor: 'rgba(224,92,92,0.06)' },
    textArea:   { minHeight: 100, paddingTop: 13 },
    charCount:  { fontSize: 11, color: C.muted, textAlign: 'right', marginTop: -4 },
    inputIcon:  { position: 'relative', flexDirection: 'row' },
    inputIconEl:{ position: 'absolute', left: 12, top: 14, zIndex: 1 },

    priceRow:    { flexDirection: 'row', alignItems: 'stretch' },
    pricePrefix: { backgroundColor: C.priDim, borderWidth: 1, borderColor: C.priBorder, borderTopLeftRadius: 12, borderBottomLeftRadius: 12, paddingHorizontal: 14, justifyContent: 'center', borderRightWidth: 0 },
    prefixTxt:   { fontSize: 14, fontWeight: '700', color: C.primary },

    // ── Descuento ─────────────────────────────────────────────────────────────
    discountBox:   { flex: 1, backgroundColor: C.amberDim, borderRadius: 12, padding: 10, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(246,166,35,0.3)' },
    discountPct:   { fontSize: 15, fontWeight: '800', color: C.amber },
    discountFinal: { fontSize: 11, color: C.muted, marginTop: 2 },

    // ── Categorías ────────────────────────────────────────────────────────────
    catGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    catChip:   { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: C.bg, borderWidth: 1, borderColor: C.border },
    catChipOn: { borderColor: C.primary, backgroundColor: C.priDim },
    catLabel:  { fontSize: 12, fontWeight: '600', color: C.muted },

    // ── Condición ─────────────────────────────────────────────────────────────
    condRow:        { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: C.bg, borderWidth: 1, borderColor: C.border },
    condRowOn:      { borderColor: C.primary, backgroundColor: C.priDim },
    condIconWrap:   { width: 40, height: 40, borderRadius: 12, backgroundColor: C.surface, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.border },
    condIconWrapOn: { backgroundColor: C.priDim, borderColor: C.priBorder },
    condLabel:      { fontSize: 14, fontWeight: '700', color: C.mid },
    condDesc:       { fontSize: 11, color: C.muted, marginTop: 2 },
    condRadio:      { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.border, justifyContent: 'center', alignItems: 'center' },
    condRadioOn:    { borderColor: C.primary },
    condRadioDot:   { width: 10, height: 10, borderRadius: 5, backgroundColor: C.primary },

    // ── Switches ──────────────────────────────────────────────────────────────
    switchCard:      { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 14, backgroundColor: C.bg, borderWidth: 1, borderColor: C.border, gap: 12 },
    switchCardLeft:  { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
    switchIconCircle:{ width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    switchLabel:     { fontSize: 14, fontWeight: '700', color: C.dark },
    switchSub:       { fontSize: 11, color: C.muted, marginTop: 2 },

    // ── Imágenes ──────────────────────────────────────────────────────────────
    thumb:       { position: 'relative', borderRadius: 12, overflow: 'hidden', width: 84, height: 84, borderWidth: 1, borderColor: C.border },
    thumbImg:    { width: 84, height: 84, resizeMode: 'cover' },
    mainTag:     { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(74,144,217,0.85)', paddingVertical: 3, alignItems: 'center' },
    mainTagTxt:  { color: '#fff', fontSize: 8, fontWeight: '800' },
    removeTag:   { position: 'absolute', top: 5, right: 5, backgroundColor: 'rgba(224,92,92,0.9)', borderRadius: 9, width: 18, height: 18, justifyContent: 'center', alignItems: 'center' },
    noImg:       { alignItems: 'center', paddingVertical: 20, gap: 6 },
    noImgTxt:    { color: C.muted, fontSize: 13 },
    imgNote:     { fontSize: 11, color: C.muted, textAlign: 'center' },

    // ── Error banner ──────────────────────────────────────────────────────────
    errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.redDim, padding: 10, borderRadius: 10, marginBottom: -4 },

    // ── Resumen ───────────────────────────────────────────────────────────────
    summaryRow:   { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.border },
    summaryLabel: { fontSize: 13, color: C.muted, width: 80 },
    summaryValue: { flex: 1, fontSize: 13, fontWeight: '600', color: C.dark, textAlign: 'right' },

    // ── Botones pie ───────────────────────────────────────────────────────────
    footerBtns: { paddingHorizontal: 14, gap: 10, marginTop: 16 },
    bigBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.primary, borderRadius: 16, paddingVertical: 16 },
    bigBtnTxt:  { color: '#fff', fontSize: 16, fontWeight: '700' },
    cancelBtn:  { paddingVertical: 14, alignItems: 'center', borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
    cancelTxt:  { fontSize: 15, fontWeight: '600', color: C.muted },
});
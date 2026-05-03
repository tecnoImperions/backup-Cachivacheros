// @ts-nocheck
import React, { useState, useRef } from 'react';
import {
    View,
    Text,
    Image,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Alert,
    ActivityIndicator,
    FlatList,
    Share,
    Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { updateListing } from '../../services/api';
import { supabase } from '../../services/supabaseClient';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Paleta ──────────────────────────────────────────────────────────────────
const C = {
    bg:         '#F0F4F8',
    surface:    '#FFFFFF',
    primary:    '#4A90D9',
    primaryDim: '#D6E8F7',
    dark:       '#1A2B4B',
    mid:        '#4A5568',
    muted:      '#90A0B4',
    border:     '#DDE3EC',
    red:        '#E05C5C',
    green:      '#48BB78',
    shadow:     'rgba(30,42,56,0.08)',
    accent:     '#F6A623',
    gold:       '#F5B800',
    goldDim:    '#FFF8E0',
};

export default function ListingDetailScreen({ route, navigation, listing: listingProp, onChat, onBack, onSellerProfile }) {
    const { listing: initialListing } = listingProp
        ? { listing: listingProp }
        : route?.params ?? {};

    const { user } = useAuth();

    const [listing,      setListing]      = useState(initialListing);
    const [loading,      setLoading]      = useState(false);
    const [deleting,     setDeleting]     = useState(false);
    const [isFavListing, setIsFavListing] = useState(false);
    const [activeImg,    setActiveImg]    = useState(0);
    const imgFlatRef = useRef(null);

    // ── Derivados ─────────────────────────────────────────────
    const isOwner = user?.id === listing?.user_id;
    const isSold  = listing?.status === 'sold';

    const images = [
        listing?.image_url,
        ...(Array.isArray(listing?.images) ? listing.images : []),
    ].filter(Boolean);

    const seller       = listing?.profiles ?? {};
    const sellerName   = seller?.full_name ?? seller?.name ?? seller?.username ?? 'Vendedor';
    const sellerAvatar = seller?.avatar_url ?? seller?.avatar ?? null;
    const sellerMember = seller?.created_at
        ? `Miembro desde ${new Date(seller.created_at).getFullYear()}`
        : 'Miembro de Cachivacheros';

    // ── Helpers ───────────────────────────────────────────────
    const fmtPrice = (val) => `Bs. ${parseFloat(val ?? 0).toFixed(2)}`;

    const conditionLabel = (c) => {
        switch (c) {
            case 'new':      return '✨ Nuevo';
            case 'like_new': return '⭐ Como nuevo';
            case 'good':     return '👍 Buen estado';
            default:         return '🔧 Regular';
        }
    };

    const goBack = () => {
        if (onBack) onBack();
        else navigation?.goBack();
    };

    const goChat = (data) => {
        if (onChat) onChat(data);
        else navigation?.navigate('Chat', data);
    };

    // ── Ir al perfil del vendedor ─────────────────────────────
    // SIEMPRE navega a SellerProfileScreen con el id del vendedor
    const handleSellerProfile = () => {
        const params = {
            sellerId:   listing.user_id,
            sellerName: sellerName,
            seller,
        };
        if (onSellerProfile) {
            onSellerProfile(params);
        } else {
            navigation?.navigate('SellerProfile', params);
        }
    };

    // ── Chatear — incluye listingOwnerId ─────────────────────
    const handleChat = () => {
        goChat({
            listingId:      listing.id,
            receiverId:     listing.user_id,
            title:          listing.title,
            listingOwnerId: listing.user_id,   // ← clave para el sistema de valoraciones
            autoMessage:    null,
        });
    };

    // ── Favorito ──────────────────────────────────────────────
    const handleFavListing = async () => {
        if (!user) {
            Alert.alert('Inicia sesión', 'Debes iniciar sesión para guardar favoritos.');
            return;
        }
        const next = !isFavListing;
        setIsFavListing(next);
        try {
            if (next) {
                const { error } = await supabase
                    .from('favorites')
                    .insert({ user_id: user.id, listing_id: listing.id });
                if (error) throw error;
                Alert.alert('❤️ Guardado', 'Publicación añadida a tus favoritos.');
            } else {
                const { error } = await supabase
                    .from('favorites')
                    .delete()
                    .eq('user_id', user.id)
                    .eq('listing_id', listing.id);
                if (error) throw error;
            }
        } catch (_) {
            setIsFavListing(!next);
            Alert.alert('Error', 'No se pudo actualizar favoritos.');
        }
    };

    // ── Compartir ─────────────────────────────────────────────
    const handleShare = async () => {
        try {
            await Share.share({
                message: `¡Mira este producto en Cachivacheros!\n\n📦 ${listing.title}\n💰 ${fmtPrice(listing.price)}\n\n${listing.description?.slice(0, 120) ?? ''}...`,
                title:   listing.title,
            });
        } catch (_) {}
    };

    // ── Eliminar ──────────────────────────────────────────────
    const handleDelete = () => {
        Alert.alert(
            '¿Eliminar publicación?',
            'Esta acción no se puede deshacer.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Eliminar', style: 'destructive',
                    onPress: async () => {
                        setDeleting(true);
                        try {
                            const { error } = await supabase
                                .from('listings')
                                .delete()
                                .eq('id', listing.id);
                            if (error) throw error;
                            Alert.alert('¡Listo!', 'Tu publicación fue eliminada.', [
                                { text: 'OK', onPress: goBack },
                            ]);
                        } catch (_) {
                            Alert.alert('Error', 'No se pudo eliminar. Intenta nuevamente.');
                        } finally {
                            setDeleting(false);
                        }
                    },
                },
            ]
        );
    };

    // ── Marcar vendido ────────────────────────────────────────
    const handleMarkSold = () => {
        Alert.alert(
            '¿Marcar como vendido?',
            'El producto dejará de aparecer como disponible.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Confirmar', style: 'default',
                    onPress: async () => {
                        try {
                            const updated = await updateListing(listing.id, { status: 'sold' });
                            setListing((prev) => ({ ...prev, ...updated }));
                        } catch (_) {
                            Alert.alert('Error', 'No se pudo actualizar. Intenta nuevamente.');
                        }
                    },
                },
            ]
        );
    };

    if (!listing) return null;

    return (
        <SafeAreaView style={styles.container} edges={['top', 'bottom']}>

            {/* ── Header ───────────────────────────────────────── */}
            <View style={styles.header}>
                <TouchableOpacity style={styles.headerBtn} onPress={goBack}>
                    <Text style={styles.headerBtnText}>← Volver</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle} numberOfLines={1}>Detalle</Text>
                <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
                    <Text style={styles.shareBtnText}>⬆ Compartir</Text>
                </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>

                {/* ── Galería ──────────────────────────────────── */}
                <View style={styles.galleryContainer}>
                    {images.length > 0 ? (
                        <>
                            <FlatList
                                ref={imgFlatRef}
                                data={images}
                                horizontal
                                pagingEnabled
                                showsHorizontalScrollIndicator={false}
                                keyExtractor={(_, i) => i.toString()}
                                onMomentumScrollEnd={(e) => {
                                    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
                                    setActiveImg(idx);
                                }}
                                renderItem={({ item }) => (
                                    <Image source={{ uri: item }} style={styles.galleryImage} resizeMode="cover" />
                                )}
                            />
                            {images.length > 1 && (
                                <View style={styles.dotsRow}>
                                    {images.map((_, i) => (
                                        <TouchableOpacity
                                            key={i}
                                            style={[styles.dot, i === activeImg && styles.dotActive]}
                                            onPress={() => {
                                                imgFlatRef.current?.scrollToIndex({ index: i, animated: true });
                                                setActiveImg(i);
                                            }}
                                        />
                                    ))}
                                </View>
                            )}
                            <View style={styles.imgCounter}>
                                <Text style={styles.imgCounterText}>{activeImg + 1}/{images.length}</Text>
                            </View>
                        </>
                    ) : (
                        <View style={styles.imagePlaceholder}>
                            <Text style={{ fontSize: 80 }}>📦</Text>
                        </View>
                    )}

                    <View style={styles.imageBadgesOverlay}>
                        {listing.urgent && (
                            <View style={styles.urgentBadge}>
                                <Text style={styles.urgentBadgeText}>🔥 Urgente</Text>
                            </View>
                        )}
                        {listing.featured && (
                            <View style={styles.featuredBadge}>
                                <Text style={styles.featuredBadgeText}>⭐ Destacado</Text>
                            </View>
                        )}
                    </View>

                    {isSold && (
                        <View style={styles.soldOverlay}>
                            <Text style={styles.soldOverlayText}>VENDIDO</Text>
                        </View>
                    )}
                </View>

                <View style={styles.content}>

                    {/* ── Badges metadatos ─────────────────────── */}
                    <View style={styles.badgesRow}>
                        {listing.category && (
                            <View style={styles.categoryBadge}>
                                <Text style={styles.categoryBadgeText}>📁 {listing.category}</Text>
                            </View>
                        )}
                        {listing.condition && (
                            <View style={styles.conditionBadge}>
                                <Text style={styles.conditionBadgeText}>{conditionLabel(listing.condition)}</Text>
                            </View>
                        )}
                        {listing.location && (
                            <View style={styles.locationBadge}>
                                <Text style={styles.locationBadgeText}>📍 {listing.location}</Text>
                            </View>
                        )}
                    </View>

                    {/* ── Título y precio ───────────────────────── */}
                    <Text style={styles.title}>{listing.title}</Text>
                    <View style={styles.priceRow}>
                        <Text style={[styles.price, isSold && styles.priceStrike]}>
                            {fmtPrice(listing.price)}
                        </Text>
                        {!isSold ? (
                            <View style={styles.availableBadge}>
                                <View style={styles.availableDot} />
                                <Text style={styles.availableText}>Disponible</Text>
                            </View>
                        ) : (
                            <View style={styles.soldStatusBadge}>
                                <Text style={styles.soldStatusBadgeText}>❌ Vendido</Text>
                            </View>
                        )}
                    </View>

                    {/* ── Delivery ─────────────────────────────── */}
                    {listing.delivery && (
                        <View style={styles.deliveryBadge}>
                            <Text style={styles.deliveryText}>
                                🚚 Delivery disponible
                                {listing.delivery_cost > 0
                                    ? ` · ${fmtPrice(listing.delivery_cost)}`
                                    : ' · Gratis'}
                            </Text>
                        </View>
                    )}

                    {typeof listing.views === 'number' && (
                        <Text style={styles.viewsText}>👁 {listing.views} visualizaciones</Text>
                    )}

                    <View style={styles.divider} />

                    {/* ── Descripción ──────────────────────────── */}
                    <Text style={styles.sectionTitle}>📝 Descripción</Text>
                    <Text style={styles.description}>{listing.description}</Text>

                    <View style={styles.divider} />

                    {/* ════════════════════════════════════════════
                        TARJETA DEL VENDEDOR — siempre visible,
                        tappable para ir a su perfil completo
                    ════════════════════════════════════════════ */}
                    <Text style={styles.sectionTitle}>🏪 Vendedor</Text>

                    <TouchableOpacity
                        style={styles.sellerCard}
                        onPress={handleSellerProfile}
                        activeOpacity={0.85}
                    >
                        {/* Avatar */}
                        <View style={styles.sellerAvatarWrap}>
                            {sellerAvatar ? (
                                <Image
                                    source={{ uri: sellerAvatar }}
                                    style={styles.sellerAvatarImg}
                                    resizeMode="cover"
                                />
                            ) : (
                                <View style={styles.sellerAvatarFallback}>
                                    <Text style={styles.sellerAvatarInitial}>
                                        {sellerName.charAt(0).toUpperCase()}
                                    </Text>
                                </View>
                            )}
                            <View style={styles.sellerOnlineDot} />
                        </View>

                        {/* Info */}
                        <View style={styles.sellerInfo}>
                            <Text style={styles.sellerName}>{sellerName}</Text>
                            <Text style={styles.sellerSub}>{sellerMember}</Text>
                            {seller?.location ? (
                                <Text style={styles.sellerLocation}>📍 {seller.location}</Text>
                            ) : null}
                            <View style={styles.sellerVerifiedBadge}>
                                <Text style={styles.sellerVerifiedText}>✓ Verificado</Text>
                            </View>
                        </View>

                        {/* Chevron */}
                        <View style={styles.sellerChevronWrap}>
                            <Text style={styles.sellerProfileHint}>Ver tienda</Text>
                            <Text style={styles.sellerChevron}>›</Text>
                        </View>
                    </TouchableOpacity>

                    {/* ── Botón secundario: ver perfil completo ── */}
                    {!isOwner && (
                        <TouchableOpacity
                            style={styles.viewProfileBtn}
                            onPress={handleSellerProfile}
                        >
                            <Text style={styles.viewProfileBtnTxt}>
                                👤 Ver perfil completo y reseñas
                            </Text>
                            <Text style={styles.viewProfileChevron}>›</Text>
                        </TouchableOpacity>
                    )}

                    {/* ── Panel del dueño ──────────────────────── */}
                    {isOwner && (
                        <>
                            <View style={styles.divider} />
                            <View style={styles.ownerPanel}>
                                <View style={styles.ownerPanelHeader}>
                                    <Text style={styles.ownerPanelIcon}>⚙️</Text>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.ownerPanelTitle}>Gestionar publicación</Text>
                                        <Text style={styles.ownerPanelSub}>
                                            {isSold ? 'Marcada como vendida' : 'Activa · visible para compradores'}
                                        </Text>
                                    </View>
                                    <View style={[styles.ownerStatusPill, isSold && styles.ownerStatusPillSold]}>
                                        <View style={[styles.ownerStatusDot, isSold && styles.ownerStatusDotSold]} />
                                        <Text style={[styles.ownerStatusTxt, isSold && styles.ownerStatusTxtSold]}>
                                            {isSold ? 'Vendido' : 'Activo'}
                                        </Text>
                                    </View>
                                </View>
                                <View style={styles.ownerPanelDivider} />
                                <View style={styles.ownerRow}>
                                    <TouchableOpacity
                                        style={styles.ownerBtnEdit}
                                        onPress={() => navigation?.navigate('EditListing', { listing })}
                                    >
                                        <Text style={styles.ownerBtnIcon}>✏️</Text>
                                        <Text style={styles.ownerBtnEditTxt}>Editar</Text>
                                    </TouchableOpacity>
                                    {!isSold ? (
                                        <TouchableOpacity style={styles.ownerBtnSold} onPress={handleMarkSold}>
                                            <Text style={styles.ownerBtnIcon}>✅</Text>
                                            <Text style={styles.ownerBtnSoldTxt}>Marcar vendido</Text>
                                        </TouchableOpacity>
                                    ) : (
                                        <View style={styles.ownerBtnDisabled}>
                                            <Text style={styles.ownerBtnDisabledTxt}>✅ Ya vendido</Text>
                                        </View>
                                    )}
                                </View>
                                <TouchableOpacity
                                    style={styles.ownerBtnDelete}
                                    onPress={handleDelete}
                                    disabled={deleting}
                                >
                                    {deleting
                                        ? <ActivityIndicator color={C.red} size="small" />
                                        : (
                                            <>
                                                <Text style={styles.ownerBtnIcon}>🗑️</Text>
                                                <Text style={styles.ownerBtnDeleteTxt}>Eliminar publicación</Text>
                                            </>
                                        )
                                    }
                                </TouchableOpacity>
                            </View>
                        </>
                    )}

                    {/* ── Cómo funciona ─────────────────────────── */}
                    {!isOwner && !isSold && (
                        <>
                            <View style={styles.divider} />
                            <View style={styles.infoBox}>
                                <Text style={styles.infoTitle}>💡 ¿Cómo funciona?</Text>
                                <Text style={styles.infoItem}>1️⃣  Guarda en favoritos o chatea con el vendedor</Text>
                                <Text style={styles.infoItem}>2️⃣  Coordinen lugar y forma de pago</Text>
                                <Text style={styles.infoItem}>3️⃣  Valora al vendedor cuando termines 🌟</Text>
                            </View>
                        </>
                    )}

                    <View style={{ height: 20 }} />
                </View>
            </ScrollView>

            {/* ── Barra inferior ───────────────────────────────── */}

            {/* Comprador: producto disponible */}
            {!isOwner && !isSold && (
                <View style={styles.actions}>
                    <TouchableOpacity style={styles.btnChat} onPress={handleChat}>
                        <Text style={styles.btnChatText}>💬 Chatear</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.btnFav, isFavListing && styles.btnFavActive]}
                        onPress={handleFavListing}
                    >
                        <Text style={styles.btnFavText}>
                            {isFavListing ? '❤️ Guardado' : '🤍 Favorito'}
                        </Text>
                    </TouchableOpacity>
                </View>
            )}

            {/* Dueño */}
            {isOwner && (
                <View style={styles.ownerBar}>
                    <View style={styles.ownerBarDot} />
                    <Text style={styles.ownerBarText}>Esta es tu publicación</Text>
                </View>
            )}

            {/* Comprador: producto vendido */}
            {!isOwner && isSold && (
                <View style={styles.soldBar}>
                    <Text style={styles.soldBarText}>Este producto ya fue vendido</Text>
                </View>
            )}

        </SafeAreaView>
    );
}

// ─── Estilos ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },

    // ── Header ──
    header:        { backgroundColor: C.dark, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerBtn:     { width: 80 },
    headerBtnText: { color: C.muted, fontSize: 15 },
    headerTitle:   { color: C.surface, fontSize: 16, fontWeight: '700', flex: 1, textAlign: 'center' },
    shareBtn:      { backgroundColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
    shareBtnText:  { color: C.primary, fontSize: 13, fontWeight: '600' },

    // ── Galería ──
    galleryContainer:   { position: 'relative' },
    galleryImage:       { width: SCREEN_WIDTH, height: 300 },
    imagePlaceholder:   { width: '100%', height: 280, backgroundColor: C.border, justifyContent: 'center', alignItems: 'center' },
    dotsRow:            { position: 'absolute', bottom: 12, alignSelf: 'center', flexDirection: 'row', gap: 6 },
    dot:                { width: 7, height: 7, borderRadius: 3.5, backgroundColor: 'rgba(255,255,255,0.45)' },
    dotActive:          { backgroundColor: C.surface, width: 18 },
    imgCounter:         { position: 'absolute', top: 12, right: 12, backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    imgCounterText:     { color: C.surface, fontSize: 12, fontWeight: '600' },
    imageBadgesOverlay: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', gap: 6 },
    urgentBadge:        { backgroundColor: C.accent, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    urgentBadgeText:    { color: '#fff', fontSize: 11, fontWeight: '700' },
    featuredBadge:      { backgroundColor: C.primary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    featuredBadgeText:  { color: '#fff', fontSize: 11, fontWeight: '700' },
    soldOverlay:        { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(30,42,56,0.5)', justifyContent: 'center', alignItems: 'center' },
    soldOverlayText:    { color: C.surface, fontSize: 32, fontWeight: '900', letterSpacing: 4, transform: [{ rotate: '-15deg' }], borderWidth: 3, borderColor: C.surface, paddingHorizontal: 16, paddingVertical: 6, borderRadius: 4 },

    // ── Contenido ──
    content:            { padding: 18, gap: 12 },
    badgesRow:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    categoryBadge:      { backgroundColor: C.primaryDim, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
    categoryBadgeText:  { color: C.primary, fontSize: 12, fontWeight: '600' },
    conditionBadge:     { backgroundColor: '#E8F8F0', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
    conditionBadgeText: { color: C.green, fontSize: 12, fontWeight: '600' },
    locationBadge:      { backgroundColor: '#FFF4E6', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
    locationBadgeText:  { color: C.accent, fontSize: 12, fontWeight: '600' },
    title:              { fontSize: 22, fontWeight: '700', color: C.dark },
    priceRow:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    price:              { fontSize: 28, fontWeight: '800', color: C.red },
    priceStrike:        { textDecorationLine: 'line-through', color: C.muted },
    availableBadge:     { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E8F8F0', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 6 },
    availableDot:       { width: 8, height: 8, borderRadius: 4, backgroundColor: C.green },
    availableText:      { color: C.green, fontSize: 13, fontWeight: '600' },
    soldStatusBadge:    { backgroundColor: '#FDECEA', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
    soldStatusBadgeText:{ color: C.red, fontSize: 13, fontWeight: '600' },
    deliveryBadge:      { backgroundColor: C.primaryDim, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: C.primary },
    deliveryText:       { color: C.primary, fontSize: 13, fontWeight: '600' },
    viewsText:          { color: C.muted, fontSize: 12 },
    divider:            { height: 1, backgroundColor: C.border },
    sectionTitle:       { fontSize: 15, fontWeight: '700', color: C.dark },
    description:        { fontSize: 15, color: C.mid, lineHeight: 24 },

    // ── Tarjeta vendedor ──
    sellerCard: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface,
        borderRadius: 16, padding: 16, borderWidth: 1, borderColor: C.border, gap: 12,
        shadowColor: '#000', shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
    },
    sellerAvatarWrap:     { position: 'relative', width: 58, height: 58 },
    sellerAvatarImg:      { width: 58, height: 58, borderRadius: 29, borderWidth: 2, borderColor: C.primary },
    sellerAvatarFallback: { width: 58, height: 58, borderRadius: 29, backgroundColor: C.primaryDim, borderWidth: 2, borderColor: C.primary, justifyContent: 'center', alignItems: 'center' },
    sellerAvatarInitial:  { fontSize: 24, fontWeight: '800', color: C.primary },
    sellerOnlineDot:      { position: 'absolute', bottom: 1, right: 1, width: 14, height: 14, borderRadius: 7, backgroundColor: C.green, borderWidth: 2, borderColor: C.surface },
    sellerInfo:           { flex: 1, gap: 3 },
    sellerName:           { fontSize: 16, fontWeight: '700', color: C.dark },
    sellerSub:            { fontSize: 12, color: C.muted },
    sellerLocation:       { fontSize: 12, color: C.accent },
    sellerVerifiedBadge:  { alignSelf: 'flex-start', backgroundColor: '#E8F8F0', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: '#A3D9B1' },
    sellerVerifiedText:   { fontSize: 11, fontWeight: '700', color: C.green },
    sellerChevronWrap:    { alignItems: 'center' },
    sellerProfileHint:    { fontSize: 10, color: C.muted, marginBottom: 1 },
    sellerChevron:        { fontSize: 26, color: C.muted, fontWeight: '300' },

    // Botón ver perfil completo
    viewProfileBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.primaryDim, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13, borderWidth: 1, borderColor: C.primary },
    viewProfileBtnTxt:  { fontSize: 14, color: C.dark, fontWeight: '600' },
    viewProfileChevron: { fontSize: 22, color: C.primary, fontWeight: '300' },

    // ── Panel dueño ──
    ownerPanel:          { backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
    ownerPanelHeader:    { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 10 },
    ownerPanelIcon:      { fontSize: 22 },
    ownerPanelTitle:     { fontSize: 15, fontWeight: '700', color: C.dark },
    ownerPanelSub:       { fontSize: 12, color: C.muted, marginTop: 1 },
    ownerStatusPill:     { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#E8F8F0', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: '#A3D9B1' },
    ownerStatusPillSold: { backgroundColor: '#FDECEA', borderColor: '#F5B8B8' },
    ownerStatusDot:      { width: 7, height: 7, borderRadius: 3.5, backgroundColor: C.green },
    ownerStatusDotSold:  { backgroundColor: C.red },
    ownerStatusTxt:      { fontSize: 12, fontWeight: '700', color: C.green },
    ownerStatusTxtSold:  { color: C.red },
    ownerPanelDivider:   { height: 1, backgroundColor: C.bg },
    ownerRow:            { flexDirection: 'row', padding: 12, gap: 10 },
    ownerBtnIcon:        { fontSize: 16 },
    ownerBtnEdit:        { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: C.primaryDim, borderRadius: 12, paddingVertical: 13, borderWidth: 1, borderColor: C.primary },
    ownerBtnEditTxt:     { color: C.dark, fontSize: 13, fontWeight: '700' },
    ownerBtnSold:        { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#E8F8F0', borderRadius: 12, paddingVertical: 13, borderWidth: 1, borderColor: '#A3D9B1' },
    ownerBtnSoldTxt:     { color: C.green, fontSize: 13, fontWeight: '700' },
    ownerBtnDisabled:    { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, borderRadius: 12, paddingVertical: 13, borderWidth: 1, borderColor: C.border },
    ownerBtnDisabledTxt: { color: C.muted, fontSize: 13, fontWeight: '600' },
    ownerBtnDelete:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginHorizontal: 12, marginBottom: 12, backgroundColor: '#FDF0F0', borderRadius: 12, paddingVertical: 14, borderWidth: 1, borderColor: '#F5B8B8' },
    ownerBtnDeleteTxt:   { color: C.red, fontSize: 14, fontWeight: '700' },

    // ── Info box ──
    infoBox:   { backgroundColor: '#FFFBEB', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: C.accent, gap: 8 },
    infoTitle: { fontSize: 14, fontWeight: '700', color: C.dark, marginBottom: 4 },
    infoItem:  { fontSize: 13, color: C.mid, lineHeight: 20 },

    // ── Barras inferiores ──
    actions:      { flexDirection: 'row', padding: 16, gap: 12, backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.border },
    btnChat:      { flex: 1, backgroundColor: C.primary, borderRadius: 14, paddingVertical: 16, alignItems: 'center', shadowColor: C.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4 },
    btnChatText:  { color: '#fff', fontSize: 15, fontWeight: '700' },
    btnFav:       { flex: 1, backgroundColor: C.surface, borderRadius: 14, paddingVertical: 16, alignItems: 'center', borderWidth: 2, borderColor: C.border },
    btnFavActive: { backgroundColor: '#FDECEA', borderColor: C.red },
    btnFavText:   { color: C.dark, fontSize: 15, fontWeight: '700' },

    ownerBar:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.dark, padding: 16 },
    ownerBarDot:  { width: 8, height: 8, borderRadius: 4, backgroundColor: C.green },
    ownerBarText: { color: C.muted, fontSize: 14, fontWeight: '600' },
    soldBar:      { backgroundColor: C.muted, padding: 16, alignItems: 'center' },
    soldBarText:  { color: C.surface, fontSize: 14, fontWeight: '600' },
});
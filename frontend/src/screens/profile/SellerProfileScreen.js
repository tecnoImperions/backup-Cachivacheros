// @ts-nocheck
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    View, Text, Image, TouchableOpacity,
    ScrollView, FlatList, ActivityIndicator,
    Dimensions, Alert, Share, Animated, Modal,
    Pressable, TextInput, Platform, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../services/supabaseClient';
import { useAuth } from '../../context/AuthContext';
import { useAppContext } from '../../context/AppContext';

const { width: SW } = Dimensions.get('window');
const CARD_W = (SW - 48) / 2;

// ─── Helpers ──────────────────────────────────────────────────────────────────
function Stars({ rating = 0, size = 14, interactive = false, onRate }) {
    return (
        <View style={{ flexDirection: 'row', gap: 3 }}>
            {[1, 2, 3, 4, 5].map(i => (
                <TouchableOpacity
                    key={i}
                    disabled={!interactive}
                    onPress={() => onRate?.(i)}
                    activeOpacity={0.7}
                >
                    <Text style={{ fontSize: size, color: i <= Math.round(rating) ? '#FBBF24' : '#E2E8F0' }}>★</Text>
                </TouchableOpacity>
            ))}
        </View>
    );
}

function RatingBar({ label, count, total, C }) {
    const pct = total > 0 ? (count / total) * 100 : 0;
    return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 5 }}>
            <Text style={{ fontSize: 12, color: C.muted, width: 14 }}>{label}</Text>
            <View style={{ flex: 1, height: 6, backgroundColor: C.divider, borderRadius: 3, overflow: 'hidden' }}>
                <View style={{ width: `${pct}%`, height: '100%', backgroundColor: '#FBBF24', borderRadius: 3 }} />
            </View>
            <Text style={{ fontSize: 11, color: C.muted, width: 20, textAlign: 'right' }}>{count}</Text>
        </View>
    );
}

// ─── Tarjeta de publicación ───────────────────────────────────────────────────
function ListingCard({ item, onPress, C, fs }) {
    const isSold      = item.status === 'sold';
    const fmt         = (v) => `Bs. ${parseFloat(v ?? 0).toFixed(2)}`;
    const discounted  = item.discount_percent > 0 && item.original_price;

    return (
        <TouchableOpacity
            style={{
                width: CARD_W, backgroundColor: C.surface, borderRadius: 14,
                overflow: 'hidden', borderWidth: 1, borderColor: C.border,
                opacity: isSold ? 0.6 : 1,
            }}
            onPress={() => onPress(item)}
            activeOpacity={0.85}
        >
            {item.image_url
                ? <Image source={{ uri: item.image_url }} style={{ width: '100%', height: 130, resizeMode: 'cover' }} />
                : <View style={{ width: '100%', height: 130, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{ fontSize: 30 }}>📦</Text>
                  </View>
            }
            {isSold && (
                <View style={{
                    position: 'absolute', top: 0, left: 0, right: 0, height: 130,
                    justifyContent: 'center', alignItems: 'center',
                    backgroundColor: 'rgba(15,23,42,0.55)',
                }}>
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 2 }}>VENDIDO</Text>
                </View>
            )}
            {item.urgent && !isSold && (
                <View style={{
                    position: 'absolute', top: 7, left: 7,
                    backgroundColor: '#FEF3C7', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7,
                }}>
                    <Text style={{ fontSize: 10, fontWeight: '700' }}>🔥 Urgente</Text>
                </View>
            )}
            {discounted && !isSold && (
                <View style={{
                    position: 'absolute', top: 7, right: 7,
                    backgroundColor: '#FEE2E2', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7,
                }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: C.red }}>-{item.discount_percent}%</Text>
                </View>
            )}
            <View style={{ padding: 10, gap: 4 }}>
                <Text style={{ fontSize: fs(13), fontWeight: '600', color: C.dark }} numberOfLines={2}>{item.title}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: fs(15), fontWeight: '800', color: isSold ? C.muted : C.red,
                        textDecorationLine: isSold ? 'line-through' : 'none' }}>
                        {fmt(item.price)}
                    </Text>
                    {discounted && !isSold && (
                        <Text style={{ fontSize: fs(11), color: C.muted, textDecorationLine: 'line-through' }}>
                            {fmt(item.original_price)}
                        </Text>
                    )}
                </View>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                    {item.delivery && !isSold && (
                        <Text style={{
                            fontSize: fs(10), color: C.primary, fontWeight: '600',
                            backgroundColor: C.primaryDim, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6,
                        }}>🚚 Delivery</Text>
                    )}
                    {item.condition && !isSold && (
                        <Text style={{
                            fontSize: fs(10), color: C.primary, fontWeight: '600',
                            backgroundColor: C.primaryDim, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6,
                        }}>
                            {item.condition === 'new' ? '✨ Nuevo' : item.condition === 'good' ? '👍 Buen estado' : '🔧 Usado'}
                        </Text>
                    )}
                </View>
            </View>
        </TouchableOpacity>
    );
}

// ─── Tarjeta de reseña ────────────────────────────────────────────────────────
function ReviewCard({ item, C, fs }) {
    const name   = item.reviewer?.name ?? item.reviewer?.full_name ?? 'Usuario';
    const avatar = item.reviewer?.avatar ?? item.reviewer?.avatar_url ?? null;
    const date   = item.created_at
        ? new Date(item.created_at).toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric' })
        : '';
    return (
        <View style={{
            backgroundColor: C.surface, borderRadius: 14, padding: 16,
            marginBottom: 10, borderWidth: 1, borderColor: C.border,
        }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                {avatar
                    ? <Image source={{ uri: avatar }} style={{ width: 42, height: 42, borderRadius: 21 }} />
                    : (
                        <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.primaryDim, justifyContent: 'center', alignItems: 'center' }}>
                            <Text style={{ fontSize: fs(16), fontWeight: '700', color: C.primary }}>{name.charAt(0).toUpperCase()}</Text>
                        </View>
                    )
                }
                <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: fs(14), fontWeight: '700', color: C.dark, marginBottom: 3 }}>{name}</Text>
                    <Stars rating={item.rating} size={13} />
                </View>
                <Text style={{ fontSize: fs(11), color: C.muted }}>{date}</Text>
            </View>
            {item.comment ? (
                <Text style={{ fontSize: fs(14), color: C.mid, lineHeight: 22, fontStyle: 'italic' }}>
                    "{item.comment}"
                </Text>
            ) : null}
        </View>
    );
}

// ─── Modal escribir reseña ────────────────────────────────────────────────────
function WriteReviewModal({ visible, onClose, onSubmit, C, fs }) {
    const [rating,  setRating]  = useState(0);
    const [comment, setComment] = useState('');
    const [saving,  setSaving]  = useState(false);

    useEffect(() => {
        if (visible) { setRating(0); setComment(''); }
    }, [visible]);

    const submit = async () => {
        if (rating === 0) { Alert.alert('Calificación requerida', 'Por favor selecciona una calificación.'); return; }
        setSaving(true);
        try {
            await onSubmit({ rating, comment: comment.trim() });
            onClose();
        } catch (e) {
            Alert.alert('Error', 'No se pudo enviar la reseña. Intenta de nuevo.');
        } finally {
            setSaving(false);
        }
    };

    const labels = ['', 'Muy malo 😞', 'Malo 😕', 'Regular 😐', 'Bueno 😊', '¡Excelente! 🤩'];

    return (
        <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
            <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }} onPress={onClose}>
                <Pressable style={{
                    backgroundColor: C.surface,
                    borderTopLeftRadius: 26, borderTopRightRadius: 26,
                    padding: 24, paddingBottom: 40, gap: 12,
                }} onPress={() => {}}>
                    <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: C.border, alignSelf: 'center', marginBottom: 6 }} />
                    <Text style={{ fontSize: fs(19), fontWeight: '800', color: C.dark }}>Escribir reseña</Text>
                    <Text style={{ fontSize: fs(13), color: C.muted, marginTop: -6 }}>¿Cómo fue tu experiencia con este vendedor?</Text>

                    <View style={{ alignItems: 'center', gap: 10, marginVertical: 8 }}>
                        <Stars rating={rating} size={42} interactive onRate={setRating} />
                        {rating > 0 && (
                            <Text style={{ fontSize: fs(15), fontWeight: '700', color: '#FBBF24' }}>{labels[rating]}</Text>
                        )}
                    </View>

                    <TextInput
                        style={{
                            backgroundColor: C.inputBg, borderRadius: 12,
                            borderWidth: 1, borderColor: C.border,
                            paddingHorizontal: 14, paddingVertical: 12,
                            fontSize: fs(15), color: C.dark,
                            height: 100, textAlignVertical: 'top',
                        }}
                        value={comment}
                        onChangeText={setComment}
                        placeholder="Cuéntanos tu experiencia (opcional)…"
                        placeholderTextColor={C.muted}
                        multiline
                        maxLength={300}
                    />
                    <Text style={{ fontSize: fs(11), color: C.muted, textAlign: 'right', marginTop: -6 }}>{comment.length}/300</Text>

                    <TouchableOpacity
                        style={{
                            backgroundColor: C.primary, borderRadius: 14,
                            paddingVertical: 16, alignItems: 'center', marginTop: 4,
                            opacity: (saving || rating === 0) ? 0.5 : 1,
                        }}
                        onPress={submit}
                        disabled={saving || rating === 0}
                    >
                        {saving
                            ? <ActivityIndicator color="#fff" />
                            : <Text style={{ color: '#fff', fontSize: fs(16), fontWeight: '800' }}>Publicar reseña</Text>
                        }
                    </TouchableOpacity>
                </Pressable>
            </Pressable>
        </Modal>
    );
}

// ─── Modal opciones ───────────────────────────────────────────────────────────
function OptionsModal({ visible, onClose, onReport, onBlock, isBlocked, C, fs }) {
    return (
        <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
            <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }} onPress={onClose}>
                <View style={{
                    backgroundColor: C.surface,
                    borderTopLeftRadius: 26, borderTopRightRadius: 26,
                    padding: 24, paddingBottom: 40, gap: 12,
                }}>
                    <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: C.border, alignSelf: 'center', marginBottom: 6 }} />
                    <Text style={{ fontSize: fs(19), fontWeight: '800', color: C.dark }}>Opciones</Text>

                    <TouchableOpacity
                        style={{
                            flexDirection: 'row', alignItems: 'center', gap: 12,
                            padding: 14, borderRadius: 14,
                            borderWidth: 1, borderColor: C.border,
                            backgroundColor: C.bg,
                        }}
                        onPress={() => { onClose(); onReport(); }}
                    >
                        <Text style={{ fontSize: 18 }}>🚩</Text>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: fs(15), fontWeight: '700', color: C.dark }}>Reportar vendedor</Text>
                            <Text style={{ fontSize: fs(12), color: C.muted, marginTop: 2 }}>Comportamiento inapropiado o fraude</Text>
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={{
                            flexDirection: 'row', alignItems: 'center', gap: 12,
                            padding: 14, borderRadius: 14,
                            borderWidth: 1, borderColor: C.redBorder,
                            backgroundColor: C.redBg,
                        }}
                        onPress={() => { onClose(); onBlock(); }}
                    >
                        <Text style={{ fontSize: 18 }}>🚫</Text>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: fs(15), fontWeight: '700', color: C.red }}>
                                {isBlocked ? 'Desbloquear vendedor' : 'Bloquear vendedor'}
                            </Text>
                            <Text style={{ fontSize: fs(12), color: C.muted, marginTop: 2 }}>
                                {isBlocked ? 'Volver a ver sus publicaciones' : 'No verás más sus publicaciones'}
                            </Text>
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={{ padding: 14, alignItems: 'center' }}
                        onPress={onClose}
                    >
                        <Text style={{ fontSize: fs(15), fontWeight: '700', color: C.muted }}>Cancelar</Text>
                    </TouchableOpacity>
                </View>
            </Pressable>
        </Modal>
    );
}

// ─── Pantalla principal ───────────────────────────────────────────────────────
export default function SellerProfileScreen({ route, navigation }) {
    const { sellerId, seller: sellerProp } = route?.params ?? {};
    const { user } = useAuth();
    const { C, fs } = useAppContext();

    const [seller,        setSeller]        = useState(sellerProp ?? null);
    const [listings,      setListings]      = useState([]);
    const [reviews,       setReviews]       = useState([]);
    const [loading,       setLoading]       = useState(true);
    const [following,     setFollowing]     = useState(false);
    const [followLoading, setFollowLoading] = useState(false);
    const [blocked,       setBlocked]       = useState(false);
    const [activeTab,     setActiveTab]     = useState('listings');
    const [stats,         setStats]         = useState({ total: 0, sold: 0, active: 0, avgRating: 0, reviewCount: 0, ratingDist: {} });
    const [hasReviewed,   setHasReviewed]   = useState(false);
    const [showReview,    setShowReview]    = useState(false);
    const [showOptions,   setShowOptions]   = useState(false);
    const [listingFilter, setListingFilter] = useState('all');

    const fadeAnim  = useRef(new Animated.Value(0)).current;
    const scrollRef = useRef(null);

    const loadData = useCallback(async () => {
        if (!sellerId) return;
        setLoading(true);
        try {
            // Perfil del vendedor
            const { data: profile } = await supabase
                .from('profiles').select('*').eq('id', sellerId).single();
            if (profile) setSeller(profile);

            // Publicaciones
            const { data: items } = await supabase
                .from('listings').select('*').eq('user_id', sellerId).order('created_at', { ascending: false });
            if (items) {
                setListings(items);
                setStats(p => ({
                    ...p,
                    total:  items.length,
                    sold:   items.filter(l => l.status === 'sold').length,
                    active: items.filter(l => l.status === 'active').length,
                }));
            }

            // Reseñas
            const { data: revs } = await supabase
                .from('seller_reviews')
                .select('*, reviewer:reviewer_id(name, avatar, full_name, avatar_url)')
                .eq('seller_id', sellerId)
                .order('created_at', { ascending: false });
            if (revs?.length) {
                setReviews(revs);
                const avg  = revs.reduce((a, r) => a + (r.rating ?? 0), 0) / revs.length;
                const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
                revs.forEach(r => { if (r.rating) dist[r.rating] = (dist[r.rating] || 0) + 1; });
                setStats(p => ({ ...p, avgRating: avg, reviewCount: revs.length, ratingDist: dist }));
            } else {
                setReviews([]);
                setStats(p => ({ ...p, avgRating: 0, reviewCount: 0, ratingDist: {} }));
            }

            // Estado del usuario actual respecto a este vendedor
            if (user) {
                const [favRes, myRevRes, blkRes] = await Promise.all([
                    supabase.from('favorite_sellers').select('id')
                        .eq('user_id', user.id).eq('seller_id', sellerId).maybeSingle(),
                    supabase.from('seller_reviews').select('id')
                        .eq('seller_id', sellerId).eq('reviewer_id', user.id).maybeSingle(),
                    supabase.from('blocked_sellers').select('id')
                        .eq('user_id', user.id).eq('seller_id', sellerId).maybeSingle(),
                ]);
                setFollowing(!!favRes.data);
                setHasReviewed(!!myRevRes.data);
                setBlocked(!!blkRes.data);
            }
        } catch (e) {
            console.warn('SellerProfileScreen loadData:', e);
        } finally {
            setLoading(false);
            Animated.timing(fadeAnim, { toValue: 1, duration: 380, useNativeDriver: true }).start();
        }
    }, [sellerId, user]);

    useEffect(() => { loadData(); }, [loadData]);

    // ── Seguir / Dejar de seguir ──────────────────────────────────────────────
    const handleFollow = async () => {
        if (!user) {
            Alert.alert('Inicia sesión', 'Debes iniciar sesión para seguir vendedores.');
            return;
        }
        const next = !following;
        setFollowing(next);
        setFollowLoading(true);
        try {
            if (next) {
                const { error } = await supabase
                    .from('favorite_sellers')
                    .insert({ user_id: user.id, seller_id: sellerId });
                if (error) throw error;
            } else {
                const { error } = await supabase
                    .from('favorite_sellers')
                    .delete()
                    .eq('user_id', user.id)
                    .eq('seller_id', sellerId);
                if (error) throw error;
            }
        } catch (e) {
            setFollowing(!next); // revertir
            Alert.alert('Error', 'No se pudo actualizar. Intenta de nuevo.');
        } finally {
            setFollowLoading(false);
        }
    };

    // ── Reportar ──────────────────────────────────────────────────────────────
    const handleReport = () => {
        if (!user) { Alert.alert('Inicia sesión', 'Debes iniciar sesión para reportar.'); return; }
        Alert.alert(
            '🚩 Reportar vendedor',
            'Selecciona el motivo:',
            [
                { text: 'Fraude o estafa',        onPress: () => sendReport('fraud') },
                { text: 'Contenido inapropiado',  onPress: () => sendReport('content') },
                { text: 'Acoso o spam',            onPress: () => sendReport('harassment') },
                { text: 'Cancelar', style: 'cancel' },
            ],
        );
    };

    const sendReport = async (reason) => {
        try {
            const { error } = await supabase
                .from('reports')
                .insert({ reporter_id: user.id, seller_id: sellerId, reason });
            if (error) throw error;
            Alert.alert('✅ Reporte enviado', 'Revisaremos el caso. Gracias por ayudarnos a mantener la comunidad segura.');
        } catch (e) {
            Alert.alert('Error', 'No se pudo enviar el reporte. Intenta de nuevo.');
        }
    };

    // ── Bloquear ──────────────────────────────────────────────────────────────
    const handleBlock = () => {
        if (!user) { Alert.alert('Inicia sesión', 'Debes iniciar sesión para bloquear.'); return; }
        const next = !blocked;
        Alert.alert(
            next ? 'Bloquear vendedor' : 'Desbloquear vendedor',
            next
                ? 'No verás sus publicaciones ni podrá contactarte.'
                : '¿Deseas desbloquear a este vendedor?',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: next ? 'Bloquear' : 'Desbloquear',
                    style: next ? 'destructive' : 'default',
                    onPress: async () => {
                        try {
                            if (next) {
                                const { error } = await supabase
                                    .from('blocked_sellers')
                                    .insert({ user_id: user.id, seller_id: sellerId });
                                if (error) throw error;
                                setBlocked(true);
                                navigation?.goBack();
                            } else {
                                const { error } = await supabase
                                    .from('blocked_sellers')
                                    .delete()
                                    .eq('user_id', user.id)
                                    .eq('seller_id', sellerId);
                                if (error) throw error;
                                setBlocked(false);
                            }
                        } catch (e) {
                            Alert.alert('Error', 'No se pudo realizar la acción. Intenta de nuevo.');
                        }
                    },
                },
            ],
        );
    };

    // ── Escribir reseña ───────────────────────────────────────────────────────
    const handleSubmitReview = async ({ rating, comment }) => {
        if (!user) { Alert.alert('Inicia sesión', 'Debes iniciar sesión para dejar una reseña.'); return; }
        const { error } = await supabase.from('seller_reviews').insert({
            seller_id: sellerId, reviewer_id: user.id, rating, comment,
        });
        if (error) throw error;
        setHasReviewed(true);
        await loadData();
    };

    // ── Chat ──────────────────────────────────────────────────────────────────
    const handleChat = () => {
        if (!user) { Alert.alert('Inicia sesión', 'Debes iniciar sesión para enviar mensajes.'); return; }
        navigation?.navigate('Chat', {
            receiverId: sellerId,
            title: sellerDisplayName,
            listingId: null,
        });
    };

    // ── Compartir ─────────────────────────────────────────────────────────────
    const handleShare = async () => {
        try {
            await Share.share({
                message: `¡Visita la tienda de ${sellerDisplayName} en Cachivacheros! ${stats.active} productos disponibles${stats.avgRating > 0 ? ` · ⭐ ${stats.avgRating.toFixed(1)}` : ''}.`,
                title: `Tienda de ${sellerDisplayName}`,
            });
        } catch {}
    };

    // ── Valores calculados ────────────────────────────────────────────────────
    const sellerDisplayName = seller?.full_name ?? seller?.name ?? 'Vendedor';
    const sellerAvatar      = seller?.avatar_url ?? seller?.avatar ?? null;
    const memberYear        = seller?.created_at ? new Date(seller.created_at).getFullYear() : null;
    const isOwnProfile      = user?.id === sellerId;
    const location          = seller?.location ?? 'Santa Cruz, Bolivia';
    const aboutMe           = seller?.about_me ?? null;

    const filteredListings = listings.filter(l => {
        if (listingFilter === 'active') return l.status === 'active';
        if (listingFilter === 'sold')   return l.status === 'sold';
        return true;
    });

    // ── Loading ───────────────────────────────────────────────────────────────
    if (loading) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
                <StatusBar barStyle={C.statusBar} />
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14 }}>
                    <ActivityIndicator size="large" color={C.primary} />
                    <Text style={{ color: C.muted, fontSize: fs(14), fontWeight: '600' }}>Cargando tienda…</Text>
                </View>
            </SafeAreaView>
        );
    }

    // ── Render ────────────────────────────────────────────────────────────────
    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top', 'bottom']}>
            <StatusBar barStyle="light-content" backgroundColor={C.hero} />

            {/* ── Topbar ── */}
            <View style={{
                flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                backgroundColor: C.hero, paddingHorizontal: 16, paddingVertical: 13,
            }}>
                <TouchableOpacity
                    onPress={() => navigation?.goBack()}
                    style={{
                        backgroundColor: 'rgba(255,255,255,0.1)',
                        paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20,
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <Text style={{ color: '#94A3B8', fontSize: fs(16), fontWeight: '600' }}>‹ Volver</Text>
                </TouchableOpacity>

                <Text style={{ color: '#F8FAFC', fontSize: fs(16), fontWeight: '700', flex: 1, textAlign: 'center' }}
                    numberOfLines={1}>{sellerDisplayName}</Text>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                        style={{ backgroundColor: 'rgba(255,255,255,0.1)', width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' }}
                        onPress={handleShare}
                    >
                        <Text style={{ fontSize: 16 }}>⬆</Text>
                    </TouchableOpacity>
                    {!isOwnProfile && (
                        <TouchableOpacity
                            style={{ backgroundColor: 'rgba(255,255,255,0.1)', width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' }}
                            onPress={() => setShowOptions(true)}
                        >
                            <Text style={{ fontSize: 18, color: '#93C5FD' }}>⋯</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            <Animated.ScrollView ref={scrollRef} style={{ opacity: fadeAnim }} showsVerticalScrollIndicator={false}>

                {/* ── Hero ── */}
                <View style={{ backgroundColor: C.hero, paddingBottom: 36 }}>
                    <View style={{ alignItems: 'center', paddingTop: 28, paddingHorizontal: 20, gap: 10 }}>
                        {/* Avatar */}
                        <View style={{ position: 'relative', width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: '#3B82F6' }}>
                            {sellerAvatar
                                ? <Image source={{ uri: sellerAvatar }} style={{ width: 94, height: 94, borderRadius: 47 }} />
                                : (
                                    <View style={{ width: 94, height: 94, borderRadius: 47, backgroundColor: '#1E3A5F', justifyContent: 'center', alignItems: 'center' }}>
                                        <Text style={{ fontSize: fs(38), fontWeight: '800', color: '#93C5FD' }}>
                                            {sellerDisplayName.charAt(0).toUpperCase()}
                                        </Text>
                                    </View>
                                )
                            }
                            <View style={{
                                position: 'absolute', bottom: 3, right: 3,
                                width: 18, height: 18, borderRadius: 9,
                                backgroundColor: '#16A34A', borderWidth: 3, borderColor: C.hero,
                            }} />
                        </View>

                        <Text style={{ fontSize: fs(24), fontWeight: '800', color: '#F8FAFC', letterSpacing: 0.3 }}>
                            {sellerDisplayName}
                        </Text>

                        {/* Badges */}
                        <View style={{ flexDirection: 'row', gap: 7, flexWrap: 'wrap', justifyContent: 'center' }}>
                            <View style={{ backgroundColor: 'rgba(22,163,74,0.2)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(22,163,74,0.45)' }}>
                                <Text style={{ fontSize: fs(12), fontWeight: '700', color: '#4ADE80' }}>✓ Verificado</Text>
                            </View>
                            {memberYear && (
                                <View style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' }}>
                                    <Text style={{ fontSize: fs(12), color: '#CBD5E1', fontWeight: '600' }}>🗓 Desde {memberYear}</Text>
                                </View>
                            )}
                            {stats.sold >= 10 && (
                                <View style={{ backgroundColor: 'rgba(245,158,11,0.2)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(245,158,11,0.4)' }}>
                                    <Text style={{ fontSize: fs(12), color: '#FCD34D', fontWeight: '600' }}>🏆 Top vendedor</Text>
                                </View>
                            )}
                        </View>

                        <Text style={{ fontSize: fs(13), color: '#94A3B8', fontWeight: '500' }}>📍 {location}</Text>

                        {stats.reviewCount > 0 && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                                <Stars rating={stats.avgRating} size={18} />
                                <Text style={{ fontSize: fs(16), fontWeight: '800', color: '#FBBF24' }}>{stats.avgRating.toFixed(1)}</Text>
                                <Text style={{ fontSize: fs(13), color: '#94A3B8' }}>({stats.reviewCount} reseña{stats.reviewCount !== 1 ? 's' : ''})</Text>
                            </View>
                        )}

                        {aboutMe && (
                            <Text style={{ fontSize: fs(13), color: '#94A3B8', textAlign: 'center', lineHeight: 20, paddingHorizontal: 10 }}
                                numberOfLines={3}>{aboutMe}</Text>
                        )}
                    </View>
                </View>

                {/* ── Stats card ── */}
                <View style={{
                    flexDirection: 'row',
                    backgroundColor: C.surface,
                    marginHorizontal: 16, marginTop: -18,
                    borderRadius: 18, padding: 18,
                    borderWidth: 1, borderColor: C.border,
                    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.1, shadowRadius: 12, elevation: 6,
                }}>
                    {[
                        { n: stats.total,  lbl: 'PUBLICACIONES', color: C.dark },
                        { n: stats.active, lbl: 'ACTIVAS',        color: C.green },
                        { n: stats.sold,   lbl: 'VENDIDAS',       color: C.muted },
                        ...(stats.reviewCount > 0 ? [{ n: stats.avgRating.toFixed(1), lbl: 'VALORACIÓN', color: '#FBBF24' }] : []),
                    ].map((s, i, arr) => (
                        <React.Fragment key={s.lbl}>
                            <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                                <Text style={{ fontSize: fs(22), fontWeight: '900', color: s.color }}>{s.n}</Text>
                                <Text style={{ fontSize: fs(9), color: C.muted, fontWeight: '700', letterSpacing: 0.6, textAlign: 'center' }}>{s.lbl}</Text>
                            </View>
                            {i < arr.length - 1 && <View style={{ width: 1, backgroundColor: C.border }} />}
                        </React.Fragment>
                    ))}
                </View>

                {/* ── Botones acción ── */}
                {!isOwnProfile && (
                    <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingTop: 18, gap: 10 }}>
                        <TouchableOpacity
                            style={{
                                flex: 2, backgroundColor: C.primary, borderRadius: 14,
                                paddingVertical: 16, alignItems: 'center',
                            }}
                            onPress={handleChat}
                        >
                            <Text style={{ color: '#fff', fontSize: fs(15), fontWeight: '700' }}>💬  Enviar mensaje</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={{
                                flex: 1, backgroundColor: following ? C.amberBg : C.surface,
                                borderRadius: 14, paddingVertical: 16, alignItems: 'center',
                                borderWidth: 2, borderColor: following ? C.amber : C.border,
                                opacity: followLoading ? 0.6 : 1,
                            }}
                            onPress={handleFollow}
                            disabled={followLoading}
                        >
                            {followLoading
                                ? <ActivityIndicator color={C.primary} size="small" />
                                : <Text style={{ fontSize: fs(14), fontWeight: '700', color: following ? C.amber : C.mid }}>
                                    {following ? '⭐ Siguiendo' : '☆  Seguir'}
                                  </Text>
                            }
                        </TouchableOpacity>
                    </View>
                )}

                {/* ── CTA reseña ── */}
                {!isOwnProfile && user && (
                    <View style={{ marginHorizontal: 16, marginTop: 14 }}>
                        {hasReviewed ? (
                            <View style={{
                                backgroundColor: C.greenBg, borderRadius: 12, padding: 14, alignItems: 'center',
                                borderWidth: 1, borderColor: '#BBF7D0',
                            }}>
                                <Text style={{ fontSize: fs(13), fontWeight: '700', color: C.green }}>
                                    ✅ Ya dejaste una reseña para este vendedor
                                </Text>
                            </View>
                        ) : (
                            <TouchableOpacity
                                style={{
                                    flexDirection: 'row', alignItems: 'center', gap: 12,
                                    backgroundColor: C.surface, borderRadius: 14, padding: 16,
                                    borderWidth: 1, borderColor: C.border,
                                }}
                                onPress={() => setShowReview(true)}
                            >
                                <Text style={{ fontSize: 20 }}>⭐</Text>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: fs(14), fontWeight: '700', color: C.dark }}>¿Compraste algo aquí?</Text>
                                    <Text style={{ fontSize: fs(12), color: C.muted, marginTop: 2 }}>Deja tu calificación al vendedor</Text>
                                </View>
                                <Text style={{ fontSize: 20, color: C.muted }}>›</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                )}

                {/* ── Tabs ── */}
                <View style={{
                    flexDirection: 'row', marginHorizontal: 16, marginTop: 18,
                    backgroundColor: C.surface, borderRadius: 14, padding: 4,
                    borderWidth: 1, borderColor: C.border,
                }}>
                    {[
                        { key: 'listings', label: `🛍 Productos${stats.active > 0 ? ` (${stats.active})` : ''}` },
                        { key: 'reviews',  label: `⭐ Reseñas${stats.reviewCount > 0 ? ` (${stats.reviewCount})` : ''}` },
                    ].map(tab => (
                        <TouchableOpacity
                            key={tab.key}
                            style={{
                                flex: 1, paddingVertical: 13, alignItems: 'center', borderRadius: 11,
                                backgroundColor: activeTab === tab.key ? C.primary : 'transparent',
                            }}
                            onPress={() => setActiveTab(tab.key)}
                        >
                            <Text style={{ fontSize: fs(13), fontWeight: '700', color: activeTab === tab.key ? '#fff' : C.muted }}>
                                {tab.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* ── Tab: Publicaciones ── */}
                {activeTab === 'listings' && (
                    <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
                        {/* Filtros */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                                {[
                                    { key: 'all',    label: `Todos (${stats.total})` },
                                    { key: 'active', label: `Activos (${stats.active})` },
                                    { key: 'sold',   label: `Vendidos (${stats.sold})` },
                                ].map(f => (
                                    <TouchableOpacity
                                        key={f.key}
                                        style={{
                                            paddingHorizontal: 14, paddingVertical: 8,
                                            borderRadius: 20,
                                            backgroundColor: listingFilter === f.key ? C.primaryDim : C.surface,
                                            borderWidth: 1, borderColor: listingFilter === f.key ? C.primary : C.border,
                                        }}
                                        onPress={() => setListingFilter(f.key)}
                                    >
                                        <Text style={{
                                            fontSize: fs(13), fontWeight: '600',
                                            color: listingFilter === f.key ? C.primary : C.muted,
                                        }}>{f.label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </ScrollView>

                        {filteredListings.length === 0 ? (
                            <View style={{ alignItems: 'center', paddingVertical: 44, gap: 12 }}>
                                <Text style={{ fontSize: 44 }}>📭</Text>
                                <Text style={{ fontSize: fs(14), color: C.muted, textAlign: 'center', fontWeight: '500' }}>
                                    Sin publicaciones en esta categoría
                                </Text>
                            </View>
                        ) : (
                            <FlatList
                                data={filteredListings}
                                renderItem={({ item }) => (
                                    <ListingCard
                                        item={item}
                                        onPress={(l) => navigation?.navigate('ListingDetail', { listing: l })}
                                        C={C} fs={fs}
                                    />
                                )}
                                keyExtractor={i => i.id.toString()}
                                numColumns={2}
                                columnWrapperStyle={{ justifyContent: 'space-between', marginBottom: 12 }}
                                scrollEnabled={false}
                            />
                        )}
                    </View>
                )}

                {/* ── Tab: Reseñas ── */}
                {activeTab === 'reviews' && (
                    <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
                        {reviews.length === 0 ? (
                            <View style={{ alignItems: 'center', paddingVertical: 44, gap: 12 }}>
                                <Text style={{ fontSize: 44 }}>💬</Text>
                                <Text style={{ fontSize: fs(14), color: C.muted, textAlign: 'center', fontWeight: '500' }}>
                                    Sin reseñas aún
                                </Text>
                                {!isOwnProfile && !hasReviewed && user && (
                                    <TouchableOpacity
                                        style={{ backgroundColor: C.primary, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 }}
                                        onPress={() => setShowReview(true)}
                                    >
                                        <Text style={{ color: '#fff', fontSize: fs(14), fontWeight: '700' }}>Sé el primero en opinar</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        ) : (
                            <>
                                {/* Resumen */}
                                <View style={{
                                    flexDirection: 'row', alignItems: 'center',
                                    backgroundColor: C.surface, borderRadius: 14, padding: 16,
                                    borderWidth: 1, borderColor: C.border, marginBottom: 14,
                                }}>
                                    <View style={{ alignItems: 'center', gap: 6, paddingRight: 20 }}>
                                        <Text style={{ fontSize: fs(42), fontWeight: '900', color: C.dark, lineHeight: 48 }}>
                                            {stats.avgRating.toFixed(1)}
                                        </Text>
                                        <Stars rating={stats.avgRating} size={16} />
                                        <Text style={{ fontSize: fs(12), color: C.muted }}>{stats.reviewCount} reseñas</Text>
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        {[5, 4, 3, 2, 1].map(n => (
                                            <RatingBar key={n} label={n} count={stats.ratingDist[n] || 0} total={stats.reviewCount} C={C} />
                                        ))}
                                    </View>
                                </View>

                                {reviews.map(r => <ReviewCard key={r.id} item={r} C={C} fs={fs} />)}
                            </>
                        )}
                    </View>
                )}

                <View style={{ height: 40 }} />
            </Animated.ScrollView>

            {/* ── Modales ── */}
            <WriteReviewModal
                visible={showReview}
                onClose={() => setShowReview(false)}
                onSubmit={handleSubmitReview}
                C={C} fs={fs}
            />
            <OptionsModal
                visible={showOptions}
                onClose={() => setShowOptions(false)}
                onReport={handleReport}
                onBlock={handleBlock}
                isBlocked={blocked}
                C={C} fs={fs}
            />
        </SafeAreaView>
    );
}
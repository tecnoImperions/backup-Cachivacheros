// @ts-nocheck
import React, { useState, useCallback } from 'react';
import {
    View, Text, FlatList, StyleSheet, ActivityIndicator,
    RefreshControl, Image, TouchableOpacity, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../services/supabaseClient';

// ─── Paleta Cachivacheros ─────────────────────────────────────────────────────
const C = {
    bg:         '#F0F4F8',
    surface:    '#FFFFFF',
    surfaceAlt: '#E8EDF3',
    primary:    '#4A90D9',
    primaryDim: 'rgba(74,144,217,0.12)',
    priBorder:  'rgba(74,144,217,0.3)',
    dark:       '#1E2A38',
    mid:        '#4A5568',
    muted:      '#90A0B4',
    border:     '#DDE3EC',
    red:        '#E05C5C',
    redDim:     'rgba(224,92,92,0.1)',
    green:      '#27AE60',
    greenDim:   'rgba(39,174,96,0.1)',
    amber:      '#F6A623',
    amberDim:   'rgba(246,166,35,0.1)',
    header:     '#1A2B4B',
};

const STATUS_MAP = {
    confirmed: { label: 'Confirmada', color: C.green,   bg: C.greenDim,  icon: 'checkmark-circle' },
    cancelled: { label: 'Cancelada',  color: C.red,     bg: C.redDim,    icon: 'close-circle'     },
    pending:   { label: 'Pendiente',  color: C.amber,   bg: C.amberDim,  icon: 'time'             },
};
const getStatus = (s) => STATUS_MAP[s] ?? { label: s, color: C.muted, bg: C.surfaceAlt, icon: 'ellipse' };

const FILTERS = [
    { key: 'all',       label: 'Todas'       },
    { key: 'pending',   label: 'Pendientes'  },
    { key: 'confirmed', label: 'Confirmadas' },
    { key: 'cancelled', label: 'Canceladas'  },
];

const SORT_OPTIONS = [
    { key: 'newest',      label: 'Más recientes' },
    { key: 'oldest',      label: 'Más antiguas'  },
    { key: 'amount_desc', label: 'Mayor precio'  },
    { key: 'amount_asc',  label: 'Menor precio'  },
];

export default function MyPurchasesScreen({ navigation }) {
    const [orders,     setOrders]     = useState([]);
    const [loading,    setLoading]    = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [filter,     setFilter]     = useState('all');
    const [sort,       setSort]       = useState('newest');
    const [showSort,   setShowSort]   = useState(false);

    useFocusEffect(useCallback(() => { fetchOrders(); }, []));

    /**
     * FIX: Supabase no puede hacer JOIN automático entre orders y profiles
     * cuando hay múltiples FK (buyer_id y seller_id apuntan a auth.users).
     * Solución: traer las órdenes primero y luego los perfiles en un segundo query.
     */
    const fetchOrders = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            // 1️⃣ Traer órdenes + listing (esta FK sí es única y funciona)
            const { data: ordersData, error: ordersError } = await supabase
                .from('orders')
                .select(`
                    *,
                    listing:listings(id, title, image_url, images, price, category, condition, delivery)
                `)
                .eq('buyer_id', user.id)
                .order('created_at', { ascending: false });

            if (ordersError) throw ordersError;
            if (!ordersData || ordersData.length === 0) { setOrders([]); return; }

            // 2️⃣ Traer perfiles de los vendedores por separado
            const sellerIds = [...new Set(ordersData.map(o => o.seller_id).filter(Boolean))];
            let sellersMap = {};

            if (sellerIds.length > 0) {
                const { data: sellersData } = await supabase
                    .from('profiles')
                    .select('id, name, full_name, avatar, email')
                    .in('id', sellerIds);

                if (sellersData) {
                    sellersData.forEach(p => { sellersMap[p.id] = p; });
                }
            }

            // 3️⃣ Combinar
            const combined = ordersData.map(o => ({
                ...o,
                seller: sellersMap[o.seller_id] ?? null,
            }));

            setOrders(combined);
        } catch (e) {
            console.log('MyPurchases error:', e.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    // ── Stats ─────────────────────────────────────────────────────────────────
    const confirmed = orders.filter(o => o.status === 'confirmed');
    const pending   = orders.filter(o => o.status === 'pending');
    const cancelled = orders.filter(o => o.status === 'cancelled');
    const totalSpent = confirmed.reduce((acc, o) => acc + parseFloat(o.amount || 0), 0);

    // ── Filtrado + ordenamiento ───────────────────────────────────────────────
    const filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter);
    const sorted   = [...filtered].sort((a, b) => {
        switch (sort) {
            case 'oldest':      return new Date(a.created_at) - new Date(b.created_at);
            case 'amount_desc': return parseFloat(b.amount) - parseFloat(a.amount);
            case 'amount_asc':  return parseFloat(a.amount) - parseFloat(b.amount);
            default:            return new Date(b.created_at) - new Date(a.created_at);
        }
    });

    const goToChat   = (item) => navigation?.navigate('ChatScreen', { listingId: item.listing_id, receiverId: item.seller_id, title: item.listing?.title });
    const goToDetail = (item) => { if (item.listing) navigation?.navigate('ListingDetailScreen', { listing: item.listing }); };
    const goToSeller = (item) => { if (item.seller) navigation?.navigate('SellerProfileScreen', { sellerId: item.seller_id }); };

    const formatDate = (dateStr) => new Date(dateStr).toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric' });

    // ── Render orden ──────────────────────────────────────────────────────────
    const renderItem = ({ item }) => {
        const st           = getStatus(item.status);
        const imageUri     = item.listing?.images?.[0] || item.listing?.image_url || null;
        const sellerName   = item.seller?.name || item.seller?.full_name || 'Vendedor';
        const sellerAvatar = item.seller?.avatar || null;
        const sellerInitial = sellerName.charAt(0).toUpperCase();

        return (
            <View style={s.card}>
                {/* Cabecera */}
                <View style={s.cardHeader}>
                    <View style={s.orderIdRow}>
                        <Ionicons name="receipt-outline" size={12} color={C.muted} />
                        <Text style={s.orderId}>Orden #{item.id}</Text>
                    </View>
                    <View style={s.headerRight}>
                        <Text style={s.orderDate}>{formatDate(item.created_at)}</Text>
                        <View style={[s.badge, { backgroundColor: st.bg }]}>
                            <Ionicons name={st.icon} size={10} color={st.color} />
                            <Text style={[s.badgeTxt, { color: st.color }]}>{st.label}</Text>
                        </View>
                    </View>
                </View>

                {/* Producto */}
                <TouchableOpacity style={s.productRow} onPress={() => goToDetail(item)} activeOpacity={0.85}>
                    <View style={s.imgWrap}>
                        {imageUri
                            ? <Image source={{ uri: imageUri }} style={s.img} />
                            : (
                                <View style={s.imgPlaceholder}>
                                    <Ionicons name="cube-outline" size={28} color={C.primary} />
                                </View>
                            )
                        }
                        {item.listing?.condition && (
                            <View style={s.conditionBadge}>
                                <Text style={s.conditionTxt}>{item.listing.condition === 'new' ? 'Nuevo' : 'Usado'}</Text>
                            </View>
                        )}
                    </View>

                    <View style={s.productDetails}>
                        <Text style={s.productTitle} numberOfLines={2}>
                            {item.listing?.title || 'Producto no disponible'}
                        </Text>

                        {item.listing?.category && (
                            <View style={s.categoryRow}>
                                <Ionicons name="pricetag-outline" size={11} color={C.muted} />
                                <Text style={s.categoryTxt}>{item.listing.category}</Text>
                            </View>
                        )}

                        <Text style={s.price}>Bs. {parseFloat(item.amount).toFixed(2)}</Text>

                        {item.listing?.delivery && (
                            <View style={s.deliveryRow}>
                                <Ionicons name="bicycle-outline" size={12} color={C.green} />
                                <Text style={s.deliveryTxt}>Con entrega incluida</Text>
                            </View>
                        )}
                    </View>
                </TouchableOpacity>

                <View style={s.divider} />

                {/* Vendedor */}
                <TouchableOpacity style={s.sellerRow} onPress={() => goToSeller(item)} activeOpacity={0.8}>
                    <View style={s.sellerLeft}>
                        {sellerAvatar
                            ? <Image source={{ uri: sellerAvatar }} style={s.sellerAvatar} />
                            : (
                                <View style={s.sellerAvatarPh}>
                                    <Text style={s.sellerAvatarTxt}>{sellerInitial}</Text>
                                </View>
                            )
                        }
                        <View>
                            <Text style={s.sellerLabel}>Vendedor</Text>
                            <Text style={s.sellerName}>{sellerName}</Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={C.muted} />
                </TouchableOpacity>

                {/* Notas */}
                {item.notes ? (
                    <View style={s.notesRow}>
                        <Ionicons name="document-text-outline" size={13} color={C.amber} />
                        <Text style={s.notesText} numberOfLines={2}>{item.notes}</Text>
                    </View>
                ) : null}

                {/* Acciones */}
                <View style={s.actionsRow}>
                    {item.listing && (
                        <TouchableOpacity style={s.btnOutline} onPress={() => goToDetail(item)}>
                            <Ionicons name="eye-outline" size={14} color={C.primary} />
                            <Text style={s.btnOutlineTxt}>Ver producto</Text>
                        </TouchableOpacity>
                    )}
                    <TouchableOpacity style={s.btnPrimary} onPress={() => goToChat(item)}>
                        <Ionicons name="chatbubble-outline" size={14} color="#fff" />
                        <Text style={s.btnPrimaryTxt}>
                            {item.status === 'pending' ? 'Coordinar entrega' : 'Contactar vendedor'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    if (loading) {
        return (
            <SafeAreaView style={s.safe} edges={['top']}>
                <View style={s.header}>
                    <Text style={s.headerTitle}>Mis compras</Text>
                </View>
                <View style={s.centered}>
                    <ActivityIndicator size="large" color={C.primary} />
                    <Text style={{ color: C.muted, marginTop: 10, fontSize: 14 }}>Cargando compras...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={s.safe} edges={['top']}>

            {/* ── Header ── */}
            <View style={s.header}>
                <View>
                    <Text style={s.headerTitle}>Mis compras</Text>
                    <Text style={s.headerSub}>{orders.length} orden{orders.length !== 1 ? 'es' : ''}</Text>
                </View>
                {orders.length > 0 && (
                    <View style={s.totalBadge}>
                        <Text style={s.totalLabel}>Total gastado</Text>
                        <Text style={s.totalAmount}>Bs. {totalSpent.toFixed(2)}</Text>
                    </View>
                )}
            </View>

            {/* ── Stats compactas — mismo tamaño fijo que MyListings ── */}
            {orders.length > 0 && (
                <View style={s.statsRow}>
                    {[
                        { label: 'Total',       value: orders.length,     color: C.primary, icon: 'layers-outline'           },
                        { label: 'Confirmadas', value: confirmed.length,  color: C.green,   icon: 'checkmark-circle-outline' },
                        { label: 'Pendientes',  value: pending.length,    color: C.amber,   icon: 'time-outline'             },
                        { label: 'Canceladas',  value: cancelled.length,  color: C.red,     icon: 'close-circle-outline'     },
                    ].map(({ label, value, color, icon }) => (
                        <View key={label} style={s.statCard}>
                            <Ionicons name={icon} size={16} color={color} />
                            <Text style={[s.statNum, { color }]}>{value}</Text>
                            <Text style={s.statLbl}>{label}</Text>
                        </View>
                    ))}
                </View>
            )}

            {/* ── Filtros + Ordenar ── */}
            {orders.length > 0 && (
                <View style={s.controlsBar}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
                        {FILTERS.map(f => {
                            const count = f.key === 'all' ? orders.length : orders.filter(o => o.status === f.key).length;
                            return (
                                <TouchableOpacity
                                    key={f.key}
                                    style={[s.filterChip, filter === f.key && s.filterChipActive]}
                                    onPress={() => setFilter(f.key)}
                                >
                                    <Text style={[s.filterChipTxt, filter === f.key && s.filterChipTxtActive]}>
                                        {f.label}
                                    </Text>
                                    <View style={[s.filterCount, filter === f.key && s.filterCountActive]}>
                                        <Text style={[s.filterCountTxt, filter === f.key && { color: '#fff' }]}>{count}</Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>

                    <TouchableOpacity style={s.sortBtn} onPress={() => setShowSort(p => !p)}>
                        <Ionicons name="funnel-outline" size={13} color={C.primary} />
                        <Text style={s.sortBtnTxt}>Ordenar</Text>
                    </TouchableOpacity>
                </View>
            )}

            {/* Opciones de ordenamiento */}
            {showSort && (
                <View style={s.sortOptions}>
                    {SORT_OPTIONS.map(opt => (
                        <TouchableOpacity
                            key={opt.key}
                            style={[s.sortOption, sort === opt.key && s.sortOptionActive]}
                            onPress={() => { setSort(opt.key); setShowSort(false); }}
                        >
                            <Text style={[s.sortOptionTxt, sort === opt.key && s.sortOptionTxtActive]}>{opt.label}</Text>
                            {sort === opt.key && <Ionicons name="checkmark" size={15} color={C.primary} />}
                        </TouchableOpacity>
                    ))}
                </View>
            )}

            {/* ── Lista ── */}
            <FlatList
                data={sorted}
                keyExtractor={(item) => item.id.toString()}
                renderItem={renderItem}
                contentContainerStyle={s.list}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => { setRefreshing(true); fetchOrders(); }}
                        colors={[C.primary]}
                        tintColor={C.primary}
                    />
                }
                ListEmptyComponent={
                    <View style={s.empty}>
                        <View style={s.emptyIconWrap}>
                            <Ionicons name="bag-outline" size={40} color={C.primary} />
                        </View>
                        <Text style={s.emptyTitle}>
                            {filter === 'all' ? 'Sin compras aún' : `Sin órdenes ${getStatus(filter).label?.toLowerCase()}s`}
                        </Text>
                        <Text style={s.emptySub}>
                            {filter === 'all'
                                ? 'Explora los productos y realiza tu primera compra'
                                : 'Cambia el filtro para ver otras órdenes'}
                        </Text>
                        {filter !== 'all' && (
                            <TouchableOpacity style={s.emptyBtn} onPress={() => setFilter('all')}>
                                <Text style={s.emptyBtnTxt}>Ver todas las órdenes</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                }
            />
        </SafeAreaView>
    );
}

const s = StyleSheet.create({
    safe:     { flex: 1, backgroundColor: C.bg },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },

    // Header
    header:      { backgroundColor: C.header, paddingHorizontal: 20, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle: { color: '#fff', fontSize: 20, fontWeight: '700' },
    headerSub:   { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 2 },
    totalBadge:  { backgroundColor: 'rgba(74,144,217,0.2)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7, alignItems: 'flex-end', borderWidth: 1, borderColor: C.priBorder },
    totalLabel:  { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '600' },
    totalAmount: { color: '#fff', fontSize: 15, fontWeight: '700' },

    // Stats — mismo estilo fijo que MyListings
    statsRow: { flexDirection: 'row', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 2, gap: 8 },
    statCard: {
        flex: 1, height: 68,
        backgroundColor: C.surface,
        borderRadius: 14,
        borderWidth: 1, borderColor: C.border,
        alignItems: 'center', justifyContent: 'center',
        gap: 2,
        shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2,
    },
    statNum: { fontSize: 17, fontWeight: '800' },
    statLbl: { fontSize: 9,  color: C.muted, fontWeight: '600' },

    // Controls
    controlsBar: { flexDirection: 'row', alignItems: 'center', paddingRight: 14 },
    filterRow:   { paddingHorizontal: 14, paddingVertical: 10, gap: 8, flexDirection: 'row' },
    filterChip:          { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 22, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
    filterChipActive:    { backgroundColor: C.primary, borderColor: C.primary },
    filterChipTxt:       { fontSize: 12, fontWeight: '600', color: C.mid },
    filterChipTxtActive: { color: '#fff' },
    filterCount:         { backgroundColor: C.surfaceAlt, borderRadius: 10, minWidth: 18, paddingHorizontal: 5, paddingVertical: 1, alignItems: 'center' },
    filterCountActive:   { backgroundColor: 'rgba(255,255,255,0.25)' },
    filterCountTxt:      { fontSize: 11, fontWeight: '700', color: C.mid },

    sortBtn:    { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: C.surface, borderRadius: 22, borderWidth: 1, borderColor: C.border },
    sortBtnTxt: { fontSize: 12, fontWeight: '600', color: C.primary },

    sortOptions:         { backgroundColor: C.surface, marginHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: C.border, overflow: 'hidden', marginBottom: 4 },
    sortOption:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.border },
    sortOptionActive:    { backgroundColor: C.primaryDim },
    sortOptionTxt:       { fontSize: 13, color: C.mid, fontWeight: '500' },
    sortOptionTxtActive: { color: C.primary, fontWeight: '700' },

    list: { padding: 14, paddingBottom: 120, gap: 12 },

    // Card
    card: { backgroundColor: C.surface, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: C.border, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },

    cardHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, backgroundColor: C.surfaceAlt, borderBottomWidth: 1, borderBottomColor: C.border },
    orderIdRow:  { flexDirection: 'row', alignItems: 'center', gap: 5 },
    orderId:     { fontSize: 12, color: C.muted, fontWeight: '600' },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    orderDate:   { fontSize: 11, color: C.muted },
    badge:       { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
    badgeTxt:    { fontSize: 10, fontWeight: '700' },

    productRow: { flexDirection: 'row', padding: 14, gap: 12 },
    imgWrap:    { position: 'relative' },
    img:        { width: 88, height: 96, borderRadius: 10, resizeMode: 'cover' },
    imgPlaceholder: { width: 88, height: 96, borderRadius: 10, backgroundColor: C.primaryDim, justifyContent: 'center', alignItems: 'center' },
    conditionBadge: { position: 'absolute', bottom: 4, left: 4, backgroundColor: 'rgba(30,42,56,0.7)', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 },
    conditionTxt:   { color: '#fff', fontSize: 9, fontWeight: '700' },

    productDetails: { flex: 1, gap: 5, justifyContent: 'center' },
    productTitle:   { fontSize: 14, fontWeight: '700', color: C.dark, lineHeight: 20 },
    categoryRow:    { flexDirection: 'row', alignItems: 'center', gap: 4 },
    categoryTxt:    { fontSize: 11, color: C.muted },
    price:          { fontSize: 19, fontWeight: '800', color: C.primary },
    deliveryRow:    { flexDirection: 'row', alignItems: 'center', gap: 4 },
    deliveryTxt:    { fontSize: 11, color: C.green, fontWeight: '600' },

    divider: { height: 1, backgroundColor: C.border, marginHorizontal: 14 },

    sellerRow:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 11 },
    sellerLeft:     { flexDirection: 'row', alignItems: 'center', gap: 10 },
    sellerAvatar:   { width: 34, height: 34, borderRadius: 17, resizeMode: 'cover' },
    sellerAvatarPh: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.primaryDim, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.priBorder },
    sellerAvatarTxt:{ fontSize: 13, fontWeight: '700', color: C.primary },
    sellerLabel:    { fontSize: 10, color: C.muted, fontWeight: '500' },
    sellerName:     { fontSize: 13, fontWeight: '600', color: C.dark },

    notesRow:  { flexDirection: 'row', alignItems: 'flex-start', gap: 7, marginHorizontal: 14, marginBottom: 8, backgroundColor: C.amberDim, borderRadius: 8, padding: 9, borderWidth: 1, borderColor: 'rgba(246,166,35,0.2)' },
    notesText: { fontSize: 12, color: C.mid, flex: 1, fontStyle: 'italic', lineHeight: 18 },

    actionsRow:   { flexDirection: 'row', gap: 8, padding: 14, paddingTop: 4 },
    btnOutline:   { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 12, borderWidth: 1, borderColor: C.priBorder, backgroundColor: C.primaryDim },
    btnOutlineTxt:{ fontSize: 13, fontWeight: '700', color: C.primary },
    btnPrimary:   { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 12, backgroundColor: C.primary },
    btnPrimaryTxt:{ fontSize: 13, fontWeight: '700', color: '#fff' },

    // Empty
    empty:        { alignItems: 'center', paddingTop: 60, paddingHorizontal: 36, gap: 12 },
    emptyIconWrap:{ width: 80, height: 80, borderRadius: 40, backgroundColor: C.primaryDim, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.priBorder },
    emptyTitle:   { fontSize: 18, fontWeight: '700', color: C.dark },
    emptySub:     { fontSize: 14, color: C.muted, textAlign: 'center', lineHeight: 22 },
    emptyBtn:     { backgroundColor: C.primary, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 14, marginTop: 4 },
    emptyBtnTxt:  { color: '#fff', fontSize: 14, fontWeight: '700' },
});
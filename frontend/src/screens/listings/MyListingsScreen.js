// @ts-nocheck
import React, { useState, useCallback } from 'react';
import {
    View, Text, FlatList, TouchableOpacity, StyleSheet,
    ActivityIndicator, Alert, Image, RefreshControl,
    Modal, Pressable, ScrollView, Platform, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../services/supabaseClient';

// ─── Sistema Responsive ────────────────────────────────────────────────────────
const { width: SW, height: SH } = Dimensions.get('window');
const BASE_W = 390;
const scale  = (n) => Math.round((SW / BASE_W) * n);
const vs     = (n) => Math.round((SH / 844)   * n);
const fs     = (n) => Math.min(scale(n), n * 1.35);

// ─── Paleta ────────────────────────────────────────────────────────────────────
const C = {
    bg:         '#F0F4F8',
    surface:    '#FFFFFF',
    surfaceAlt: '#E8EDF3',
    primary:    '#4A90D9',
    primaryDim: 'rgba(74,144,217,0.10)',
    priBorder:  'rgba(74,144,217,0.25)',
    dark:       '#1E2A38',
    mid:        '#4A5568',
    muted:      '#90A0B4',
    border:     '#DDE3EC',
    red:        '#E05C5C',
    redDim:     'rgba(224,92,92,0.10)',
    green:      '#27AE60',
    greenDim:   'rgba(39,174,96,0.10)',
    amber:      '#F6A623',
    amberDim:   'rgba(246,166,35,0.10)',
    overlay:    'rgba(15,25,35,0.55)',
    header:     '#1A2B4B',
};

const STATUS_MAP = {
    active: { label: 'Activa',   color: C.green,  bg: C.greenDim,  icon: 'checkmark-circle' },
    sold:   { label: 'Vendida',  color: C.red,    bg: C.redDim,    icon: 'lock-closed'      },
    paused: { label: 'Pausada',  color: C.amber,  bg: C.amberDim,  icon: 'pause-circle'     },
};
const getStatus = (s) => STATUS_MAP[s] ?? { label: s, color: C.muted, bg: C.surfaceAlt, icon: 'ellipse' };

// ─── FILTROS — definición ─────────────────────────────────────────────────────
const FILTERS = [
    { key: 'all',    label: 'Todas'    },
    { key: 'active', label: 'Activas'  },
    { key: 'sold',   label: 'Vendidas' },
    { key: 'paused', label: 'Pausadas' },
];

// ─── Tarjeta de publicación ───────────────────────────────────────────────────
function ListingCard({ item, onMenu, onEdit, onDetail }) {
    const st     = getStatus(item.status);
    const isSold = item.status === 'sold';
    const isPaused = item.status === 'paused';

    return (
        <View style={s.card}>
            {/* Imagen lateral */}
            <View style={s.imgWrap}>
                {item.image_url
                    ? <Image source={{ uri: item.image_url }} style={s.cardImg} />
                    : (
                        <View style={s.cardImgPh}>
                            <Ionicons name="image-outline" size={scale(28)} color={C.muted} />
                        </View>
                    )
                }
                {/* Overlays de estado */}
                {isSold && (
                    <View style={s.soldOverlay}>
                        <Text style={s.soldStamp}>VENDIDO</Text>
                    </View>
                )}
                {isPaused && !isSold && (
                    <View style={s.pausedOverlay}>
                        <Ionicons name="pause-circle" size={scale(24)} color={C.amber} />
                    </View>
                )}
                {item.featured && (
                    <View style={s.featuredPin}>
                        <Ionicons name="star" size={scale(8)} color="#fff" />
                    </View>
                )}
            </View>

            {/* Cuerpo */}
            <View style={s.cardBody}>
                {/* Título + menú */}
                <View style={s.titleRow}>
                    <Text style={s.cardTitle} numberOfLines={2}>{item.title}</Text>
                    <TouchableOpacity
                        style={s.menuBtn}
                        onPress={() => onMenu(item)}
                        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    >
                        <Ionicons name="ellipsis-vertical" size={scale(18)} color={C.muted} />
                    </TouchableOpacity>
                </View>

                {/* Precio */}
                <Text style={[s.cardPrice, isSold && s.cardPriceSold]}>
                    Bs. {parseFloat(item.price).toFixed(0)}
                </Text>

                {/* Badge de estado */}
                <View style={[s.statusBadge, { backgroundColor: st.bg }]}>
                    <Ionicons name={st.icon} size={scale(11)} color={st.color} />
                    <Text style={[s.statusTxt, { color: st.color }]}>{st.label}</Text>
                    {typeof item.views === 'number' && item.views > 0 && (
                        <View style={s.viewsGroup}>
                            <Ionicons name="eye-outline" size={scale(10)} color={C.muted} />
                            <Text style={s.viewsTxt}>{item.views}</Text>
                        </View>
                    )}
                </View>

                {/* Acciones */}
                {!isSold ? (
                    <View style={s.actionRow}>
                        <TouchableOpacity style={s.btnEdit} onPress={() => onEdit(item)}>
                            <Ionicons name="pencil" size={scale(13)} color={C.primary} />
                            <Text style={s.btnEditTxt}>Editar</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={s.btnView} onPress={() => onDetail(item)}>
                            <Ionicons name="eye-outline" size={scale(13)} color={C.mid} />
                            <Text style={s.btnViewTxt}>Ver</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <TouchableOpacity style={s.btnViewFull} onPress={() => onDetail(item)}>
                        <Ionicons name="eye-outline" size={scale(13)} color={C.mid} />
                        <Text style={s.btnViewTxt}>Ver publicación</Text>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
}

// ─── Bottom Sheet de acciones ─────────────────────────────────────────────────
function ActionSheet({ item, onClose, onEdit, onDetail, onToggle, onMarkSold, onDelete }) {
    if (!item) return null;
    const st = getStatus(item.status);

    const actions = [
        {
            icon: 'eye-outline',
            label: 'Ver publicación',
            show: true,
            onPress: () => { onClose(); onDetail(item); },
        },
        {
            icon: 'pencil-outline',
            label: 'Editar',
            show: item.status !== 'sold',
            onPress: () => { onClose(); onEdit(item); },
        },
        {
            icon: item.status === 'paused' ? 'play-circle-outline' : 'pause-circle-outline',
            label: item.status === 'paused' ? 'Reactivar publicación' : 'Pausar publicación',
            show: item.status !== 'sold',
            onPress: () => { onClose(); onToggle(item); },
        },
        {
            icon: 'checkmark-done-circle-outline',
            label: 'Marcar como vendido',
            show: item.status === 'active',
            onPress: () => { onClose(); onMarkSold(item); },
        },
        {
            icon: 'trash-outline',
            label: 'Eliminar publicación',
            show: true,
            danger: true,
            onPress: () => { onClose(); onDelete(item.id); },
        },
    ].filter(a => a.show);

    return (
        <Modal visible transparent animationType="slide" onRequestClose={onClose}>
            <Pressable style={s.modalBackdrop} onPress={onClose}>
                <Pressable style={s.bottomSheet} onPress={() => {}}>
                    <View style={s.sheetHandle} />

                    {/* Preview del ítem */}
                    <View style={s.sheetPreview}>
                        <View style={s.sheetPreviewImg}>
                            {item.image_url
                                ? <Image source={{ uri: item.image_url }} style={s.sheetImg} />
                                : <Ionicons name="image-outline" size={scale(18)} color={C.muted} />
                            }
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={s.sheetPreviewTitle} numberOfLines={1}>{item.title}</Text>
                            <Text style={s.sheetPreviewPrice}>Bs. {parseFloat(item.price).toFixed(0)}</Text>
                        </View>
                        <View style={[s.statusBadge, { backgroundColor: st.bg }]}>
                            <Text style={[s.statusTxt, { color: st.color }]}>{st.label}</Text>
                        </View>
                    </View>

                    {/* Separador */}
                    <View style={s.sheetDivider} />

                    {/* Acciones */}
                    {actions.map((action, i) => (
                        <TouchableOpacity
                            key={action.label}
                            style={[
                                s.sheetAction,
                                i < actions.length - 1 && s.sheetActionBorder,
                                action.danger && s.sheetActionDanger,
                            ]}
                            onPress={action.onPress}
                            activeOpacity={0.7}
                        >
                            <View style={[s.sheetIconWrap, action.danger && { backgroundColor: C.redDim }]}>
                                <Ionicons
                                    name={action.icon}
                                    size={scale(20)}
                                    color={action.danger ? C.red : C.dark}
                                />
                            </View>
                            <Text style={[s.sheetActionTxt, action.danger && s.sheetActionTxtDanger]}>
                                {action.label}
                            </Text>
                            {!action.danger && (
                                <Ionicons name="chevron-forward" size={scale(14)} color={C.border} style={{ marginLeft: 'auto' }} />
                            )}
                        </TouchableOpacity>
                    ))}

                    {/* Cancelar */}
                    <TouchableOpacity style={s.sheetCancel} onPress={onClose} activeOpacity={0.8}>
                        <Text style={s.sheetCancelTxt}>Cancelar</Text>
                    </TouchableOpacity>
                </Pressable>
            </Pressable>
        </Modal>
    );
}

// ─── SCREEN PRINCIPAL ─────────────────────────────────────────────────────────
export default function MyListingsScreen({ navigation }) {
    const [listings,   setListings]   = useState([]);
    const [loading,    setLoading]    = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [filter,     setFilter]     = useState('all');
    const [menuItem,   setMenuItem]   = useState(null);

    useFocusEffect(useCallback(() => { fetchMyListings(); }, []));

    const fetchMyListings = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            const { data, error } = await supabase
                .from('listings')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false });
            if (error) throw error;
            setListings(data || []);
        } catch (e) {
            console.log('MyListings error:', e.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const goToCreate = () => navigation?.navigate('CreateListingScreen');
    const goToEdit   = (item) => navigation?.navigate('EditListingScreen',   { listing: item });
    const goToDetail = (item) => navigation?.navigate('ListingDetailScreen', { listing: item });

    const handleDelete = (id) => {
        Alert.alert('¿Eliminar publicación?', 'Esta acción no se puede deshacer.', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Eliminar', style: 'destructive',
                onPress: async () => {
                    const { error } = await supabase.from('listings').delete().eq('id', id);
                    if (error) { Alert.alert('Error', 'No se pudo eliminar.'); return; }
                    setListings(prev => prev.filter(l => l.id !== id));
                },
            },
        ]);
    };

    const handleToggleStatus = async (item) => {
        if (item.status === 'sold') return;
        const newStatus = item.status === 'active' ? 'paused' : 'active';
        const { error } = await supabase.from('listings').update({ status: newStatus }).eq('id', item.id);
        if (error) { Alert.alert('Error', 'No se pudo actualizar.'); return; }
        setListings(prev => prev.map(l => l.id === item.id ? { ...l, status: newStatus } : l));
    };

    const handleMarkSold = (item) => {
        Alert.alert('¿Marcar como vendido?', 'El producto dejará de aparecer como disponible.', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Confirmar',
                onPress: async () => {
                    const { error } = await supabase.from('listings').update({ status: 'sold' }).eq('id', item.id);
                    if (error) { Alert.alert('Error', 'No se pudo actualizar.'); return; }
                    setListings(prev => prev.map(l => l.id === item.id ? { ...l, status: 'sold' } : l));
                },
            },
        ]);
    };

    const counts = {
        all:    listings.length,
        active: listings.filter(l => l.status === 'active').length,
        sold:   listings.filter(l => l.status === 'sold').length,
        paused: listings.filter(l => l.status === 'paused').length,
    };

    const displayed = filter === 'all' ? listings : listings.filter(l => l.status === filter);

    // ── Loading ──────────────────────────────────────────────────────────────
    if (loading) {
        return (
            <SafeAreaView style={s.safe} edges={['top']}>
                <View style={s.header}>
                    <Text style={s.headerTitle}>Mis publicaciones</Text>
                </View>
                <View style={s.centered}>
                    <ActivityIndicator size="large" color={C.primary} />
                    <Text style={s.loadingTxt}>Cargando...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={s.safe} edges={['top']}>

            {/* ── Header ── */}
            <View style={s.header}>
                <View style={{ flex: 1 }}>
                    <Text style={s.headerTitle}>Mis publicaciones</Text>
                    <Text style={s.headerSub}>{listings.length} publicación{listings.length !== 1 ? 'es' : ''}</Text>
                </View>
                <TouchableOpacity style={s.newBtn} onPress={goToCreate} activeOpacity={0.85}>
                    <Ionicons name="add" size={scale(17)} color="#fff" />
                    <Text style={s.newBtnTxt}>Nueva</Text>
                </TouchableOpacity>
            </View>

            {/* ── Stats row ── */}
            {listings.length > 0 && (
                <View style={s.statsRow}>
                    {[
                        { label: 'Activas',  value: counts.active, color: C.green,   icon: 'checkmark-circle-outline' },
                        { label: 'Vendidas', value: counts.sold,   color: C.red,     icon: 'lock-closed-outline'      },
                        { label: 'Pausadas', value: counts.paused, color: C.amber,   icon: 'pause-circle-outline'     },
                        { label: 'Total',    value: counts.all,    color: C.primary, icon: 'layers-outline'           },
                    ].map(({ label, value, color, icon }) => (
                        <View key={label} style={s.statCard}>
                            <Ionicons name={icon} size={scale(14)} color={color} />
                            <Text style={[s.statNum, { color }]}>{value}</Text>
                            <Text style={s.statLbl}>{label}</Text>
                        </View>
                    ))}
                </View>
            )}

            {/* ── Filtros ── */}
            {listings.length > 0 && (
                <View style={s.filterWrap}>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={s.filterContent}
                    >
                        {FILTERS.map(f => {
                            const active = filter === f.key;
                            const count  = counts[f.key];
                            return (
                                <TouchableOpacity
                                    key={f.key}
                                    style={[s.filterChip, active && s.filterChipActive]}
                                    onPress={() => setFilter(f.key)}
                                    activeOpacity={0.8}
                                >
                                    <Text style={[s.filterLabel, active && s.filterLabelActive]}>
                                        {f.label}
                                    </Text>
                                    <View style={[s.filterBubble, active && s.filterBubbleActive]}>
                                        <Text style={[s.filterBubbleTxt, active && s.filterBubbleTxtActive]}>
                                            {count}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>
            )}

            {/* ── Lista ── */}
            <FlatList
                data={displayed}
                keyExtractor={item => item.id.toString()}
                renderItem={({ item }) => (
                    <ListingCard
                        item={item}
                        onMenu={setMenuItem}
                        onEdit={goToEdit}
                        onDetail={goToDetail}
                    />
                )}
                contentContainerStyle={s.list}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => { setRefreshing(true); fetchMyListings(); }}
                        colors={[C.primary]}
                        tintColor={C.primary}
                    />
                }
                ListEmptyComponent={
                    <View style={s.empty}>
                        <View style={s.emptyIconWrap}>
                            <Ionicons name="storefront-outline" size={scale(38)} color={C.muted} />
                        </View>
                        <Text style={s.emptyTitle}>
                            {filter === 'all' ? 'Sin publicaciones aún' : `Sin publicaciones ${getStatus(filter).label?.toLowerCase()}`}
                        </Text>
                        <Text style={s.emptyTxt}>
                            {filter === 'all'
                                ? 'Publica tu primer producto y empieza a vender'
                                : 'Cambia el filtro para ver otras publicaciones'}
                        </Text>
                        {filter === 'all' && (
                            <TouchableOpacity style={s.emptyBtn} onPress={goToCreate} activeOpacity={0.85}>
                                <Ionicons name="add-circle-outline" size={scale(15)} color="#fff" />
                                <Text style={s.emptyBtnTxt}>Crear publicación</Text>
                            </TouchableOpacity>
                        )}
                        {filter !== 'all' && (
                            <TouchableOpacity style={s.emptyBtnSecondary} onPress={() => setFilter('all')} activeOpacity={0.85}>
                                <Text style={s.emptyBtnSecondaryTxt}>Ver todas</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                }
            />

            {/* ── Bottom Sheet ── */}
            <ActionSheet
                item={menuItem}
                onClose={() => setMenuItem(null)}
                onEdit={goToEdit}
                onDetail={goToDetail}
                onToggle={handleToggleStatus}
                onMarkSold={handleMarkSold}
                onDelete={handleDelete}
            />
        </SafeAreaView>
    );
}

// ─── Estilos Responsive ───────────────────────────────────────────────────────
const s = StyleSheet.create({
    safe:       { flex: 1, backgroundColor: C.bg },
    centered:   { flex: 1, justifyContent: 'center', alignItems: 'center', gap: scale(12) },
    loadingTxt: { color: C.muted, fontSize: fs(14) },

    // ── Header
    header: {
        backgroundColor:   C.header,
        paddingHorizontal: scale(18),
        paddingTop:        scale(14),
        paddingBottom:     scale(16),
        flexDirection:     'row',
        alignItems:        'center',
        justifyContent:    'space-between',
    },
    headerTitle: { color: '#fff', fontSize: fs(20), fontWeight: '800' },
    headerSub:   { color: 'rgba(255,255,255,0.45)', fontSize: fs(11), marginTop: scale(2) },
    newBtn: {
        flexDirection:    'row',
        alignItems:       'center',
        gap:              scale(5),
        backgroundColor:  C.primary,
        paddingHorizontal: scale(16),
        paddingVertical:  scale(10),
        borderRadius:     scale(22),
    },
    newBtnTxt: { color: '#fff', fontSize: fs(13), fontWeight: '700' },

    // ── Stats
    statsRow: {
        flexDirection:    'row',
        paddingHorizontal: scale(14),
        paddingTop:       scale(12),
        paddingBottom:    scale(4),
        gap:              scale(8),
    },
    statCard: {
        flex:            1,
        height:          vs(64),
        backgroundColor: C.surface,
        borderRadius:    scale(12),
        borderWidth:     1,
        borderColor:     C.border,
        alignItems:      'center',
        justifyContent:  'center',
        gap:             scale(2),
        elevation:       1,
        shadowColor:     '#000',
        shadowOpacity:   0.04,
        shadowRadius:    3,
        shadowOffset:    { width: 0, height: 1 },
    },
    statNum: { fontSize: fs(16), fontWeight: '800' },
    statLbl: { fontSize: fs(9),  color: C.muted, fontWeight: '600' },

    // ── Filtros
    filterWrap:    { backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.border },
    filterContent: { paddingHorizontal: scale(14), paddingVertical: scale(8), gap: scale(7) },
    filterChip: {
        flexDirection:    'row',
        alignItems:       'center',
        gap:              scale(5),
        paddingHorizontal: scale(12),
        paddingVertical:  scale(6),
        borderRadius:     scale(20),
        backgroundColor:  C.bg,
        borderWidth:      1.5,
        borderColor:      C.border,
    },
    filterChipActive:       { backgroundColor: C.primary, borderColor: C.primary },
    filterLabel:            { fontSize: fs(12), fontWeight: '600', color: C.mid },
    filterLabelActive:      { color: '#fff' },
    filterBubble: {
        backgroundColor:  C.surfaceAlt,
        borderRadius:     scale(10),
        minWidth:         scale(19),
        height:           scale(19),
        paddingHorizontal: scale(4),
        alignItems:       'center',
        justifyContent:   'center',
    },
    filterBubbleActive:    { backgroundColor: 'rgba(255,255,255,0.28)' },
    filterBubbleTxt:       { fontSize: fs(10), fontWeight: '700', color: C.mid },
    filterBubbleTxtActive: { color: '#fff' },

    // ── Lista
    list: {
        paddingHorizontal: scale(14),
        paddingTop:        scale(10),
        paddingBottom:     vs(120),
        gap:               scale(10),
    },

    // ── Tarjeta
    card: {
        backgroundColor: C.surface,
        borderRadius:    scale(14),
        overflow:        'hidden',
        flexDirection:   'row',
        borderWidth:     1,
        borderColor:     C.border,
        elevation:       2,
        shadowColor:     '#000',
        shadowOpacity:   0.05,
        shadowRadius:    5,
        shadowOffset:    { width: 0, height: 2 },
        height:          scale(150),   // altura fija — evita estiramiento en Android
    },
    imgWrap: {
        width:    scale(100),
        height:   scale(110),
        position: 'relative',
    },
    cardImg: {
        width:      scale(100),
        height:     scale(150),
        resizeMode: 'cover',
    },
    cardImgPh: {
        width:           scale(100),
        height:          scale(110),
        backgroundColor: C.surfaceAlt,
        justifyContent:  'center',
        alignItems:      'center',
    },

    // Overlays sobre imagen
    soldOverlay: {
        position:        'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(30,42,56,0.55)',
        justifyContent:  'center',
        alignItems:      'center',
    },
    soldStamp: {
        color:            '#fff',
        fontSize:         fs(8),
        fontWeight:       '900',
        letterSpacing:    1.5,
        borderWidth:      1.5,
        borderColor:      '#fff',
        paddingHorizontal: scale(6),
        paddingVertical:  scale(3),
        borderRadius:     scale(3),
        transform:        [{ rotate: '-18deg' }],
    },
    pausedOverlay: {
        position:        'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(246,166,35,0.12)',
        justifyContent:  'center',
        alignItems:      'center',
    },
    featuredPin: {
        position:        'absolute',
        top:             scale(7),
        left:            scale(7),
        backgroundColor: C.amber,
        borderRadius:    scale(8),
        width:           scale(18),
        height:          scale(18),
        justifyContent:  'center',
        alignItems:      'center',
    },

    // Cuerpo de tarjeta
    cardBody: {
        flex:    1,
        padding: scale(11),
        gap:     scale(6),
    },
    titleRow: {
        flexDirection: 'row',
        alignItems:    'flex-start',
        gap:           scale(4),
    },
    cardTitle: {
        flex:       1,
        fontSize:   fs(13),
        fontWeight: '700',
        color:      C.dark,
        lineHeight: fs(18),
    },
    menuBtn: { padding: scale(2), marginTop: -scale(2) },

    cardPrice:     { fontSize: fs(17), fontWeight: '800', color: C.primary },
    cardPriceSold: { color: C.muted, textDecorationLine: 'line-through', fontSize: fs(14) },

    statusBadge: {
        flexDirection:    'row',
        alignItems:       'center',
        gap:              scale(4),
        paddingHorizontal: scale(8),
        paddingVertical:  scale(4),
        borderRadius:     scale(20),
        alignSelf:        'flex-start',
    },
    statusTxt:   { fontSize: fs(10), fontWeight: '700' },
    viewsGroup: {
        flexDirection:  'row',
        alignItems:     'center',
        gap:            scale(3),
        marginLeft:     scale(6),
        paddingLeft:    scale(6),
        borderLeftWidth: 1,
        borderLeftColor: C.border,
    },
    viewsTxt: { fontSize: fs(10), color: C.muted },

    actionRow: { flexDirection: 'row', gap: scale(7), marginTop: scale(2) },
    btnEdit: {
        flex:             1,
        flexDirection:    'row',
        alignItems:       'center',
        justifyContent:   'center',
        gap:              scale(5),
        paddingVertical:  scale(8),
        backgroundColor:  C.primaryDim,
        borderRadius:     scale(9),
        borderWidth:      1,
        borderColor:      C.priBorder,
    },
    btnEditTxt: { fontSize: fs(12), fontWeight: '700', color: C.primary },
    btnView: {
        flex:             1,
        flexDirection:    'row',
        alignItems:       'center',
        justifyContent:   'center',
        gap:              scale(5),
        paddingVertical:  scale(8),
        backgroundColor:  C.surfaceAlt,
        borderRadius:     scale(9),
        borderWidth:      1,
        borderColor:      C.border,
    },
    btnViewTxt:  { fontSize: fs(12), fontWeight: '600', color: C.mid },
    btnViewFull: {
        flexDirection:    'row',
        alignItems:       'center',
        justifyContent:   'center',
        gap:              scale(5),
        paddingVertical:  scale(8),
        backgroundColor:  C.surfaceAlt,
        borderRadius:     scale(9),
        borderWidth:      1,
        borderColor:      C.border,
        marginTop:        scale(2),
    },

    // ── Empty state
    empty: {
        alignItems:       'center',
        paddingTop:       vs(60),
        paddingHorizontal: scale(40),
        gap:              scale(12),
    },
    emptyIconWrap: {
        width:           scale(72),
        height:          scale(72),
        borderRadius:    scale(36),
        backgroundColor: C.surface,
        borderWidth:     1,
        borderColor:     C.border,
        justifyContent:  'center',
        alignItems:      'center',
    },
    emptyTitle:  { fontSize: fs(17), fontWeight: '800', color: C.dark },
    emptyTxt:    { fontSize: fs(13), color: C.muted, textAlign: 'center', lineHeight: fs(21) },
    emptyBtn: {
        flexDirection:    'row',
        alignItems:       'center',
        gap:              scale(7),
        backgroundColor:  C.primary,
        paddingHorizontal: scale(22),
        paddingVertical:  scale(12),
        borderRadius:     scale(12),
        marginTop:        scale(4),
    },
    emptyBtnTxt: { color: '#fff', fontSize: fs(14), fontWeight: '700' },
    emptyBtnSecondary: {
        paddingHorizontal: scale(22),
        paddingVertical:  scale(12),
        borderRadius:     scale(12),
        borderWidth:      1.5,
        borderColor:      C.primary,
        marginTop:        scale(4),
    },
    emptyBtnSecondaryTxt: { color: C.primary, fontSize: fs(14), fontWeight: '700' },

    // ── Modal / Bottom Sheet
    modalBackdrop: {
        flex:            1,
        backgroundColor: C.overlay,
        justifyContent:  'flex-end',
    },
    bottomSheet: {
        backgroundColor:      C.surface,
        borderTopLeftRadius:  scale(24),
        borderTopRightRadius: scale(24),
        paddingBottom:        Platform.OS === 'android' ? scale(20) : scale(34),
        overflow:             'hidden',
    },
    sheetHandle: {
        width:        scale(40),
        height:       scale(4),
        backgroundColor: C.border,
        borderRadius:  scale(2),
        alignSelf:    'center',
        marginTop:    scale(12),
        marginBottom: scale(10),
    },
    sheetPreview: {
        flexDirection:    'row',
        alignItems:       'center',
        gap:              scale(12),
        paddingHorizontal: scale(18),
        paddingVertical:  scale(12),
    },
    sheetPreviewImg: {
        width:           scale(46),
        height:          scale(46),
        borderRadius:    scale(10),
        backgroundColor: C.surfaceAlt,
        overflow:        'hidden',
        justifyContent:  'center',
        alignItems:      'center',
        borderWidth:     1,
        borderColor:     C.border,
    },
    sheetImg:          { width: scale(46), height: scale(46), resizeMode: 'cover' },
    sheetPreviewTitle: { fontSize: fs(14), fontWeight: '700', color: C.dark },
    sheetPreviewPrice: { fontSize: fs(12), color: C.mid, marginTop: scale(2) },
    sheetDivider:      { height: 1, backgroundColor: C.border, marginHorizontal: scale(18) },

    sheetAction: {
        flexDirection:    'row',
        alignItems:       'center',
        gap:              scale(14),
        paddingHorizontal: scale(18),
        paddingVertical:  scale(14),
    },
    sheetActionBorder:  { borderBottomWidth: 1, borderBottomColor: C.border },
    sheetActionDanger:  { backgroundColor: 'rgba(224,92,92,0.05)' },
    sheetIconWrap: {
        width:           scale(36),
        height:          scale(36),
        borderRadius:    scale(10),
        backgroundColor: C.surfaceAlt,
        justifyContent:  'center',
        alignItems:      'center',
    },
    sheetActionTxt:       { fontSize: fs(15), color: C.dark, fontWeight: '500', flex: 1 },
    sheetActionTxtDanger: { color: C.red },

    sheetCancel: {
        marginHorizontal: scale(14),
        marginTop:        scale(10),
        paddingVertical:  scale(14),
        backgroundColor:  C.surfaceAlt,
        borderRadius:     scale(12),
        alignItems:       'center',
        borderWidth:      1,
        borderColor:      C.border,
    },
    sheetCancelTxt: { fontSize: fs(15), fontWeight: '700', color: C.mid },
});
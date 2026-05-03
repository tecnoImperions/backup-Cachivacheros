// @ts-nocheck
import React, { useState, useCallback } from 'react';
import {
    View, Text, FlatList, TouchableOpacity, StyleSheet,
    ActivityIndicator, Alert, Image, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../../services/supabaseClient';

const C = {
    bg:         '#F0F4F8',
    surface:    '#FFFFFF',
    primary:    '#4A90D9',
    primaryDim: '#D6E8F7',
    dark:       '#1E2A38',
    mid:        '#4A5568',
    muted:      '#90A0B4',
    border:     '#DDE3EC',
    red:        '#E05C5C',
    green:      '#48BB78',
    greenDim:   '#E8F8F0',
    orange:     '#F6A623',
    orangeDim:  '#FFF4E6',
    shadow:     'rgba(30,42,56,0.07)',
};

const STATUS = {
    active: { label: 'Activa',  color: C.green,  bg: C.greenDim,  dot: C.green,  emoji: '🟢' },
    sold:   { label: 'Vendida', color: C.red,     bg: '#FDECEA',   dot: C.red,    emoji: '✅' },
    paused: { label: 'Pausada', color: C.orange,  bg: C.orangeDim, dot: C.orange, emoji: '⏸' },
};
const getStatus = (s) => STATUS[s] ?? { label: s, color: C.muted, bg: C.bg, dot: C.muted, emoji: '⚪' };

export default function MyListingsScreen({ navigation }) {
    const [listings,   setListings]   = useState([]);
    const [loading,    setLoading]    = useState(true);
    const [refreshing, setRefreshing] = useState(false);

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

    const handleDelete = (id) => {
        Alert.alert(
            '¿Eliminar publicación?',
            'Esta acción no se puede deshacer.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Eliminar', style: 'destructive',
                    onPress: async () => {
                        const { error } = await supabase.from('listings').delete().eq('id', id);
                        if (error) { Alert.alert('Error', 'No se pudo eliminar.'); return; }
                        setListings(prev => prev.filter(l => l.id !== id));
                    },
                },
            ]
        );
    };

    const handleToggleStatus = async (item) => {
        if (item.status === 'sold') return;
        const newStatus = item.status === 'active' ? 'paused' : 'active';
        const { error } = await supabase
            .from('listings').update({ status: newStatus }).eq('id', item.id);
        if (error) { Alert.alert('Error', 'No se pudo actualizar.'); return; }
        setListings(prev => prev.map(l => l.id === item.id ? { ...l, status: newStatus } : l));
    };

    const handleMarkSold = (item) => {
        Alert.alert(
            '¿Marcar como vendido?',
            'El producto dejará de aparecer como disponible.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Confirmar',
                    onPress: async () => {
                        const { error } = await supabase
                            .from('listings').update({ status: 'sold' }).eq('id', item.id);
                        if (error) { Alert.alert('Error', 'No se pudo actualizar.'); return; }
                        setListings(prev => prev.map(l => l.id === item.id ? { ...l, status: 'sold' } : l));
                    },
                },
            ]
        );
    };

    const handleEdit = (item) => {
        navigation?.navigate('EditListing', { listing: item });
    };

    const handleView = (item) => {
        navigation?.navigate('ListingDetail', { listing: item });
    };

    const activeCount = listings.filter(l => l.status === 'active').length;
    const soldCount   = listings.filter(l => l.status === 'sold').length;
    const pausedCount = listings.filter(l => l.status === 'paused').length;

    const renderItem = ({ item }) => {
        const st = getStatus(item.status);
        const isSold = item.status === 'sold';
        const isPaused = item.status === 'paused';

        return (
            <View style={s.card}>
                {/* Imagen */}
                <TouchableOpacity onPress={() => handleView(item)} activeOpacity={0.9}>
                    {item.image_url
                        ? <Image source={{ uri: item.image_url }} style={s.cardImg} />
                        : <View style={s.cardImgPh}><Text style={{ fontSize: 28 }}>📦</Text></View>
                    }
                    {isSold && (
                        <View style={s.soldOverlay}>
                            <Text style={s.soldOverlayTxt}>VENDIDO</Text>
                        </View>
                    )}
                </TouchableOpacity>

                {/* Cuerpo */}
                <View style={s.cardBody}>
                    {/* Título + precio */}
                    <TouchableOpacity onPress={() => handleView(item)} activeOpacity={0.85}>
                        <Text style={s.cardTitle} numberOfLines={2}>{item.title}</Text>
                        <Text style={s.cardPrice}>Bs. {parseFloat(item.price).toFixed(2)}</Text>
                    </TouchableOpacity>

                    {/* Meta */}
                    <View style={s.metaRow}>
                        {item.category && (
                            <View style={s.metaBadge}>
                                <Text style={s.metaTxt}>📁 {item.category}</Text>
                            </View>
                        )}
                        {item.location && (
                            <View style={s.metaBadge}>
                                <Text style={s.metaTxt}>📍 {item.location}</Text>
                            </View>
                        )}
                    </View>

                    {/* Status */}
                    <View style={[s.statusBadge, { backgroundColor: st.bg }]}>
                        <View style={[s.statusDot, { backgroundColor: st.dot }]} />
                        <Text style={[s.statusTxt, { color: st.color }]}>{st.label}</Text>
                    </View>

                    {/* Estadísticas */}
                    {typeof item.views === 'number' && (
                        <Text style={s.viewsTxt}>👁 {item.views} visualizaciones</Text>
                    )}

                    {/* Acciones */}
                    <View style={s.actionGrid}>
                        {/* Ver */}
                        <TouchableOpacity style={s.btnView} onPress={() => handleView(item)}>
                            <Text style={s.btnViewTxt}>👁 Ver</Text>
                        </TouchableOpacity>

                        {/* Editar — solo si no está vendido */}
                        {!isSold && (
                            <TouchableOpacity style={s.btnEdit} onPress={() => handleEdit(item)}>
                                <Text style={s.btnEditTxt}>✏️ Editar</Text>
                            </TouchableOpacity>
                        )}

                        {/* Pausar / Activar */}
                        {!isSold && (
                            <TouchableOpacity
                                style={[s.btnToggle, isPaused && s.btnToggleActive]}
                                onPress={() => handleToggleStatus(item)}
                            >
                                <Text style={[s.btnToggleTxt, isPaused && s.btnToggleTxtActive]}>
                                    {isPaused ? '▶ Activar' : '⏸ Pausar'}
                                </Text>
                            </TouchableOpacity>
                        )}

                        {/* Marcar vendido */}
                        {item.status === 'active' && (
                            <TouchableOpacity style={s.btnSold} onPress={() => handleMarkSold(item)}>
                                <Text style={s.btnSoldTxt}>✅ Vendido</Text>
                            </TouchableOpacity>
                        )}

                        {/* Eliminar */}
                        <TouchableOpacity style={s.btnDelete} onPress={() => handleDelete(item.id)}>
                            <Text style={s.btnDeleteTxt}>🗑 Eliminar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        );
    };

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

            {/* Header */}
            <View style={s.header}>
                <View>
                    <Text style={s.headerTitle}>Mis publicaciones</Text>
                    <Text style={s.headerSub}>{listings.length} publicación{listings.length !== 1 ? 'es' : ''} en total</Text>
                </View>
                <TouchableOpacity
                    style={s.newBtn}
                    onPress={() => navigation?.navigate('CreateListing')}
                >
                    <Text style={s.newBtnTxt}>+ Nueva</Text>
                </TouchableOpacity>
            </View>

            {/* Stats */}
            {listings.length > 0 && (
                <View style={s.statsRow}>
                    <View style={s.statCard}>
                        <Text style={[s.statNum, { color: C.green }]}>{activeCount}</Text>
                        <Text style={s.statLbl}>Activas</Text>
                    </View>
                    <View style={s.statCard}>
                        <Text style={[s.statNum, { color: C.red }]}>{soldCount}</Text>
                        <Text style={s.statLbl}>Vendidas</Text>
                    </View>
                    <View style={s.statCard}>
                        <Text style={[s.statNum, { color: C.orange }]}>{pausedCount}</Text>
                        <Text style={s.statLbl}>Pausadas</Text>
                    </View>
                    <View style={s.statCard}>
                        <Text style={[s.statNum, { color: C.primary }]}>{listings.length}</Text>
                        <Text style={s.statLbl}>Total</Text>
                    </View>
                </View>
            )}

            <FlatList
                data={listings}
                keyExtractor={item => item.id.toString()}
                renderItem={renderItem}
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
                        <Text style={{ fontSize: 52 }}>📭</Text>
                        <Text style={s.emptyTitle}>Sin publicaciones</Text>
                        <Text style={s.emptyTxt}>Toca "+ Nueva" para publicar tu primer producto</Text>
                        <TouchableOpacity style={s.emptyBtn} onPress={() => navigation?.navigate('CreateListing')}>
                            <Text style={s.emptyBtnTxt}>+ Crear publicación</Text>
                        </TouchableOpacity>
                    </View>
                }
            />
        </SafeAreaView>
    );
}

const s = StyleSheet.create({
    safe:       { flex: 1, backgroundColor: C.bg },
    centered:   { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
    loadingTxt: { color: C.muted, fontSize: 14 },

    // Header
    header:      { backgroundColor: C.dark, paddingHorizontal: 20, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
    headerSub:   { color: C.muted, fontSize: 12, marginTop: 2 },
    newBtn:      { backgroundColor: C.primary, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20 },
    newBtnTxt:   { color: '#fff', fontSize: 13, fontWeight: '700' },

    // Stats
    statsRow:  { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 14, gap: 10 },
    statCard:  { flex: 1, backgroundColor: C.surface, borderRadius: 14, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: C.border, shadowColor: C.shadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 4, elevation: 2 },
    statNum:   { fontSize: 20, fontWeight: '800' },
    statLbl:   { fontSize: 10, color: C.muted, marginTop: 2, fontWeight: '600' },

    // Lista
    list: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 110, gap: 12 },

    // Card
    card:      { backgroundColor: C.surface, borderRadius: 16, overflow: 'hidden', flexDirection: 'row', borderWidth: 1, borderColor: C.border, shadowColor: C.shadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 6, elevation: 2 },
    cardImg:   { width: 105, height: 'auto', minHeight: 160, resizeMode: 'cover' },
    cardImgPh: { width: 105, minHeight: 160, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' },

    soldOverlay:    { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(30,42,56,0.55)', justifyContent: 'center', alignItems: 'center' },
    soldOverlayTxt: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 2, transform: [{ rotate: '-20deg' }], borderWidth: 2, borderColor: '#fff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3 },

    cardBody:  { flex: 1, padding: 12, gap: 6 },
    cardTitle: { fontSize: 14, fontWeight: '700', color: C.dark, lineHeight: 20 },
    cardPrice: { fontSize: 18, fontWeight: '800', color: C.red },

    metaRow:   { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
    metaBadge: { backgroundColor: C.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: C.border },
    metaTxt:   { fontSize: 10, color: C.muted, fontWeight: '600' },

    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
    statusDot:   { width: 7, height: 7, borderRadius: 3.5 },
    statusTxt:   { fontSize: 11, fontWeight: '700' },

    viewsTxt: { fontSize: 11, color: C.muted },

    // Grilla de acciones 2×N
    actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },

    btnView:       { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: C.primaryDim, borderWidth: 1, borderColor: C.primary },
    btnViewTxt:    { fontSize: 11, fontWeight: '700', color: C.primary },

    btnEdit:       { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#D4A017' },
    btnEditTxt:    { fontSize: 11, fontWeight: '700', color: '#B7860B' },

    btnToggle:         { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: C.bg, borderWidth: 1, borderColor: C.border },
    btnToggleActive:   { backgroundColor: C.primaryDim, borderColor: C.primary },
    btnToggleTxt:      { fontSize: 11, fontWeight: '700', color: C.mid },
    btnToggleTxtActive:{ color: C.primary },

    btnSold:    { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: C.greenDim, borderWidth: 1, borderColor: C.green },
    btnSoldTxt: { fontSize: 11, fontWeight: '700', color: C.green },

    btnDelete:    { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: '#FDF0F0', borderWidth: 1, borderColor: '#F5B8B8' },
    btnDeleteTxt: { fontSize: 11, fontWeight: '700', color: C.red },

    // Empty
    empty:       { alignItems: 'center', paddingTop: 70, paddingHorizontal: 40, gap: 12 },
    emptyTitle:  { fontSize: 18, fontWeight: '700', color: C.dark },
    emptyTxt:    { fontSize: 14, color: C.muted, textAlign: 'center', lineHeight: 22 },
    emptyBtn:    { backgroundColor: C.primary, paddingHorizontal: 24, paddingVertical: 13, borderRadius: 14, marginTop: 6 },
    emptyBtnTxt: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
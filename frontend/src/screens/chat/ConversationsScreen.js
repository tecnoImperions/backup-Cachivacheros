import React, { useState, useCallback } from 'react';
import {
    View,
    Text,
    Image,
    FlatList,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getConversations } from '../../services/api';
import { supabase } from '../../services/supabaseClient';
import { useAuth } from '../../context/AuthContext';

// ─── Paleta ─────────────────────────────────────────────────────────────────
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
};

export default function ConversationsScreen({ navigation }) {
    const { user } = useAuth();
    const [conversations, setConversations] = useState([]);
    const [loading,       setLoading]       = useState(true);
    const [refreshing,    setRefreshing]    = useState(false);

    const fetchConversations = async (silent = false) => {
        try {
            const data = await getConversations();
            setConversations(data);
        } catch (error) {
            console.log('Error cargando conversaciones:', error);
        } finally {
            if (!silent) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchConversations();

            const channel = supabase
                .channel('conversations-realtime')
                .on('postgres_changes', {
                    event:  '*',
                    schema: 'public',
                    table:  'messages',
                    filter: `sender_id=eq.${user?.id}`,
                }, () => fetchConversations(true))
                .on('postgres_changes', {
                    event:  '*',
                    schema: 'public',
                    table:  'messages',
                    filter: `receiver_id=eq.${user?.id}`,
                }, () => fetchConversations(true))
                .subscribe();

            return () => supabase.removeChannel(channel);
        }, [user?.id])
    );

    // ─── Helpers ──────────────────────────────────────────────
    const formatTime = (d) => {
        if (!d) return '';
        const date = new Date(d), now = new Date(), diff = now - date;
        if (diff < 86400000)  return date.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
        if (diff < 604800000) return ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'][date.getDay()];
        return date.toLocaleDateString('es-BO');
    };

    const getPreview = (msg) => {
        if (!msg)                            return 'Sin mensajes aún';
        if (msg.deleted)                     return 'Mensaje eliminado';
        if (msg.body?.startsWith('__IMG__')) return '📷 Imagen';
        return msg.body?.slice(0, 60) || '';
    };

    const getPreviewIcon = (msg) => {
        if (!msg)                            return null;
        if (msg.deleted)                     return 'ban-outline';
        if (msg.body?.startsWith('__IMG__')) return 'image-outline';
        return null;
    };

    const getInitials = (str) =>
        (str || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();

    // El "otro" participante desde la data agrupada
    // last_message tiene los joins de sender y receiver
    const getOther = (item) => {
        const msg = item.last_message;
        if (!msg) return null;
        // Si yo soy el sender, el otro es el receiver; y viceversa
        if (msg.sender_id === user?.id) return msg.receiver;
        return msg.sender;
    };

    const getOtherName = (other) => {
        if (!other) return 'Usuario';
        return other.full_name || other.name || 'Usuario';
    };

    const isChatClosed = (item) => {
        return item.listing?.status && item.listing.status !== 'active';
    };

    // ─── Render item ──────────────────────────────────────────
    const renderItem = ({ item }) => {
        const last        = item.last_message;
        const unread      = item.unread_count || 0;
        const listing     = item.listing;
        const other       = getOther(item);
        const otherName   = getOtherName(other);
        const previewIcon = getPreviewIcon(last);
        const isMe        = last?.sender_id === user?.id;
        const closed      = isChatClosed(item);

        return (
            <TouchableOpacity
                style={[styles.card, closed && styles.cardClosed]}
                onPress={() =>
                    navigation.navigate('Chat', {
                        listingId:      item.listing_id,
                        receiverId:     item.other_user_id,
                        title:          listing?.title,
                        listingOwnerId: last?.sender_id === user?.id
                            ? item.other_user_id
                            : last?.sender_id,
                    })
                }
                activeOpacity={0.82}
            >
                {/* ── Avatar ── */}
                <View style={styles.avatarWrap}>
                    {other?.avatar ? (
                        <Image
                            source={{ uri: other.avatar }}
                            style={[styles.avatarImg, unread > 0 && styles.avatarImgUnread]}
                        />
                    ) : (
                        <View style={[styles.avatarFallback, unread > 0 && styles.avatarFallbackUnread]}>
                            <Text style={[styles.avatarInitials, unread > 0 && styles.avatarInitialsUnread]}>
                                {getInitials(otherName)}
                            </Text>
                        </View>
                    )}
                    {/* Punto verde si hay mensajes no leídos */}
                    {unread > 0 && <View style={styles.onlineDot} />}
                </View>

                {/* ── Info ── */}
                <View style={styles.info}>
                    {/* Fila superior: nombre + hora */}
                    <View style={styles.infoTop}>
                        <Text style={[styles.otherName, unread > 0 && styles.otherNameUnread]} numberOfLines={1}>
                            {otherName}
                        </Text>
                        <Text style={styles.time}>{formatTime(last?.created_at)}</Text>
                    </View>

                    {/* Título del listing */}
                    <Text style={styles.listingTitle} numberOfLines={1}>
                        {listing?.title || 'Publicación'}
                        {closed && (
                            <Text style={styles.closedTag}> · Cerrado</Text>
                        )}
                    </Text>

                    {/* Preview del mensaje */}
                    <View style={styles.infoBottom}>
                        <View style={styles.previewRow}>
                            {previewIcon && (
                                <Ionicons
                                    name={previewIcon}
                                    size={13}
                                    color={unread > 0 ? C.primary : C.muted}
                                    style={{ marginTop: 1 }}
                                />
                            )}
                            <Text
                                style={[styles.preview, unread > 0 && styles.previewUnread]}
                                numberOfLines={1}
                            >
                                {isMe ? 'Tú: ' : ''}{getPreview(last)}
                            </Text>
                        </View>

                        {/* Badge no leídos */}
                        {unread > 0 && (
                            <View style={styles.unreadBadge}>
                                <Text style={styles.unreadText}>{unread > 99 ? '99+' : unread}</Text>
                            </View>
                        )}

                        {/* Ticks de lectura si es mi mensaje */}
                        {isMe && unread === 0 && last && (
                            <Ionicons
                                name={last.read ? 'checkmark-done' : 'checkmark'}
                                size={14}
                                color={last.read ? C.primary : C.muted}
                            />
                        )}
                    </View>
                </View>

                <Ionicons name="chevron-forward" size={16} color={C.border} />
            </TouchableOpacity>
        );
    };

    // ─── Header con contador ───────────────────────────────────
    const totalUnread = conversations.reduce((sum, c) => sum + (c.unread_count || 0), 0);

    if (loading) {
        return (
            <SafeAreaView style={styles.container} edges={['top']}>
                <View style={styles.header}>
                    <Text style={styles.headerTitle}>Chats</Text>
                </View>
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color={C.primary} />
                    <Text style={styles.loadingTxt}>Cargando conversaciones…</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>

            {/* ── Header ── */}
            <View style={styles.header}>
                <View>
                    <View style={styles.headerTitleRow}>
                        <Text style={styles.headerTitle}>Chats</Text>
                        {totalUnread > 0 && (
                            <View style={styles.headerBadge}>
                                <Text style={styles.headerBadgeTxt}>
                                    {totalUnread > 99 ? '99+' : totalUnread}
                                </Text>
                            </View>
                        )}
                    </View>
                    <Text style={styles.headerSub}>
                        {conversations.length}{' '}
                        {conversations.length === 1 ? 'conversación' : 'conversaciones'}
                    </Text>
                </View>
                <View style={styles.headerIcon}>
                    <Ionicons name="chatbubbles" size={22} color={C.primaryDim} />
                </View>
            </View>

            <FlatList
                data={conversations}
                keyExtractor={(item, i) => `${item.listing_id}-${item.other_user_id}-${i}`}
                renderItem={renderItem}
                contentContainerStyle={styles.list}
                ItemSeparatorComponent={() => <View style={styles.separator} />}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => { setRefreshing(true); fetchConversations(); }}
                        colors={[C.primary]}
                        tintColor={C.primary}
                    />
                }
                ListEmptyComponent={
                    <View style={styles.empty}>
                        <View style={styles.emptyIconWrapper}>
                            <Ionicons name="chatbubbles-outline" size={52} color={C.primary} />
                        </View>
                        <Text style={styles.emptyTitle}>Sin conversaciones</Text>
                        <Text style={styles.emptySub}>
                            Cuando chatees con un vendedor o comprador,{'\n'}la conversación aparecerá aquí
                        </Text>
                    </View>
                }
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container:    { flex: 1, backgroundColor: C.bg },
    centered:     { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
    loadingTxt:   { fontSize: 15, color: C.muted },

    // ── Header ──
    header:           { backgroundColor: C.dark, paddingHorizontal: 20, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitleRow:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
    headerTitle:      { color: '#fff', fontSize: 22, fontWeight: '700' },
    headerBadge:      { backgroundColor: C.red, borderRadius: 12, minWidth: 22, height: 22, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 },
    headerBadgeTxt:   { color: '#fff', fontSize: 11, fontWeight: '800' },
    headerSub:        { color: C.muted, fontSize: 13, marginTop: 2 },
    headerIcon:       { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center', alignItems: 'center' },

    list:         { flexGrow: 1, backgroundColor: C.surface },
    separator:    { height: 1, backgroundColor: C.border, marginLeft: 80 },

    // ── Card ──
    card:         { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, paddingHorizontal: 16, paddingVertical: 14, gap: 12, minHeight: 76 },
    cardClosed:   { backgroundColor: '#FAFAFA' },

    // ── Avatar ──
    avatarWrap:             { position: 'relative', width: 54, height: 54, flexShrink: 0 },
    avatarImg:              { width: 54, height: 54, borderRadius: 27, borderWidth: 2, borderColor: C.border },
    avatarImgUnread:        { borderColor: C.primary },
    avatarFallback:         { width: 54, height: 54, borderRadius: 27, backgroundColor: C.primaryDim, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: C.border },
    avatarFallbackUnread:   { backgroundColor: C.primary, borderColor: C.primary },
    avatarInitials:         { fontSize: 16, fontWeight: '700', color: C.primary },
    avatarInitialsUnread:   { color: '#fff' },
    onlineDot:              { position: 'absolute', bottom: 1, right: 1, width: 14, height: 14, borderRadius: 7, backgroundColor: C.red, borderWidth: 2, borderColor: C.surface },

    // ── Info ──
    info:           { flex: 1, minWidth: 0, gap: 2 },
    infoTop:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    otherName:      { fontSize: 15, fontWeight: '600', color: C.mid, flex: 1, marginRight: 6 },
    otherNameUnread:{ color: C.dark, fontWeight: '700' },
    time:           { fontSize: 12, color: C.muted, flexShrink: 0 },
    listingTitle:   { fontSize: 13, color: C.muted, marginBottom: 2 },
    closedTag:      { fontSize: 12, color: C.muted, fontStyle: 'italic' },

    infoBottom:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
    previewRow:     { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0 },
    preview:        { fontSize: 13, color: C.muted, flex: 1 },
    previewUnread:  { color: C.dark, fontWeight: '600' },

    unreadBadge:    { backgroundColor: C.red, borderRadius: 14, minWidth: 24, height: 24, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 7, flexShrink: 0 },
    unreadText:     { color: '#fff', fontSize: 12, fontWeight: '700' },

    // ── Empty ──
    empty:            { flex: 1, alignItems: 'center', paddingTop: 100, paddingHorizontal: 40, gap: 14 },
    emptyIconWrapper: { width: 90, height: 90, borderRadius: 45, backgroundColor: C.primaryDim, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
    emptyTitle:       { fontSize: 20, fontWeight: '700', color: C.dark, textAlign: 'center' },
    emptySub:         { fontSize: 15, color: C.muted, textAlign: 'center', lineHeight: 23 },
});
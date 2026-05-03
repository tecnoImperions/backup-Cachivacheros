// @ts-nocheck
import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    FlatList,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Image,
    Alert,
    Modal,
    Dimensions,
    Linking,
    Vibration,
    Pressable,
    BackHandler,
    TouchableWithoutFeedback,
    ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../context/AuthContext';
import {
    getMessages,
    sendMessage as apiSendMessage,
    markMessagesAsRead,
    subscribeToMessages,
} from '../../services/api';
import { supabase } from '../../services/supabaseClient';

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
    goldDim:    '#FFF8E0',
};

const { width: SW, height: SH } = Dimensions.get('window');

const DEFAULT_QUICK = [
    '¿Sigue disponible? 🤔',
    '¿Acepta ofertas? 💰',
    '¿Dónde nos encontramos? 📍',
    '¿Tiene garantía? ✅',
    '¿Cuál es su estado? 🔍',
    '¿Acepta transferencia? 🏦',
    '¿Tiene factura? 🧾',
    'Me interesa, ¿cuándo coordinamos? 📅',
];

// ─── Componente de estrellas ─────────────────────────────────────────────────
function StarRating({ rating, onRate, size = 36 }) {
    return (
        <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
            {[1, 2, 3, 4, 5].map(star => (
                <TouchableOpacity
                    key={star}
                    onPress={() => onRate && onRate(star)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Ionicons
                        name={star <= rating ? 'star' : 'star-outline'}
                        size={size}
                        color={star <= rating ? C.gold : C.border}
                    />
                </TouchableOpacity>
            ))}
        </View>
    );
}

// ─── Componente mini avatar vendedor ────────────────────────────────────────
function SellerAvatar({ profile, size = 42, onPress }) {
    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={!onPress}
            style={[styles.avatarContainer, { width: size, height: size, borderRadius: size / 2 }]}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
            {profile?.avatar ? (
                <Image
                    source={{ uri: profile.avatar }}
                    style={{ width: size, height: size, borderRadius: size / 2 }}
                    resizeMode="cover"
                />
            ) : (
                <View style={[styles.avatarFallback, { width: size, height: size, borderRadius: size / 2 }]}>
                    <Ionicons name="person" size={size * 0.45} color={C.primary} />
                </View>
            )}
        </TouchableOpacity>
    );
}

export default function ChatScreen({ route, navigation }) {
    // ── Leer params de forma segura (compatible con React Navigation y Expo Router) ──
    const params = route?.params ?? {};

    // Parseamos listingId como número siempre
    const listingId      = params.listingId      != null ? parseInt(String(params.listingId), 10)  : null;
    const receiverId     = params.receiverId     ?? null;
    const title          = params.title          ?? 'Chat';
    const autoMessage    = params.autoMessage    ?? null;
    const listingOwnerId = params.listingOwnerId ?? params.receiverId ?? null;

    const { user } = useAuth();

    // ── Guardia: si faltan params críticos, mostramos error en vez de pantalla negra ──
    if (!listingId || !receiverId) {
        return (
            <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <Ionicons name="alert-circle-outline" size={48} color={C.muted} />
                <Text style={{ color: C.muted, fontSize: 16, marginTop: 12, textAlign: 'center', paddingHorizontal: 32 }}>
                    No se pudo cargar el chat.{'\n'}Faltan datos de la conversación.
                </Text>
                <TouchableOpacity
                    style={{ marginTop: 20, backgroundColor: C.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }}
                    onPress={() => navigation?.goBack()}
                >
                    <Text style={{ color: '#fff', fontWeight: '700' }}>Volver</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    const [messages,        setMessages]        = useState([]);
    const [text,            setText]            = useState('');
    const [loading,         setLoading]         = useState(true);
    const [sending,         setSending]         = useState(false);
    const [imageViewer,     setImageViewer]     = useState(null);
    const [showImgOpts,     setShowImgOpts]     = useState(false);
    const [showQuick,       setShowQuick]       = useState(false);
    const [editingMsg,      setEditingMsg]      = useState(null);
    const [selectedMsg,     setSelectedMsg]     = useState(null);
    const [showChatOpts,    setShowChatOpts]    = useState(false);
    const [autoSent,        setAutoSent]        = useState(false);
    const [myQuickMsgs,     setMyQuickMsgs]     = useState([]);
    const [showAddQuick,    setShowAddQuick]    = useState(false);
    const [newQuickMsg,     setNewQuickMsg]     = useState('');
    const [dates,           setDates]           = useState({});
    const [chatClosed,      setChatClosed]      = useState(false);
    const [listingStatus,   setListingStatus]   = useState('active');

    // ── Estado para modal de valoración ──
    const [showReviewModal, setShowReviewModal] = useState(false);
    const [reviewRating,    setReviewRating]    = useState(0);
    const [reviewComment,   setReviewComment]   = useState('');
    const [reviewSending,   setReviewSending]   = useState(false);
    const [reviewSent,      setReviewSent]      = useState(false);
    const [existingReview,  setExistingReview]  = useState(null);

    // ── Perfiles ──
    const [sellerProfile,   setSellerProfile]   = useState(null);
    const [buyerProfile,    setBuyerProfile]    = useState(null);

    const isSeller = user?.id === listingOwnerId;
    const sellerIdForReview = listingOwnerId || receiverId;

    const flatListRef = useRef(null);
    const inputRef    = useRef(null);

    // ─── HARDWARE BACK ───────────────────────────────────────────
    useEffect(() => {
        const onBack = () => {
            if (imageViewer)      { setImageViewer(null);      return true; }
            if (showImgOpts)      { setShowImgOpts(false);     return true; }
            if (selectedMsg)      { setSelectedMsg(null);      return true; }
            if (showChatOpts)     { setShowChatOpts(false);    return true; }
            if (showAddQuick)     { setShowAddQuick(false);    return true; }
            if (showQuick)        { setShowQuick(false);       return true; }
            if (editingMsg)       { cancelEdit();               return true; }
            if (showReviewModal)  { setShowReviewModal(false); return true; }
            return false;
        };
        const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
        return () => sub.remove();
    }, [imageViewer, showImgOpts, selectedMsg, showChatOpts, showAddQuick, showQuick, editingMsg, showReviewModal]);

    // ─── CARGA INICIAL ─────────────────────────────────────────────
    useEffect(() => {
        fetchMessages();
        fetchProfiles();
        checkListingStatus();
        checkExistingReview();

        const unsub = subscribeToMessages(listingId, receiverId, (newMsg) => {
            setMessages(prev => {
                if (prev.find(m => m.id === newMsg.id)) return prev;
                return [...prev, newMsg];
            });
            setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
            if (newMsg.sender_id !== user?.id) {
                markMessagesAsRead(listingId, newMsg.sender_id).catch(() => {});
            }
        });

        return unsub;
    }, []);

    // ─── AUTO-MENSAJE ─────────────────────────────────────────────
    useEffect(() => {
        if (!loading && autoMessage && !autoSent && messages.length === 0) {
            setAutoSent(true);
            doSend(autoMessage);
        }
    }, [loading]);

    // ─── SEPARADORES DE FECHA ─────────────────────────────────────
    useEffect(() => {
        const d = {};
        messages.forEach((msg, i) => {
            const prev = messages[i - 1];
            d[msg.id] = !prev || fmtDate(prev.created_at) !== fmtDate(msg.created_at);
        });
        setDates(d);
    }, [messages]);

    const fetchProfiles = async () => {
        try {
            const ids = [user?.id, receiverId].filter(Boolean);
            const { data } = await supabase
                .from('profiles')
                .select('id, name, full_name, avatar, location, about_me')
                .in('id', ids);
            if (data) {
                const seller = data.find(p => p.id === sellerIdForReview);
                const buyer  = data.find(p => p.id !== sellerIdForReview);
                setSellerProfile(seller || null);
                setBuyerProfile(buyer || null);
            }
        } catch (e) {
            console.log('fetchProfiles error:', e);
        }
    };

    const checkListingStatus = async () => {
        try {
            const { data } = await supabase
                .from('listings')
                .select('status')
                .eq('id', listingId)
                .single();
            if (data) {
                setListingStatus(data.status);
                if (data.status !== 'active') setChatClosed(true);
            }
        } catch (e) {
            console.log('checkListingStatus error:', e);
        }
    };

    const checkExistingReview = async () => {
        if (!user?.id || !sellerIdForReview || user.id === sellerIdForReview) return;
        try {
            const { data } = await supabase
                .from('seller_reviews')
                .select('*')
                .eq('seller_id', sellerIdForReview)
                .eq('reviewer_id', user.id)
                .maybeSingle();
            if (data) {
                setExistingReview(data);
                setReviewSent(true);
            }
        } catch (e) {
            console.log('checkExistingReview error:', e);
        }
    };

    const fetchMessages = async () => {
        try {
            const data = await getMessages(listingId, receiverId);
            setMessages(data);
            if (data.length > 0) {
                markMessagesAsRead(listingId, receiverId).catch(() => {});
            }
        } catch (e) {
            console.log('fetchMessages error:', e);
        } finally {
            setLoading(false);
        }
    };

    const doSend = async (body) => {
        if (!body?.trim()) return;
        setSending(true);
        try {
            const newMsg = await apiSendMessage(listingId, receiverId, body);
            setMessages(prev => {
                if (prev.find(m => m.id === newMsg.id)) return prev;
                return [...prev, newMsg];
            });
            setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
        } catch (e) {
            Alert.alert('Error', 'No se pudo enviar el mensaje.');
        } finally {
            setSending(false);
        }
    };

    const sendMessage = async () => {
        const body = text.trim();
        if (!body) return;
        setText('');

        if (editingMsg) {
            try {
                const { data, error } = await supabase
                    .from('messages')
                    .update({ body, edited: true, updated_at: new Date().toISOString() })
                    .eq('id', editingMsg.id)
                    .select()
                    .single();
                if (error) throw error;
                setMessages(prev => prev.map(m => m.id === editingMsg.id ? { ...m, ...data } : m));
                cancelEdit();
            } catch (e) {
                Alert.alert('Error', 'No se pudo editar el mensaje.');
                setText(body);
            }
            return;
        }

        doSend(body);
    };

    // ─── MARCAR COMO VENDIDO ─────────────────────────────────────
    const handleMarkAsSold = () => {
        setShowChatOpts(false);
        Alert.alert(
            '¿Marcar como vendido?',
            'Esto cerrará el chat y notificará al comprador. ¿Estás seguro?',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Sí, vendido ✅',
                    onPress: async () => {
                        try {
                            const { error } = await supabase
                                .from('listings')
                                .update({ status: 'sold', updated_at: new Date().toISOString() })
                                .eq('id', listingId);
                            if (error) throw error;
                            await doSend('✅ El artículo ha sido marcado como vendido. ¡Gracias por tu compra!');
                            setListingStatus('sold');
                            setChatClosed(true);
                        } catch (e) {
                            Alert.alert('Error', 'No se pudo marcar como vendido.');
                        }
                    },
                },
            ]
        );
    };

    // ─── ENVIAR VALORACIÓN ────────────────────────────────────────
    const submitReview = async () => {
        if (reviewRating === 0) {
            Alert.alert('Selecciona una puntuación', 'Por favor elige entre 1 y 5 estrellas.');
            return;
        }
        setReviewSending(true);
        try {
            const { error } = await supabase
                .from('seller_reviews')
                .upsert({
                    seller_id:   sellerIdForReview,
                    reviewer_id: user.id,
                    rating:      reviewRating,
                    comment:     reviewComment.trim() || null,
                }, { onConflict: 'seller_id,reviewer_id' });
            if (error) throw error;
            setReviewSent(true);
            setExistingReview({ rating: reviewRating, comment: reviewComment });
            setTimeout(() => setShowReviewModal(false), 1800);
        } catch (e) {
            Alert.alert('Error', 'No se pudo enviar la valoración. Intenta de nuevo.');
        } finally {
            setReviewSending(false);
        }
    };

    const sendQuick  = (msg) => { setShowQuick(false); doSend(msg); };
    const cancelEdit = ()    => { setEditingMsg(null); setText(''); };

    const startEdit = (msg) => {
        setSelectedMsg(null);
        setEditingMsg(msg);
        setText(msg.body);
        setTimeout(() => inputRef.current?.focus(), 100);
    };

    const deleteMessage = async (msg) => {
        setSelectedMsg(null);
        Alert.alert(
            'Eliminar mensaje',
            '¿Estás seguro de que quieres eliminar este mensaje?',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Eliminar',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            const { error } = await supabase
                                .from('messages')
                                .update({ deleted: true, body: 'Este mensaje fue eliminado', updated_at: new Date().toISOString() })
                                .eq('id', msg.id);
                            if (error) throw error;
                            setMessages(prev => prev.map(m =>
                                m.id === msg.id
                                    ? { ...m, deleted: true, body: 'Este mensaje fue eliminado' }
                                    : m
                            ));
                        } catch (e) {
                            Alert.alert('Error', 'No se pudo eliminar el mensaje.');
                        }
                    },
                },
            ]
        );
    };

    const replyTo = (msg) => {
        setSelectedMsg(null);
        setText(`↩ "${msg.body.slice(0, 40)}"\n`);
        setTimeout(() => inputRef.current?.focus(), 100);
    };

    const pickAndSend = async (fromCamera) => {
        setShowImgOpts(false);
        const fn = fromCamera
            ? ImagePicker.requestCameraPermissionsAsync
            : ImagePicker.requestMediaLibraryPermissionsAsync;
        const { status } = await fn();
        if (status !== 'granted') {
            Alert.alert('Permiso requerido', 'Necesitamos acceso para enviar imágenes.');
            return;
        }
        const result = fromCamera
            ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
            : await ImagePicker.launchImageLibraryAsync({ quality: 0.7 });
        if (result.canceled) return;
        uploadImage(result.assets[0].uri);
    };

    const uploadImage = async (uri) => {
        setSending(true);
        try {
            const fd = new FormData();
            fd.append('file',          { uri, type: 'image/jpeg', name: 'chat.jpg' });
            fd.append('upload_preset', 'cachivacheros');
            fd.append('cloud_name',    'duwvw6q2c');
            const up   = await fetch('https://api.cloudinary.com/v1_1/duwvw6q2c/image/upload', { method: 'POST', body: fd });
            const data = await up.json();
            const newMsg = await apiSendMessage(listingId, receiverId, `__IMG__${data.secure_url}`);
            setMessages(prev => {
                if (prev.find(m => m.id === newMsg.id)) return prev;
                return [...prev, newMsg];
            });
            setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
        } catch (e) {
            Alert.alert('Error', 'No se pudo enviar la imagen.');
        } finally {
            setSending(false);
        }
    };

    const addMyQuick = () => {
        if (!newQuickMsg.trim()) return;
        setMyQuickMsgs(prev => [...prev, newQuickMsg.trim()]);
        setNewQuickMsg('');
        setShowAddQuick(false);
    };

    const navigateToSellerProfile = () => {
        setShowChatOpts(false);
        navigation.navigate('SellerProfile', {
            sellerId:   sellerIdForReview,
            sellerName: sellerProfile?.full_name || sellerProfile?.name || 'Vendedor',
        });
    };

    const isImg  = (b) => typeof b === 'string' && b.startsWith('__IMG__');
    const getImg = (b) => typeof b === 'string' ? b.replace('__IMG__', '') : '';

    const fmtTime = (d) =>
        new Date(d).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });

    const fmtDate = (d) => {
        const date = new Date(d), now = new Date(), diff = now.getTime() - date.getTime();
        if (diff < 86400000)  return 'Hoy';
        if (diff < 172800000) return 'Ayer';
        return date.toLocaleDateString('es-BO');
    };

    const sellerDisplayName = sellerProfile?.full_name || sellerProfile?.name || 'Vendedor';

    const renderBubbleText = (item, isMe) => {
        const tickStr   = isMe ? (item.read ? ' ✓✓' : ' ✓') : '';
        const tickColor = item.read ? C.green : 'rgba(255,255,255,0.4)';
        return (
            <View>
                <Text style={[styles.bubbleTxt, isMe && styles.bubbleTxtMe]}>
                    {item.body}
                </Text>
                <View style={styles.msgMeta}>
                    {item.edited === true && (
                        <Text style={[styles.editedLbl, isMe && { color: 'rgba(255,255,255,0.45)' }]}>
                            editado
                        </Text>
                    )}
                    <Text style={[styles.bubbleTime, isMe && styles.bubbleTimeMe]}>
                        {fmtTime(item.created_at)}
                        {isMe && <Text style={{ color: tickColor }}>{tickStr}</Text>}
                    </Text>
                </View>
            </View>
        );
    };

    const renderBubbleImage = (item, isMe) => {
        const tickStr = isMe ? (item.read ? ' ✓✓' : ' ✓') : '';
        return (
            <TouchableOpacity onPress={() => setImageViewer(getImg(item.body))}>
                <Image source={{ uri: getImg(item.body) }} style={styles.chatImg} resizeMode="cover" />
                <Text style={styles.bubbleTimeImg}>
                    {fmtTime(item.created_at)}{tickStr}
                </Text>
            </TouchableOpacity>
        );
    };

    const renderDeletedBubble = () => (
        <View style={styles.deletedRow}>
            <Ionicons name="ban-outline" size={13} color={C.muted} />
            <Text style={styles.deletedTxt}>Mensaje eliminado</Text>
        </View>
    );

    const renderMessage = ({ item }) => {
        const isMe        = item.sender_id === user?.id;
        const isDeleted   = item.deleted === true;
        const isImage     = isImg(item.body) && !isDeleted;
        const isSelected  = selectedMsg?.id === item.id;
        const showDateSep = dates[item.id] === true;

        return (
            <View>
                {showDateSep && (
                    <View style={styles.dateSep}>
                        <View style={styles.dateLine} />
                        <Text style={styles.dateText}>{fmtDate(item.created_at)}</Text>
                        <View style={styles.dateLine} />
                    </View>
                )}
                <Pressable
                    onLongPress={() => {
                        if (isDeleted || chatClosed) return;
                        Vibration.vibrate(40);
                        setSelectedMsg(item);
                    }}
                    onPress={() => {
                        if (selectedMsg) setSelectedMsg(null);
                        if (showQuick)   setShowQuick(false);
                    }}
                    style={[
                        styles.msgRow,
                        isMe && styles.msgRowMe,
                        isSelected && styles.msgRowSelected,
                    ]}
                >
                    {!isMe && (
                        <SellerAvatar
                            profile={sellerProfile}
                            size={30}
                            onPress={navigateToSellerProfile}
                        />
                    )}
                    <View style={[
                        styles.bubble,
                        isMe ? styles.bubbleMe : styles.bubbleThem,
                        isImage   && styles.bubbleImg,
                        isDeleted && styles.bubbleDeleted,
                        isSelected && styles.bubbleSelected,
                    ]}>
                        {isDeleted
                            ? renderDeletedBubble()
                            : isImage
                                ? renderBubbleImage(item, isMe)
                                : renderBubbleText(item, isMe)
                        }
                    </View>
                </Pressable>
            </View>
        );
    };

    const allQuick = [...DEFAULT_QUICK, ...myQuickMsgs];

    // ─── Banner de chat cerrado ──────────────────────────────────
    const renderClosedBanner = () => {
        const canReview = !isSeller && user?.id !== sellerIdForReview;
        return (
            <View style={styles.closedBanner}>
                <View style={styles.closedIconWrap}>
                    <Ionicons name="checkmark-circle" size={28} color={C.green} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={styles.closedTitle}>
                        {listingStatus === 'sold' ? 'Artículo vendido' : 'Chat cerrado'}
                    </Text>
                    <Text style={styles.closedSub}>
                        {listingStatus === 'sold'
                            ? 'Esta negociación ha concluido exitosamente.'
                            : 'Este artículo ya no está disponible.'}
                    </Text>
                </View>
                {canReview && (
                    <TouchableOpacity
                        style={reviewSent ? styles.reviewedBtn : styles.reviewBtn}
                        onPress={() => !reviewSent && setShowReviewModal(true)}
                    >
                        {reviewSent ? (
                            <>
                                <Ionicons name="checkmark" size={14} color={C.green} />
                                <Text style={styles.reviewedBtnTxt}>Valorado</Text>
                            </>
                        ) : (
                            <>
                                <Ionicons name="star" size={14} color="#fff" />
                                <Text style={styles.reviewBtnTxt}>Valorar</Text>
                            </>
                        )}
                    </TouchableOpacity>
                )}
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.container} edges={['top', 'bottom']}>

            {/* ══ HEADER ══ */}
            <View style={styles.header}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={styles.backBtn}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                    <Ionicons name="arrow-back" size={24} color={C.primaryDim} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.headerInfo} onPress={navigateToSellerProfile} activeOpacity={0.8}>
                    <SellerAvatar profile={sellerProfile} size={42} />
                    <View style={{ flex: 1 }}>
                        <Text style={styles.headerTitle} numberOfLines={1}>
                            {sellerDisplayName}
                        </Text>
                        <Text style={styles.headerSub} numberOfLines={1}>
                            {sellerProfile?.location ? `📍 ${sellerProfile.location}` : 'Coordina tu compra en Bs.'}
                        </Text>
                    </View>
                    {sellerProfile && (
                        <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.3)" />
                    )}
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuBtn} onPress={() => setShowChatOpts(true)}>
                    <Ionicons name="ellipsis-vertical" size={22} color={C.primaryDim} />
                </TouchableOpacity>
            </View>

            {/* ══ BANNER PRODUCTO ══ */}
            <View style={styles.productBanner}>
                <Ionicons name="pricetag-outline" size={13} color={C.primary} />
                <View style={{ flex: 1 }}>
                    <Text style={styles.productBannerTxt} numberOfLines={1}>{title}</Text>
                    <Text style={styles.productBannerSub}>
                        {chatClosed ? 'Negociación cerrada' : 'Coordina precio, lugar y forma de pago'}
                    </Text>
                </View>
                {listingStatus === 'sold' && (
                    <View style={styles.soldBadge}>
                        <Text style={styles.soldBadgeTxt}>VENDIDO</Text>
                    </View>
                )}
            </View>

            {/* ══ BANNER CHAT CERRADO ══ */}
            {chatClosed && renderClosedBanner()}

            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

                {loading ? (
                    <View style={styles.centered}>
                        <ActivityIndicator size="large" color={C.primary} />
                        <Text style={styles.loadingTxt}>Cargando mensajes…</Text>
                    </View>
                ) : (
                    <Pressable
                        style={{ flex: 1 }}
                        onPress={() => {
                            if (showQuick)   setShowQuick(false);
                            if (selectedMsg) setSelectedMsg(null);
                        }}
                    >
                        <FlatList
                            ref={flatListRef}
                            data={messages}
                            keyExtractor={(item) => item.id.toString()}
                            renderItem={renderMessage}
                            contentContainerStyle={styles.msgList}
                            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
                            onScrollBeginDrag={() => { if (showQuick) setShowQuick(false); }}
                            ListEmptyComponent={
                                <View style={styles.emptyChat}>
                                    <View style={styles.emptyIcon}>
                                        <Ionicons name="chatbubbles-outline" size={48} color={C.primary} />
                                    </View>
                                    <Text style={styles.emptyChatTitle}>¡Inicia la conversación!</Text>
                                    <Text style={styles.emptyChatSub}>
                                        Usa los mensajes rápidos o escribe tu propio mensaje abajo
                                    </Text>
                                </View>
                            }
                        />
                    </Pressable>
                )}

                {/* ── Banner editar ── */}
                {editingMsg !== null && (
                    <View style={styles.editBanner}>
                        <Ionicons name="create-outline" size={16} color={C.accent} />
                        <Text style={styles.editBannerTxt}>Editando mensaje</Text>
                        <TouchableOpacity onPress={cancelEdit} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                            <Ionicons name="close-circle" size={22} color={C.red} />
                        </TouchableOpacity>
                    </View>
                )}

                {/* ── Panel mensajes rápidos ── */}
                {showQuick === true && !chatClosed && (
                    <View style={styles.quickPanel}>
                        <View style={styles.quickPanelHeader}>
                            <View style={styles.quickPanelTitleRow}>
                                <Ionicons name="flash" size={14} color={C.dark} />
                                <Text style={styles.quickPanelTitle}>Mensajes rápidos</Text>
                            </View>
                            <TouchableOpacity onPress={() => setShowAddQuick(true)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                <Text style={styles.addQuickBtn}>+ Crear</Text>
                            </TouchableOpacity>
                        </View>
                        <FlatList
                            data={allQuick}
                            keyExtractor={(_, i) => i.toString()}
                            style={{ maxHeight: 200 }}
                            keyboardShouldPersistTaps="handled"
                            renderItem={({ item, index }) => (
                                <TouchableOpacity
                                    style={styles.quickItem}
                                    onPress={() => sendQuick(item)}
                                    onLongPress={() => {
                                        if (index >= DEFAULT_QUICK.length) {
                                            Alert.alert('Eliminar', '¿Eliminar este mensaje personalizado?', [
                                                { text: 'Cancelar', style: 'cancel' },
                                                {
                                                    text: 'Eliminar', style: 'destructive',
                                                    onPress: () => setMyQuickMsgs(prev =>
                                                        prev.filter((_, i2) => i2 !== index - DEFAULT_QUICK.length)
                                                    ),
                                                },
                                            ]);
                                        }
                                    }}
                                >
                                    <Text style={styles.quickItemTxt}>{item}</Text>
                                    {index >= DEFAULT_QUICK.length && (
                                        <Text style={styles.quickItemHint}>Mantén pulsado para eliminar</Text>
                                    )}
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                )}

                {/* ══ BARRA DE ENTRADA ══ */}
                {!chatClosed ? (
                    <View style={styles.inputBar}>
                        <TouchableOpacity style={styles.iconBtn} onPress={() => setShowImgOpts(true)}>
                            <Ionicons name="camera-outline" size={22} color={C.primaryDim} />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.iconBtn, showQuick && styles.iconBtnActive]}
                            onPress={() => setShowQuick(v => !v)}
                        >
                            <Ionicons name="flash" size={22} color={showQuick ? '#fff' : C.primaryDim} />
                        </TouchableOpacity>
                        <TextInput
                            ref={inputRef}
                            style={styles.input}
                            placeholder={editingMsg ? 'Editando mensaje…' : 'Escribe un mensaje…'}
                            placeholderTextColor={C.muted}
                            value={text}
                            onChangeText={setText}
                            multiline
                            maxLength={1000}
                            onFocus={() => { if (showQuick) setShowQuick(false); }}
                        />
                        <TouchableOpacity
                            style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnOff]}
                            onPress={sendMessage}
                            disabled={!text.trim() || sending}
                        >
                            {sending
                                ? <ActivityIndicator color="#fff" size="small" />
                                : <Ionicons name={editingMsg ? 'checkmark' : 'send'} size={20} color="#fff" />
                            }
                        </TouchableOpacity>
                    </View>
                ) : (
                    <View style={styles.closedInputBar}>
                        <Ionicons name="lock-closed-outline" size={18} color={C.muted} />
                        <Text style={styles.closedInputTxt}>Este chat está cerrado</Text>
                        {!isSeller && !reviewSent && (
                            <TouchableOpacity style={styles.reviewBtnInline} onPress={() => setShowReviewModal(true)}>
                                <Ionicons name="star-outline" size={16} color={C.gold} />
                                <Text style={styles.reviewBtnInlineTxt}>Valorar vendedor</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                )}
            </KeyboardAvoidingView>

            {/* ══ MODAL VALORACIÓN ══ */}
            <Modal visible={showReviewModal} transparent animationType="slide" onRequestClose={() => setShowReviewModal(false)}>
                <TouchableWithoutFeedback onPress={() => !reviewSending && setShowReviewModal(false)}>
                    <View style={styles.optOverlay}>
                        <TouchableWithoutFeedback>
                            <View style={styles.reviewCard}>
                                <View style={styles.sheetHandle} />
                                {reviewSent ? (
                                    <View style={styles.reviewSuccess}>
                                        <View style={styles.reviewSuccessIcon}>
                                            <Ionicons name="checkmark-circle" size={56} color={C.green} />
                                        </View>
                                        <Text style={styles.reviewSuccessTitle}>¡Gracias por tu valoración!</Text>
                                        <Text style={styles.reviewSuccessSub}>
                                            Tu opinión ayuda a otros compradores a confiar en este vendedor.
                                        </Text>
                                        <StarRating rating={existingReview?.rating || reviewRating} size={28} />
                                    </View>
                                ) : (
                                    <>
                                        <View style={styles.reviewSellerInfo}>
                                            <SellerAvatar profile={sellerProfile} size={60} />
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.reviewSellerName}>{sellerDisplayName}</Text>
                                                {sellerProfile?.location ? (
                                                    <Text style={styles.reviewSellerLoc}>
                                                        📍 {sellerProfile.location}
                                                    </Text>
                                                ) : null}
                                            </View>
                                            <TouchableOpacity
                                                onPress={navigateToSellerProfile}
                                                style={styles.viewProfileBtn}
                                            >
                                                <Text style={styles.viewProfileTxt}>Ver perfil</Text>
                                                <Ionicons name="chevron-forward" size={14} color={C.primary} />
                                            </TouchableOpacity>
                                        </View>
                                        <View style={styles.reviewDivider} />
                                        <Text style={styles.reviewTitle}>¿Cómo fue tu experiencia?</Text>
                                        <Text style={styles.reviewSub}>
                                            Valora al vendedor para{' '}
                                            <Text style={{ fontWeight: '700', color: C.dark }}>{title}</Text>
                                        </Text>
                                        <View style={styles.starsWrap}>
                                            <StarRating rating={reviewRating} onRate={setReviewRating} size={40} />
                                            <Text style={styles.ratingLabel}>
                                                {reviewRating === 0 && 'Toca para calificar'}
                                                {reviewRating === 1 && '😞 Muy mala experiencia'}
                                                {reviewRating === 2 && '😐 Mala experiencia'}
                                                {reviewRating === 3 && '😊 Experiencia normal'}
                                                {reviewRating === 4 && '😄 Buena experiencia'}
                                                {reviewRating === 5 && '🤩 ¡Excelente experiencia!'}
                                            </Text>
                                        </View>
                                        <TextInput
                                            style={styles.reviewInput}
                                            placeholder="Escribe un comentario (opcional)…"
                                            placeholderTextColor={C.muted}
                                            value={reviewComment}
                                            onChangeText={setReviewComment}
                                            multiline
                                            maxLength={400}
                                            textAlignVertical="top"
                                        />
                                        <Text style={styles.charCount}>{reviewComment.length}/400</Text>
                                        <View style={styles.reviewActions}>
                                            <TouchableOpacity
                                                style={styles.reviewCancelBtn}
                                                onPress={() => setShowReviewModal(false)}
                                                disabled={reviewSending}
                                            >
                                                <Text style={styles.reviewCancelTxt}>Ahora no</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                style={[styles.reviewSubmitBtn, (reviewRating === 0 || reviewSending) && styles.reviewSubmitBtnOff]}
                                                onPress={submitReview}
                                                disabled={reviewRating === 0 || reviewSending}
                                            >
                                                {reviewSending
                                                    ? <ActivityIndicator color="#fff" size="small" />
                                                    : (
                                                        <>
                                                            <Ionicons name="star" size={16} color="#fff" />
                                                            <Text style={styles.reviewSubmitTxt}>Enviar valoración</Text>
                                                        </>
                                                    )
                                                }
                                            </TouchableOpacity>
                                        </View>
                                    </>
                                )}
                            </View>
                        </TouchableWithoutFeedback>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>

            {/* ══ MODAL IMAGEN ══ */}
            <Modal visible={showImgOpts} transparent animationType="slide" onRequestClose={() => setShowImgOpts(false)}>
                <TouchableWithoutFeedback onPress={() => setShowImgOpts(false)}>
                    <View style={styles.optOverlay}>
                        <TouchableWithoutFeedback>
                            <View style={styles.chatOptsCard}>
                                <View style={styles.sheetHandle} />
                                <Text style={styles.chatOptsTitle}>Enviar imagen</Text>
                                <TouchableOpacity style={styles.chatOptItem} onPress={() => pickAndSend(true)}>
                                    <View style={[styles.chatOptIcon, { backgroundColor: C.primaryDim }]}>
                                        <Ionicons name="camera-outline" size={22} color={C.dark} />
                                    </View>
                                    <View style={styles.chatOptInfo}>
                                        <Text style={styles.chatOptTxt}>Tomar foto</Text>
                                        <Text style={styles.chatOptSub}>Usa la cámara del dispositivo</Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={16} color={C.border} />
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.chatOptItem} onPress={() => pickAndSend(false)}>
                                    <View style={[styles.chatOptIcon, { backgroundColor: '#EDE7F6' }]}>
                                        <Ionicons name="images-outline" size={22} color="#7B1FA2" />
                                    </View>
                                    <View style={styles.chatOptInfo}>
                                        <Text style={styles.chatOptTxt}>Elegir de galería</Text>
                                        <Text style={styles.chatOptSub}>Selecciona una foto guardada</Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={16} color={C.border} />
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.chatOptCancel} onPress={() => setShowImgOpts(false)}>
                                    <Text style={styles.chatOptCancelTxt}>Cancelar</Text>
                                </TouchableOpacity>
                            </View>
                        </TouchableWithoutFeedback>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>

            {/* ══ MODAL OPCIONES CHAT (⋮) ══ */}
            <Modal visible={showChatOpts} transparent animationType="slide" onRequestClose={() => setShowChatOpts(false)}>
                <TouchableWithoutFeedback onPress={() => setShowChatOpts(false)}>
                    <View style={styles.optOverlay}>
                        <TouchableWithoutFeedback>
                            <View style={styles.chatOptsCard}>
                                <View style={styles.sheetHandle} />
                                <Text style={styles.chatOptsTitle}>Opciones del chat</Text>
                                <TouchableOpacity style={styles.chatOptItem} onPress={navigateToSellerProfile}>
                                    <View style={[styles.chatOptIcon, { backgroundColor: C.primaryDim }]}>
                                        {sellerProfile?.avatar ? (
                                            <Image source={{ uri: sellerProfile.avatar }} style={{ width: 42, height: 42, borderRadius: 21 }} />
                                        ) : (
                                            <Ionicons name="person-outline" size={20} color={C.primary} />
                                        )}
                                    </View>
                                    <View style={styles.chatOptInfo}>
                                        <Text style={styles.chatOptTxt}>
                                            {isSeller ? 'Ver perfil del comprador' : 'Ver perfil del vendedor'}
                                        </Text>
                                        <Text style={styles.chatOptSub}>
                                            {sellerDisplayName} · Revisa publicaciones y reseñas
                                        </Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={16} color={C.border} />
                                </TouchableOpacity>
                                {isSeller && listingStatus === 'active' && (
                                    <TouchableOpacity style={styles.chatOptItem} onPress={handleMarkAsSold}>
                                        <View style={[styles.chatOptIcon, { backgroundColor: '#E8F5E9' }]}>
                                            <Ionicons name="checkmark-circle-outline" size={20} color={C.green} />
                                        </View>
                                        <View style={styles.chatOptInfo}>
                                            <Text style={styles.chatOptTxt}>Marcar como vendido</Text>
                                            <Text style={styles.chatOptSub}>Cierra esta negociación y el chat</Text>
                                        </View>
                                        <Ionicons name="chevron-forward" size={16} color={C.border} />
                                    </TouchableOpacity>
                                )}
                                {!isSeller && chatClosed && !reviewSent && (
                                    <TouchableOpacity style={styles.chatOptItem} onPress={() => { setShowChatOpts(false); setShowReviewModal(true); }}>
                                        <View style={[styles.chatOptIcon, { backgroundColor: C.goldDim }]}>
                                            <Ionicons name="star-outline" size={20} color={C.gold} />
                                        </View>
                                        <View style={styles.chatOptInfo}>
                                            <Text style={styles.chatOptTxt}>Valorar al vendedor</Text>
                                            <Text style={styles.chatOptSub}>Ayuda a otros compradores</Text>
                                        </View>
                                        <Ionicons name="chevron-forward" size={16} color={C.border} />
                                    </TouchableOpacity>
                                )}
                                {!isSeller && reviewSent && (
                                    <View style={[styles.chatOptItem, { opacity: 0.6 }]}>
                                        <View style={[styles.chatOptIcon, { backgroundColor: '#E8F5E9' }]}>
                                            <Ionicons name="checkmark-circle" size={20} color={C.green} />
                                        </View>
                                        <View style={styles.chatOptInfo}>
                                            <Text style={styles.chatOptTxt}>Ya valoraste a este vendedor</Text>
                                            <StarRating rating={existingReview?.rating || 0} size={14} />
                                        </View>
                                    </View>
                                )}
                                <View style={styles.chatOptDivider} />
                                <TouchableOpacity style={styles.chatOptItem} onPress={() => {
                                    setShowChatOpts(false);
                                    Alert.alert('Reportar', 'Selecciona el motivo', [
                                        { text: 'Spam o publicidad',  onPress: () => Alert.alert('Reportado', 'Gracias.') },
                                        { text: 'Intento de estafa', onPress: () => Alert.alert('Reportado', 'Gracias.') },
                                        { text: 'Cancelar', style: 'cancel' },
                                    ]);
                                }}>
                                    <View style={[styles.chatOptIcon, { backgroundColor: '#FFF3E0' }]}>
                                        <Ionicons name="warning-outline" size={20} color={C.accent} />
                                    </View>
                                    <View style={styles.chatOptInfo}>
                                        <Text style={styles.chatOptTxt}>Reportar conversación</Text>
                                        <Text style={styles.chatOptSub}>Spam, estafa o contenido inapropiado</Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={16} color={C.border} />
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.chatOptCancel} onPress={() => setShowChatOpts(false)}>
                                    <Text style={styles.chatOptCancelTxt}>Cancelar</Text>
                                </TouchableOpacity>
                            </View>
                        </TouchableWithoutFeedback>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>

            {/* ══ MODAL OPCIONES MENSAJE (long press) ══ */}
            <Modal visible={selectedMsg !== null} transparent animationType="slide" onRequestClose={() => setSelectedMsg(null)}>
                <TouchableWithoutFeedback onPress={() => setSelectedMsg(null)}>
                    <View style={styles.optOverlay}>
                        <TouchableWithoutFeedback>
                            <View style={styles.optCard}>
                                <View style={styles.sheetHandle} />
                                <View style={styles.optPreview}>
                                    <Ionicons name={selectedMsg?.body?.startsWith('__IMG__') ? 'image-outline' : 'chatbubble-outline'} size={14} color={C.muted} />
                                    <Text style={styles.optPreviewTxt} numberOfLines={2}>
                                        {selectedMsg?.body?.startsWith('__IMG__') ? 'Imagen' : selectedMsg?.body}
                                    </Text>
                                </View>
                                {selectedMsg?.sender_id === user?.id && (
                                    <>
                                        <TouchableOpacity style={styles.optItem} onPress={() => startEdit(selectedMsg)}>
                                            <Ionicons name="create-outline" size={22} color={C.dark} />
                                            <Text style={styles.optTxt}>Editar mensaje</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={styles.optItem} onPress={() => deleteMessage(selectedMsg)}>
                                            <Ionicons name="trash-outline" size={22} color={C.red} />
                                            <Text style={[styles.optTxt, { color: C.red }]}>Eliminar mensaje</Text>
                                        </TouchableOpacity>
                                    </>
                                )}
                                {selectedMsg?.sender_id !== user?.id && (
                                    <TouchableOpacity style={styles.optItem} onPress={() => replyTo(selectedMsg)}>
                                        <Ionicons name="return-down-back-outline" size={22} color={C.dark} />
                                        <Text style={styles.optTxt}>Responder</Text>
                                    </TouchableOpacity>
                                )}
                                <TouchableOpacity style={styles.optItem} onPress={() => { setSelectedMsg(null); Alert.alert('Reporte enviado', 'Gracias por tu reporte.'); }}>
                                    <Ionicons name="warning-outline" size={22} color={C.accent} />
                                    <Text style={styles.optTxt}>Reportar mensaje</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.optCancel} onPress={() => setSelectedMsg(null)}>
                                    <Text style={styles.optCancelTxt}>Cancelar</Text>
                                </TouchableOpacity>
                            </View>
                        </TouchableWithoutFeedback>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>

            {/* ══ MODAL AGREGAR MENSAJE RÁPIDO ══ */}
            <Modal visible={showAddQuick} transparent animationType="slide" onRequestClose={() => setShowAddQuick(false)}>
                <TouchableWithoutFeedback onPress={() => setShowAddQuick(false)}>
                    <View style={styles.optOverlay}>
                        <TouchableWithoutFeedback>
                            <View style={styles.modalCard}>
                                <View style={styles.sheetHandle} />
                                <Text style={styles.modalTitle}>Nuevo mensaje rápido</Text>
                                <TextInput
                                    style={styles.modalInput}
                                    placeholder="Escribe tu mensaje personalizado…"
                                    placeholderTextColor={C.muted}
                                    value={newQuickMsg}
                                    onChangeText={setNewQuickMsg}
                                    autoFocus
                                    multiline
                                    maxLength={200}
                                />
                                <View style={styles.modalActions}>
                                    <TouchableOpacity style={styles.modalCancel} onPress={() => setShowAddQuick(false)}>
                                        <Text style={styles.modalCancelTxt}>Cancelar</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={styles.modalConfirm} onPress={addMyQuick}>
                                        <Text style={styles.modalConfirmTxt}>Guardar</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </TouchableWithoutFeedback>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>

            {/* ══ VISOR IMAGEN ══ */}
            <Modal visible={imageViewer !== null} transparent animationType="fade" onRequestClose={() => setImageViewer(null)}>
                <TouchableWithoutFeedback onPress={() => setImageViewer(null)}>
                    <View style={styles.imgViewerBg}>
                        <TouchableWithoutFeedback>
                            <View>
                                {imageViewer !== null && (
                                    <Image source={{ uri: imageViewer }} style={styles.imgViewerImg} resizeMode="contain" />
                                )}
                            </View>
                        </TouchableWithoutFeedback>
                        <TouchableOpacity style={styles.imgViewerClose} onPress={() => setImageViewer(null)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                            <Ionicons name="close" size={28} color="#fff" />
                        </TouchableOpacity>
                        {imageViewer !== null && (
                            <View style={styles.imgViewerActions}>
                                <TouchableOpacity style={styles.imgViewerBtn} onPress={() => Linking.openURL(imageViewer)}>
                                    <Ionicons name="open-outline" size={16} color="#fff" />
                                    <Text style={styles.imgViewerBtnTxt}>Abrir en navegador</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </TouchableWithoutFeedback>
            </Modal>

        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container:              { flex: 1, backgroundColor: C.bg },
    centered:               { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
    loadingTxt:             { fontSize: 15, color: C.muted },

    header:                 { backgroundColor: C.dark, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
    backBtn:                { padding: 6 },
    headerInfo:             { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    headerTitle:            { color: '#fff', fontSize: 16, fontWeight: '700' },
    headerSub:              { color: C.muted, fontSize: 12, marginTop: 1 },
    menuBtn:                { padding: 8 },

    avatarContainer:        { overflow: 'hidden' },
    avatarFallback:         { backgroundColor: C.primaryDim, justifyContent: 'center', alignItems: 'center' },

    productBanner:          { backgroundColor: C.dark, paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)', flexDirection: 'row', alignItems: 'center', gap: 8 },
    productBannerTxt:       { color: '#fff', fontSize: 13, fontWeight: '600' },
    productBannerSub:       { color: C.muted, fontSize: 11, marginTop: 1 },
    soldBadge:              { backgroundColor: C.green, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
    soldBadgeTxt:           { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },

    closedBanner:           { backgroundColor: '#F0FDF4', borderBottomWidth: 1, borderBottomColor: '#BBF7D0', paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
    closedIconWrap:         { width: 40, height: 40, borderRadius: 20, backgroundColor: '#DCFCE7', justifyContent: 'center', alignItems: 'center' },
    closedTitle:            { fontSize: 14, fontWeight: '700', color: '#166534' },
    closedSub:              { fontSize: 12, color: '#4ADE80', marginTop: 1 },
    reviewBtn:              { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.gold, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
    reviewBtnTxt:           { color: '#fff', fontSize: 13, fontWeight: '700' },
    reviewedBtn:            { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#DCFCE7', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: C.green },
    reviewedBtnTxt:         { color: C.green, fontSize: 13, fontWeight: '700' },

    msgList:                { padding: 12, flexGrow: 1 },
    emptyChat:              { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60, paddingHorizontal: 40, gap: 12 },
    emptyIcon:              { width: 80, height: 80, borderRadius: 40, backgroundColor: C.primaryDim, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
    emptyChatTitle:         { fontSize: 19, fontWeight: '700', color: C.dark },
    emptyChatSub:           { fontSize: 14, color: C.muted, textAlign: 'center', lineHeight: 21 },

    dateSep:                { flexDirection: 'row', alignItems: 'center', marginVertical: 16, gap: 8 },
    dateLine:               { flex: 1, height: 1, backgroundColor: C.border },
    dateText:               { fontSize: 13, color: C.mid, backgroundColor: C.bg, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },

    msgRow:                 { flexDirection: 'row', marginBottom: 6, alignItems: 'flex-end', gap: 6, paddingHorizontal: 2 },
    msgRowMe:               { justifyContent: 'flex-end' },
    msgRowSelected:         { backgroundColor: C.primaryDim, borderRadius: 10 },
    bubble:                 { maxWidth: '78%', padding: 10, borderRadius: 18 },
    bubbleMe:               { backgroundColor: C.primary, borderBottomRightRadius: 4 },
    bubbleThem:             { backgroundColor: C.surface, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: C.border },
    bubbleImg:              { padding: 4 },
    bubbleDeleted:          { backgroundColor: C.bg, borderColor: C.border },
    bubbleSelected:         { opacity: 0.85 },
    deletedRow:             { flexDirection: 'row', alignItems: 'center', gap: 5 },
    deletedTxt:             { fontSize: 13, color: C.muted, fontStyle: 'italic' },
    bubbleTxt:              { fontSize: 16, color: C.dark, lineHeight: 22 },
    bubbleTxtMe:            { color: '#fff' },
    msgMeta:                { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4, marginTop: 3 },
    editedLbl:              { fontSize: 11, color: C.muted, fontStyle: 'italic' },
    bubbleTime:             { fontSize: 11, color: C.muted },
    bubbleTimeMe:           { color: 'rgba(255,255,255,0.6)' },
    bubbleTimeImg:          { color: 'rgba(255,255,255,0.7)', marginTop: 4, textAlign: 'right', fontSize: 11 },
    chatImg:                { width: 200, height: 200, borderRadius: 12 },

    editBanner:             { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFBF0', paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.accent },
    editBannerTxt:          { flex: 1, fontSize: 13, color: C.accent, fontWeight: '600' },

    quickPanel:             { backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.border, maxHeight: 260 },
    quickPanelHeader:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border },
    quickPanelTitleRow:     { flexDirection: 'row', alignItems: 'center', gap: 6 },
    quickPanelTitle:        { fontSize: 14, fontWeight: '700', color: C.dark },
    addQuickBtn:            { fontSize: 14, color: C.red, fontWeight: '700' },
    quickItem:              { paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.bg },
    quickItemTxt:           { fontSize: 15, color: C.dark },
    quickItemHint:          { fontSize: 11, color: C.muted, marginTop: 2 },

    inputBar:               { flexDirection: 'row', padding: 10, gap: 8, backgroundColor: C.dark, alignItems: 'flex-end', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)' },
    iconBtn:                { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(74,144,217,0.15)', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: C.primary },
    iconBtnActive:          { backgroundColor: C.red, borderColor: C.red },
    input:                  { flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 24, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, color: '#fff', maxHeight: 120, borderWidth: 1, borderColor: C.primary },
    sendBtn:                { width: 44, height: 44, borderRadius: 22, backgroundColor: C.primary, justifyContent: 'center', alignItems: 'center' },
    sendBtnOff:             { backgroundColor: 'rgba(74,144,217,0.25)' },
    closedInputBar:         { flexDirection: 'row', padding: 14, gap: 10, backgroundColor: C.dark, alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', justifyContent: 'center' },
    closedInputTxt:         { fontSize: 14, color: C.muted },
    reviewBtnInline:        { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.goldDim, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: C.gold },
    reviewBtnInlineTxt:     { color: C.gold, fontSize: 13, fontWeight: '700' },

    reviewCard:             { backgroundColor: C.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 16, paddingHorizontal: 24, paddingBottom: 36, gap: 14 },
    reviewSellerInfo:       { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
    reviewSellerName:       { fontSize: 17, fontWeight: '700', color: C.dark },
    reviewSellerLoc:        { fontSize: 13, color: C.muted, marginTop: 2 },
    viewProfileBtn:         { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: C.primaryDim, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
    viewProfileTxt:         { fontSize: 13, color: C.primary, fontWeight: '600' },
    reviewDivider:          { height: 1, backgroundColor: C.border },
    reviewTitle:            { fontSize: 20, fontWeight: '800', color: C.dark, textAlign: 'center' },
    reviewSub:              { fontSize: 13, color: C.muted, textAlign: 'center', lineHeight: 19 },
    starsWrap:              { alignItems: 'center', gap: 10, paddingVertical: 8 },
    ratingLabel:            { fontSize: 15, color: C.mid, fontWeight: '500', minHeight: 22 },
    reviewInput:            { backgroundColor: C.bg, borderRadius: 14, padding: 14, fontSize: 15, color: C.dark, borderWidth: 1.5, borderColor: C.border, minHeight: 90 },
    charCount:              { fontSize: 12, color: C.muted, textAlign: 'right', marginTop: -6 },
    reviewActions:          { flexDirection: 'row', gap: 12, marginTop: 4 },
    reviewCancelBtn:        { flex: 1, borderWidth: 1.5, borderColor: C.border, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
    reviewCancelTxt:        { color: C.muted, fontSize: 15, fontWeight: '600' },
    reviewSubmitBtn:        { flex: 2, backgroundColor: C.gold, borderRadius: 14, paddingVertical: 15, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 },
    reviewSubmitBtnOff:     { backgroundColor: '#E8D98A' },
    reviewSubmitTxt:        { color: '#fff', fontSize: 15, fontWeight: '800' },
    reviewSuccess:          { alignItems: 'center', gap: 12, paddingVertical: 20 },
    reviewSuccessIcon:      { width: 88, height: 88, borderRadius: 44, backgroundColor: '#DCFCE7', justifyContent: 'center', alignItems: 'center' },
    reviewSuccessTitle:     { fontSize: 20, fontWeight: '800', color: C.dark },
    reviewSuccessSub:       { fontSize: 14, color: C.muted, textAlign: 'center', lineHeight: 21, paddingHorizontal: 10 },

    sheetHandle:            { width: 40, height: 4, backgroundColor: C.border, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
    optOverlay:             { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },

    chatOptsCard:           { backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 16, paddingBottom: 24 },
    chatOptsTitle:          { fontSize: 17, fontWeight: '700', color: C.dark, paddingHorizontal: 22, marginBottom: 8 },
    chatOptItem:            { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, gap: 14 },
    chatOptIcon:            { width: 42, height: 42, borderRadius: 21, justifyContent: 'center', alignItems: 'center', flexShrink: 0, overflow: 'hidden' },
    chatOptInfo:            { flex: 1 },
    chatOptTxt:             { fontSize: 15, fontWeight: '600', color: C.dark },
    chatOptSub:             { fontSize: 12, color: C.muted, marginTop: 1 },
    chatOptDivider:         { height: 1, backgroundColor: C.bg, marginVertical: 6, marginHorizontal: 20 },
    chatOptCancel:          { marginHorizontal: 16, marginTop: 10, backgroundColor: C.bg, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
    chatOptCancelTxt:       { fontSize: 16, fontWeight: '700', color: C.muted },

    optCard:                { backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 16, paddingBottom: 16 },
    optPreview:             { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 12, marginHorizontal: 16, marginBottom: 8, backgroundColor: C.bg, borderRadius: 12 },
    optPreviewTxt:          { flex: 1, fontSize: 13, color: C.mid, fontStyle: 'italic' },
    optItem:                { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.bg, gap: 14, minHeight: 56 },
    optTxt:                 { fontSize: 16, color: C.dark },
    optCancel:              { marginHorizontal: 16, marginTop: 8, backgroundColor: C.bg, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
    optCancelTxt:           { fontSize: 16, fontWeight: '700', color: C.muted },

    modalCard:              { backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 16, paddingHorizontal: 24, paddingBottom: 32, gap: 16 },
    modalTitle:             { fontSize: 18, fontWeight: '700', color: C.dark },
    modalInput:             { backgroundColor: C.bg, borderRadius: 12, padding: 14, fontSize: 16, color: C.dark, borderWidth: 1.5, borderColor: C.primary, minHeight: 80, textAlignVertical: 'top' },
    modalActions:           { flexDirection: 'row', gap: 12 },
    modalCancel:            { flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
    modalCancelTxt:         { color: C.muted, fontSize: 16, fontWeight: '600' },
    modalConfirm:           { flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
    modalConfirmTxt:        { color: '#fff', fontSize: 16, fontWeight: '700' },

    imgViewerBg:            { flex: 1, backgroundColor: 'rgba(0,0,0,0.96)', justifyContent: 'center', alignItems: 'center' },
    imgViewerClose:         { position: 'absolute', top: 52, right: 20, zIndex: 10, padding: 12, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 25 },
    imgViewerImg:           { width: SW, height: SH * 0.75 },
    imgViewerActions:       { position: 'absolute', bottom: 60, flexDirection: 'row', gap: 12 },
    imgViewerBtn:           { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 25, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
    imgViewerBtnTxt:        { color: '#fff', fontSize: 15, fontWeight: '600' },
});
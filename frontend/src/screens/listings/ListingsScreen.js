import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
    View, Text, FlatList, TouchableOpacity, StyleSheet,
    ActivityIndicator, TextInput, Image, RefreshControl,
    ScrollView, Platform, Dimensions, PixelRatio,
    StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../../services/supabaseClient';

// ─── Sistema Responsive ────────────────────────────────────────────────────────
// Tomamos las dimensiones DENTRO del componente para evitar problemas en APK
// cuando el dispositivo rota o tiene insets distintos.
const { width: SW, height: SH } = Dimensions.get('window');

// Escala relativa a un diseño base de 390px de ancho (iPhone 14 / Pixel 7)
const BASE_W = 390;
const scale   = (size) => Math.round((SW / BASE_W) * size);
const vs      = (size) => Math.round((SH / 844) * size);   // escala vertical

// Font scale: respeta preferencias de accesibilidad del usuario pero acota el máximo
const fs = (size) => {
    const scaled = scale(size);
    return Math.min(scaled, size * 1.3); // nunca más del 130% del diseño original
};

// Columnas de grid: 2 en pantallas normales, podría ser 3 en tablets
const NUM_COLS = SW >= 600 ? 3 : 2;
const CARD_W   = (SW - scale(48)) / NUM_COLS;
const BANNER_H = vs(160);
const TAB_H    = Platform.OS === 'android' ? vs(90) : vs(100);

// ─── Paleta ────────────────────────────────────────────────────────────────────
const C = {
    bg:         '#F2F4F8',
    surface:    '#FFFFFF',
    primary:    '#FF6B35',
    primaryDim: '#FFF0EB',
    secondary:  '#1A2B4B',
    dark:       '#0F1923',
    mid:        '#4A5568',
    muted:      '#94A3B8',
    border:     '#E2E8F0',
    red:        '#EF4444',
    green:      '#22C55E',
    gold:       '#F59E0B',
    purple:     '#7C3AED',
    shadow:     'rgba(0,0,0,0.10)',
    badge_sale: '#EF4444',
    badge_feat: '#7C3AED',
    badge_hot:  '#F59E0B',
};

const CONDITION_LABEL = {
    new:      { text: 'Nuevo',       color: C.green  },
    like_new: { text: 'Como nuevo',  color: '#0EA5E9' },
    good:     { text: 'Buen estado', color: C.muted  },
    fair:     { text: 'Regular',     color: C.gold   },
};

// ─── Stars ────────────────────────────────────────────────────────────────────
function Stars({ rating = 0, size = scale(10) }) {
    return (
        <View style={{ flexDirection: 'row', gap: scale(1) }}>
            {[1, 2, 3, 4, 5].map(i => (
                <Ionicons
                    key={i}
                    name={i <= Math.round(rating) ? 'star' : 'star-outline'}
                    size={size}
                    color={C.gold}
                />
            ))}
        </View>
    );
}

// ─── DiscountBadge ─────────────────────────────────────────────────────────────
function DiscountBadge({ percent }) {
    if (!percent || percent <= 0) return null;
    return (
        <View style={s.discountBadge}>
            <Text style={s.discountTxt}>-{percent}%</Text>
        </View>
    );
}

// ─── BannerCarousel ───────────────────────────────────────────────────────────
function BannerCarousel({ banners, onPress }) {
    const [active, setActive] = useState(0);
    const scrollRef = useRef(null);
    const timerRef  = useRef(null);

    useEffect(() => {
        if (banners.length <= 1) return;
        timerRef.current = setInterval(() => {
            setActive(prev => {
                const next = (prev + 1) % banners.length;
                scrollRef.current?.scrollTo({ x: next * SW, animated: true });
                return next;
            });
        }, 3500);
        return () => clearInterval(timerRef.current);
    }, [banners.length]);

    if (!banners.length) return null;

    return (
        <View style={s.bannerContainer}>
            <ScrollView
                ref={scrollRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={e => {
                    const idx = Math.round(e.nativeEvent.contentOffset.x / SW);
                    setActive(idx);
                }}
            >
                {banners.map((b, i) => (
                    <TouchableOpacity
                        key={b.id ?? i}
                        activeOpacity={0.92}
                        onPress={() => onPress && onPress(b)}
                        style={[s.bannerSlide, { backgroundColor: b.bg_color || C.primary }]}
                    >
                        {b.image_url ? (
                            <Image source={{ uri: b.image_url }} style={s.bannerImg} />
                        ) : (
                            <View style={s.bannerTextWrap}>
                                <Text style={[s.bannerTitle, { color: b.text_color || '#fff' }]} numberOfLines={2}>
                                    {b.title}
                                </Text>
                                {b.subtitle && (
                                    <Text style={[s.bannerSubtitle, { color: b.text_color || '#fff' }]} numberOfLines={1}>
                                        {b.subtitle}
                                    </Text>
                                )}
                                <View style={s.bannerBtn}>
                                    <Text style={s.bannerBtnTxt}>Ver ahora →</Text>
                                </View>
                            </View>
                        )}
                        <View style={s.bannerGradient} />
                    </TouchableOpacity>
                ))}
            </ScrollView>
            <View style={s.bannerDots}>
                {banners.map((_, i) => (
                    <View key={i} style={[s.dot, i === active && s.dotActive]} />
                ))}
            </View>
        </View>
    );
}

// ─── TopSellers ───────────────────────────────────────────────────────────────
function TopSellers({ sellers, navigation }) {
    if (!sellers.length) return null;
    return (
        <View style={s.section}>
            <View style={s.sectionHeader}>
                <Text style={s.sectionTitle}>⭐ Mejor Calificados</Text>
                <TouchableOpacity><Text style={s.seeAll}>Ver todos</Text></TouchableOpacity>
            </View>
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.sellersContent}
            >
                {sellers.map(seller => (
                    <TouchableOpacity
                        key={seller.id}
                        style={s.sellerCard}
                        onPress={() => navigation.navigate('SellerProfile', { sellerId: seller.id })}
                        activeOpacity={0.85}
                    >
                        <View style={s.sellerAvatarWrap}>
                            {seller.avatar ? (
                                <Image source={{ uri: seller.avatar }} style={s.sellerAvatar} />
                            ) : (
                                <View style={[s.sellerAvatar, s.sellerAvatarFallback]}>
                                    <Text style={s.sellerInitial}>
                                        {(seller.name || 'U')[0].toUpperCase()}
                                    </Text>
                                </View>
                            )}
                            {seller.avg_rating >= 4.5 && (
                                <View style={s.verifiedBadge}>
                                    <Ionicons name="shield-checkmark" size={scale(10)} color="#fff" />
                                </View>
                            )}
                        </View>
                        <Text style={s.sellerName} numberOfLines={1}>{seller.name || 'Usuario'}</Text>
                        <Stars rating={seller.avg_rating} size={scale(9)} />
                        <Text style={s.sellerReviews}>{seller.review_count} reseñas</Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>
        </View>
    );
}

// ─── ProductCard ──────────────────────────────────────────────────────────────
function ProductCard({ item, onPress }) {
    const condition  = CONDITION_LABEL[item.condition] || null;
    const hasDiscount = item.discount_percent > 0;

    return (
        <TouchableOpacity style={s.card} onPress={onPress} activeOpacity={0.88}>
            <View style={s.cardImgWrap}>
                {item.image_url ? (
                    <Image source={{ uri: item.image_url }} style={s.cardImg} />
                ) : (
                    <View style={s.cardImgPlaceholder}>
                        <Ionicons name="cube-outline" size={scale(32)} color={C.muted} />
                    </View>
                )}
                <DiscountBadge percent={item.discount_percent} />
                {item.featured && (
                    <View style={[s.miniTag, { backgroundColor: C.badge_feat }]}>
                        <Text style={s.miniTagTxt}>DEST</Text>
                    </View>
                )}
                {item.urgent && (
                    <View style={s.hotTag}>
                        <Text style={s.hotTagTxt}>🔥</Text>
                    </View>
                )}
                {item.delivery && (
                    <View style={s.deliveryTag}>
                        <Ionicons name="bicycle-outline" size={scale(10)} color={C.primary} />
                    </View>
                )}
            </View>

            <View style={s.cardBody}>
                <Text style={s.cardTitle} numberOfLines={2}>{item.title}</Text>

                {condition && (
                    <View style={[s.conditionChip, { backgroundColor: condition.color + '20' }]}>
                        <Text style={[s.conditionTxt, { color: condition.color }]}>{condition.text}</Text>
                    </View>
                )}

                <View style={s.priceRow}>
                    <Text style={s.cardPrice}>Bs {parseFloat(item.price).toFixed(0)}</Text>
                    {hasDiscount && item.original_price && (
                        <Text style={s.originalPrice}>Bs {parseFloat(item.original_price).toFixed(0)}</Text>
                    )}
                </View>

                {item.seller_rating > 0 && (
                    <View style={s.ratingRow}>
                        <Stars rating={item.seller_rating} size={scale(9)} />
                        <Text style={s.ratingTxt}>({item.seller_review_count})</Text>
                    </View>
                )}

                <View style={s.cardFooter}>
                    <Text style={s.cardUser} numberOfLines={1}>
                        {item.user?.name ?? 'Usuario'}
                    </Text>
                    {item.views > 0 && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale(2) }}>
                            <Ionicons name="eye-outline" size={scale(10)} color={C.muted} />
                            <Text style={s.viewsTxt}>{item.views}</Text>
                        </View>
                    )}
                </View>

                {item.location && (
                    <Text style={s.cardLocation} numberOfLines={1}>
                        📍 {item.location}
                    </Text>
                )}
            </View>
        </TouchableOpacity>
    );
}

// ─── SCREEN PRINCIPAL ─────────────────────────────────────────────────────────
export default function ListingsScreen({ navigation }) {
    const [listings,    setListings]    = useState([]);
    const [categories,  setCategories]  = useState([]);
    const [banners,     setBanners]     = useState([]);
    const [topSellers,  setTopSellers]  = useState([]);
    const [loading,     setLoading]     = useState(true);
    const [refreshing,  setRefreshing]  = useState(false);
    const [search,      setSearch]      = useState('');
    const [category,    setCategory]    = useState('Todo');
    const [unreadCount, setUnreadCount] = useState(0);
    const [sortBy,      setSortBy]      = useState('newest');

    const unreadSubRef = useRef(null);

    useFocusEffect(
        useCallback(() => {
            loadAll();
            subscribeToUnread();
            return () => { unreadSubRef.current?.unsubscribe(); };
        }, [])
    );

    const loadAll = async () => {
        await Promise.all([
            fetchListings(),
            fetchCategories(),
            fetchBanners(),
            fetchTopSellers(),
            fetchUnreadCount(),
        ]);
        setLoading(false);
        setRefreshing(false);
    };

    const fetchListings = async () => {
        try {
            let { data: listData, error } = await supabase
                .from('listings_with_rating')
                .select('*')
                .eq('status', 'active')
                .order('created_at', { ascending: false });

            if (error) {
                const { data: fallback, error: fallbackErr } = await supabase
                    .from('listings')
                    .select('*')
                    .eq('status', 'active')
                    .order('created_at', { ascending: false });
                if (fallbackErr) throw fallbackErr;
                await enrichWithProfiles(fallback || []);
                return;
            }
            await enrichWithProfiles(listData || []);
        } catch (err) {
            console.log('fetchListings error:', err.message);
        }
    };

    const enrichWithProfiles = async (listData) => {
        if (!listData.length) { setListings([]); return; }
        const userIds = [...new Set(listData.map(l => l.user_id).filter(Boolean))];
        const { data: profilesData } = await supabase
            .from('profiles')
            .select('id, name, avatar')
            .in('id', userIds);
        const profileMap = {};
        (profilesData || []).forEach(p => { profileMap[p.id] = p; });
        setListings(listData.map(l => ({ ...l, user: profileMap[l.user_id] || null })));
    };

    const fetchCategories = async () => {
        try {
            const { data, error } = await supabase
                .from('categories')
                .select('*')
                .eq('active', true)
                .order('sort_order', { ascending: true });
            if (error) { setCategories(FALLBACK_CATEGORIES); return; }
            setCategories(data && data.length ? data : FALLBACK_CATEGORIES);
        } catch { setCategories(FALLBACK_CATEGORIES); }
    };

    const fetchBanners = async () => {
        try {
            const now = new Date().toISOString();
            const { data, error } = await supabase
                .from('banners')
                .select('*')
                .eq('active', true)
                .or(`starts_at.is.null,starts_at.lte.${now}`)
                .or(`ends_at.is.null,ends_at.gte.${now}`)
                .order('sort_order', { ascending: true });
            if (error || !data?.length) { setBanners(FALLBACK_BANNERS); return; }
            setBanners(data);
        } catch { setBanners(FALLBACK_BANNERS); }
    };

    const fetchTopSellers = async () => {
        try {
            const { data, error } = await supabase
                .from('seller_reviews')
                .select('seller_id, rating')
                .limit(200);
            if (error) return;

            const agg = {};
            (data || []).forEach(r => {
                if (!agg[r.seller_id]) agg[r.seller_id] = { sum: 0, count: 0 };
                agg[r.seller_id].sum   += r.rating;
                agg[r.seller_id].count += 1;
            });

            const ranked = Object.entries(agg)
                .map(([id, v]) => ({ id, avg_rating: v.sum / v.count, review_count: v.count }))
                .filter(s => s.review_count >= 1)
                .sort((a, b) => b.avg_rating - a.avg_rating)
                .slice(0, 10);

            if (!ranked.length) return;

            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, name, avatar')
                .in('id', ranked.map(r => r.id));

            const profileMap = {};
            (profiles || []).forEach(p => { profileMap[p.id] = p; });
            setTopSellers(ranked.map(r => ({ ...r, ...(profileMap[r.id] || {}) })));
        } catch (err) {
            console.log('fetchTopSellers error:', err.message);
        }
    };

    const fetchUnreadCount = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            const { count, error } = await supabase
                .from('messages')
                .select('*', { count: 'exact', head: true })
                .eq('receiver_id', user.id)
                .eq('read', false)
                .eq('deleted', false);
            if (!error) setUnreadCount(count || 0);
        } catch (err) {
            console.log('fetchUnread error:', err.message);
        }
    };

    const subscribeToUnread = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        unreadSubRef.current = supabase
            .channel('unread-messages')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'messages', filter: `receiver_id=eq.${user.id}` },
                () => { fetchUnreadCount(); }
            )
            .subscribe();
    };

    const getSorted = (data) => {
        const copy = [...data];
        switch (sortBy) {
            case 'rating':    return copy.sort((a, b) => (b.seller_rating || 0) - (a.seller_rating || 0));
            case 'price_asc': return copy.sort((a, b) => a.price - b.price);
            case 'price_desc':return copy.sort((a, b) => b.price - a.price);
            default:          return copy;
        }
    };

    const filtered = getSorted(
        listings.filter(l => {
            const matchSearch   = l.title.toLowerCase().includes(search.toLowerCase());
            const matchCategory = category === 'Todo' || l.category === category;
            return matchSearch && matchCategory;
        })
    );

    const handleBannerPress = (banner) => {
        if (banner.link_type === 'category' && banner.link_value) {
            setCategory(banner.link_value);
        }
    };

    // ── Subcomponentes inline ────────────────────────────────────────────────
    const Header = () => (
        <View style={s.header}>
            <View style={s.logoWrap}>
                <View style={s.logoIcon}>
                    <Ionicons name="storefront" size={scale(20)} color="#fff" />
                </View>
                <View>
                    <Text style={s.logoTitle}>Cachivacheros</Text>
                    <Text style={s.logoSub}>📍 Santa Cruz · Bolivia</Text>
                </View>
            </View>
            <View style={s.headerActions}>
                {/* Mensajes con badge — navega a conversations tab */}
                <TouchableOpacity
                    style={s.headerBtn}
                    onPress={() => navigation.navigate('conversations')}
                    activeOpacity={0.8}
                >
                    <Ionicons name="chatbubbles-outline" size={scale(22)} color="#fff" />
                    {unreadCount > 0 && (
                        <View style={s.unreadBadge}>
                            <Text style={s.unreadBadgeTxt}>
                                {unreadCount > 99 ? '99+' : unreadCount}
                            </Text>
                        </View>
                    )}
                </TouchableOpacity>
                {/* Perfil */}
                <TouchableOpacity
                    style={s.headerBtn}
                    onPress={() => navigation.navigate('profile')}
                    activeOpacity={0.8}
                >
                    <Ionicons name="person-circle-outline" size={scale(22)} color="#fff" />
                </TouchableOpacity>
            </View>
        </View>
    );

    const SearchBar = () => (
        <View style={s.searchSection}>
            <View style={s.searchBox}>
                <Ionicons name="search-outline" size={scale(17)} color={C.muted} />
                <TextInput
                    style={s.searchInput}
                    placeholder="Buscar productos..."
                    placeholderTextColor={C.muted}
                    value={search}
                    onChangeText={setSearch}
                    returnKeyType="search"
                />
                {search.length > 0 && (
                    <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Ionicons name="close-circle" size={scale(17)} color={C.muted} />
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );

    const CategoryBar = () => (
        <View style={s.catBarWrap}>
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.catBarContent}
            >
                {categories.map(cat => {
                    const active = category === cat.name;
                    return (
                        <TouchableOpacity
                            key={cat.slug ?? cat.name}
                            style={[
                                s.catChip,
                                active && { backgroundColor: cat.color || C.primary, borderColor: cat.color || C.primary },
                            ]}
                            onPress={() => setCategory(cat.name)}
                            activeOpacity={0.8}
                        >
                            <Text style={s.catIcon}>{cat.icon}</Text>
                            <Text style={[s.catLabel, active && { color: '#fff', fontWeight: '700' }]}>
                                {cat.name}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>
        </View>
    );

    const SortBar = () => (
        <View style={s.sortBar}>
            <Text style={s.resultsCount}>
                {filtered.length} producto{filtered.length !== 1 ? 's' : ''}
                {category !== 'Todo' ? ` · ${category}` : ''}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: scale(6) }}>
                {[
                    { key: 'newest',     label: '🕐 Recientes'   },
                    { key: 'rating',     label: '⭐ Mejor nota'  },
                    { key: 'price_asc',  label: '💸 Menor precio' },
                    { key: 'price_desc', label: '💰 Mayor precio' },
                ].map(opt => (
                    <TouchableOpacity
                        key={opt.key}
                        style={[s.sortChip, sortBy === opt.key && s.sortChipActive]}
                        onPress={() => setSortBy(opt.key)}
                    >
                        <Text style={[s.sortChipTxt, sortBy === opt.key && { color: '#fff' }]}>
                            {opt.label}
                        </Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>
        </View>
    );

    const ListHeader = () => (
        <>
            <BannerCarousel banners={banners} onPress={handleBannerPress} />
            <TopSellers sellers={topSellers} navigation={navigation} />
            <View style={s.sectionHeader2}>
                <Text style={s.sectionTitle2}>
                    {category !== 'Todo'
                        ? `${categories.find(c => c.name === category)?.icon ?? ''} ${category}`
                        : '🛍️ Todos los Productos'}
                </Text>
            </View>
            <SortBar />
        </>
    );

    if (loading) {
        return (
            <SafeAreaView style={s.safe} edges={['top']}>
                <StatusBar barStyle="light-content" backgroundColor={C.secondary} />
                <Header />
                <SearchBar />
                <View style={s.centered}>
                    <ActivityIndicator size="large" color={C.primary} />
                    <Text style={s.loadingTxt}>Cargando productos...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={s.safe} edges={['top']}>
            <StatusBar barStyle="light-content" backgroundColor={C.secondary} />
            <Header />
            <SearchBar />
            <CategoryBar />

            <FlatList
                data={filtered}
                keyExtractor={item => item.id.toString()}
                renderItem={({ item }) => (
                    <ProductCard
                        item={item}
                        onPress={() => navigation.navigate('ListingDetail', { listing: item })}
                    />
                )}
                numColumns={NUM_COLS}
                key={NUM_COLS} // fuerza re-render si cambia el nº de columnas
                columnWrapperStyle={s.row}
                contentContainerStyle={[s.list, { paddingBottom: TAB_H + scale(16) }]}
                ListHeaderComponent={<ListHeader />}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => { setRefreshing(true); loadAll(); }}
                        colors={[C.primary]}
                        tintColor={C.primary}
                    />
                }
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                    <View style={s.empty}>
                        <Text style={s.emptyEmoji}>🏜️</Text>
                        <Text style={s.emptyTitle}>Sin resultados</Text>
                        <Text style={s.emptyTxt}>
                            {search ? `No encontramos "${search}"` : `Nada en ${category} todavía`}
                        </Text>
                        <TouchableOpacity
                            style={s.emptyBtn}
                            onPress={() => { setSearch(''); setCategory('Todo'); }}
                        >
                            <Text style={s.emptyBtnTxt}>Ver todos los productos</Text>
                        </TouchableOpacity>
                    </View>
                }
            />
        </SafeAreaView>
    );
}

// ─── Fallbacks ─────────────────────────────────────────────────────────────────
const FALLBACK_CATEGORIES = [
    { name: 'Todo',         slug: 'todo',         icon: '🛍️', color: '#4A90D9' },
    { name: 'Electrónica',  slug: 'electronica',  icon: '📱', color: '#6C63FF' },
    { name: 'Ropa y Moda',  slug: 'ropa',         icon: '👕', color: '#FF6B6B' },
    { name: 'Hogar',        slug: 'hogar',        icon: '🏠', color: '#48BB78' },
    { name: 'Juguetes',     slug: 'juguetes',     icon: '🧸', color: '#F6AD55' },
    { name: 'Deportes',     slug: 'deportes',     icon: '⚽', color: '#4FD1C5' },
    { name: 'Libros',       slug: 'libros',       icon: '📚', color: '#B794F4' },
    { name: 'Autos',        slug: 'autos',        icon: '🚗', color: '#FC8181' },
    { name: 'Computadoras', slug: 'computadoras', icon: '💻', color: '#63B3ED' },
    { name: 'Música',       slug: 'musica',       icon: '🎵', color: '#F687B3' },
    { name: 'Jardín',       slug: 'jardin',       icon: '🌿', color: '#68D391' },
    { name: 'Mascotas',     slug: 'mascotas',     icon: '🐾', color: '#FBD38D' },
    { name: 'Arte',         slug: 'arte',         icon: '🎨', color: '#9F7AEA' },
    { name: 'Bebés',        slug: 'bebes',        icon: '🍼', color: '#FEB2B2' },
    { name: 'Herramientas', slug: 'herramientas', icon: '🔧', color: '#90CDF4' },
    { name: 'Otros',        slug: 'otros',        icon: '📦', color: '#CBD5E0' },
];

const FALLBACK_BANNERS = [
    { id: 1, title: '🔥 Ofertas del Día',  subtitle: 'Los mejores precios de Santa Cruz', bg_color: '#FF6B35', text_color: '#fff' },
    { id: 2, title: '⭐ Vendedores Top',   subtitle: 'Comprá con confianza',              bg_color: '#7C3AED', text_color: '#fff' },
    { id: 3, title: '🚚 Con Delivery',     subtitle: 'Recibí en tu puerta',               bg_color: '#059669', text_color: '#fff' },
];

// ─── Estilos 100% Responsive ───────────────────────────────────────────────────
const s = StyleSheet.create({
    safe:       { flex: 1, backgroundColor: C.bg },
    centered:   { flex: 1, justifyContent: 'center', alignItems: 'center' },
    loadingTxt: { color: C.muted, marginTop: scale(12), fontSize: fs(14) },

    // ── Header
    header: {
        backgroundColor: C.secondary,
        paddingHorizontal: scale(16),
        paddingVertical:   scale(12),
        flexDirection:     'row',
        justifyContent:    'space-between',
        alignItems:        'center',
    },
    logoWrap: {
        flexDirection: 'row',
        alignItems:    'center',
        gap:           scale(10),
        flex:          1,          // ocupa espacio disponible sin empujar los botones
    },
    logoIcon: {
        width:           scale(38),
        height:          scale(38),
        borderRadius:    scale(10),
        backgroundColor: C.primary,
        justifyContent:  'center',
        alignItems:      'center',
    },
    logoTitle: { color: '#fff', fontSize: fs(17), fontWeight: '800', letterSpacing: 0.3 },
    logoSub:   { color: 'rgba(255,255,255,0.55)', fontSize: fs(10), marginTop: 1 },

    headerActions: { flexDirection: 'row', gap: scale(8) },
    headerBtn: {
        width:           scale(40),
        height:          scale(40),
        borderRadius:    scale(20),
        backgroundColor: 'rgba(255,255,255,0.12)',
        justifyContent:  'center',
        alignItems:      'center',
    },

    // Badge mensajes no leídos
    unreadBadge: {
        position:        'absolute',
        top:             -scale(2),
        right:           -scale(2),
        backgroundColor: C.red,
        borderRadius:    scale(10),
        minWidth:        scale(18),
        height:          scale(18),
        justifyContent:  'center',
        alignItems:      'center',
        paddingHorizontal: scale(3),
        borderWidth:     1.5,
        borderColor:     C.secondary,
    },
    unreadBadgeTxt: { color: '#fff', fontSize: fs(9), fontWeight: '800' },

    // ── Buscador
    searchSection: {
        backgroundColor:  C.secondary,
        paddingHorizontal: scale(16),
        paddingBottom:    scale(14),
    },
    searchBox: {
        flexDirection:  'row',
        alignItems:     'center',
        backgroundColor: '#fff',
        borderRadius:   scale(12),
        paddingHorizontal: scale(12),
        paddingVertical: scale(10),
        gap:            scale(8),
        elevation:      2,
        shadowColor:    '#000',
        shadowOffset:   { width: 0, height: 1 },
        shadowOpacity:  0.08,
        shadowRadius:   4,
    },
    searchInput: { flex: 1, fontSize: fs(14), color: C.dark, paddingVertical: 0 },

    // ── Categorías
    catBarWrap:    { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: C.border },
    catBarContent: { paddingHorizontal: scale(12), paddingVertical: scale(10), gap: scale(8) },
    catChip: {
        flexDirection: 'row',
        alignItems:    'center',
        gap:           scale(5),
        paddingHorizontal: scale(12),
        paddingVertical:   scale(7),
        borderRadius:      scale(20),
        backgroundColor:   C.bg,
        borderWidth:       1.5,
        borderColor:       C.border,
    },
    catIcon:  { fontSize: fs(14) },
    catLabel: { fontSize: fs(12), color: C.mid, fontWeight: '600' },

    // ── Banner
    bannerContainer: { marginBottom: 0 },
    bannerSlide:     { width: SW, height: BANNER_H, justifyContent: 'flex-end' },
    bannerImg:       { ...StyleSheet.absoluteFillObject, resizeMode: 'cover' },
    bannerGradient:  { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.25)' },
    bannerTextWrap:  { padding: scale(20), gap: scale(6) },
    bannerTitle:     { fontSize: fs(22), fontWeight: '900', letterSpacing: -0.5 },
    bannerSubtitle:  { fontSize: fs(13), opacity: 0.9 },
    bannerBtn: {
        alignSelf:        'flex-start',
        backgroundColor:  'rgba(255,255,255,0.25)',
        paddingHorizontal: scale(14),
        paddingVertical:  scale(6),
        borderRadius:     scale(20),
        marginTop:        scale(4),
    },
    bannerBtnTxt: { color: '#fff', fontSize: fs(13), fontWeight: '700' },
    bannerDots:   { flexDirection: 'row', justifyContent: 'center', gap: scale(5), paddingVertical: scale(8), backgroundColor: C.bg },
    dot:          { width: scale(6), height: scale(6), borderRadius: scale(3), backgroundColor: C.border },
    dotActive:    { width: scale(18), backgroundColor: C.primary },

    // ── Top sellers
    section:        { backgroundColor: '#fff', marginBottom: scale(8) },
    sectionHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: scale(16), paddingTop: scale(14), paddingBottom: scale(10) },
    sectionTitle:   { fontSize: fs(15), fontWeight: '800', color: C.dark },
    seeAll:         { fontSize: fs(12), color: C.primary, fontWeight: '600' },
    sellersContent: { paddingHorizontal: scale(12), paddingBottom: scale(14), gap: scale(12) },

    sellerCard:            { alignItems: 'center', width: scale(76), gap: scale(4) },
    sellerAvatarWrap:      { position: 'relative' },
    sellerAvatar:          { width: scale(56), height: scale(56), borderRadius: scale(28), borderWidth: 2, borderColor: C.gold },
    sellerAvatarFallback:  { backgroundColor: C.primaryDim, justifyContent: 'center', alignItems: 'center' },
    sellerInitial:         { fontSize: fs(22) },
    verifiedBadge: {
        position:        'absolute',
        bottom:          0,
        right:           0,
        backgroundColor: C.primary,
        width:           scale(18),
        height:          scale(18),
        borderRadius:    scale(9),
        justifyContent:  'center',
        alignItems:      'center',
        borderWidth:     2,
        borderColor:     '#fff',
    },
    sellerName:    { fontSize: fs(11), fontWeight: '700', color: C.dark, textAlign: 'center', width: scale(72) },
    sellerReviews: { fontSize: fs(9), color: C.muted },

    sectionHeader2: { paddingHorizontal: scale(16), paddingTop: scale(14), paddingBottom: scale(4), backgroundColor: C.bg },
    sectionTitle2:  { fontSize: fs(16), fontWeight: '800', color: C.dark },

    // ── Sort
    sortBar: {
        flexDirection:  'row',
        alignItems:     'center',
        backgroundColor: '#fff',
        paddingHorizontal: scale(12),
        paddingVertical: scale(8),
        borderBottomWidth: 1,
        borderBottomColor: C.border,
        gap: scale(8),
        marginBottom: scale(8),
    },
    resultsCount:   { fontSize: fs(11), color: C.muted, minWidth: scale(80) },
    sortChip: {
        paddingHorizontal: scale(10),
        paddingVertical:   scale(5),
        borderRadius:      scale(14),
        backgroundColor:   C.bg,
        borderWidth:       1,
        borderColor:       C.border,
    },
    sortChipActive: { backgroundColor: C.secondary, borderColor: C.secondary },
    sortChipTxt:    { fontSize: fs(11), color: C.mid, fontWeight: '600' },

    // ── Grid
    list: { paddingHorizontal: scale(12), paddingTop: scale(4) },
    row:  { justifyContent: 'space-between', marginBottom: scale(12) },

    // ── Card
    card: {
        backgroundColor: '#fff',
        borderRadius:    scale(14),
        width:           CARD_W,
        overflow:        'hidden',
        borderWidth:     1,
        borderColor:     C.border,
        elevation:       2,
        shadowColor:     '#000',
        shadowOffset:    { width: 0, height: 2 },
        shadowOpacity:   0.06,
        shadowRadius:    6,
    },
    cardImgWrap:        { position: 'relative' },
    cardImg:            { width: '100%', height: CARD_W * 0.9, resizeMode: 'cover' },
    cardImgPlaceholder: { width: '100%', height: CARD_W * 0.9, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' },

    discountBadge: {
        position:         'absolute',
        top:              scale(6),
        left:             scale(6),
        backgroundColor:  C.red,
        paddingHorizontal: scale(6),
        paddingVertical:  scale(3),
        borderRadius:     scale(6),
    },
    discountTxt:  { color: '#fff', fontSize: fs(10), fontWeight: '800' },

    miniTag: { position: 'absolute', top: scale(6), right: scale(24), paddingHorizontal: scale(5), paddingVertical: scale(2), borderRadius: scale(4) },
    miniTagTxt: { color: '#fff', fontSize: fs(8), fontWeight: '800' },

    hotTag:    { position: 'absolute', top: scale(4), right: scale(4) },
    hotTagTxt: { fontSize: fs(14) },

    deliveryTag: {
        position:        'absolute',
        bottom:          scale(6),
        right:           scale(6),
        backgroundColor: '#fff',
        width:           scale(22),
        height:          scale(22),
        borderRadius:    scale(11),
        justifyContent:  'center',
        alignItems:      'center',
        borderWidth:     1,
        borderColor:     C.border,
    },

    // Card body
    cardBody:      { padding: scale(9), gap: scale(4) },
    cardTitle:     { fontSize: fs(12), fontWeight: '700', color: C.dark, lineHeight: fs(17) },
    conditionChip: { alignSelf: 'flex-start', paddingHorizontal: scale(6), paddingVertical: scale(2), borderRadius: scale(4) },
    conditionTxt:  { fontSize: fs(9), fontWeight: '700' },
    priceRow:      { flexDirection: 'row', alignItems: 'center', gap: scale(5), flexWrap: 'wrap' },
    cardPrice:     { fontSize: fs(15), fontWeight: '800', color: C.primary },
    originalPrice: { fontSize: fs(11), color: C.muted, textDecorationLine: 'line-through' },
    ratingRow:     { flexDirection: 'row', alignItems: 'center', gap: scale(3) },
    ratingTxt:     { fontSize: fs(9), color: C.muted },
    cardFooter:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    cardUser:      { fontSize: fs(10), color: C.muted, flex: 1 },
    viewsTxt:      { fontSize: fs(9), color: C.muted },
    cardLocation:  { fontSize: fs(9), color: C.muted },

    // Empty state
    empty:        { alignItems: 'center', paddingTop: vs(60), paddingHorizontal: scale(40), gap: scale(10) },
    emptyEmoji:   { fontSize: fs(56) },
    emptyTitle:   { fontSize: fs(18), fontWeight: '800', color: C.dark },
    emptyTxt:     { fontSize: fs(13), color: C.muted, textAlign: 'center', lineHeight: fs(20) },
    emptyBtn: {
        backgroundColor:  C.primary,
        paddingHorizontal: scale(22),
        paddingVertical:  scale(12),
        borderRadius:     scale(22),
        marginTop:        scale(8),
    },
    emptyBtnTxt: { color: '#fff', fontSize: fs(13), fontWeight: '700' },
});